/**
 * Contract between the orchestrator and each worker agent module.
 *
 * Each agent lives in server/src/agents/<name>/ with:
 *   prompt.ts  -> the agent's system prompt (only agents that call a model)
 *   index.ts   -> export const <name>Agent: AgentModule<In, Out>
 *
 * Rules (AGENTS.md):
 *  - Workers never call each other. The orchestrator passes data in and stores results.
 *  - All model calls go through ctx.chat (lib/model.ts). Never call a provider directly.
 *  - When ctx.mock is true, return realistic results without a model.
 *  - Eligibility and loan math run in code (lib/eligibility.ts, lib/loanMath.ts), never by the model.
 */
import type { AgentName, ChatTurn, ClearTerms, LanguageCode, Match, TermsReport, TrustReport } from '@gff/shared';
import type { ChatOptions, ChatResult } from '../lib/model';
import type { DraftOwnerProfile, OwnerMemory, OwnerProfile, StoredProgram } from '../types';

export interface AgentContext {
  /** Run this call belongs to (RunLog.run_id). */
  run_id: string;
  /** true when no model is configured; return results without a model. */
  mock: boolean;
  /** Owner's language for any text shown to the owner. */
  language: LanguageCode;
  /** Model wrapper (lib/model.ts chat). Only call when !mock. */
  chat: (opts: ChatOptions) => Promise<ChatResult>;
  /** Short realistic delay for mock mode. Resolves immediately in tests and the CLI eval. */
  delay: (ms?: number) => Promise<void>;
  /** Report token usage and cost so the orchestrator can write the RunLog. */
  reportUsage: (usage: { tokens: number; cost: number }) => void;
  /** Current time, injectable for tests. */
  now: () => Date;
}

export interface AgentModule<Input, Output> {
  name: AgentName;
  /** Empty for agents that run fully in code. */
  systemPrompt: string;
  run(input: Input, ctx: AgentContext): Promise<Output>;
  /** One-line summaries for the RunLog (no personal data beyond what is needed). */
  summarizeInput?(input: Input): string;
  summarizeOutput?(output: Output): string;
}

/** Profile Agent: one interview turn. */
export interface ProfileAgentInput {
  messages: ChatTurn[];
  language: LanguageCode;
  profile: DraftOwnerProfile;
  /** Owner's own notes (optional). Background only, never verified fact. */
  memory?: OwnerMemory | null;
}
export interface ProfileAgentOutput {
  reply: string;
  profile: DraftOwnerProfile;
  done: boolean;
  /** Fields still missing (neither answered nor marked uncertain). */
  missing: string[];
}

/** Matching Agent: one confirmed profile against open, verified programs. */
export interface MatchingAgentInput {
  profile: OwnerProfile;
  programs: StoredProgram[];
}
export interface MatchingAgentOutput {
  matches: Match[];
  follow_up_questions: string[];
}

/** Terms Agent: cost of each matched loan for this owner. */
export interface TermsAgentInput {
  profile: OwnerProfile;
  programs: StoredProgram[];
  /** Amount to evaluate in profile.local_currency; defaults to profile.amount_needed. */
  amount_local?: number;
}
export type TermsAgentOutput = TermsReport[];

/** Terms Agent, fine print check: pasted offer text. */
export interface FinePrintInput {
  text: string;
  language: LanguageCode;
  local_currency: string;
  /** Owner's monthly sales, to compare payments with income. Optional. */
  monthly_sales_local?: number | null;
}
export type FinePrintOutput = ClearTerms & {
  /** Extra computed facts for the card (not in the AGENTS.md record). */
  computed: {
    payment_amount: number | null;
    payment_count: number | null;
    payment_frequency: string | null;
    share_of_weekly_sales: number | null;
  };
};

/** Trust Agent on a pasted message or offer ("Is this real?"). */
export interface ScamCheckInput {
  text: string;
  language: LanguageCode;
}
export type ScamCheckOutput = TrustReport & {
  /** Plain-language explanation for the owner, in their language. */
  explanation: string;
};
