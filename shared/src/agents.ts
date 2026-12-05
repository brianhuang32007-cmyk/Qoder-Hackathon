/**
 * The orchestrator and eight worker agents (AGENTS.md <agent_system>).
 * Do not add or remove agents without the project owner's approval.
 */
export const AGENT_NAMES = [
  'orchestrator',
  'profile',
  'scout',
  'trust',
  'matching',
  'terms',
  'application',
  'deadline',
  'records',
] as const;
export type AgentName = (typeof AGENT_NAMES)[number];

/** Agents implemented (mock or real) in the first version. Others show as "coming later". */
export const FIRST_VERSION_AGENTS: readonly AgentName[] = ['orchestrator', 'profile', 'matching', 'terms'];

/**
 * Operator-facing state of one agent (Agent Status Board).
 * Status colors always come with a word: green done, blue running,
 * yellow needs review, red failed.
 */
export type AgentState = 'idle' | 'running' | 'failed' | 'waiting_for_review';

/**
 * Owner-facing plain names (AGENTS.md screen 5 "Agents at work").
 * i18n key: "agent.<name>.plain_name". English defaults listed for reference only.
 */
export const AGENT_PLAIN_NAME_DEFAULTS: Record<AgentName, string> = {
  orchestrator: 'Organizer',
  profile: 'Listener',
  scout: 'Finder',
  trust: 'Checker',
  matching: 'Matcher',
  terms: 'Cost helper',
  application: 'Paper helper',
  deadline: 'Reminder',
  records: 'Sales notebook',
};
