/**
 * Orchestrator ("Organizer"). Controls the workflow, calls the right agent
 * with the right data, checks the result, and logs every step (AGENTS.md).
 * It does no research or writing itself.
 *
 *  - Retry a failed step once, then mark the run "needs review".
 *  - Never skip a human approval step: matching runs only on a profile the
 *    owner has confirmed.
 *  - Log each agent call: agent, input summary, output summary, duration,
 *    tokens, cost, status.
 */
import { randomUUID } from 'node:crypto';
import type { AgentName, ChatTurn, LanguageCode, RunKind, RunLog } from '@gff/shared';
import { matchingAgent } from './agents/matching';
import { eligibilityAgent, type ProgramEligibility } from './agents/matching/review';
import { profileAgent } from './agents/profile';
import { agentChat, detectIntent, type AgentChatOutput } from './agents/profile/chat';
import { finePrintAgent, termsAgent } from './agents/terms';
import { trustAgent } from './agents/trust';
import type { AgentContext, AgentModule, FinePrintOutput, MatchingAgentOutput, ProfileAgentOutput, ScamCheckOutput, TermsAgentOutput } from './agents/types';
import { analyzeLoan } from './lib/loanMath';
import { fmtMoney } from './lib/money';
import { chat, isMockMode } from './lib/model';
import { emit } from './lib/events';
import * as ownersStore from './lib/owners';
import * as store from './lib/store';
import { matchPrefs } from './scheduler';
import type { DraftOwnerProfile, OwnerMemory, OwnerProfile } from './types';

export interface RunOptions {
  /** Skip mock-mode delays (CLI eval, tests). */
  fast?: boolean;
  owner_id?: string | null;
  /** Called after each step, for live CLI output. */
  onStep?: (step: RunLog) => void;
}

/** Live state for the operator status board. */
export const activeRuns = new Map<AgentName, string>();

function context(run_id: string, language: LanguageCode, opts: RunOptions, usage: { tokens: number; cost: number }): AgentContext {
  return {
    run_id,
    mock: isMockMode(),
    language,
    chat,
    delay: (ms = 600) => (opts.fast ? Promise.resolve() : new Promise((r) => setTimeout(r, ms))),
    reportUsage: (u) => {
      usage.tokens += u.tokens;
      usage.cost += u.cost;
    },
    now: () => new Date(),
  };
}

export class AgentFailedError extends Error {
  constructor(
    readonly agent: AgentName,
    readonly run_id: string,
    cause: unknown,
  ) {
    super(`${agent} agent failed twice: ${(cause as Error)?.message ?? cause}`);
    this.name = 'AgentFailedError';
  }
}

/** Run one agent as one logged step, with one retry. */
async function step<I, O>(run_id: string, agent: AgentModule<I, O>, input: I, language: LanguageCode, opts: RunOptions): Promise<O> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const usage = { tokens: 0, cost: 0 };
    const started = Date.now();
    activeRuns.set(agent.name, run_id);
    try {
      const output = await agent.run(input, context(run_id, language, opts, usage));
      log(run_id, agent, input, output, 'done', started, usage, opts);
      return output;
    } catch (e) {
      lastError = e;
      log(run_id, agent, input, null, attempt === 2 ? 'needs_review' : 'failed', started, usage, opts, e as Error);
    } finally {
      activeRuns.delete(agent.name);
    }
  }
  throw new AgentFailedError(agent.name, run_id, lastError);
}

function log<I, O>(run_id: string, agent: AgentModule<I, O>, input: I, output: O | null, status: RunLog['status'], started: number, usage: { tokens: number; cost: number }, opts: RunOptions, err?: Error) {
  const entry: RunLog = {
    id: randomUUID(),
    run_id,
    agent_name: agent.name,
    input_summary: agent.summarizeInput?.(input) ?? '',
    output_summary: err ? `Error: ${err.message}` : output !== null ? (agent.summarizeOutput?.(output) ?? 'done') : '',
    status,
    duration_ms: Date.now() - started,
    tokens_used: usage.tokens,
    cost: usage.cost,
    timestamp: new Date().toISOString(),
  };
  store.addStep(run_id, entry);
  opts.onStep?.(entry);
}

