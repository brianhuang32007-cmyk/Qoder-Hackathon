/**
 * Getting reliable JSON out of open-weight models: ask for JSON, strip code
 * fences or chatter around it, validate with zod, and retry once with the
 * validation error if it does not fit.
 */
import type { z } from 'zod';
import type { AgentContext } from '../agents/types';
import type { ChatMessage } from './model';

/** Pull the first JSON object out of a model reply. */
export function extractJson(text: string | null): unknown {
  if (!text) throw new Error('Empty reply from model.');
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No JSON object in model reply.');
  return JSON.parse(candidate.slice(start, end + 1));
}

/**
 * Call the model for a JSON object that matches `schema`. One retry with the
 * error message. Reports token usage to the run log.
 */
export async function chatJson<T>(ctx: AgentContext, messages: ChatMessage[], schema: z.ZodType<T>, opts: { vision?: boolean; max_tokens?: number } = {}): Promise<T> {
  let convo = messages;
  let lastError = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await ctx.chat({ messages: convo, json: true, temperature: 0.1, ...opts });
    ctx.reportUsage({ tokens: res.usage.total_tokens, cost: res.cost });
    try {
      const parsed = schema.safeParse(extractJson(res.message.content));
      if (parsed.success) return parsed.data;
      lastError = parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
    } catch (e) {
      lastError = (e as Error).message;
    }
    convo = [
      ...messages,
      { role: 'assistant', content: res.message.content ?? '' },
      { role: 'user', content: `That reply did not match the required JSON shape (${lastError}). Reply again with only the corrected JSON object.` },
    ];
  }
  throw new Error(`Model reply was not valid JSON for this agent: ${lastError}`);
}
