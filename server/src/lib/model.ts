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
 * Or route every call through the Qoder CLI (Qoder's hosted models, including
 * Qwen, billed to the signed-in Qoder account; no API key in this repo):
 *
 *   MODEL_PROVIDER=qoder
 *   MODEL_NAME        a model from `qodercli --list-models` (default Qwen4-Max)
 *   QODER_CLI_PATH    optional; full path to qodercli when it is not on PATH
 *   QODER_MAX_CONCURRENT optional, default 3 (each call is one qodercli process)
 *   QODER_WARM        optional, default 2: qodercli processes kept started and
 *                     waiting, so a call skips the 3-4 s CLI startup (0 = off)
 *
 * The app's Agent settings can pick the model at runtime (setModelChoice);
 * that choice is saved in server/data/model.json and wins over MODEL_NAME.
 *
 * Mock mode is on when no model is configured (MODEL_BASE_URL or MODEL_NAME
 * missing, and MODEL_PROVIDER is not qoder), so the whole system runs with
 * no setup and no cost.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';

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

export type ModelProvider = 'openai' | 'qoder';

export interface ModelConfig {
  /** "openai": an OpenAI-compatible HTTP server. "qoder": the Qoder CLI. */
  provider: ModelProvider;
  /** Server URL, or "qodercli" when provider is qoder (shown in status and health). */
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

export const QODER_DEFAULT_MODEL = 'Qwen4-Max';

export function modelConfig(): ModelConfig {
  const provider: ModelProvider = (process.env.MODEL_PROVIDER ?? '').trim().toLowerCase() === 'qoder' ? 'qoder' : 'openai';
  if (provider === 'qoder') {
    const model = modelOverride || (process.env.MODEL_NAME ?? '').trim() || QODER_DEFAULT_MODEL;
    return {
      provider,
      baseUrl: 'qodercli',
      model,
      visionModel: (process.env.MODEL_VISION_NAME ?? '').trim() || model,
      hasKey: false,
      mock: forceMock || process.env.MODEL_MOCK === '1',
    };
  }
  const baseUrl = (process.env.MODEL_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const model = modelOverride || (process.env.MODEL_NAME ?? '').trim();
  return {
    provider,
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
  if (cfg.mock) throw new ModelError('Mock mode is on: set MODEL_PROVIDER=qoder, or MODEL_BASE_URL and MODEL_NAME, to call a model.');
  const model = opts.vision ? cfg.visionModel : cfg.model;
  if (cfg.provider === 'qoder') return chatViaQoder(opts, model);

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

/* ---------- model choice (Agent settings page) ---------- */

/** Set from the app's Agent settings; wins over MODEL_NAME in .env. Saved in server/data/model.json (git-ignored). */
const modelFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/model.json');
let modelOverride: string | null = readModelOverride();

function readModelOverride(): string | null {
  try {
    const v = (JSON.parse(readFileSync(modelFile, 'utf8')) as { model?: unknown }).model;
    return typeof v === 'string' && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}

/** The model the user picked in the app, or null to use MODEL_NAME from .env. */
export function modelChoice(): string | null {
  return modelOverride;
}

/** Pick the model for every agent (null = back to MODEL_NAME from .env). Takes effect on the next call. */
export function setModelChoice(name: string | null): void {
  modelOverride = name && name.trim() ? name.trim() : null;
  if (modelOverride) writeFileSync(modelFile, JSON.stringify({ model: modelOverride }, null, 2) + '\n');
  else rmSync(modelFile, { force: true });
  prewarmModel();
}

let modelListCache: { at: number; models: string[] } | null = null;

/** Models the user can pick: `qodercli --list-models` for Qoder, GET /models for an OpenAI-compatible server. */
export async function listModels(): Promise<string[]> {
  if (modelListCache && Date.now() - modelListCache.at < 10 * 60_000) return modelListCache.models;
  const cfg = modelConfig();
  let models: string[] = [];
  try {
    if (cfg.provider === 'qoder') {
      const out = await new Promise<string>((resolve, reject) => {
        const child = spawn(qoderBin(), ['--list-models'], { cwd: qoderWorkdir(), env: qoderEnv() });
        let text = '';
        child.stdout.on('data', (d) => (text += d));
        child.on('error', reject);
        child.on('close', () => resolve(text));
        setTimeout(() => child.kill('SIGKILL'), 20000);
      });
      models = out
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && l.toUpperCase() !== 'MODEL' && !/\s/.test(l));
    } else if (cfg.baseUrl) {
      const headers: Record<string, string> = process.env.MODEL_API_KEY ? { Authorization: `Bearer ${process.env.MODEL_API_KEY}` } : {};
      const res = await fetch(`${cfg.baseUrl}/models`, { headers, signal: AbortSignal.timeout(8000) });
      const data = (await res.json()) as { data?: { id?: string }[] };
      models = (data.data ?? []).map((m) => m.id ?? '').filter(Boolean);
    }
  } catch {
    models = [];
  }
  if (models.length) modelListCache = { at: Date.now(), models };
  return models;
}

/* ---------- Qoder CLI provider ---------- */

/**
 * Where qodercli lives. The desktop app may start this server with a short
 * PATH (apps opened from Finder do not load the shell profile), so check the
 * installer's default location before falling back to PATH.
 */
function qoderBin(): string {
  const fromEnv = (process.env.QODER_CLI_PATH ?? '').trim();
  if (fromEnv) return fromEnv;
  const local = path.join(os.homedir(), '.local', 'bin', 'qodercli');
  return existsSync(local) ? local : 'qodercli';
}

/** Empty working folder, so qodercli does not load this repo's AGENTS.md or project settings into agent calls. */
function qoderWorkdir(): string {
  const dir = path.join(os.tmpdir(), 'microfind-qoder');
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** MicroFind starts this server with ELECTRON_RUN_AS_NODE set; do not pass it on. */
function qoderEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  return env;
}

/* Cap how many qodercli calls run at once. */
let qoderActive = 0;
const qoderQueue: (() => void)[] = [];
async function withQoderSlot<T>(fn: () => Promise<T>): Promise<T> {
  const max = Number(process.env.QODER_MAX_CONCURRENT) || 3;
  if (qoderActive >= max) await new Promise<void>((resolve) => qoderQueue.push(resolve));
  qoderActive++;
  try {
    return await fn();
  } finally {
    qoderActive--;
    qoderQueue.shift()?.();
  }
}

/*
 * Speed: starting qodercli takes 3 to 4 seconds (sign-in, settings) before the
 * model sees anything; the model itself answers in 1 to 2 seconds. So a few
 * qodercli processes are started ahead of time in stream-json input mode,
 * where they wait for a message. Each one answers exactly one call and then
 * exits (a process remembers earlier messages, so it is never reused), and a
 * fresh one is started to take its place.
 *
 * In this mode the system prompt is fixed when the process starts, so each
 * agent's own instructions travel at the top of the message instead.
 */
const QODER_SYSTEM =
  'You are one step inside an app. Each message starts with the instructions for this task, then its input. Follow the instructions exactly and reply only with what they ask for.';
const WARM_MAX_AGE_MS = 10 * 60_000;

interface WarmProcess {
  child: ChildProcess;
  model: string;
  born: number;
  dead: boolean;
  out: string;
  err: string;
}

const warmPool = new Map<string, WarmProcess[]>();

function warmSize(): number {
  const n = Number(process.env.QODER_WARM);
  return Number.isFinite(n) && n >= 0 && process.env.QODER_WARM !== '' && process.env.QODER_WARM !== undefined ? Math.min(Math.floor(n), 4) : 2;
}

/** Idle processes must not keep a one-shot CLI command from exiting. */
function setIdle(w: WarmProcess, idle: boolean): void {
  const m = idle ? 'unref' : 'ref';
  w.child[m]();
  for (const s of [w.child.stdin, w.child.stdout, w.child.stderr]) (s as unknown as { [k: string]: (() => void) | undefined })?.[m]?.();
}

function spawnQoder(model: string): WarmProcess {
  const args = [
    '-p',
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    // No tools at all: --tools "" turns off built-in tools, but MCP servers from the user's Qoder
    // settings still load, and the model may call them and stall. Load none and block the MCP helpers.
    '--tools', '',
    '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
    '--disallowed-tools', 'mcp_call,mcp_get,mcp_list',
    '--no-session-persistence',
    '--thinking', 'disabled',
    '-m', model,
    '--system-prompt', QODER_SYSTEM,
  ];
  const child = spawn(qoderBin(), args, { cwd: qoderWorkdir(), env: qoderEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
  const w: WarmProcess = { child, model, born: Date.now(), dead: false, out: '', err: '' };
  child.stdout!.on('data', (d) => (w.out += d));
  child.stderr!.on('data', (d) => (w.err += d));
  const gone = () => {
    w.dead = true;
    const list = warmPool.get(model);
    if (list) warmPool.set(model, list.filter((x) => x !== w));
  };
  child.on('exit', gone);
  child.on('error', gone);
  child.stdin!.on('error', () => {});
  setIdle(w, true);
  return w;
}

function fillPool(model: string): void {
  const list = (warmPool.get(model) ?? []).filter((w) => !w.dead);
  while (list.length < warmSize()) list.push(spawnQoder(model));
  warmPool.set(model, list);
}

/** Start the warm qodercli processes for the current model (and stop any for other models). */
export function prewarmModel(): void {
  const cfg = modelConfig();
  for (const [m, list] of warmPool) {
    if (cfg.provider === 'qoder' && !cfg.mock && m === cfg.model) continue;
    list.forEach((w) => w.child.kill());
    warmPool.delete(m);
  }
  if (cfg.provider === 'qoder' && !cfg.mock) fillPool(cfg.model);
}

function takeWarm(model: string): WarmProcess {
  const list = warmPool.get(model) ?? [];
  let w: WarmProcess | undefined;
  while ((w = list.shift())) {
    if (!w.dead && Date.now() - w.born < WARM_MAX_AGE_MS) break;
    w.child.kill();
  }
  warmPool.set(model, list);
  setImmediate(() => fillPool(model));
  return w ?? spawnQoder(model);
}

process.on('exit', () => {
  for (const list of warmPool.values()) list.forEach((w) => w.child.kill());
});

function toQoderMessage(opts: ChatOptions): { text: string; promptChars: number } {
  const systemParts = opts.messages.filter((m) => m.role === 'system').map((m) => m.content ?? '');
  if (opts.json) systemParts.push('Reply with only one JSON object. No code fences, no text before or after it.');
  const turns = opts.messages.filter((m) => m.role !== 'system');
  let input: string;
  if (turns.length === 1 && turns[0].role === 'user') {
    input = turns[0].content ?? '';
  } else {
    const label: Record<string, string> = { user: 'User', assistant: 'Assistant', tool: 'Tool result' };
    input =
      'Conversation so far:\n\n' +
      turns.map((m) => `[${label[m.role] ?? m.role}]\n${m.content ?? ''}`).join('\n\n') +
      '\n\nWrite the next Assistant reply only, without the [Assistant] label.';
  }
  const instructions = systemParts.join('\n\n');
  const text = instructions ? `<instructions>\n${instructions}\n</instructions>\n\n${input}` : input;
  return { text, promptChars: text.length };
}

interface QoderResult {
  type?: string;
  is_error?: boolean;
  result?: string;
  stop_reason?: string;
  total_cost_usd?: number;
  usage?: { input_tokens?: number; output_tokens?: number };
}

async function chatViaQoder(opts: ChatOptions, model: string): Promise<ChatResult> {
  const { text, promptChars } = toQoderMessage(opts);
  const timeout = Number(process.env.MODEL_TIMEOUT_MS) || 90000;
  const started = Date.now();

  const data = await withQoderSlot(
    () =>
      new Promise<QoderResult>((resolve, reject) => {
        const w = takeWarm(model);
        setIdle(w, false);
        let done = false;
        const finish = (fn: () => void) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          fn();
        };
        const timer = setTimeout(() => {
          w.child.kill('SIGKILL');
          finish(() => reject(new ModelError(`Qoder CLI did not answer within ${Math.round(timeout / 1000)}s.${w.err.trim() ? ` ${w.err.trim().slice(-300)}` : ''}`)));
        }, timeout);
        const scan = () => {
          for (const line of w.out.split('\n')) {
            if (!line.includes('"type":"result"')) continue;
            try {
              const ev = JSON.parse(line) as QoderResult;
              if (ev.type === 'result') return finish(() => resolve(ev));
            } catch {
              // partial line; wait for more output
            }
          }
        };
        w.child.stdout!.on('data', scan);
        w.child.on('error', (e) => finish(() => reject(new ModelError(`Could not start qodercli (${e.message}). Install Qoder CLI or set QODER_CLI_PATH.`))));
        w.child.on('close', (code) => {
          scan();
          finish(() => reject(new ModelError(`qodercli exited with code ${code} before answering: ${(w.err || w.out).trim().slice(-300)}`)));
        });
        scan();
        w.child.stdin!.end(JSON.stringify({ type: 'user', message: { role: 'user', content: text } }) + '\n');
      }),
  );

  if (data.is_error) throw new ModelError(`Qoder CLI error: ${(data.result ?? 'unknown error').slice(0, 300)}`);
  const content = data.result ?? '';
  // Qoder bills in credits and often reports 0 tokens; estimate (about 4 characters a token) so the run log still shows size.
  const prompt_tokens = data.usage?.input_tokens || Math.ceil(promptChars / 4);
  const completion_tokens = data.usage?.output_tokens || Math.ceil(content.length / 4);
  return {
    message: { role: 'assistant', content: stripThinking(content) },
    finish_reason: data.stop_reason === 'max_tokens' ? 'length' : 'stop',
    usage: { prompt_tokens, completion_tokens, total_tokens: prompt_tokens + completion_tokens },
    cost: data.total_cost_usd ?? 0,
    model,
    duration_ms: Date.now() - started,
  };
}
