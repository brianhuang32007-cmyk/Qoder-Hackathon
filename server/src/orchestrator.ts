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
import { profileAgent } from './agents/profile';
import { agentChat, detectIntent, type AgentChatOutput } from './agents/profile/chat';
import { finePrintAgent, termsAgent } from './agents/terms';
import { trustAgent } from './agents/trust';
import type { AgentContext, AgentModule, FinePrintOutput, MatchingAgentOutput, ProfileAgentOutput, ScamCheckOutput, TermsAgentOutput } from './agents/types';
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
    const matchedLoans = programs.filter((p) => p.interest_rate && matches.some((m) => m.program_id === p.id));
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
        const loans = programs.filter((p) => p.interest_rate && m.matches.some((x) => x.program_id === p.id));
        facts.terms = await step(run_id, termsAgent, { profile: usable, programs: loans }, language, opts);
      }
    }
    // A pasted message (long enough to be one) gets a real scam check.
    if (intent === 'scam' && last.length > 60) facts.scam = await step(run_id, trustAgent, { text: last, language }, language, opts);
    return step(run_id, agentChat, { messages, language, profile, intent, facts, memory }, language, opts);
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
