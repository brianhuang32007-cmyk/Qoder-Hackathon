/**
 * Matching Agent ("Matcher"): decides which programs the owner qualifies for.
 * Runs fully in code: every rule is checked by lib/eligibility.ts and every
 * reason links to the program's own rule text (guardrail 1). No model call,
 * so results are the same on any model.
 */
import { randomUUID } from 'node:crypto';
import type { Match, MatchStatus } from '@gff/shared';
import { checkRule, FOLLOW_UP_QUESTIONS, type RuleOutcome } from '../../lib/eligibility';
import { analyzeLoan } from '../../lib/loanMath';
import type { StoredProgram } from '../../types';
import type { AgentModule, MatchingAgentInput, MatchingAgentOutput } from '../types';

const TYPE_ORDER: Record<string, number> = { grant: 0, competition: 1, microloan: 2, crowdfunded_loan: 2 };

/** Real yearly cost at the program's largest amount, for "lowest-cost loans first". */
function realCost(p: StoredProgram): number {
  if (p.type === 'grant' || p.type === 'competition') return 0;
  // A loan whose cost is not stated ranks after loans whose cost is known.
  if (!p.interest_rate || !p.repayment_term) return Number.POSITIVE_INFINITY;
  return analyzeLoan({ principal: p.amount_max, rate: p.interest_rate, term: p.repayment_term, fees: p.fees }).real_yearly_percent;
}

function reasonFor(status: MatchStatus, outcomes: RuleOutcome[]): string {
  const passed = outcomes.filter((o) => o.result === 'pass' && o.rule.check.kind !== 'country_in').map((o) => lowerFirst(o.rule.text));
  if (status === 'likely') {
    const unknown = outcomes.filter((o) => o.result === 'unknown').map((o) => lowerFirst(o.rule.text));
    return `You may qualify: ${passed.length ? passed.join(' and ') + ', but ' : ''}we still need to check: ${unknown.join(', ')}.`;
  }
  return `You qualify because ${passed.length ? passed.join(' and ') : 'your business is in a country this program serves'}.`;
}
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const matchingAgent: AgentModule<MatchingAgentInput, MatchingAgentOutput> = {
  name: 'matching',
  systemPrompt: '',
  async run({ profile, programs }, ctx) {
    if (ctx.mock) await ctx.delay(600);
    const results: { program: StoredProgram; status: MatchStatus; outcomes: RuleOutcome[] }[] = [];
    const followUpFields = new Set<string>();

    for (const program of programs) {
      // Only open, verified programs are shown to owners (Trust Agent rule, guardrail 6).
      if (program.status !== 'open' || program.trust_rating !== 'verified') continue;
      const outcomes = program.eligibility_rules.map((r) => checkRule(r, profile));
      if (outcomes.some((o) => o.result === 'fail')) continue;
      const unknown = outcomes.filter((o) => o.result === 'unknown');
      const status: MatchStatus = unknown.length ? 'likely' : 'qualifies';
      // One missing fact that would change a result becomes a follow-up question.
      if (unknown.length === 1 && unknown[0].field) followUpFields.add(unknown[0].field);
      results.push({ program, status, outcomes });
    }

    results.sort((a, b) => {
      const t = TYPE_ORDER[a.program.type] - TYPE_ORDER[b.program.type];
      if (t) return t;
      if (TYPE_ORDER[a.program.type] === 2) {
        const ca = realCost(a.program), cb = realCost(b.program);
        if (ca !== cb) return ca === Infinity ? 1 : cb === Infinity ? -1 : ca - cb;
      }
      if (a.status !== b.status) return a.status === 'qualifies' ? -1 : 1;
      return (a.program.deadline ?? '9999').localeCompare(b.program.deadline ?? '9999');
    });

    const now = ctx.now().toISOString();
    const matches: Match[] = results.map((r, i) => ({
      id: randomUUID(),
      profile_id: profile.id,
      program_id: r.program.id,
      status: r.status,
      reason: reasonFor(r.status, r.outcomes),
      rule_references: r.outcomes.map((o) => ({ rule_id: o.rule.id, rule_text: o.rule.text, source_link: o.rule.source_link, result: o.result })),
      rank: i + 1,
      created_at: now,
    }));
    return { matches, follow_up_questions: [...followUpFields].map((f) => FOLLOW_UP_QUESTIONS[f] ?? `Can you tell us more about: ${f}?`) };
  },
  summarizeInput: (i) => `Profile in ${i.profile.country || 'unknown country'}, ${i.programs.length} programs`,
  summarizeOutput: (o) =>
    `${o.matches.filter((m) => m.status === 'qualifies').length} qualify, ${o.matches.filter((m) => m.status === 'likely').length} likely, ${o.follow_up_questions.length} follow-up questions`,
};
