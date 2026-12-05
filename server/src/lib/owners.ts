/**
 * Owners the agents keep watch for (autoruns need the confirmed profile),
 * their last matches, and their alerts. Stored only on this computer in
 * server/data/state.json (git-ignored). Demo storage; swap for a database later.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import type { Alert, AlertType } from '@gff/shared';
import { emit } from './events';
import type { OwnerMemory, OwnerProfile } from '../types';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/state.json');

export interface OwnerRecord {
  owner_id: string;
  profile: OwnerProfile;
  /** Program ids matched last time, to spot new matches. */
  matched_program_ids: string[];
  saved_at: string;
  last_matched_at: string | null;
  /** Owner's notes they allowed the agent to use (optional). */
  memory?: OwnerMemory | null;
}

interface State {
  owners: Record<string, OwnerRecord>;
  alerts: Alert[];
  /** "owner|program|days" keys already alerted, so reminders are not repeated. */
  sent_reminders: string[];
}

let state: State | null = null;
function load(): State {
  if (state) return state;
  try {
    state = JSON.parse(fs.readFileSync(file, 'utf8')) as State;
  } catch {
    state = { owners: {}, alerts: [], sent_reminders: [] };
  }
  state.sent_reminders ??= [];
  return state;
}
function persist(): void {
  try {
    fs.writeFileSync(file, JSON.stringify(load(), null, 2));
  } catch {
    // Read-only disk: keep in memory.
  }
}

export function saveOwner(profile: OwnerProfile, memory?: OwnerMemory | null): OwnerRecord {
  const s = load();
  const id = profile.owner_id || 'owner';
  const prev = s.owners[id];
  s.owners[id] = {
    owner_id: id,
    profile,
    matched_program_ids: prev?.matched_program_ids ?? [],
    saved_at: new Date().toISOString(),
    last_matched_at: prev?.last_matched_at ?? null,
    memory: memory === undefined ? (prev?.memory ?? null) : memory,
  };
  persist();
  return s.owners[id];
}

export function owners(): OwnerRecord[] {
  return Object.values(load().owners);
}
export function owner(id: string): OwnerRecord | undefined {
  return load().owners[id];
}

/** Record this match result; returns program ids that are new since last time. */
export function recordMatches(owner_id: string, program_ids: string[]): string[] {
  const s = load();
  const rec = s.owners[owner_id];
  if (!rec) return [];
  const isFirst = rec.last_matched_at === null;
  const fresh = isFirst ? [] : program_ids.filter((id) => !rec.matched_program_ids.includes(id));
  rec.matched_program_ids = program_ids;
  rec.last_matched_at = new Date().toISOString();
  persist();
  return fresh;
}

export function addAlert(owner_id: string, type: AlertType, message: string, due_date: string | null = null, dedupeKey?: string): Alert | null {
  const s = load();
  if (dedupeKey) {
    if (s.sent_reminders.includes(dedupeKey)) return null;
    s.sent_reminders.push(dedupeKey);
  }
  const rec = s.owners[owner_id];
  const alert: Alert = {
    id: randomUUID(),
    owner_id,
    type,
    message,
    channel: 'app',
    due_date,
    // Sending by SMS or WhatsApp is simulated in the demo; in-app alerts are "sent" when created.
    sent_at: new Date().toISOString(),
  };
  void rec;
  s.alerts.unshift(alert);
  s.alerts = s.alerts.slice(0, 500);
  persist();
  emit('alert', { alert });
  return alert;
}

export function alerts(owner_id?: string): Alert[] {
  const all = load().alerts;
  return owner_id ? all.filter((a) => a.owner_id === owner_id) : all;
}

export function clearAlerts(owner_id: string): void {
  const s = load();
  s.alerts = s.alerts.filter((a) => a.owner_id !== owner_id);
  persist();
}
