/**
 * Trust Agent ("Checker") on a pasted message or offer: "Is this real?"
 *
 * Hard rules run in code first and cannot be overruled by the model:
 * any request for an upfront payment to receive a grant, a bank login or PIN,
 * or a fee to "release" funds makes the message suspicious (AGENTS.md
 * Trust Agent rules, guardrail 6). The model only adds reasons and writes
 * the plain explanation; it can raise a rating, never lower it.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { TRUST_REASON_CODES, type TrustRating, type TrustReason, type TrustReasonCode } from '@gff/shared';
import { chatJson } from '../../lib/json';
import type { AgentModule, ScamCheckInput, ScamCheckOutput } from '../types';
import { trustPrompt } from './prompt';

const RULES: { code: TrustReasonCode; test: RegExp; detail: string; suspicious: boolean }[] = [
  {
    code: 'upfront_fee_requested',
    test: /\b(pay|send|deposit|transfer)\b[^.]{0,60}\b(fee|charge|amount|ksh|kes|\d)[^.]{0,60}\b(first|before|to (receive|get|claim|process|unlock))\b|\b(processing|registration|clearance|release|activation|insurance|handling)\s+fee\b/i,
    detail: 'The message asks you to pay money before you get the grant or loan. Real grants never ask for a fee first.',
    suspicious: true,
  },
  {
    code: 'upfront_fee_requested',
    test: /\b(gift ?cards?|zelle|venmo|cash ?app|western union|moneygram|wire (the|a|your)?\s*(fee|money|payment)|bitcoin|crypto)\b/i,
    detail: 'It asks you to pay by gift card, Zelle, wire or crypto. Real grant programs never take payment this way.',
    suspicious: true,
  },
  {
    code: 'payment_to_release_funds',
    test: /\b(release|unlock|claim|activate|clear)\b[^.]{0,40}\b(funds?|grant|money|prize|winnings|loan)\b/i,
    detail: 'It asks for payment or action to "release" money. This is a common trick.',
    suspicious: true,
  },
  {
    code: 'bank_login_requested',
    test: /\b(pin|password|passcode|otp|one[- ]time code|verification code|login details|online banking|social security number|ssn|bank details)\b/i,
    detail: 'It asks for a PIN, password, or code. No real lender or grant needs these.',
    suspicious: true,
  },
  {
    code: 'guaranteed_approval',
    test: /\b(guaranteed|100%|no checks?|everyone qualifies|you have (been selected|won)|congratulations|you are a winner|approved instantly|grant (of \$[\d,]+ )?is approved|is approved)\b/i,
    detail: 'It promises guaranteed money or says you already won. Real programs check eligibility first.',
    suspicious: false,
  },
  {
    code: 'pressure_or_urgency',
    test: /\b(urgent|immediately|within (\d+|24|48) (hours?|minutes?)|today only|last chance|expires (today|tonight)|act now)\b/i,
    detail: 'It pushes you to act fast. Pressure is a warning sign.',
    suspicious: false,
  },
];

/** Code-only check: the floor the model can never lower. */
export function ruleCheck(text: string): { rating: TrustRating; reasons: TrustReason[] } {
  const reasons: TrustReason[] = [];
  let suspicious = false;
  for (const r of RULES) {
    if (r.test.test(text)) {
      if (!reasons.some((x) => x.code === r.code)) reasons.push({ code: r.code, detail: r.detail });
      if (r.suspicious) suspicious = true;
    }
  }
  // Two softer warning signs together are enough to call it suspicious.
  if (!suspicious && reasons.length >= 2) suspicious = true;
  const rating: TrustRating = suspicious ? 'suspicious' : 'unverified';
  if (!reasons.length) reasons.push({ code: 'needs_operator_review', detail: 'No clear warning signs, but we cannot confirm who sent it. Check the provider on its own official website.' });
  return { rating, reasons };
}

const modelSchema = z.object({
  rating: z.enum(['verified', 'unverified', 'suspicious']),
  reasons: z.array(z.object({ code: z.string(), detail: z.string() })).default([]),
  explanation: z.string().min(1),
});

const RANK: Record<TrustRating, number> = { verified: 0, unverified: 1, suspicious: 2 };

/** Model text must not state facts about real organizations or point to their sites. */
const REAL_ORG = /\b(SBA|Small Business Administration|IRS|FTC|FBI|Treasury|Grants\.gov|[a-z0-9-]+\.gov|Kiva|PayPal|Square|Zelle|Venmo|Cash App)\b/i;
const GENERIC = 'Real grant programs never charge a fee to release money. Look up the program\u2019s official contact yourself, not the number or link in the message.';
export function genericize(text: string): string {
  const kept = text.split(/(?<=[.!?])\s+/).filter((sentence) => !REAL_ORG.test(sentence) || /\b(gift card|zelle|venmo|cash app|wire)\b/i.test(sentence) && !/\b(SBA|IRS|FTC|\.gov)\b/i.test(sentence));
  const out = kept.join(' ').trim();
  return out.length >= 20 ? `${out}${/never charge a fee/i.test(out) ? '' : ' ' + GENERIC}` : GENERIC;
}

function explain(rating: TrustRating, reasons: TrustReason[]): string {
  if (rating === 'suspicious') return `This looks like a scam. ${reasons[0]?.detail ?? ''} Do not send money or share any codes.`.trim();
  return 'We could not confirm this is real. Do not pay anything. Check the provider on its own official website or ask someone you trust.';
}

export const trustAgent: AgentModule<ScamCheckInput, ScamCheckOutput> = {
  name: 'trust',
  systemPrompt: trustPrompt,
  async run(input, ctx) {
    const floor = ruleCheck(input.text);
    let rating = floor.rating;
    let reasons = floor.reasons;
    let explanation = explain(rating, reasons);

    if (ctx.mock) {
      await ctx.delay(600);
    } else {
      const res = await chatJson(
        ctx,
        [
          { role: 'system', content: trustPrompt.replaceAll('{LANGUAGE}', input.language) },
          { role: 'user', content: `Message the owner received:\n"""\n${input.text}\n"""\nWarning signs already found by rules: ${floor.reasons.map((r) => r.code).join(', ') || 'none'}.` },
        ],
        modelSchema,
      );
      // A pasted message can never be "verified" from its text alone; the model may only raise the rating.
      const modelRating: TrustRating = res.rating === 'verified' ? 'unverified' : res.rating;
      if (RANK[modelRating] > RANK[rating]) rating = modelRating;
      const extra = res.reasons.filter((r): r is TrustReason => (TRUST_REASON_CODES as readonly string[]).includes(r.code) && !reasons.some((x) => x.code === r.code)).map((r) => ({ ...r, detail: REAL_ORG.test(r.detail) ? GENERIC : r.detail }));
      reasons = [...reasons.filter((r) => r.code !== 'needs_operator_review' || !extra.length), ...extra];
      explanation = genericize(res.explanation);
      // Keep the fixed warning when rules found a hard sign, whatever the model wrote.
      if (floor.rating === 'suspicious' && !/scam|do not (send|pay)/i.test(explanation)) explanation = `${explain('suspicious', floor.reasons)} ${explanation}`;
    }

    return {
      id: randomUUID(),
      program_id: null,
      pasted_offer: input.text,
      rating,
      reasons,
      checked_at: ctx.now().toISOString(),
      explanation,
    };
  },
  summarizeInput: (i) => `Pasted message, ${i.text.length} characters`,
  summarizeOutput: (o) => `${o.rating}: ${o.reasons.map((r) => r.code).join(', ')}`,
};
