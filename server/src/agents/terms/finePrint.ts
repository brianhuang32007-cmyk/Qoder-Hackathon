/**
 * Fine print check ("What this really says"), part of the Terms Agent.
 *
 * 1. Read the offer: the model (or, in mock mode, a rule-based reader)
 *    pulls out the loan numbers and, for each of the 16 checklist items,
 *    the exact words from the offer.
 * 2. Verify: every quote must appear in the offer text. A quote that does
 *    not is dropped, and that line becomes "Not stated". The model can
 *    never add a term the offer does not contain.
 * 3. Compute in code: money in hand, total repaid, extra cost, real yearly
 *    rate (lib/loanMath.ts), trap flags, and "Ask before you sign".
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { CHECKLIST_ITEM_CODES, type ChecklistItemCode, type ClearTermsLine, type Fee, type PaymentFrequency, type RatePeriod, type TrapFlagCode } from '@gff/shared';
import { chatJson } from '../../lib/json';
import { fmtMoney as moneyFmt } from '../../lib/money';
import { analyzeLoan, irr, PAYMENTS_PER_YEAR, weeklyEquivalent } from '../../lib/loanMath';
import type { AgentModule, FinePrintInput, FinePrintOutput } from '../types';
import { finePrintPrompt } from './prompt';

/* ---------- what the reader extracts ---------- */

const quoted = z.object({ quote: z.string().nullable().default(null) });
const extractionSchema = z.object({
  currency: z.string().nullable().default(null),
  amount_borrowed: z.object({ value: z.number().nullable(), quote: z.string().nullable() }).partial().default({}),
  interest: z
    .object({
      rate: z.number().nullable(),
      period: z.enum(['day', 'week', 'month', 'year']).nullable(),
      method: z.enum(['flat', 'declining']).nullable(),
      quote: z.string().nullable(),
    })
    .partial()
    .default({}),
  fees: z
    .array(
      z.object({
        name: z.string(),
        amount: z.number().nullable().default(null),
        percent: z.number().nullable().default(null),
        timing: z.enum(['deducted_upfront', 'paid_upfront', 'per_payment', 'required_savings']).default('paid_upfront'),
        quote: z.string().nullable().default(null),
      }),
    )
    .default([]),
  payment: z
    .object({
      amount: z.number().nullable(),
      frequency: z.enum(['daily', 'weekly', 'biweekly', 'monthly', 'once']).nullable(),
      count: z.number().nullable(),
      quote: z.string().nullable(),
    })
    .partial()
    .default({}),
  starts_immediately: z.boolean().nullable().default(null),
  /** Exact quote per remaining checklist item, or null when the offer does not say. */
  quotes: z
    .object({
      late_payment: quoted,
      early_repayment: quoted,
      collateral_risk: quoted,
      automatic_deductions: quoted,
      phone_data_access: quoted,
      rate_changes: quoted,
      renewal_rollover: quoted,
      currency: quoted,
      way_out: quoted,
    })
    .partial()
    .default({}),
});
export type Extraction = z.infer<typeof extractionSchema>;
type QuoteItem = keyof NonNullable<Extraction['quotes']>;

/* ---------- rule-based reader (mock mode, and a cross-check) ---------- */

