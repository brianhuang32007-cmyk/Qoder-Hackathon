/**
 * Terms Agent ("Cost helper"): makes the cost of each matched loan clear.
 * All math in code (lib/loanMath.ts). Compares, never recommends.
 * The fine print check lives in ./finePrint.ts.
 */
import { randomUUID } from 'node:crypto';
import type { TermsReport, WarningFlagCode } from '@gff/shared';
import { analyzeLoan, weeklyEquivalent } from '../../lib/loanMath';
import type { AgentModule, TermsAgentInput, TermsAgentOutput } from '../types';

export { finePrintAgent } from './finePrint';

/** Real yearly cost above this is flagged as very high interest. */
export const HIGH_RATE_PERCENT = 50;
/** Payments above this share of weekly sales are flagged. */
export const MAX_SHARE_OF_WEEKLY_SALES = 0.35;

export const termsAgent: AgentModule<TermsAgentInput, TermsAgentOutput> = {
  name: 'terms',
  systemPrompt: '',
  async run({ profile, programs, amount_local }, ctx) {
    if (ctx.mock) await ctx.delay(500);
    const reports: TermsReport[] = [];
    for (const p of programs) {
      if (p.type === 'grant' || p.type === 'competition') continue; // not loans
      if (!p.interest_rate || !p.repayment_term) {
        // The program does not state its rate or term: say so, never estimate.
        reports.push({ id: randomUUID(), program_id: p.id, pasted_offer: null, apr: null, total_repaid_local: null, payment_amount: null, payment_frequency: null, currency_risk: p.currency !== profile.local_currency ? 'yes' : 'no', warning_flags: [], created_at: ctx.now().toISOString() });
        continue;
      }
      const wanted = amount_local ?? profile.amount_needed ?? p.amount_min;
      const principal = Math.min(Math.max(wanted, p.amount_min), p.amount_max);
      const a = analyzeLoan({ principal, rate: p.interest_rate, term: p.repayment_term, fees: p.fees });

      const flags: WarningFlagCode[] = [];
      if (a.real_yearly_percent > HIGH_RATE_PERCENT) flags.push('very_high_interest');
      if (p.fees.some((f) => f.timing === 'deducted_upfront' || f.timing === 'required_savings')) flags.push('hidden_fees');
      if (profile.monthly_sales_local) {
        const weeklySales = (profile.monthly_sales_local * 12) / 52;
        if (weeklyEquivalent(a.payment_amount, a.payment_frequency) > weeklySales * MAX_SHARE_OF_WEEKLY_SALES) flags.push('payments_exceed_income');
      }
      if (p.early_repayment && /fee|charge|full interest/i.test(p.early_repayment) && !/no charge/i.test(p.early_repayment)) flags.push('early_repayment_penalty');
      const foreign = p.currency !== profile.local_currency;
      if (foreign) flags.push('foreign_currency');

      reports.push({
        id: randomUUID(),
        program_id: p.id,
        pasted_offer: null,
        apr: a.real_yearly_percent,
        total_repaid_local: a.total_repaid,
        payment_amount: a.payment_amount,
        payment_frequency: a.payment_frequency,
        currency_risk: foreign ? 'yes' : 'no',
        warning_flags: flags,
        created_at: ctx.now().toISOString(),
      });
    }
    return reports;
  },
  summarizeInput: (i) => `${i.programs.filter((p) => p.interest_rate).length} loan programs`,
  summarizeOutput: (o) => `${o.length} loans costed; ${o.filter((r) => r.warning_flags.length).length} with warnings`,
};
