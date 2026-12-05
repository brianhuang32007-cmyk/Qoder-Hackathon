/**
 * Profile Agent ("Listener"): interviews the owner one question at a time
 * and builds the business profile. The model only talks and extracts facts;
 * code validates every field and decides when the profile is complete.
 */
import { z } from 'zod';
import { chatJson } from '../../lib/json';
import { memoryBlock } from '../../lib/memory';
import type { DraftOwnerProfile } from '../../types';
import type { AgentModule, ProfileAgentInput, ProfileAgentOutput } from '../types';
import { systemPrompt } from './prompt';

/** Facts needed before the owner can confirm (each answered or marked uncertain). */
export const REQUIRED_FIELDS = [
  'country',
  'region',
  'town',
  'business_type',
  'years_operating',
  'is_registered',
  'monthly_sales_local',
  'worker_count',
  'amount_needed',
  'purpose',
  'has_bank_account',
  'has_mobile_money',
] as const;
type Field = (typeof REQUIRED_FIELDS)[number];

const BUSINESS_TYPES = ['vegetable_seller', 'fruit_seller', 'fish_seller', 'food_stall', 'small_shop', 'tailor', 'hair_salon', 'repair_shop', 'farm', 'other'] as const;
const CURRENCY_BY_COUNTRY: Record<string, string> = { KE: 'KES', IN: 'INR', MX: 'MXN', UG: 'UGX', TZ: 'TZS', NG: 'NGN', GH: 'GHS' };

const num = z.preprocess((v) => (typeof v === 'string' ? Number(v.replace(/[^\d.]/g, '')) : v), z.number().nonnegative());
const bool = z.preprocess((v) => (v === 'yes' ? true : v === 'no' ? false : v), z.boolean());

/** Every field the model may set, validated. Unknown keys are dropped. */
const updatesSchema = z
  .object({
    country: z.string().trim().length(2).transform((s) => s.toUpperCase()),
    region: z.string().trim().min(1),
    town: z.string().trim().min(1),
    business_type: z.enum(BUSINESS_TYPES),
    years_operating: num,
    is_registered: bool,
    monthly_sales_local: num,
    local_currency: z.string().trim().length(3).transform((s) => s.toUpperCase()),
    worker_count: num,
    amount_needed: num,
    purpose: z.string().trim().min(1),
    has_bank_account: bool,
    has_mobile_money: bool,
    memberships: z.array(
      z.object({
        group_type: z.enum(['cooperative', 'savings_group', 'association', 'other']),
        name: z.string().default(''),
        borrows_through_it: z.boolean().nullable().default(null),
      }),
    ),
    goals: z.string().trim(),
    optional_traits: z.object({
      gender: z.enum(['woman', 'man', 'other', 'prefer_not_to_say']).optional(),
      age_group: z.enum(['under_25', '25_to_35', '36_to_55', 'over_55', 'prefer_not_to_say']).optional(),
    }),
  })
  .partial();

const replySchema = z.object({
  reply: z.string().min(1),
  updates: z.record(z.string(), z.unknown()).default({}),
  uncertain: z.array(z.string()).default([]),
});

/** Keep only the update fields that pass validation, one by one, so one bad field does not lose the rest. */
export function cleanUpdates(raw: Record<string, unknown>): DraftOwnerProfile {
  const clean: Record<string, unknown> = {};
  const shape = updatesSchema.shape as Record<string, z.ZodType>;
  for (const [key, value] of Object.entries(raw)) {
    const field = shape[key];
    if (!field) continue;
    const r = field.safeParse(value);
    if (r.success && r.data !== undefined) clean[key] = r.data;
  }
  return clean as DraftOwnerProfile;
}

export function missingFields(p: DraftOwnerProfile): Field[] {
  const unsure = (p.uncertain_fields ?? []) as string[];
  return REQUIRED_FIELDS.filter((f) => {
    const v = (p as Record<string, unknown>)[f];
    return (v === undefined || v === null || v === '') && !unsure.includes(f);
  });
}

export function mergeProfile(p: DraftOwnerProfile, updates: DraftOwnerProfile, uncertain: string[]): DraftOwnerProfile {
  const merged: DraftOwnerProfile = { ...p, ...updates };
  if (updates.optional_traits) merged.optional_traits = { ...(p.optional_traits ?? {}), ...updates.optional_traits };
  if (merged.country && !merged.local_currency && CURRENCY_BY_COUNTRY[merged.country]) merged.local_currency = CURRENCY_BY_COUNTRY[merged.country];
  const answered = Object.keys(updates);
  const validUnsure = uncertain.filter((f) => (REQUIRED_FIELDS as readonly string[]).includes(f) || f === 'memberships' || f === 'optional_traits');
  merged.uncertain_fields = Array.from(new Set([...(p.uncertain_fields ?? []).filter((f) => !answered.includes(f)), ...validUnsure])) as never;
  merged.updated_at = new Date().toISOString();
  return merged;
}

/* ---------- mock mode: a scripted interview with simple answer parsing ---------- */

const QUESTIONS: Record<Field, string> = {
  country: 'Hello, I am your agent. I will ask a few short questions so I can find money you qualify for. Which country is your business in?',
  region: 'Which region or county?',
  town: 'Which town or village?',
  business_type: 'What kind of business do you run? For example: vegetables, fish, food stall, shop, tailoring, salon, repairs, or farming.',
  years_operating: 'How many years has your business been running? A rough answer is fine.',
  is_registered: 'Is your business formally registered? You can continue either way.',
  monthly_sales_local: 'About how much do you sell in a month?',
  worker_count: 'How many people work with you, not counting you?',
  amount_needed: 'How much money do you need?',
  purpose: 'What is the money for?',
  has_bank_account: 'Do you have a bank account?',
  has_mobile_money: 'Do you use mobile money?',
};

