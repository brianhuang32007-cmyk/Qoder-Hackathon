/**
 * Demo storage: sample programs and owners from JSON files, run logs kept in
 * memory and appended to server/data/runs.jsonl so the CLI and the server
 * share history. Swap for a database later without touching agents.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentName, RunKind, RunLog, RunStatus, RunSummary, SampleOwner } from '@gff/shared';
import type { StoredProgram } from '../types';

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');
const runsFile = path.join(dataDir, 'runs.jsonl');

let programsCache: StoredProgram[] | null = null;
export function programs(): StoredProgram[] {
  programsCache ??= JSON.parse(fs.readFileSync(path.join(dataDir, 'programs.sample.json'), 'utf8')) as StoredProgram[];
  return programsCache;
}
/** Drop the cache so the next read picks up a re-imported programs file. */
export function reloadPrograms(): void {
  programsCache = null;
}
export function program(id: string): StoredProgram | undefined {
  return programs().find((p) => p.id === id);
}

export function sampleOwners(): SampleOwner[] {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'owners.sample.json'), 'utf8')) as SampleOwner[];
}

/* ---------- runs ---------- */

interface StoredRun {
  run: RunSummary;
  steps: RunLog[];
}
const runs = new Map<string, StoredRun>();

function loadRuns(): void {
  if (runs.size || !fs.existsSync(runsFile)) return;
  for (const line of fs.readFileSync(runsFile, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line) as StoredRun;
      runs.set(r.run.run_id, r);
    } catch {
      // Skip a damaged line.
    }
  }
}

export function startRun(run_id: string, kind: RunKind, owner_id: string | null): RunSummary {
  loadRuns();
  const run: RunSummary = {
    run_id,
    kind,
    owner_id,
    status: 'running',
    started_at: new Date().toISOString(),
    finished_at: null,
    step_count: 0,
    total_duration_ms: 0,
    total_cost: 0,
    path: [],
  };
  runs.set(run_id, { run, steps: [] });
  return run;
}

export function addStep(run_id: string, step: RunLog): void {
  const r = runs.get(run_id);
  if (!r) return;
  r.steps.push(step);
  r.run.step_count = r.steps.length;
  r.run.total_duration_ms += step.duration_ms;
  r.run.total_cost += step.cost;
  if (r.run.path[r.run.path.length - 1] !== step.agent_name) r.run.path.push(step.agent_name as AgentName);
}

export function finishRun(run_id: string, status: RunStatus): void {
  const r = runs.get(run_id);
  if (!r) return;
  r.run.status = status;
  r.run.finished_at = new Date().toISOString();
  try {
    fs.appendFileSync(runsFile, JSON.stringify(r) + '\n');
  } catch {
    // Read-only disk: history stays in memory only.
  }
}

export function listRuns(limit = 50): RunSummary[] {
  loadRuns();
  return [...runs.values()].map((r) => r.run).sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, limit);
}

export function getRun(run_id: string): StoredRun | undefined {
  loadRuns();
  return runs.get(run_id);
}

export function allSteps(): RunLog[] {
  loadRuns();
  return [...runs.values()].flatMap((r) => r.steps);
}
