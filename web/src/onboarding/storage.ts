/**
 * Demo storage: everything lives in the browser (local storage). No database,
 * no server. Wrapped in try/catch so the flow still works for one visit if
 * storage is blocked. When the app's data module exists, swap these calls
 * for it; screens only use load/save/clearAll.
 */
import type { DemoSession, SetupAnswers } from './types';

const KEY = 'gff.onboarding.v1';

export interface StoredOnboarding {
  language: string;
  session: DemoSession | null;
  /** Profile setup in progress, so the owner can finish later. */
  draft: SetupAnswers | null;
  draftStep: number;
}

export function load(): Partial<StoredOnboarding> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Partial<StoredOnboarding>) : {};
  } catch {
    return {};
  }
}

export function save(patch: Partial<StoredOnboarding>): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch }));
  } catch {
    // Storage unavailable (private mode, quota). The flow keeps working in memory.
  }
}

export function clearAll(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

export function newOwnerId(): string {
  try {
    return `owner-${crypto.randomUUID()}`;
  } catch {
    return `owner-${Date.now().toString(36)}`;
  }
}