const DONT_KNOW = /\b(don'?t know|not sure|no idea|sijui|unsure)\b/i;

function parseAnswer(field: Field, text: string): Record<string, unknown> | null {
  const t = text.trim();
  const lower = t.toLowerCase();
  const number = Number((t.match(/\d[\d,.]*/)?.[0] ?? '').replace(/,/g, ''));
  const yes = /\b(yes|yeah|yep|ndiyo|i do|i have|registered)\b/i.test(t) && !/\b(no|not)\b/i.test(t);
  const no = /\b(no|nope|hapana|not|don'?t have)\b/i.test(t);
  switch (field) {
    case 'country': {
      const map: Record<string, string> = { kenya: 'KE', india: 'IN', mexico: 'MX', uganda: 'UG', tanzania: 'TZ', nigeria: 'NG', ghana: 'GH' };
      const hit = Object.keys(map).find((k) => lower.includes(k));
      return hit ? { country: map[hit] } : t.length === 2 ? { country: t.toUpperCase() } : null;
    }
    case 'region':
    case 'town':
    case 'purpose':
      return t ? { [field]: t } : null;
    case 'business_type': {
      const rules: [RegExp, string][] = [
        [/vegetable/i, 'vegetable_seller'], [/fruit/i, 'fruit_seller'], [/fish/i, 'fish_seller'], [/food|kiosk|cook|restaurant/i, 'food_stall'],
        [/shop|retail|duka/i, 'small_shop'], [/tailor|sew/i, 'tailor'], [/salon|hair|barber/i, 'hair_salon'], [/repair|mechanic/i, 'repair_shop'], [/farm/i, 'farm'],
      ];
      return { business_type: rules.find(([re]) => re.test(t))?.[1] ?? 'other' };
    }
    case 'years_operating':
      if (/less than (a|one) year|months?/i.test(t) && !number) return { years_operating: 0.5 };
      return Number.isFinite(number) && number > 0 ? { years_operating: number } : null;
    case 'monthly_sales_local':
    case 'worker_count':
    case 'amount_needed':
      if (field === 'worker_count' && /\b(none|alone|just me|no one)\b/i.test(t)) return { worker_count: 0 };
      return Number.isFinite(number) && /\d/.test(t) ? { [field]: number } : null;
    case 'is_registered':
    case 'has_bank_account':
    case 'has_mobile_money':
      return yes ? { [field]: true } : no ? { [field]: false } : null;
  }
}

function mockTurn(input: ProfileAgentInput): { reply: string; updates: DraftOwnerProfile; uncertain: string[] } {
  const missing = missingFields(input.profile);
  const lastUser = [...input.messages].reverse().find((m) => m.role === 'user');
  const lastAssistant = [...input.messages].reverse().find((m) => m.role === 'assistant');
  let updates: DraftOwnerProfile = {};
  const uncertain: string[] = [];
  // The field we asked about last is the first missing one when the question was ours.
  const asked = missing.find((f) => lastAssistant && lastAssistant.text === QUESTIONS[f]);
  if (asked && lastUser) {
    if (DONT_KNOW.test(lastUser.text)) uncertain.push(asked);
    else updates = cleanUpdates(parseAnswer(asked, lastUser.text) ?? {});
  }
  const after = missingFields(mergeProfile(input.profile, updates, uncertain));
  const reply = after.length
    ? (asked && !Object.keys(updates).length && !uncertain.length ? 'Sorry, I did not catch that. ' : '') + QUESTIONS[after[0]]
    : 'Thank you. I have what I need. Please check your profile and confirm it, then I will look for programs that fit you.';
  return { reply, updates, uncertain };
}

export const profileAgent: AgentModule<ProfileAgentInput, ProfileAgentOutput> = {
  name: 'profile',
  systemPrompt,
  async run(input, ctx) {
    let turn: { reply: string; updates: DraftOwnerProfile; uncertain: string[] };
    if (ctx.mock) {
      await ctx.delay(500);
      turn = mockTurn(input);
    } else {
      const known = JSON.stringify(input.profile);
      const missing = missingFields(input.profile);
      const res = await chatJson(
        ctx,
        [
          { role: 'system', content: systemPrompt.replaceAll('{LANGUAGE}', input.language) },
          {
            role: 'system',
            content: `Profile so far: ${known}\nStill missing: ${missing.join(', ') || 'nothing'}. Ask about the first missing field next. If nothing is missing, thank the owner and ask them to check and confirm their profile.`,
          },
          ...(input.memory
            ? [{ role: 'system' as const, content: `${memoryBlock(input.memory)}\nYou may use these notes to ask a better question or to confirm a fact ("Your notes say you sell fish in Kisumu. Is that right?"). Only record a fact after the owner confirms it in this conversation.` }]
            : []),
          ...input.messages.map((m) => ({ role: m.role, content: m.text })),
        ],
        replySchema,
      );
      turn = { reply: res.reply, updates: cleanUpdates(res.updates), uncertain: res.uncertain };
    }
    const profile = mergeProfile(input.profile, turn.updates, turn.uncertain);
    const missing = missingFields(profile);
    return { reply: turn.reply, profile, done: missing.length === 0, missing };
  },
  summarizeInput: (i) => `${i.messages.length} messages, ${Object.keys(i.profile).length} profile fields known`,
  summarizeOutput: (o) => (o.done ? 'Profile complete, waiting for owner to confirm' : `Asked next question; ${o.missing.length} fields left`),
};
