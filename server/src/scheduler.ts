/**
 * Autoruns: scheduled agent jobs the owner can turn on and off.
 *
 *  - program_refresh ("Finder"): re-import the sample programs from
 *    MicroFind (desktop/app/data.js), spot new or changed programs, and
 *    re-match every saved owner. Also runs automatically when data.js changes.
 *  - rematch ("Matcher"): re-run Matching + Terms for every saved owner and
 *    alert them about new matches.
 *  - deadline_check ("Reminder"): alert owners before deadlines of programs
 *    they match (default 14, 7, and 2 days before).
 *
 * Settings persist in server/data/schedules.json. Every run is logged like
 * any other run, and the app gets live events (lib/events.ts).
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { emit } from './lib/events';
import * as ownersStore from './lib/owners';
import * as store from './lib/store';
import { confirmAndMatch } from './orchestrator';

export const JOB_NAMES = ['program_refresh', 'rematch', 'deadline_check'] as const;
export type JobName = (typeof JOB_NAMES)[number];

export interface JobSettings {
  enabled: boolean;
  every_minutes: number;
  last_run_at: string | null;
  last_status: 'done' | 'failed' | null;
  last_summary: string | null;
  next_run_at: string | null;
}
export interface Schedules {
  /** Master switch ("Pause all autoruns"). */
  paused: boolean;
  /** Re-import programs as soon as desktop/app/data.js changes. */
  watch_programs: boolean;
  /** Days before a deadline when the Reminder alerts the owner. */
  reminder_days: number[];
  /** Kinds of funding to search for. Empty = every kind. */
  search_types: ('grant' | 'microloan' | 'crowdfunded_loan' | 'competition')[];
  /** Also show programs the owner may qualify for (some facts unknown). */
  include_likely: boolean;
  jobs: Record<JobName, JobSettings>;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const settingsFile = path.join(root, 'server/data/schedules.json');
const desktopData = path.join(root, 'desktop/app/data.js');
const importScript = path.join(root, 'server/scripts/import-desktop-programs.mjs');

const blank = (every: number, enabled = true): JobSettings => ({ enabled, every_minutes: every, last_run_at: null, last_status: null, last_summary: null, next_run_at: null });
const DEFAULTS: Schedules = {
  paused: false,
  watch_programs: true,
  reminder_days: [14, 7, 2],
  search_types: [],
  include_likely: true,
  jobs: { program_refresh: blank(30), rematch: blank(60), deadline_check: blank(24 * 60) },
};

let settings: Schedules = load();
const timers = new Map<JobName, NodeJS.Timeout>();
const running = new Set<JobName>();
let watching = false;

function load(): Schedules {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFile, 'utf8')) as Partial<Schedules>;
    return { ...DEFAULTS, ...s, jobs: { ...DEFAULTS.jobs, ...(s.jobs ?? {}) } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}
function persist(): void {
  try {
    fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));
  } catch {
    // Keep in memory.
  }
}

export function getSchedules(): Schedules & { running: JobName[] } {
  return { ...settings, running: [...running] };
}

const PROGRAM_TYPES = ['grant', 'microloan', 'crowdfunded_loan', 'competition'] as const;

/** Matching preferences the orchestrator applies to every match (owner-requested or autorun). */
export function matchPrefs(): { search_types: Schedules['search_types']; include_likely: boolean } {
  return { search_types: settings.search_types ?? [], include_likely: settings.include_likely !== false };
}

export function updateSchedules(patch: { paused?: boolean; watch_programs?: boolean; reminder_days?: number[]; search_types?: string[]; include_likely?: boolean }): Schedules {
  if (typeof patch.paused === 'boolean') settings.paused = patch.paused;
  if (typeof patch.watch_programs === 'boolean') settings.watch_programs = patch.watch_programs;
  if (Array.isArray(patch.reminder_days)) settings.reminder_days = patch.reminder_days.filter((d) => Number.isFinite(d) && d > 0).slice(0, 6);
  if (Array.isArray(patch.search_types)) settings.search_types = patch.search_types.filter((t): t is Schedules['search_types'][number] => (PROGRAM_TYPES as readonly string[]).includes(t));
  if (typeof patch.include_likely === 'boolean') settings.include_likely = patch.include_likely;
  persist();
  arm();
  emit('schedules_updated', { schedules: getSchedules() });
  return settings;
}

export function updateJob(job: JobName, patch: { enabled?: boolean; every_minutes?: number }): JobSettings {
  const j = settings.jobs[job];
  if (typeof patch.enabled === 'boolean') j.enabled = patch.enabled;
  if (typeof patch.every_minutes === 'number' && patch.every_minutes >= 1) j.every_minutes = Math.min(Math.round(patch.every_minutes), 7 * 24 * 60);
  persist();
  arm();
  emit('schedules_updated', { schedules: getSchedules() });
  return j;
}

/* ---------- jobs ---------- */