async function withRun<T>(kind: RunKind, opts: RunOptions, body: (run_id: string) => Promise<T>): Promise<T & { run_id: string }> {
  const run_id = `run-${randomUUID().slice(0, 8)}`;
  store.startRun(run_id, kind, opts.owner_id ?? null);
  emit('run_started', { run_id, kind, owner_id: opts.owner_id ?? null });
  try {
    const result = await body(run_id);
    store.finishRun(run_id, 'done');
    emit('run_finished', { run_id, kind, status: 'done', run: store.getRun(run_id)?.run });
    return { ...result, run_id };
  } catch (e) {
    const status = e instanceof AgentFailedError ? 'needs_review' : 'failed';
    store.finishRun(run_id, status);
    emit('run_finished', { run_id, kind, status, error: (e as Error).message });
    throw e;
  }
}

/* ---------- owner loop ---------- */

/** One interview turn with the Profile Agent. */
export function profileTurn(messages: ChatTurn[], profile: DraftOwnerProfile, language: LanguageCode, opts: RunOptions = {}, memory: OwnerMemory | null = null) {
  return withRun('profile_chat', opts, (run_id) =>
    step<Parameters<typeof profileAgent.run>[0], ProfileAgentOutput>(run_id, profileAgent, { messages, profile, language, memory }, language, opts),
  );
}

export interface OwnerMatchResult {
  matches: MatchingAgentOutput['matches'];
  follow_up_questions: string[];
  terms: TermsAgentOutput;
}

/**
 * Human checkpoint: runs only when the owner has confirmed the profile.
 * Then Matching, then Terms for every matched loan.
 */
export function confirmAndMatch(profile: OwnerProfile, confirmed: boolean, opts: RunOptions = {}) {
  if (confirmed !== true) throw new CheckpointError('The owner must confirm the profile before matching runs.');
  return withRun<OwnerMatchResult>('owner_match', { owner_id: profile.owner_id, ...opts }, async (run_id) => {
    // Owner's agent settings: which kinds of funding to look for, and whether "may qualify" results show.
    const prefs = matchPrefs();
    const programs = store.programs().filter((p) => !prefs.search_types.length || prefs.search_types.includes(p.type));
    const found = await step(run_id, matchingAgent, { profile, programs }, profile.languages?.[0] ?? 'en', opts);
    const matches = prefs.include_likely ? found.matches : found.matches.filter((m) => m.status === 'qualifies').map((m, i) => ({ ...m, rank: i + 1 }));
    const follow_up_questions = found.follow_up_questions;
    const matchedLoans = programs.filter((p) => (p.type === 'microloan' || p.type === 'crowdfunded_loan') && matches.some((m) => m.program_id === p.id));
    const terms = await step(run_id, termsAgent, { profile, programs: matchedLoans }, profile.languages?.[0] ?? 'en', opts);
    return { matches, follow_up_questions, terms };
  });
}

/**
 * Owner-facing match: saves the confirmed profile so autoruns can keep watch,
 * then records which programs matched (so later runs can spot new ones).
 */
export async function confirmSaveAndMatch(profile: OwnerProfile, confirmed: boolean, opts: RunOptions = {}) {
  if (confirmed !== true) throw new CheckpointError('The owner must confirm the profile before matching runs.');
  ownersStore.saveOwner(profile);
  const r = await confirmAndMatch(profile, true, opts);
  ownersStore.recordMatches(profile.owner_id, r.matches.map((m) => m.program_id));
  // No matches_updated event here: the app that asked already has the result, and
  // announcing it would make listening apps ask again in a loop. Autoruns announce changes.
  return r;
}

/**
 * Free conversation with the owner's personal agent. The orchestrator runs
 * the helpers the question needs (Matching + Terms, or Trust) and passes
 * their results to the chat voice as facts.
 */
