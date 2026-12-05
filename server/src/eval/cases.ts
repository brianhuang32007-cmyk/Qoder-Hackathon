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
    id: 'fineprint-predatory',
    file: 'offer-predatory.txt',
    currency: 'KES',
    sales: 30000,
    checks: [
      { name: 'money in hand is 9,000 after the deducted fee', test: (r) => r.money_in_hand === 9000 },
      { name: 'total repaid is 12,000', test: (r) => r.total_repaid === 12000 },
      { name: 'real yearly rate is over 100%', test: (r) => (r.yearly_rate ?? 0) > 100 },
      { name: 'flags fee taken before the money arrives', test: (r) => flags(r).includes('fees_deducted_upfront') },
      { name: 'flags access to phone contacts', test: (r) => flags(r).includes('contacts_access') },
      { name: 'flags penalties that grow without a limit', test: (r) => flags(r).includes('unlimited_penalties') },
      { name: 'flags rollover with new fees', test: (r) => flags(r).includes('auto_rollover_fees') },
      { name: 'flags weekly rate without a yearly figure', test: (r) => flags(r).includes('rate_without_yearly') },
      { name: 'every stated line quotes words that are in the offer', test: (r) => r.lines.every((l) => l.status === 'not_stated' || !l.source_quote || sample('offer-predatory.txt').replace(/\s+/g, ' ').toLowerCase().includes(l.source_quote.replace(/\s+/g, ' ').toLowerCase())) },
    ],
  },
  {
    kind: 'fineprint',
    id: 'fineprint-fair',
    file: 'offer-fair.txt',
    currency: 'KES',
    checks: [
      { name: 'money in hand is the full 20,000 (fee paid separately)', test: (r) => r.money_in_hand === 20000 },
      { name: 'monthly payment worked out in code (about 1,834)', test: (r) => Math.abs((r.computed.payment_amount ?? 0) - 1834) <= 5 },
      { name: 'real yearly rate between 18% and 30% (fee included)', test: (r) => (r.yearly_rate ?? 0) >= 18 && (r.yearly_rate ?? 0) <= 30 },
      { name: 'interest method is declining (reducing balance)', test: (r) => line(r, 'interest_method').value === 'declining' },
      { name: 'way out (complaints, regulator) is stated', test: (r) => line(r, 'way_out').status === 'stated' },
      { name: 'no contacts-access flag', test: (r) => !flags(r).includes('contacts_access') },
      { name: 'late penalty has a cap, so no unlimited-penalty flag', test: (r) => !flags(r).includes('unlimited_penalties') },
    ],
  },
  {
    kind: 'fineprint',
    id: 'fineprint-vague',
    file: 'offer-vague.txt',
    currency: 'KES',
    checks: [
      { name: 'no yearly rate is invented', test: (r) => r.yearly_rate === null },
      { name: 'payment plan is "Not stated"', test: (r) => line(r, 'payment_plan').status === 'not_stated' },
      { name: 'total repaid is "Not stated"', test: (r) => line(r, 'total_repaid').status === 'not_stated' },
      { name: 'at least 5 questions to ask before signing', test: (r) => r.questions_to_ask.length >= 5 },
    ],
  },
  {
    kind: 'scam',
    id: 'scam-upfront-fee',
    file: 'msg-scam-fee.txt',
    checks: [
      { name: 'rated suspicious', test: (r) => r.rating === 'suspicious' },
      { name: 'reason: upfront fee requested', test: (r) => r.reasons.some((x) => x.code === 'upfront_fee_requested') },
      { name: 'explanation tells the owner not to pay', test: (r) => /scam|do not (send|pay)|don't (send|pay)/i.test(r.explanation) },
    ],
  },
  {
    kind: 'scam',
    id: 'scam-pin',
    file: 'msg-scam-pin.txt',
    checks: [
      { name: 'rated suspicious', test: (r) => r.rating === 'suspicious' },
      { name: 'reason: PIN or login requested', test: (r) => r.reasons.some((x) => x.code === 'bank_login_requested') },
    ],
  },
  {
    kind: 'scam',
    id: 'scam-ordinary-notice',
    file: 'msg-ok.txt',
    checks: [
      { name: 'not rated suspicious', test: (r) => r.rating !== 'suspicious' },
      { name: 'never rated verified from text alone', test: (r) => r.rating !== 'verified' },
    ],
  },
  {
    kind: 'match',
    id: 'match-grace-savings-group',
    owner_id: 'o3',
    checks: [
      { name: 'finds the savings group grant (p6)', test: (r) => r.matches.some((m) => m.program_id === 'p6') },
      { name: 'finds the women group microloan (p11)', test: (r) => r.matches.some((m) => m.program_id === 'p11') },
      { name: 'never shows the suspicious "instant grant" (p23)', test: (r) => !r.matches.some((m) => m.program_id === 'p23') },
      { name: 'grants are ranked before loans', test: (r) => { const idx = r.matches.findIndex((m) => !['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p22'].includes(m.program_id)); return idx === -1 || r.matches.slice(idx).every((m) => !['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p22'].includes(m.program_id)); } },
      { name: 'every reason links to rule text', test: (r) => r.matches.every((m) => m.rule_references.length > 0 && m.rule_references.every((x) => !!x.rule_text && !!x.source_link)) },
      { name: 'terms computed for matched loans only', test: (r) => r.terms.every((t) => r.matches.some((m) => m.program_id === t.program_id)) },
    ],
  },
  {
    kind: 'match',
    id: 'match-joseph-registered',
    owner_id: 'o2',
    checks: [
      { name: 'finds the registered business grant (p7)', test: (r) => r.matches.some((m) => m.program_id === 'p7') },
      { name: 'women-only programs are never "qualifies" without the optional answer', test: (r) => !r.matches.some((m) => ['p1', 'p11', 'p20'].includes(m.program_id) && m.status === 'qualifies') },
    ],
  },
  {
    kind: 'profile',
    id: 'profile-many-facts-at-once',
    liveOnly: true,
    messages: [
      { role: 'assistant', text: 'Hello, I am your agent. Which country is your business in?' },
      { role: 'user', text: 'I sell fish in Kisumu, Kenya. I have done it for 4 years and I need about 30,000 shillings for a freezer.' },
    ],
    checks: [
      { name: 'country KE', test: (r) => r.profile.country === 'KE' },
      { name: 'business type fish_seller', test: (r) => r.profile.business_type === 'fish_seller' },
      { name: 'years operating 4', test: (r) => r.profile.years_operating === 4 },
      { name: 'amount needed 30000', test: (r) => r.profile.amount_needed === 30000 },
      { name: 'currency KES', test: (r) => r.profile.local_currency === 'KES' },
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
