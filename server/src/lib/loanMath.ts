/**
 * Loan math in code, never by the model (guardrail 4). Converts any quoted
 * rate (per day, week, month, year; flat or declining) into a payment plan
 * and a comparable yearly cost that includes fees taken before the money
 * arrives.
 */
import type { Fee, InterestRate, PaymentFrequency, RepaymentTerm } from '@gff/shared';

export const PAYMENTS_PER_YEAR: Record<PaymentFrequency, number> = { daily: 365, weekly: 52, biweekly: 26, monthly: 12, once: 1 };
const PERIODS_PER_YEAR = { day: 365, week: 52, month: 12, year: 1 } as const;

/** Quoted rate as a simple yearly percent (what a lender would call "the yearly rate"). */
export function quotedYearlyPercent(rate: InterestRate): number {
  return rate.rate * PERIODS_PER_YEAR[rate.period];
}

export interface LoanInput {
  principal: number;
  rate: InterestRate;
  term: RepaymentTerm;
  fees: Fee[];
}

export interface LoanAnalysis {
  principal: number;
  /** Money actually received after fees taken out at the start. */
  money_in_hand: number;
  /** Fees paid separately before or at disbursement (not deducted). */
  upfront_paid: number;
  payment_amount: number;
  payment_count: number;
  payment_frequency: PaymentFrequency;
  total_repaid: number;
  /** Total paid back (plus fees paid separately) minus money in hand. */
  extra_cost: number;
  quoted_yearly_percent: number;
  /** Real yearly cost (effective annual rate) including fees, from the cash flows. */
  real_yearly_percent: number;
  /** Required savings held by the lender, if any. */
  required_savings: number;
}

function feeAmount(f: Fee, principal: number): number {
  if (f.amount !== null && f.amount !== undefined) return f.amount;
  if (f.percent !== null && f.percent !== undefined) return (principal * f.percent) / 100;
  return 0;
}

/** Internal rate of return per period for cash flows cf[0] (received) and later payments (negative). */
export function irr(cf: number[]): number {
  const npv = (r: number) => cf.reduce((s, c, i) => s + c / Math.pow(1 + r, i), 0);
  if (npv(0) >= 0) return 0;
  let lo = -0.99;
  let hi = 10;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (npv(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

export function analyzeLoan(input: LoanInput): LoanAnalysis {
  const { principal, rate, term, fees } = input;
  const ppy = PAYMENTS_PER_YEAR[term.frequency];
  const n = Math.max(1, Math.round(term.payment_count));
  const yearsLong = n / ppy;

  const deducted = fees.filter((f) => f.timing === 'deducted_upfront').reduce((s, f) => s + feeAmount(f, principal), 0);
  const upfrontPaid = fees.filter((f) => f.timing === 'paid_upfront').reduce((s, f) => s + feeAmount(f, principal), 0);
  const perPaymentFee = fees.filter((f) => f.timing === 'per_payment').reduce((s, f) => s + feeAmount(f, principal), 0);
  const savings = fees.filter((f) => f.timing === 'required_savings').reduce((s, f) => s + feeAmount(f, principal), 0);

  const yearlyQuoted = quotedYearlyPercent(rate) / 100;
  let payment: number;
  if (rate.method === 'flat') {
    // Interest on the full starting amount for the whole loan.
    payment = (principal + principal * yearlyQuoted * yearsLong) / n;
  } else {
    const r = yearlyQuoted / ppy;
    payment = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
  }
  payment += perPaymentFee;

  const moneyInHand = principal - deducted;
  // Required savings are held back at the start and returned at the end.
  const cf = [moneyInHand - upfrontPaid - savings];
  for (let i = 0; i < n; i++) cf.push(-payment + (i === n - 1 ? savings : 0));
  const periodRate = irr(cf);
  const realYearly = (Math.pow(1 + periodRate, ppy) - 1) * 100;
  const totalRepaid = payment * n;

  return {
    principal,
    money_in_hand: round(moneyInHand),
    upfront_paid: round(upfrontPaid),
    payment_amount: round(payment),
    payment_count: n,
    payment_frequency: term.frequency,
    total_repaid: round(totalRepaid),
    extra_cost: round(totalRepaid + upfrontPaid - moneyInHand),
    quoted_yearly_percent: round1(yearlyQuoted * 100),
    real_yearly_percent: round1(realYearly),
    required_savings: round(savings),
  };
}

/** Payment converted to a weekly amount, to compare with weekly sales. */
export function weeklyEquivalent(payment: number, frequency: PaymentFrequency): number {
  return (payment * PAYMENTS_PER_YEAR[frequency]) / 52;
}

const round = (n: number) => Math.round(n);
const round1 = (n: number) => Math.round(n * 10) / 10;