export function agentChatTurn(messages: ChatTurn[], profile: DraftOwnerProfile | null, language: LanguageCode, opts: RunOptions = {}, memory: OwnerMemory | null = null) {
  return withRun<AgentChatOutput>('manual', { owner_id: profile?.owner_id ?? null, ...opts }, async (run_id) => {
    const last = [...messages].reverse().find((m) => m.role === 'user')?.text ?? '';
    const intent = detectIntent(last);
    const facts: Parameters<typeof agentChat.run>[0]['facts'] = {};
    const usable = profile && profile.country ? (profile as OwnerProfile) : null;
    if (usable && (intent === 'funding' || intent === 'cost')) {
      const programs = store.programs();
      const m = await step(run_id, matchingAgent, { profile: usable, programs }, language, opts);
      facts.matches = m.matches.map((match) => ({ match, program: programs.find((p) => p.id === match.program_id)! }));
      if (intent === 'cost') {
        const loans = programs.filter((p) => (p.type === 'microloan' || p.type === 'crowdfunded_loan') && m.matches.some((x) => x.program_id === p.id));
        facts.terms = await step(run_id, termsAgent, { profile: usable, programs: loans }, language, opts);
      }
    }
    // A pasted message (long enough to be one) gets a real scam check.
    if (intent === 'scam' && last.length > 60) facts.scam = await step(run_id, trustAgent, { text: last, language }, language, opts);
    return step(run_id, agentChat, { messages, language, profile, intent, facts, memory }, language, opts);
  });
}

/** The program's own published terms, written out as offer text for the fine print reader. */
function termsText(p: import('./types').StoredProgram, amount: number): string {
  const lines: string[] = [`${p.name} by ${p.provider}.`];
  if (p.interest_rate && p.repayment_term) {
    lines.push(`Loan amount: ${fmtMoney(amount, p.currency)}.`);
    lines.push(`Interest: ${p.interest_rate.rate}% per ${p.interest_rate.period}, ${p.interest_rate.method === 'flat' ? 'flat on the full amount' : 'on a reducing balance'}.`);
    for (const f of p.fees) lines.push(`${f.name} of ${fmtMoney(f.amount ?? 0, p.currency)}${f.timing === 'deducted_upfront' ? ' taken out of the loan before you receive it' : ' paid at signing'}.`);
    // The payment comes from the loan math in code, stated first so the reader never mistakes a penalty for it.
    const a = analyzeLoan({ principal: amount, rate: p.interest_rate, term: p.repayment_term, fees: p.fees });
    const unit = p.repayment_term.frequency === 'weekly' ? 'week' : 'month';
    lines.push(`Repay ${fmtMoney(a.payment_amount, p.currency)} every ${unit} for ${p.repayment_term.payment_count} ${unit}s.`);
    if (p.late_payment) lines.push(`Late payment: ${p.late_payment}.`);
    if (p.early_repayment) lines.push(`Early repayment: ${p.early_repayment}.`);
  } else if (p.type === 'microloan' || p.type === 'crowdfunded_loan') {
    lines.push(`This is a loan: money that must be repaid. Amount: ${fmtMoney(p.amount_min, p.currency)} to ${fmtMoney(p.amount_max, p.currency)}.`);
    lines.push('The interest rate and repayment term are not stated in the program\u2019s published terms.');
  } else {
    lines.push(`This is a ${p.type === 'grant' ? 'grant: money that is not repaid' : 'prize competition'}. Amount: ${fmtMoney(p.amount_min, p.currency)} to ${fmtMoney(p.amount_max, p.currency)}.`);
  }
  return lines.join('\n');
}

export interface ProgramReview {
  program: import('./types').StoredProgram;
  amount_local: number;
  eligibility: ProgramEligibility;
  terms: TermsAgentOutput[number] | null;
  fine_print: FinePrintOutput | null;
  terms_text: string;
  trust: { rating: string; note: string };
  documents: { item: string }[];
  apply: { route: string; partner: string | null; link: string | null };
  deadline: { date: string | null; days_left: number | null };
  questions_to_ask: string[];
}

