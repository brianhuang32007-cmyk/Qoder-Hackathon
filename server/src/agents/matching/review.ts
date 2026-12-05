/**
 * Eligibility for ONE program, every rule shown (pass, fail, or unknown), for
 * the Review terms page. Code only, like the Matching Agent.
 */
import type { RuleResult } from '@gff/shared';
import { checkRule, FOLLOW_UP_QUESTIONS } from '../../lib/eligibility';
import type { OwnerProfile, StoredProgram } from '../../types';
import type { AgentModule } from '../types';

export interface ProgramEligibility {
  status: 'qualifies' | 'likely' | 'no';
  rules: { rule_id: string; text: string; source_link: string; result: RuleResult; question: string | null }[];
  summary: string;
}

export const eligibilityAgent: AgentModule<{ profile: OwnerProfile; program: StoredProgram }, ProgramEligibility> = {
  name: 'matching',
  systemPrompt: '',
  async run({ profile, program }, ctx) {
    if (ctx.mock) await ctx.delay(300);
    const rules = program.eligibility_rules.map((r) => {
      const o = checkRule(r, profile);
      return { rule_id: r.id, text: r.text, source_link: r.source_link, result: o.result, question: o.result === 'unknown' && o.field ? (FOLLOW_UP_QUESTIONS[o.field] ?? null) : null };
    });
    const failed = rules.filter((r) => r.result === 'fail');
    const unknown = rules.filter((r) => r.result === 'unknown');
    const status = failed.length ? 'no' : unknown.length ? 'likely' : 'qualifies';
    const summary =
      status === 'qualifies' ? 'You meet every rule this program lists.' :
      status === 'likely' ? `You meet the rules we can check. ${unknown.length} rule${unknown.length === 1 ? '' : 's'} need${unknown.length === 1 ? 's' : ''} a fact we do not have yet.` :
      `You do not meet ${failed.length} rule${failed.length === 1 ? '' : 's'}: ${failed.map((f) => f.text.toLowerCase()).join('; ')}.`;
    return { status, rules, summary };
  },
  summarizeInput: (i) => `Program ${i.program.id}, ${i.program.eligibility_rules.length} rules`,
  summarizeOutput: (o) => `${o.status}: ${o.rules.filter((r) => r.result === 'pass').length} pass, ${o.rules.filter((r) => r.result === 'fail').length} fail, ${o.rules.filter((r) => r.result === 'unknown').length} unknown`,
};
