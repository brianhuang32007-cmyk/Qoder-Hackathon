/**
 * Model wrapper. The ONLY module allowed to call a model provider
 * (AGENTS.md build_plan: "All model calls go through one small wrapper module").
 *
 * Speaks the OpenAI-style /chat/completions format, which open-weight model
 * servers support. Point it at any of them with settings, not code:
 *
 *   MODEL_BASE_URL    e.g. http://localhost:11434/v1  (Ollama, local Qwen)
 *                          http://localhost:8000/v1   (vLLM serving a Qwen model)
 *                          a hosted OpenAI-compatible endpoint for Qwen
 *   MODEL_NAME        the model id that server expects (e.g. a Qwen model tag)
 *   MODEL_API_KEY     optional; local servers usually need none
 *   MODEL_VISION_NAME optional; a model that reads images (for document photos)
 *   MODEL_PRICE_IN_PER_M / MODEL_PRICE_OUT_PER_M  optional USD per 1M tokens, for the run log
 *   MODEL_TIMEOUT_MS  optional, default 60000
 *   MODEL_MOCK=1      force mock mode (canned results, no model calls)
 *
 * Mock mode is on when MODEL_BASE_URL or MODEL_NAME is missing, so the whole
 * system runs with no setup and no cost.
 */

/** OpenAI-style message. */
export type ChatRole = 'system' | 'user' | 'assistant' | 'tool';

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    /** JSON-encoded arguments, as returned by the model. */
    arguments: string;
  };
}

export interface ChatMessage {
  role: ChatRole;
  content: string | null;
  /** Present on assistant messages that call tools. */
  tool_calls?: ToolCall[];
  /** Present on role "tool" messages. */
  tool_call_id?: string;
  name?: string;
}

/** OpenAI-style function tool definition. `parameters` is a JSON Schema object. */
export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ChatOptions {
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  /** "auto" (default), "none", or force a named tool. */
  tool_choice?: 'auto' | 'none' | { type: 'function'; function: { name: string } };
  /** Defaults to 0.2. */
  temperature?: number;
  max_tokens?: number;
  /** Use MODEL_VISION_NAME instead of MODEL_NAME. */
  vision?: boolean;
  /** Ask for a JSON object reply (response_format json_object) when supported. */
  json?: boolean;
}

export interface ChatUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ChatResult {
  /** The assistant message (may contain tool_calls). */
  message: ChatMessage;
  finish_reason: 'stop' | 'tool_calls' | 'length' | 'content_filter' | string;
  usage: ChatUsage;
  /** Estimated USD cost of this call; 0 in mock mode or when no prices are set. */
  cost: number;
  model: string;
  duration_ms: number;
}

export interface ModelConfig {
  baseUrl: string;
  model: string;
  visionModel: string;
  hasKey: boolean;
  mock: boolean;
}

let forceMock = false;

/** Operator control: force mock mode on (cannot force real mode without a model configured). */
export function setForceMock(value: boolean): void {
  forceMock = value;
}

export function modelConfig(): ModelConfig {
  const baseUrl = (process.env.MODEL_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const model = (process.env.MODEL_NAME ?? '').trim();
  return {
    baseUrl,
    model,
    visionModel: (process.env.MODEL_VISION_NAME ?? '').trim() || model,
    hasKey: !!process.env.MODEL_API_KEY,
    mock: forceMock || process.env.MODEL_MOCK === '1' || !baseUrl || !model,
  };
}

/** true when no model is configured, or mock mode is forced on. Agents then return canned results. */
export function isMockMode(): boolean {
  return modelConfig().mock;
}

export class ModelError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ModelError';
  }
}

function price(name: string): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/**
 * Send one chat completion request. Agents call this only when !isMockMode().
 * If the server rejects response_format (some open-weight servers do), the
 * call is retried once without it; the prompt still asks for JSON.
 */
export async function chat(opts: ChatOptions): Promise<ChatResult> {
  const cfg = modelConfig();
  if (cfg.mock) throw new ModelError('Mock mode is on: set MODEL_BASE_URL and MODEL_NAME to call a model.');
  const model = opts.vision ? cfg.visionModel : cfg.model;

  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.2,
  };
  if (opts.max_tokens) body.max_tokens = opts.max_tokens;
  if (opts.tools?.length) {
    body.tools = opts.tools;
    body.tool_choice = opts.tool_choice ?? 'auto';
  }
  if (opts.json) body.response_format = { type: 'json_object' };

  const started = Date.now();
  let res = await post(cfg, body);
  if (!res.ok && opts.json && (res.status === 400 || res.status === 422)) {
    delete body.response_format;
    res = await post(cfg, body);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ModelError(`Model server returned ${res.status}: ${text.slice(0, 300)}`, res.status);
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: { message?: ChatMessage; finish_reason?: string }[];
    usage?: Partial<ChatUsage>;
  };
  const choice = data.choices?.[0];
  if (!choice?.message) throw new ModelError('Model server returned no message.');
  const usage: ChatUsage = {
    prompt_tokens: data.usage?.prompt_tokens ?? 0,
    completion_tokens: data.usage?.completion_tokens ?? 0,
    total_tokens: data.usage?.total_tokens ?? (data.usage?.prompt_tokens ?? 0) + (data.usage?.completion_tokens ?? 0),
  };
  const cost =
    (usage.prompt_tokens / 1e6) * price('MODEL_PRICE_IN_PER_M') + (usage.completion_tokens / 1e6) * price('MODEL_PRICE_OUT_PER_M');
  return {
    message: { role: 'assistant', content: stripThinking(choice.message.content ?? null), tool_calls: choice.message.tool_calls },
    finish_reason: choice.finish_reason ?? 'stop',
    usage,
    cost,
    model: data.model ?? model,
    duration_ms: Date.now() - started,
  };
}

/** Some open-weight reasoning models put their thinking in <think> tags; owners never see it. */
function stripThinking(content: string | null): string | null {
  return content === null ? null : content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

async function post(cfg: ModelConfig, body: Record<string, unknown>): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.MODEL_API_KEY) headers.Authorization = `Bearer ${process.env.MODEL_API_KEY}`;
  const timeout = Number(process.env.MODEL_TIMEOUT_MS) || 60000;
  try {
    return await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    throw new ModelError(`Could not reach the model server at ${cfg.baseUrl}: ${(e as Error).message}`);
  }
}
