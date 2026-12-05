/**
 * Test set for the agent system (AGENTS.md build_plan: "Keep a test set of
 * real conversations and eligibility cases ... Run it against any model
 * before switching to it"). Run with: npm run agents -- eval
 *
 * Each case says what must be true of the result. Cases marked liveOnly
 * need a real model (the mock reader cannot do them).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FinePrintOutput, ProfileAgentOutput, ScamCheckOutput } from '../agents/types';
import type { OwnerMatchResult } from '../orchestrator';
import * as store from '../lib/store';

const samples = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/samples');
export const sample = (name: string) => fs.readFileSync(path.join(samples, name), 'utf8');

export type Check<T> = { name: string; test: (r: T) => boolean };

export interface FinePrintCase { kind: 'fineprint'; id: string; file: string; currency: string; sales?: number; checks: Check<FinePrintOutput>[]; liveOnly?: boolean }
export interface ScamCase { kind: 'scam'; id: string; file: string; checks: Check<ScamCheckOutput>[]; liveOnly?: boolean }
export interface MatchCase { kind: 'match'; id: string; owner_id: string; checks: Check<OwnerMatchResult>[]; liveOnly?: boolean }
export interface ProfileCase { kind: 'profile'; id: string; messages: { role: 'user' | 'assistant'; text: string }[]; checks: Check<ProfileAgentOutput>[]; liveOnly?: boolean }
export type EvalCase = FinePrintCase | ScamCase | MatchCase | ProfileCase;

const line = (r: FinePrintOutput, item: string) => r.lines.find((l) => l.checklist_item === item)!;
const flags = (r: FinePrintOutput) => r.lines.map((l) => l.trap_flag).filter(Boolean);

export const CASES: EvalCase[] = [
  {
    kind: 'fineprint',
    id: 'fineprint-merchant-cash-advance',
    file: 'offer-predatory.txt',
    currency: 'USD',
    sales: 9000,
    checks: [
      { name: 'money in hand is $19,400 after the 3% fee taken upfront', test: (r) => r.money_in_hand === 19400 },
      { name: 'total repaid is $27,600 (factor rate 1.38)', test: (r) => r.total_repaid === 27600 },
      { name: 'real yearly cost is over 100%', test: (r) => (r.yearly_rate ?? 0) > 100 },
      { name: 'flags fee taken before the money arrives', test: (r) => flags(r).includes('fees_deducted_upfront') },
      { name: 'flags factor rate hiding the yearly cost', test: (r) => flags(r).includes('rate_without_yearly') },
      { name: 'flags personal guarantee / confession of judgment', test: (r) => flags(r).includes('excessive_collateral') },
      { name: 'flags renewal with new fees', test: (r) => flags(r).includes('auto_rollover_fees') },
      { name: 'flags daily penalties with no limit', test: (r) => flags(r).includes('unlimited_penalties') },
      { name: 'automatic ACH debits are stated', test: (r) => line(r, 'automatic_deductions').status === 'stated' },
      { name: 'every stated line quotes words that are in the offer', test: (r) => r.lines.every((l) => l.status === 'not_stated' || !l.source_quote || sample('offer-predatory.txt').replace(/\s+/g, ' ').toLowerCase().includes(l.source_quote.replace(/\s+/g, ' ').toLowerCase())) },
    ],
  },
  {
    kind: 'fineprint',
    id: 'fineprint-app-sample-offer',
    file: 'offer-mca-short.txt',
    currency: 'USD',
    sales: 28000,
    checks: [
      { name: 'money in hand is $19,400 (3% fee deducted)', test: (r) => r.money_in_hand === 19400 },
      { name: 'total repaid is $27,600 (advance x factor rate 1.38)', test: (r) => r.total_repaid === 27600 },
      { name: 'about 120 daily payments of $230 (worked out, not guessed)', test: (r) => r.computed.payment_count === 120 && r.computed.payment_amount === 230 },
      { name: 'real yearly cost is computed from the daily schedule (over 100%)', test: (r) => (r.yearly_rate ?? 0) > 100 },
      { name: 'factor rate explained under "how interest is counted"', test: (r) => line(r, 'interest_method').status === 'stated' && /factor rate/i.test(line(r, 'interest_method').plain_fact) },
      { name: 'flags factor rate hiding the yearly cost', test: (r) => flags(r).includes('rate_without_yearly') },
      { name: 'renewal fee filed under renewal, not under paying early', test: (r) => line(r, 'renewal_rollover').status === 'stated' && !/renew/i.test(line(r, 'early_repayment').source_quote ?? '') },
      { name: 'flags personal guarantee / confession of judgment', test: (r) => flags(r).includes('excessive_collateral') },
    ],
  },
  {
    kind: 'fineprint',
    id: 'fineprint-fair-cdfi-loan',
    file: 'offer-fair.txt',
    currency: 'USD',
    checks: [
      { name: 'money in hand is the full $20,000 (fee paid separately)', test: (r) => r.money_in_hand === 20000 },
      { name: 'monthly payment worked out in code (about $914)', test: (r) => Math.abs((r.computed.payment_amount ?? 0) - 914) <= 3 },
      { name: 'real yearly cost between 9% and 12% (fee included)', test: (r) => (r.yearly_rate ?? 0) >= 9 && (r.yearly_rate ?? 0) <= 12 },
      { name: 'interest method is declining (reducing balance)', test: (r) => line(r, 'interest_method').value === 'declining' },
      { name: 'way out (complaints, regulator) is stated', test: (r) => line(r, 'way_out').status === 'stated' },
      { name: 'late fee has a cap, so no unlimited-penalty flag', test: (r) => !flags(r).includes('unlimited_penalties') },
      { name: 'no collateral flag', test: (r) => !flags(r).includes('excessive_collateral') },
    ],
  },
  {
    kind: 'fineprint',
    id: 'fineprint-vague-ad',
    file: 'offer-vague.txt',
    currency: 'USD',
    checks: [
      { name: 'no yearly rate is invented', test: (r) => r.yearly_rate === null },
      { name: 'payment plan is "Not stated"', test: (r) => line(r, 'payment_plan').status === 'not_stated' },
      { name: 'total repaid is "Not stated"', test: (r) => line(r, 'total_repaid').status === 'not_stated' },
      { name: 'at least 5 questions to ask before signing', test: (r) => r.questions_to_ask.length >= 5 },
    ],
  },
  {
    kind: 'scam',
    id: 'scam-sba-grant-gift-card-fee',
    file: 'msg-scam-fee.txt',
    checks: [
      { name: 'rated suspicious', test: (r) => r.rating === 'suspicious' },
      { name: 'reason: upfront fee requested', test: (r) => r.reasons.some((x) => x.code === 'upfront_fee_requested') },
      { name: 'explanation tells the owner not to pay', test: (r) => /scam|do not (send|pay)|don't (send|pay)/i.test(r.explanation) },
      { name: 'names no real organization or website', test: (r) => !/\b(SBA|Small Business Administration|IRS|FTC|[a-z0-9-]+\.gov)\b/i.test(r.explanation + ' ' + r.reasons.map((x) => x.detail).join(' ')) },
    ],
  },
  {
    kind: 'scam',
    id: 'scam-banking-password',
    file: 'msg-scam-pin.txt',
    checks: [
      { name: 'rated suspicious', test: (r) => r.rating === 'suspicious' },
      { name: 'reason: password or login requested', test: (r) => r.reasons.some((x) => x.code === 'bank_login_requested') },
    ],
  },
  {
    kind: 'scam',
    id: 'scam-ordinary-workshop-notice',
    file: 'msg-ok.txt',
    checks: [
      { name: 'not rated suspicious', test: (r) => r.rating !== 'suspicious' },
      { name: 'never rated verified from text alone', test: (r) => r.rating !== 'verified' },
    ],
  },
  {
    kind: 'match',
    id: 'match-grace-lending-circle',
    owner_id: 'o3',
    checks: [
      { name: 'finds a program that needs a lending circle / savings group', test: (r) => r.matches.some((m) => store.program(m.program_id)?.eligibility_rules.some((x) => x.check.kind === 'member_of' && x.check.group_type === 'savings_group')) },
      { name: 'never shows a program that is not open and verified', test: (r) => r.matches.every((m) => { const p = store.program(m.program_id); return !!p && p.status === 'open' && p.trust_rating === 'verified'; }) },
      { name: 'grants and prizes are ranked before loans', test: (r) => { const kinds = r.matches.map((m) => (store.program(m.program_id)?.interest_rate ? 1 : 0)); return kinds.every((k, i) => i === 0 || kinds[i - 1] <= k); } },
      { name: 'every reason links to rule text', test: (r) => r.matches.every((m) => m.rule_references.length > 0 && m.rule_references.every((x) => !!x.rule_text && !!x.source_link)) },
      { name: 'terms computed for matched loans only', test: (r) => r.terms.every((t) => r.matches.some((m) => m.program_id === t.program_id)) },
      { name: 'a loan with no stated rate gets "not stated", never an estimate', test: (r) => r.terms.every((t) => { const p = store.program(t.program_id ?? ''); return p?.interest_rate ? t.apr !== null : t.apr === null && t.total_repaid_local === null && t.payment_amount === null; }) },
      { name: 'loans with an unknown cost rank after loans with a known cost', test: (r) => { const loans = r.matches.map((m) => store.program(m.program_id)!).filter((p) => p.type === 'microloan' || p.type === 'crowdfunded_loan'); const firstUnknown = loans.findIndex((p) => !p.interest_rate); return firstUnknown === -1 || loans.slice(firstUnknown).every((p) => !p.interest_rate); } },
    ],
  },
  {
    kind: 'match',
    id: 'match-kevin-no-women-only',
    owner_id: 'o2',
    checks: [
      { name: 'finds at least one program', test: (r) => r.matches.length > 0 },
      { name: 'women-only programs are never "qualifies" without that answer', test: (r) => !r.matches.some((m) => m.status === 'qualifies' && store.program(m.program_id)?.eligibility_rules.some((x) => x.check.kind === 'gender_is')) },
    ],
  },
  {
    kind: 'profile',
    id: 'profile-many-facts-at-once',
    liveOnly: true,
    messages: [
      { role: 'assistant', text: 'Hello, I am your agent. Which country is your business in?' },
      { role: 'user', text: 'I run a taco truck in the Mission District in San Francisco. I have done it for 4 years and I need about $25,000 for a kitchen fridge.' },
    ],
    checks: [
      { name: 'country US', test: (r) => r.profile.country === 'US' },
      { name: 'business type food_truck', test: (r) => r.profile.business_type === 'food_truck' },
      { name: 'years operating 4', test: (r) => r.profile.years_operating === 4 },
      { name: 'amount needed 25000', test: (r) => r.profile.amount_needed === 25000 },
      { name: 'currency USD', test: (r) => r.profile.local_currency === 'USD' },
      { name: 'asks one short question next', test: (r) => (r.reply.match(/\?/g) ?? []).length <= 2 && r.reply.length < 300 },
    ],
  },
  {
    kind: 'profile',
    id: 'profile-dont-know',
    liveOnly: true,
    messages: [
      { role: 'assistant', text: 'Is your business formally registered? You can continue either way.' },
      { role: 'user', text: "I'm not sure, I don't know." },
    ],
    checks: [
      { name: 'marks is_registered uncertain instead of guessing', test: (r) => (r.profile.uncertain_fields ?? []).includes('is_registered' as never) && r.profile.is_registered === undefined },
    ],
  },
];