/**
 * Review terms for ONE program (the Review terms page): eligibility rule by
 * rule, the loan's real cost, the fine print of its published terms, trust,
 * documents, how to apply, and questions to ask. Compares, never recommends.
 */
export function reviewProgram(profile: OwnerProfile, program_id: string, amount_local?: number, opts: RunOptions = {}) {
  return withRun<ProgramReview>('terms', { owner_id: profile.owner_id, ...opts }, async (run_id) => {
    const program = store.program(program_id);
    if (!program) throw new CheckpointError(`No program with id ${program_id}.`);
    const lang = profile.languages?.[0] ?? 'en';
    const amount = Math.min(Math.max(amount_local ?? profile.amount_needed ?? program.amount_min, program.amount_min), program.amount_max);
    const eligibility = await step(run_id, eligibilityAgent, { profile, program }, lang, opts);
    const isLoan = program.type === 'microloan' || program.type === 'crowdfunded_loan';
    const terms = isLoan ? (await step(run_id, termsAgent, { profile, programs: [program], amount_local: amount }, lang, opts))[0] ?? null : null;
    const text = termsText(program, amount);
    const fine_print = program.interest_rate ? await step(run_id, finePrintAgent, { text, local_currency: program.currency, language: lang, monthly_sales_local: profile.monthly_sales_local ?? null }, lang, opts) : null;
    const days = program.deadline ? Math.ceil((new Date(program.deadline + 'T23:59:59').getTime() - Date.now()) / 86400000) : null;
    const questions = [
      ...(fine_print?.questions_to_ask ?? []),
      ...(isLoan && !program.interest_rate ? ['What is the interest rate for a whole year, and what fees do you charge?', 'How much is each payment, how often, and for how long?'] : []),
      ...eligibility.rules.filter((r) => r.result === 'unknown').map((r) => `Do I meet this rule: "${r.text}"?`),
      program.apply_route === 'field_partner' ? `Which ${program.field_partner_name ?? 'partner'} office near me handles this, and what are its hours?` : 'Where exactly do I send the application?',
    ];
    return {
      program,
      amount_local: amount,
      eligibility,
      terms,
      fine_print,
      terms_text: text,
      trust: { rating: program.trust_rating, note: program.trust_rating === 'verified' ? (program.is_real ? `Checked against the program\u2019s official page on ${program.last_verified}.` : 'Checked: listed on the provider\u2019s own site (sample data).') : 'Not verified yet. Do not pay anything to apply.' },
      documents: program.required_documents.map((item) => ({ item })),
      apply: { route: program.apply_route, partner: program.field_partner_name, link: program.application_link },
      deadline: { date: program.deadline, days_left: days },
      questions_to_ask: Array.from(new Set(questions)).slice(0, 10),
    };
  });
}

/** Terms Agent alone, for chosen loan programs ("Can I afford it?"). */
export function termsFor(profile: OwnerProfile, program_ids: string[], amount_local?: number, opts: RunOptions = {}) {
  return withRun<{ terms: TermsAgentOutput }>('terms', { owner_id: profile.owner_id, ...opts }, async (run_id) => {
    const programs = store.programs().filter((p) => program_ids.includes(p.id));
    return { terms: await step(run_id, termsAgent, { profile, programs, amount_local }, profile.languages?.[0] ?? 'en', opts) };
  });
}

/** Fine print check on pasted offer text. */
export function finePrint(text: string, local_currency: string, language: LanguageCode, monthly_sales_local: number | null = null, opts: RunOptions = {}) {
  return withRun<{ card: FinePrintOutput }>('fine_print', opts, async (run_id) => ({
    card: await step(run_id, finePrintAgent, { text, local_currency, language, monthly_sales_local }, language, opts),
  }));
}

/** "Is this real?" scam check on a pasted message. */
export function scamCheck(text: string, language: LanguageCode, opts: RunOptions = {}) {
  return withRun<{ report: ScamCheckOutput }>('scam_check', opts, async (run_id) => ({
    report: await step(run_id, trustAgent, { text, language }, language, opts),
  }));
}

export class CheckpointError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CheckpointError';
  }
}
