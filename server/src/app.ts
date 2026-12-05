/**
 * Express app: the HTTP API the MicroFind app calls (endpoint shapes in
 * shared/src/api.ts). Kept separate from index.ts so tests can create the
 * app without listening on a port.
 */
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { AGENT_NAMES, FIRST_VERSION_AGENTS, type AgentStatus } from '@gff/shared';
import { isMockMode, listModels, modelChoice, modelConfig, QODER_DEFAULT_MODEL, setForceMock, setModelChoice } from './lib/model';
import * as store from './lib/store';
import { sseHandler } from './lib/events';
import { cleanMemory } from './lib/memory';
import * as ownersStore from './lib/owners';
import { activeRuns, AgentFailedError, agentChatTurn, CheckpointError, confirmSaveAndMatch, finePrint, profileTurn, reviewProgram, scamCheck, termsFor } from './orchestrator';
import { getSchedules, JOB_NAMES, runJob, updateJob, updateSchedules, type JobName } from './scheduler';

/** Agents with real modules in this build. */
const ENABLED = new Set<string>([...FIRST_VERSION_AGENTS, 'trust']);

export function createApp(): Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const cfg = modelConfig();
    res.json({
      ok: true,
      /** Lets MicroFind tell its own agent server apart from other apps on the same port. */
      service: 'microfind-agents',
      mock_mode: cfg.mock,
      mode: cfg.mock ? 'mock' : 'live',
      model: cfg.mock ? null : cfg.model,
      model_server: cfg.mock ? null : cfg.baseUrl,
      demo: true,
      time: new Date().toISOString(),
    });
  });

  app.get('/api/programs', (req, res) => {
    const status = (req.query.status as string) ?? 'open';
    const list = store.programs().filter((p) => status === 'all' || (p.status === status && (status !== 'open' || p.trust_rating === 'verified')));
    res.json({ programs: list, trust: Object.fromEntries(store.programs().map((p) => [p.id, p.trust_rating])), sample_data: true });
  });

  app.get('/api/programs/:id', (req, res) => {
    const p = store.program(req.params.id);
    if (!p) return void res.status(404).json({ error: { code: 'not_found', message: 'No program with that id.' } });
    res.json({ program: p, sample_data: true });
  });

  /** Review terms for one program (Review terms page). */
  app.post('/api/programs/:id/review', async (req, res, next) => {
    try {
      const { profile, amount_local } = req.body ?? {};
      if (!profile) return void res.status(400).json({ error: { code: 'bad_request', message: 'profile is required.' } });
      if (!store.program(req.params.id)) return void res.status(404).json({ error: { code: 'not_found', message: 'No program with that id.' } });
      res.json(await reviewProgram(profile, req.params.id, typeof amount_local === 'number' ? amount_local : undefined));
    } catch (e) {
      next(e);
    }
  });

  app.get('/api/sample-owners', (_req, res) => res.json({ owners: store.sampleOwners() }));

  app.post('/api/profile/chat', async (req, res, next) => {
    try {
      const { messages = [], language = 'en', profile = {}, memory } = req.body ?? {};
      res.json(await profileTurn(messages, profile, language, {}, cleanMemory(memory)));
    } catch (e) {
      next(e);
    }
  });

  /** Free conversation with the owner's personal agent (MicroFind Chatbot page). */
  app.post('/api/agent/chat', async (req, res, next) => {
    try {
      const { messages = [], language = 'en', profile = null, memory } = req.body ?? {};
      const mem = cleanMemory(memory) ?? (profile?.owner_id ? (ownersStore.owner(profile.owner_id)?.memory ?? null) : null);
      res.json(await agentChatTurn(messages, profile, language, {}, mem));
    } catch (e) {
      next(e);
    }
  });

  /** Human checkpoint: the owner confirms, then Matching and Terms run. */
  app.post('/api/profile/confirm', async (req, res, next) => {
    try {
      const { profile, confirmed } = req.body ?? {};
      if (!profile) return void res.status(400).json({ error: { code: 'bad_request', message: 'profile is required.' } });
      res.json({ profile, ...(await confirmSaveAndMatch(profile, confirmed === true)) });
    } catch (e) {
      next(e);
    }
  });

  /** Matching + Terms for a profile the owner already confirmed (same checkpoint rule). */
  app.post('/api/match', async (req, res, next) => {
    try {
      const { profile, confirmed = true } = req.body ?? {};
      if (!profile) return void res.status(400).json({ error: { code: 'bad_request', message: 'profile is required.' } });
      res.json(await confirmSaveAndMatch(profile, confirmed === true));
    } catch (e) {
      next(e);
    }
  });

  /** Cost of specific loan programs for this owner ("Can I afford it?"). */
  app.post('/api/terms', async (req, res, next) => {
    try {
      const { program_ids = [], profile, amount_local } = req.body ?? {};
      if (!profile) return void res.status(400).json({ error: { code: 'bad_request', message: 'profile is required.' } });
      res.json(await termsFor(profile, program_ids, amount_local));
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/fineprint', async (req, res, next) => {
    try {
      const { text, local_currency = 'KES', language = 'en', monthly_sales_local = null } = req.body ?? {};
      if (!text || typeof text !== 'string') return void res.status(400).json({ error: { code: 'bad_request', message: 'text is required.' } });
      const r = await finePrint(text, local_currency, language, monthly_sales_local);
      res.json({ ...r.card, run_id: r.run_id });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/scamcheck', async (req, res, next) => {
    try {
      const { text, language = 'en' } = req.body ?? {};
      if (!text || typeof text !== 'string') return void res.status(400).json({ error: { code: 'bad_request', message: 'text is required.' } });
      const r = await scamCheck(text, language);
      res.json({ ...r.report, run_id: r.run_id });
    } catch (e) {
      next(e);
    }
  });

  app.get('/api/runs', (_req, res) => res.json({ runs: store.listRuns() }));
  app.get('/api/runs/:run_id', (req, res) => {
    const r = store.getRun(req.params.run_id);
    if (!r) return void res.status(404).json({ error: { code: 'not_found', message: 'No run with that id.' } });
    res.json(r);
  });

  app.get('/api/agents/status', (_req, res) => {
    const steps = store.allSteps();
    const agents: AgentStatus[] = AGENT_NAMES.map((agent) => {
      const mine = steps.filter((s) => s.agent_name === agent);
      const ok = mine.filter((s) => s.status === 'done').length;
      const last = mine[mine.length - 1];
      return {
        agent,
        state: activeRuns.has(agent) ? 'running' : last?.status === 'needs_review' ? 'waiting_for_review' : last?.status === 'failed' ? 'failed' : 'idle',
        last_run_at: last?.timestamp ?? null,
        success_rate: mine.length ? ok / mine.length : null,
        runs_total: mine.length,
        enabled: ENABLED.has(agent),
        activity_key: `agent.${agent}.activity.${activeRuns.has(agent) ? 'working' : 'idle'}`,
        current_run_id: activeRuns.get(agent) ?? null,
      };
    });
    res.json({ agents, mock_mode: isMockMode(), schedules_paused: getSchedules().paused });
  });

  app.post('/api/controls', (req, res) => {
    if (typeof req.body?.force_mock === 'boolean') setForceMock(req.body.force_mock);
    if (typeof req.body?.schedules_paused === 'boolean') updateSchedules({ paused: req.body.schedules_paused });
    res.json({ schedules_paused: getSchedules().paused, mock_mode: isMockMode() });
  });

  /* ---------- model choice (Agent settings) ---------- */
  const modelInfo = async () => {
    const cfg = modelConfig();
    const fromEnv = (process.env.MODEL_NAME ?? '').trim() || (cfg.provider === 'qoder' ? QODER_DEFAULT_MODEL : '');
    return { provider: cfg.provider, model: cfg.model || null, chosen: modelChoice(), default_model: fromEnv || null, mock_mode: cfg.mock, models: await listModels() };
  };
  app.get('/api/model', async (_req, res, next) => {
    try {
      res.json(await modelInfo());
    } catch (e) {
      next(e);
    }
  });
  app.post('/api/model', async (req, res, next) => {
    try {
      const name = req.body?.model;
      if (name !== null && (typeof name !== 'string' || name.length > 100)) return void res.status(400).json({ error: { code: 'bad_request', message: 'model must be a model name, or null for the default.' } });
      const models = await listModels();
      if (name && models.length && !models.includes(name)) return void res.status(400).json({ error: { code: 'bad_request', message: `Unknown model "${name}". Models: ${models.join(', ')}` } });
      setModelChoice(name);
      res.json(await modelInfo());
    } catch (e) {
      next(e);
    }
  });

  /* ---------- live updates ---------- */
  app.get('/api/events', sseHandler);

  /* ---------- autoruns ---------- */
  app.get('/api/schedules', (_req, res) => res.json(getSchedules()));
  app.post('/api/schedules', (req, res) => {
    updateSchedules(req.body ?? {});
    res.json(getSchedules());
  });
  const jobParam = (req: Request, res: Response): JobName | null => {
    const job = req.params.job as JobName;
    if (JOB_NAMES.includes(job)) return job;
    res.status(404).json({ error: { code: 'not_found', message: `No job "${req.params.job}". Jobs: ${JOB_NAMES.join(', ')}` } });
    return null;
  };
  app.post('/api/schedules/:job', (req, res) => {
    const job = jobParam(req, res);
    if (!job) return;
    updateJob(job, req.body ?? {});
    res.json(getSchedules());
  });
  app.post('/api/schedules/:job/run', async (req, res, next) => {
    try {
      const job = jobParam(req, res);
      if (!job) return;
      const j = await runJob(job);
      res.json({ job, ...j });
    } catch (e) {
      next(e);
    }
  });

  /* ---------- owners the agents keep watch for, and their alerts ---------- */
  app.post('/api/owners', (req, res) => {
    const profile = req.body?.profile;
    if (!profile?.owner_id) return void res.status(400).json({ error: { code: 'bad_request', message: 'profile with owner_id is required.' } });
    const rec = ownersStore.saveOwner(profile, cleanMemory(req.body?.memory));
    res.json({ owner_id: rec.owner_id, saved_at: rec.saved_at, memory_notes: rec.memory?.notes?.length ?? 0 });
  });
  app.get('/api/alerts', (req, res) => res.json({ alerts: ownersStore.alerts(req.query.owner_id as string | undefined) }));
  app.delete('/api/alerts', (req, res) => {
    const id = req.query.owner_id as string | undefined;
    if (!id) return void res.status(400).json({ error: { code: 'bad_request', message: 'owner_id is required.' } });
    ownersStore.clearAlerts(id);
    res.json({ ok: true });
  });

  // Errors: plain JSON, never a stack trace to the client.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof CheckpointError) return void res.status(409).json({ error: { code: 'checkpoint_required', message: err.message } });
    if (err instanceof AgentFailedError) return void res.status(502).json({ error: { code: 'agent_failed', message: err.message, run_id: err.run_id } });
    console.error('[server]', err);
    res.status(500).json({ error: { code: 'server_error', message: (err as Error)?.message ?? 'Unexpected error' } });
  });

  return app;
}