async function rematchAll(reason: string): Promise<string> {
  const list = ownersStore.owners();
  if (!list.length) return 'No saved owners yet';
  let newTotal = 0;
  for (const o of list) {
    const r = await confirmAndMatch(o.profile, true, { fast: true });
    const ids = r.matches.map((m) => m.program_id);
    const fresh = ownersStore.recordMatches(o.owner_id, ids);
    newTotal += fresh.length;
    for (const id of fresh) {
      const p = store.program(id);
      if (p) ownersStore.addAlert(o.owner_id, 'new_match', `New ${p.type === 'grant' ? 'grant' : p.type === 'competition' ? 'prize competition' : 'loan'} that fits you: ${p.name}.`, p.deadline);
    }
    emit('matches_updated', { owner_id: o.owner_id, run_id: r.run_id, count: ids.length, new_program_ids: fresh, reason });
  }
  return `Re-matched ${list.length} owner(s); ${newTotal} new match(es)`;
}

function runImport(): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [importScript], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, timeout: 30000 }, (err) => (err ? reject(err) : resolve()));
  });
}

async function programRefresh(): Promise<string> {
  const before = new Map(store.programs().map((p) => [p.id, JSON.stringify(p)]));
  if (fs.existsSync(desktopData)) await runImport();
  store.reloadPrograms();
  const after = store.programs();
  const added = after.filter((p) => !before.has(p.id)).map((p) => p.id);
  const changed = after.filter((p) => before.has(p.id) && before.get(p.id) !== JSON.stringify(p)).map((p) => p.id);
  const removed = [...before.keys()].filter((id) => !after.some((p) => p.id === id));
  if (added.length || changed.length || removed.length) {
    emit('programs_updated', { added, changed, removed, total: after.length });
    const rm = await rematchAll('programs changed');
    return `${after.length} programs: ${added.length} new, ${changed.length} changed, ${removed.length} removed. ${rm}`;
  }
  return `${after.length} programs, no changes`;
}

async function deadlineCheck(): Promise<string> {
  const today = new Date();
  let sent = 0;
  for (const o of ownersStore.owners()) {
    for (const id of o.matched_program_ids) {
      const p = store.program(id);
      if (!p?.deadline) continue;
      const days = Math.ceil((new Date(p.deadline + 'T23:59:59').getTime() - today.getTime()) / 86400000);
      if (days < 0) continue;
      const threshold = [...settings.reminder_days].sort((a, b) => a - b).find((d) => days <= d);
      if (threshold === undefined) continue;
      const a = ownersStore.addAlert(o.owner_id, 'deadline', `${p.name} closes in ${days} day${days === 1 ? '' : 's'} (${p.deadline}).`, p.deadline, `${o.owner_id}|${p.id}|${threshold}`);
      if (a) sent++;
    }
  }
  return `${sent} reminder(s) sent`;
}

const JOBS: Record<JobName, () => Promise<string>> = {
  program_refresh: programRefresh,
  rematch: () => rematchAll('scheduled'),
  deadline_check: deadlineCheck,
};

/** Run a job now (from a schedule, the app's "Run now" button, or the CLI). */
export async function runJob(job: JobName): Promise<JobSettings> {
  const j = settings.jobs[job];
  if (running.has(job)) return j;
  running.add(job);
  emit('run_started', { job });
  try {
    j.last_summary = await JOBS[job]();
    j.last_status = 'done';
  } catch (e) {
    j.last_summary = `Error: ${(e as Error).message}`;
    j.last_status = 'failed';
  } finally {
    running.delete(job);
    j.last_run_at = new Date().toISOString();
    j.next_run_at = j.enabled && !settings.paused ? new Date(Date.now() + j.every_minutes * 60000).toISOString() : null;
    persist();
    emit('run_finished', { job, status: j.last_status, summary: j.last_summary });
    emit('schedules_updated', { schedules: getSchedules() });
  }
  return j;
}

/** (Re)arm the timers from the settings. */
function arm(): void {
  for (const t of timers.values()) clearInterval(t);
  timers.clear();
  for (const job of JOB_NAMES) {
    const j = settings.jobs[job];
    if (settings.paused || !j.enabled) {
      j.next_run_at = null;
      continue;
    }
    j.next_run_at = new Date(Date.now() + j.every_minutes * 60000).toISOString();
    const t = setInterval(() => void runJob(job), j.every_minutes * 60000);
    t.unref();
    timers.set(job, t);
  }
  watchPrograms();
}

/** Auto-update: re-import as soon as MicroFind's program file changes. */
function watchPrograms(): void {
  if (watching || !settings.watch_programs || !fs.existsSync(desktopData)) return;
  watching = true;
  let debounce: NodeJS.Timeout | null = null;
  fs.watchFile(desktopData, { interval: 2000 }, () => {
    if (!settings.watch_programs || settings.paused) return;
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => void runJob('program_refresh'), 1500);
  });
}

/** Start autoruns (server startup). */
export function startScheduler(): void {
  arm();
}

export function stopScheduler(): void {
  for (const t of timers.values()) clearInterval(t);
  timers.clear();
  if (watching) fs.unwatchFile(desktopData);
  watching = false;
}