const sentences = (text: string) =>
  text
    .split(/(?<=[.!?;])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
const toNum = (s: string | undefined) => (s ? Number(s.replace(/,/g, '')) : NaN);
const MONEY = String.raw`(?:KES|KSh|Ksh|Kshs|INR|Rs\.?|MXN|USD|\$)?\s?([\d][\d,]*(?:\.\d+)?)`;

const KEYWORDS: Record<QuoteItem, RegExp> = {
  late_payment: /\b(late|penalt|overdue|arrears|missed payment)/i,
  early_repayment: /\b(early|prepay|pay off|repay before|before the end)/i,
  collateral_risk: /\b(collateral|guarantor|personal guarantee|confession of judgment|lien|UCC|security|logbook|title deed|household items|group (guarantee|responsib)|repossess)/i,
  automatic_deductions: /\b(automatic(ally)?\s+deduct|auto-?debit|ACH|direct debit|debit(ed)?\s+(directly\s+)?from your|deduct(ed)?\s+(directly\s+)?from your (bank|account|mobile))/i,
  phone_data_access: /\b(contacts|phone ?book|your messages|sms|photos|access to your phone|call log)/i,
  rate_changes: /\b(variable|may change|subject to change|can (be )?(increase|raise|change)|fixed rate|rate is fixed)/i,
  renewal_rollover: /\b(roll ?over|renew|top[- ]?up|extend|extension)/i,
  currency: /\b(USD|US dollars?|dollars?|EUR|euros?|in (KES|shillings))\b/i,
  way_out: /\b(cooling[- ]off|cancel|complain|regulat|central bank|ombudsman)/i,
};

export function ruleBasedRead(text: string, localCurrency: string): Extraction {
  const ss = sentences(text);
  const find = (re: RegExp) => ss.find((s) => re.test(s)) ?? null;

  const currencyHit = text.match(/\b(KES|KSh|Ksh|Kshs|INR|Rs|MXN|USD)\b|\$/);
  const currency = currencyHit ? ({ KSh: 'KES', Ksh: 'KES', Kshs: 'KES', Rs: 'INR', $: 'USD' } as Record<string, string>)[currencyHit[0]] ?? currencyHit[0] : localCurrency;

  const borrowS = find(/\b(borrow|loan of|loan amount|advance amount|advance of|funding amount|principal|you (will )?(get|receive) (KES|KSh|Ksh|Rs|MXN|USD|\$)|get (KES|KSh|Ksh|Rs|MXN|USD|\$)|receive a loan)|\$\s?[\d,]+\s+(advance|loan)\b/i);
  const borrowed = borrowS ? toNum(borrowS.match(new RegExp(MONEY))?.[1]) : NaN;

  const rateS = find(/\d\s?%\s*(per|a|each|every|\/)\s*(day|week|month|year|annum)/i);
  const rateM = rateS?.match(/([\d.]+)\s?%\s*(?:per|a|each|every|\/)\s*(day|week|month|year|annum)/i);
  const methodS = find(/\b(flat|reducing balance|declining balance|on the (full|original|whole) (amount|loan))/i);
  const method = methodS ? (/reducing|declining/i.test(methodS) ? 'declining' : 'flat') : null;

  const fees: Extraction['fees'] = [];
  for (const s of ss) {
    const re = /\b(processing|origination|underwriting|closing|insurance|admin(?:istration)?|service|membership|registration|appraisal|facilitation|application|disbursement)\s+fee[^\d%]{0,30}(?:KES|KSh|Ksh|Rs\.?|MXN|USD|\$)?\s?([\d][\d,]*(?:\.\d+)?)\s?(%)?/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
      const pct = !!m[3];
      const timing = /\b(deduct|taken (out )?(of|from)|from the loan|before you receive|withheld)/i.test(s)
        ? 'deducted_upfront'
        : /\bsavings|deposit/i.test(s)
          ? 'required_savings'
          : /\bevery (payment|instal)/i.test(s)
            ? 'per_payment'
            : 'paid_upfront';
      fees.push({ name: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} fee`, amount: pct ? null : toNum(m[2]), percent: pct ? toNum(m[2]) : null, timing, quote: s });
    }
    // "A 3% origination fee is deducted": percent written before the fee name.
    const pre = s.match(/([\d.]+)\s?%\s+(processing|origination|underwriting|closing|service|admin(?:istration)?|application|disbursement)\s+fee/i);
    if (pre && !fees.some((f) => f.quote === s && /\d/.test(String(f.percent ?? f.amount)))) {
      const timing = /\b(deduct|taken (out )?(of|from)|from the (loan|advance)|before you receive|withheld)/i.test(s) ? 'deducted_upfront' : 'paid_upfront';
      fees.push({ name: `${pre[2][0].toUpperCase()}${pre[2].slice(1).toLowerCase()} fee`, amount: null, percent: toNum(pre[1]), timing, quote: s });
    }
    const sav = s.match(/\b(?:compulsory|required|mandatory)\s+savings?[^\d%]{0,30}(?:KES|KSh|Ksh)?\s?([\d][\d,]*)\s?(%)?/i);
    if (sav) fees.push({ name: 'Required savings', amount: sav[2] ? null : toNum(sav[1]), percent: sav[2] ? toNum(sav[1]) : null, timing: 'required_savings', quote: s });
  }

  const payS = find(/\b(pay|repay|instal+ments?|payments?|debits?)\b[^.]*\d[^.]*\b(per|a|each|every)\s+(business\s+)?(day|week|month)/i);
  const payM = payS?.match(new RegExp(String.raw`${MONEY}\s*(?:per|a|each|every)\s+(?:business\s+)?(day|week|month)`, 'i'));
  const countS = find(/\b(for|over|within)\s+\d+\s*(business\s+)?(days|weeks|months)/i);
  const countM = countS?.match(/\b(?:for|over|within)\s+(\d+)\s*(?:business\s+)?(days|weeks|months)/i);
  // "daily ACH debit of $230": frequency word before the payment
  const dailyS = !payM ? find(/\b(daily|weekly|monthly)\b[^.]*\b(debits?|payments?|instal+ments?|remittances?)\b[^.]*\d/i) : null;
  // The amount must carry a currency sign, so "24 monthly payments" is never read as a $24 payment.
  const dailyM = dailyS?.match(/\b(daily|weekly|monthly)\b[^.]*?(?:\$|USD|KES|KSh|Ksh|INR|Rs\.?|MXN)\s?([\d][\d,]*(?:\.\d+)?)/i);
  const freqFromWord = (w?: string): PaymentFrequency | null => (w ? ({ day: 'daily', week: 'weekly', month: 'monthly' } as Record<string, PaymentFrequency>)[w.toLowerCase().replace(/s$/, '')] ?? null : null);
  const frequency = freqFromWord(payM?.[2]) ?? (dailyM ? ({ daily: 'daily', weekly: 'weekly', monthly: 'monthly' } as Record<string, PaymentFrequency>)[dailyM[1].toLowerCase()] : null) ?? freqFromWord(countM?.[2]);
  let count = countM ? toNum(countM[1]) : NaN;
  // "for 3 months" with weekly payments -> about 13 payments
  if (countM && frequency && freqFromWord(countM[2]) !== frequency) {
    const unitPerYear = { daily: 365, weekly: 52, monthly: 12 }[freqFromWord(countM[2]) as 'daily' | 'weekly' | 'monthly'];
    count = Math.round((count / unitPerYear) * PAYMENTS_PER_YEAR[frequency]);
  }

  const quotes: Extraction['quotes'] = {};
  for (const item of Object.keys(KEYWORDS) as QuoteItem[]) quotes[item] = { quote: ss.find((x) => quoteFits(item, x)) ?? null };

  return {
    currency,
    amount_borrowed: { value: Number.isFinite(borrowed) ? borrowed : null, quote: borrowS },
    interest: {
      rate: rateM ? toNum(rateM[1]) : null,
      period: rateM ? ((rateM[2].toLowerCase() === 'annum' ? 'year' : rateM[2].toLowerCase()) as RatePeriod) : null,
      method,
      quote: rateS ?? methodS,
    },
    fees,
    payment: { amount: payM ? toNum(payM[1]) : dailyM ? toNum(dailyM[2]) : null, frequency, count: Number.isFinite(count) ? count : null, quote: payS ?? dailyS ?? countS },
    starts_immediately: /\b(first (payment|instal+ment) (is )?due (the )?(next day|tomorrow|immediately|same day)|starting tomorrow|from day one)\b/i.test(text) ? true : null,
    quotes,
  };
}

/** A quote must actually be about its checklist item ("renew early" is about renewal, not paying early). */
export function quoteFits(item: QuoteItem, quote: string): boolean {
  if (!KEYWORDS[item].test(quote)) return false;
  if (item === 'early_repayment' && /\b(renew|roll ?over|extend)/i.test(quote)) return false;
  return true;
}

/* ---------- verification ---------- */

const norm = (s: string) => s.toLowerCase().replace(/[\s"'“”‘’]+/g, ' ').trim();
/** A quote counts only if its words appear in the offer. */
export function quoteInText(quote: string | null | undefined, text: string): string | null {
  if (!quote || !quote.trim()) return null;
  return norm(text).includes(norm(quote)) ? quote.trim() : null;
}
/** A number counts only if its digits appear in its own verified quote. */
function numberBacked(value: number | null | undefined, quote: string | null): number | null {
  if (value === null || value === undefined || !quote) return null;
  const digits = quote.replace(/,/g, '');
  const asText = String(value);
  return digits.includes(asText) || digits.includes(asText.replace(/\.0+$/, '')) ? value : null;
}

/** Drop anything the offer does not actually say. */
export function verifyExtraction(x: Extraction, text: string): Extraction {
  const borrowQ = quoteInText(x.amount_borrowed?.quote, text);
  const rateQ = quoteInText(x.interest?.quote, text);
  const payQ = quoteInText(x.payment?.quote, text);
  const quotes: Extraction['quotes'] = {};
  for (const [k, v] of Object.entries(x.quotes ?? {})) {
    const q = quoteInText(v?.quote, text);
    quotes[k as QuoteItem] = { quote: q && KEYWORDS[k as QuoteItem] && quoteFits(k as QuoteItem, q) ? q : null };
  }
  return {
    currency: x.currency,
    amount_borrowed: { value: numberBacked(x.amount_borrowed?.value, borrowQ), quote: borrowQ },
    interest: {
      rate: numberBacked(x.interest?.rate, rateQ),
      period: rateQ ? (x.interest?.period ?? null) : null,
      method: rateQ || /flat|reducing|declining/i.test(text) ? (x.interest?.method ?? null) : null,
      quote: rateQ,
    },
    fees: x.fees
      .map((f) => {
        const q = quoteInText(f.quote, text);
        return { ...f, quote: q, amount: numberBacked(f.amount, q), percent: numberBacked(f.percent, q) };
      })
      .filter((f) => f.quote && (f.amount !== null || f.percent !== null)),
    payment: {
      amount: numberBacked(x.payment?.amount, payQ),
      frequency: payQ ? (x.payment?.frequency ?? null) : null,
      count: x.payment?.count ?? null,
      quote: payQ,
    },
    starts_immediately: x.starts_immediately,
    quotes,
  };
}

/* ---------- compute the card ---------- */

const ASK: Record<ChecklistItemCode, string> = {
  money_in_hand: 'How much money will I actually receive on the first day?',
  total_repaid: 'What is the total amount I will pay back, all together?',
  extra_cost: 'How much more than I receive will I pay in total?',
  yearly_rate: 'What is the interest rate for a whole year?',
  interest_method: 'Is the interest charged on the full amount the whole time, or only on what I still owe?',
  fees: 'What are all the fees, with their names and amounts?',
  payment_plan: 'How much is each payment, how often, and how many payments are there?',
  late_payment: 'What happens if I pay late, and how much is the penalty?',
  early_repayment: 'Can I pay early, and is there a charge for that?',
  collateral_risk: 'What do I put at risk, and what happens if I cannot pay?',
  automatic_deductions: 'Can you take money from my mobile money or bank account without asking me?',
  phone_data_access: 'Will you need access to my phone contacts, messages, or photos?',
  rate_changes: 'Can the interest rate or terms change after I sign?',
  renewal_rollover: 'If I extend the loan, what extra fees do I pay?',
  currency: 'Is the loan in my local money?',
  way_out: 'Can I cancel after signing, and who do I complain to?',
};

const fmtMoney = (n: number, c: string) => moneyFmt(n, c);
const FREQ_WORD: Record<PaymentFrequency, string> = { daily: 'every day', weekly: 'every week', biweekly: 'every two weeks', monthly: 'every month', once: 'once' };

export function buildCard(x: Extraction, input: FinePrintInput, now: Date): FinePrintOutput {
  const cur = (x.currency || input.local_currency || '').toUpperCase();
  const principal = x.amount_borrowed?.value ?? null;
  const fees: Fee[] = x.fees.map((f) => ({ name: f.name, amount: f.amount, percent: f.percent, timing: f.timing }));
  const feeAmt = (f: Fee) => f.amount ?? (principal !== null && f.percent !== null ? (principal * f.percent) / 100 : 0);
  const deducted = fees.filter((f) => f.timing === 'deducted_upfront').reduce((s, f) => s + feeAmt(f), 0);
  const paidUpfront = fees.filter((f) => f.timing === 'paid_upfront').reduce((s, f) => s + feeAmt(f), 0);
  const savings = fees.filter((f) => f.timing === 'required_savings').reduce((s, f) => s + feeAmt(f), 0);

  const moneyInHand = principal !== null ? principal - deducted : null;
  let payment = x.payment?.amount ?? null;
  let count = x.payment?.count ?? null;
  const freq = x.payment?.frequency ?? null;
  const rate = x.interest?.rate != null && x.interest?.period ? { rate: x.interest.rate, period: x.interest.period, method: x.interest.method ?? 'flat' } : null;

  // If the payment is not stated but the rate and term are, compute it in code.
  let computedFromRate = false;
  if (payment === null && principal !== null && rate && freq && count) {
    const a = analyzeLoan({ principal, rate, term: { payment_count: count, frequency: freq, grace_payments: 0 }, fees });
    payment = a.payment_amount;
    computedFromRate = true;
  }
  const factorQuote = input.text.split(/\n|(?<=[.!?])\s+/).find((x) => /factor rate/i.test(x)) ?? null;
  const factor = Number((input.text.match(/factor rate (?:of )?(\d+(?:\.\d+)?)/i) ?? [])[1]);
  const factorTotal = principal !== null && factor > 1 && factor < 3 ? principal * factor : null;
  // A cash advance often states the payment and the factor rate but not the number of payments:
  // that number is plain arithmetic from stated facts (total / payment), not a guess.
  let countDerived = false;
  if (!count && payment && factorTotal) { count = Math.round(factorTotal / payment); countDerived = true; }
  const totalRepaid = factorTotal ?? (payment !== null && count ? payment * count : null);
  const extraCost = totalRepaid !== null && moneyInHand !== null ? totalRepaid + paidUpfront - moneyInHand : null;
  let yearly: number | null = null;
  if (moneyInHand !== null && payment !== null && count && freq) {
    const cf = [moneyInHand - paidUpfront - savings, ...Array.from({ length: count }, (_, i) => -payment! + (i === count! - 1 ? savings : 0))];
    yearly = Math.round((Math.pow(1 + irr(cf), PAYMENTS_PER_YEAR[freq]) - 1) * 1000) / 10;
  }

  const q = (k: QuoteItem) => x.quotes?.[k]?.quote ?? null;
  const line = (item: ChecklistItemCode, fact: string | null, value: number | string | null, quote: string | null, trap: TrapFlagCode | null = null): ClearTermsLine =>
    fact === null
      ? { checklist_item: item, plain_fact: 'Not stated', value: null, source_quote: null, status: 'not_stated', trap_flag: null }
      : { checklist_item: item, plain_fact: fact, value, source_quote: quote, status: 'stated', trap_flag: trap };

  const deductedFees = fees.filter((f) => f.timing === 'deducted_upfront');
  const lines: ClearTermsLine[] = [
    line(
      'money_in_hand',
      moneyInHand === null ? null : deducted > 0 ? `You get ${fmtMoney(moneyInHand, cur)} in your hand, not ${fmtMoney(principal!, cur)}. ${fmtMoney(deducted, cur)} is taken first.` : `You get ${fmtMoney(moneyInHand, cur)}.`,
      moneyInHand,
      x.amount_borrowed?.quote ?? null,
      deducted > 0 ? 'fees_deducted_upfront' : null,
    ),
    line('total_repaid', totalRepaid === null ? null : `You pay back ${fmtMoney(totalRepaid, cur)} in total.`, totalRepaid, x.payment?.quote ?? null),
    line('extra_cost', extraCost === null ? null : `Borrowing costs you ${fmtMoney(extraCost, cur)} more than you receive.`, extraCost, x.payment?.quote ?? null),
    line(
      'yearly_rate',
      yearly === null ? (rate ? `${rate.rate}% per ${rate.period}. The yearly cost could not be worked out from the offer.` : null) : `About ${yearly}% per year, counting fees and how often you pay.`,
      yearly,
      x.interest?.quote ?? factorQuote ?? x.payment?.quote ?? null,
      (rate && rate.period !== 'year') || /factor rate/i.test(input.text) ? 'rate_without_yearly' : null,
    ),
    factorTotal !== null && !x.interest?.method ? line('interest_method', `Factor rate ${factor}: a fixed charge of ${Math.round((factor - 1) * 100)}% of the advance (${fmtMoney(factorTotal - principal!, cur)}), owed in full even if you repay early. It is not an interest rate.`, 'factor', factorQuote, 'flat_rate_presented_as_normal') :
    line(
      'interest_method',
      x.interest?.method ? (x.interest.method === 'flat' ? 'Flat: interest is charged on the full starting amount for the whole loan, even after you pay some back.' : 'Interest is charged only on what you still owe.') : null,
      x.interest?.method ?? null,
      x.interest?.quote ?? null,
      x.interest?.method === 'flat' ? 'flat_rate_presented_as_normal' : null,
    ),
    line(
      'fees',
      fees.length ? fees.map((f) => `${f.name}: ${f.amount !== null ? fmtMoney(f.amount, cur) : `${f.percent}%`}${f.timing === 'deducted_upfront' ? ' (taken before you get the money)' : f.timing === 'required_savings' ? ' (held as required savings)' : ''}`).join('; ') : null,
      fees.length ? fees.reduce((s, f) => s + feeAmt(f), 0) : null,
      x.fees[0]?.quote ?? null,
      savings > 0 ? 'required_savings_or_insurance' : fees.some((f) => /insurance/i.test(f.name)) ? 'required_savings_or_insurance' : deductedFees.length ? 'fees_deducted_upfront' : null,
    ),
    line(
      'payment_plan',
      payment !== null && freq ? `${fmtMoney(payment, cur)} ${FREQ_WORD[freq]}${count ? `, ${countDerived ? 'about ' : ''}${count} payments` : ''}${computedFromRate ? ' (worked out from the rate)' : countDerived ? ' (worked out: total to repay divided by each payment)' : ''}.` : null,
      payment,
      x.payment?.quote ?? null,
      x.starts_immediately ? 'payments_start_immediately' : null,
    ),
    line('late_payment', q('late_payment'), null, q('late_payment'), q('late_payment') && /per (day|week)|daily|each day|compound/i.test(q('late_payment')!) && !/maximum|capped|up to/i.test(q('late_payment')!) ? 'unlimited_penalties' : null),
    line('early_repayment', q('early_repayment'), null, q('early_repayment')),
    line('collateral_risk', q('collateral_risk'), null, q('collateral_risk'), q('collateral_risk') && /logbook|title deed|household|land|confession of judgment|personal guarantee|lien/i.test(q('collateral_risk')!) ? 'excessive_collateral' : null),
    line('automatic_deductions', q('automatic_deductions'), null, q('automatic_deductions')),
    line('phone_data_access', q('phone_data_access'), null, q('phone_data_access'), q('phone_data_access') ? 'contacts_access' : null),
    line('rate_changes', q('rate_changes'), null, q('rate_changes')),
    line('renewal_rollover', q('renewal_rollover'), null, q('renewal_rollover'), q('renewal_rollover') && /fee|charge/i.test(q('renewal_rollover')!) ? 'auto_rollover_fees' : null),
    line('currency', q('currency') ?? (x.currency ? `The offer is in ${cur}.` : null), cur || null, q('currency'), null),
    line('way_out', q('way_out'), null, q('way_out')),
  ];

  // Important lines that are missing are themselves a warning.
  const important: ChecklistItemCode[] = ['money_in_hand', 'total_repaid', 'yearly_rate', 'payment_plan', 'late_payment', 'collateral_risk'];
  for (const l of lines) if (l.status === 'not_stated' && important.includes(l.checklist_item)) l.trap_flag = 'important_not_stated';
  // Foreign currency risk.
  const currencyLine = lines.find((l) => l.checklist_item === 'currency')!;
  if (cur && input.local_currency && cur !== input.local_currency.toUpperCase()) {
    currencyLine.plain_fact = `The loan is in ${cur}, not ${input.local_currency}. If your money loses value, each payment costs you more.`;
  }

  const questions = lines.filter((l) => l.status === 'not_stated' || l.trap_flag).map((l) => ASK[l.checklist_item]);

  let share: number | null = null;
  if (input.monthly_sales_local && payment !== null && freq) share = Math.round((weeklyEquivalent(payment, freq) / ((input.monthly_sales_local * 12) / 52)) * 1000) / 10;

  return {
    id: randomUUID(),
    program_id: null,
    uploaded_offer: input.text,
    lines: CHECKLIST_ITEM_CODES.map((code) => lines.find((l) => l.checklist_item === code)!),
    money_in_hand: moneyInHand,
    total_repaid: totalRepaid === null ? null : Math.round(totalRepaid),
    extra_cost: extraCost === null ? null : Math.round(extraCost),
    yearly_rate: yearly,
    questions_to_ask: Array.from(new Set(questions)),
    created_at: now.toISOString(),
    computed: { payment_amount: payment === null ? null : Math.round(payment), payment_count: count, payment_frequency: freq, share_of_weekly_sales: share },
  };
}

export const finePrintAgent: AgentModule<FinePrintInput, FinePrintOutput> = {
  name: 'terms',
  systemPrompt: finePrintPrompt,
  async run(input, ctx) {
    let extraction: Extraction;
    if (ctx.mock) {
      await ctx.delay(700);
      extraction = ruleBasedRead(input.text, input.local_currency);
    } else {
      extraction = await chatJson(
        ctx,
        [
          { role: 'system', content: finePrintPrompt.replaceAll('{CURRENCY}', input.local_currency) },
          { role: 'user', content: `Offer text:\n"""\n${input.text}\n"""` },
        ],
        extractionSchema,
      );
      // Fill gaps the model missed with the rule-based reader (still verified below).
      const backup = ruleBasedRead(input.text, input.local_currency);
      extraction.amount_borrowed = extraction.amount_borrowed?.value != null ? extraction.amount_borrowed : backup.amount_borrowed;
      extraction.payment = extraction.payment?.amount != null ? { ...extraction.payment, frequency: extraction.payment.frequency ?? backup.payment?.frequency ?? null } : { ...backup.payment, ...stripNulls(extraction.payment ?? {}) };
      if (!extraction.fees.length) extraction.fees = backup.fees;
      for (const k of Object.keys(backup.quotes ?? {}) as QuoteItem[]) if (!extraction.quotes?.[k]?.quote) (extraction.quotes ??= {})[k] = backup.quotes![k];
    }
    return buildCard(verifyExtraction(extraction, input.text), input, ctx.now());
  },
  summarizeInput: (i) => `Offer text, ${i.text.length} characters`,
  summarizeOutput: (o) =>
    `${o.lines.filter((l) => l.status === 'stated').length} of 16 terms stated; ${o.lines.filter((l) => l.trap_flag).length} flags; yearly rate ${o.yearly_rate ?? 'unknown'}%`,
};

function stripNulls<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as Partial<T>;
}
