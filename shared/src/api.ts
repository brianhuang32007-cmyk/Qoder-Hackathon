/**
 * REST API request and response types. Endpoint documentation: docs/API.md.
 * All endpoints are under /api, JSON in and out.
 * Errors: non-2xx status with body ApiError.
 */
import type { AgentName, AgentState } from './agents';
import type {
  AlertChannel,
  BusinessProfile,
  ClearTerms,
  CountryCode,
  CurrencyCode,
  ISODate,
  ISODateTime,
  LanguageCode,
  Match,
  NextStep,
  ProgramStatus,
  ProgramType,
  RunLog,
  RunStatus,
  SampleProgram,
  TermsReport,
  TrustRating,
  TrustReport,
} from './records';

/* ---------- common ---------- */

export interface ApiError {
  error: {
    /** Stable machine code, e.g. "bad_request", "not_found", "agent_failed". */
    code: string;
    /** Plain English message for logs and operator view. Owner screens show i18n "error.*" text instead. */
    message: string;
  };
}

/** A profile under construction during the Profile Agent chat. */
export type DraftProfile = Partial<BusinessProfile>;

/* ---------- GET /api/health ---------- */

export interface HealthResponse {
  ok: true;
  /** true when MODEL_API_KEY is unset (or mock forced on); agents return canned results. */
  mock_mode: boolean;
  /** Always true in this build. */
  demo: true;
  time: ISODateTime;
}

/* ---------- GET /api/programs ---------- */

export interface ProgramsQuery {
  country?: CountryCode;
  type?: ProgramType;
  /** Default "open". Owners only see open + verified programs; operator may pass any. */
  status?: ProgramStatus | 'all';
  /** Free text search over name, provider, summary (operator Program Database). */
  q?: string;
}

export interface ProgramsResponse {
  programs: SampleProgram[];
  /** Trust rating per program id. Missing id = not checked yet (treat as unverified). */
  trust: Record<string, TrustRating>;
  /** Always true in demo. UI shows "Sample data" notice. */
  sample_data: true;
}

/* ---------- GET /api/programs/:id ---------- */

export interface ProgramDetailResponse {
  program: SampleProgram;
  trust: TrustReport | null;
  /** Terms for loan programs computed against a default amount (amount_min) in program currency; null for grants. */
  terms: TermsReport | null;
  sample_data: true;
}

/* ---------- POST /api/profile/chat ---------- */

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ProfileChatRequest {
  messages: ChatTurn[];
  language: LanguageCode;
  profile?: DraftProfile;
}

export interface ProfileChatResponse {
  /** Next short question or confirmation, in `language`. */
  reply: string;
  /** Profile with any new facts merged in. */
  profile: DraftProfile;
  /** true when every required field has an answer (possibly uncertain). Screen then shows the confirm checkpoint. */
  done: boolean;
}

/* ---------- POST /api/profile/confirm (human checkpoint) ---------- */

export interface ProfileConfirmRequest {
  /** Complete profile the owner has explicitly confirmed. */
  profile: BusinessProfile;
  /** Must be true; the server rejects the call otherwise (owner confirms before matching runs). */
  confirmed: true;
}

export interface ProfileConfirmResponse {
  run_id: string;
  profile: BusinessProfile;
  matches: Match[];
  /** TermsReport for every loan among the matches (status qualifies or likely). */
  terms: TermsReport[];
  follow_up_questions: string[];
  next_step: NextStep;
}

/* ---------- POST /api/match ---------- */

export interface MatchRequest {
  profile: BusinessProfile;
}

export interface MatchResponse {
  run_id: string;
  matches: Match[];
  /** Questions whose answer would change a result (sent back through the Profile Agent). */
  follow_up_questions: string[];
}

/* ---------- POST /api/terms ---------- */

export interface TermsRequest {
  program_ids: string[];
  profile: BusinessProfile;
  /** Amount to evaluate, in profile.local_currency. Defaults to profile.amount_needed. */
  amount_local?: number;
}

export type TermsResponse = TermsReport[];

/* ---------- POST /api/fineprint ---------- */

export interface FinePrintRequest {
  /** Pasted offer text. (Photo/PDF reading is a later feature; mock mode returns canned results.) */
  text: string;
  language: LanguageCode;
  local_currency: CurrencyCode;
  /** When opened from a Program detail page. */
  program_id?: string;
}

export type FinePrintResponse = ClearTerms;

/* ---------- POST /api/scamcheck ---------- */

export interface ScamCheckRequest {
  text: string;
  language?: LanguageCode;
}

export type ScamCheckResponse = TrustReport;

/* ---------- POST /api/next-step ---------- */

/** What the browser knows about the owner's progress (kept in localStorage). */
export interface OwnerState {
  language_chosen: boolean;
  profile_confirmed: boolean;
  matches_seen: boolean;
  loan_checked: boolean;
  fine_print_checked: boolean;
  papers_uploaded: boolean;
  draft_reviewed: boolean;
  application_started_program_id: string | null;
  /** Nearest deadline among saved or started programs. */
  nearest_deadline: ISODate | null;
  sales_entries_count: number;
}

export interface NextStepRequest {
  owner_id: string;
  profile: DraftProfile | null;
  state: OwnerState;
}

export type NextStepResponse = NextStep;

/* ---------- GET /api/runs, GET /api/runs/:run_id ---------- */

export type RunKind = 'owner_match' | 'profile_chat' | 'terms' | 'fine_print' | 'scam_check' | 'scheduled_scout' | 'manual';

export interface RunSummary {
  run_id: string;
  kind: RunKind;
  owner_id: string | null;
  status: RunStatus;
  started_at: ISODateTime;
  finished_at: ISODateTime | null;
  step_count: number;
  total_duration_ms: number;
  total_cost: number;
  /** Agents in the order they ran (Workflow Graph path). */
  path: AgentName[];
}

export interface RunsResponse {
  runs: RunSummary[];
}

export interface RunDetailResponse {
  run: RunSummary;
  steps: RunLog[];
}

/* ---------- GET /api/agents/status ---------- */

export interface AgentStatus {
  agent: AgentName;
  state: AgentState;
  last_run_at: ISODateTime | null;
  /** 0..1. null when the agent has never run. */
  success_rate: number | null;
  runs_total: number;
  /** true for agents implemented in this build (FIRST_VERSION_AGENTS). */
  enabled: boolean;
  /** i18n key for the owner-facing "what it is doing now" line, e.g. "agent.matching.activity.checking". */
  activity_key: string;
  current_run_id: string | null;
}

export interface AgentsStatusResponse {
  agents: AgentStatus[];
  mock_mode: boolean;
  schedules_paused: boolean;
}

/* ---------- GET /api/review-queue, POST /api/review-queue/:id ---------- */

export type ReviewItemKind = 'program' | 'suspicious_listing' | 'low_confidence_match' | 'failed_step';
export type ReviewItemStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewItem {
  id: string;
  kind: ReviewItemKind;
  title: string;
  summary: string;
  program_id: string | null;
  run_id: string | null;
  trust_rating: TrustRating | null;
  status: ReviewItemStatus;
  created_at: ISODateTime;
  decided_at: ISODateTime | null;
}

export interface ReviewQueueResponse {
  items: ReviewItem[];
}

export interface ReviewDecisionRequest {
  action: 'approve' | 'reject';
  note?: string;
}

export type ReviewDecisionResponse = ReviewItem;

/* ---------- GET /api/metrics ---------- */

export interface MetricsResponse {
  owners_served: number;
  matches_made: number;
  drafts_completed: number;
  /** Sum of amount_max of matched programs, converted to USD with fixed demo rates. */
  total_funding_matched_usd: number;
  scams_blocked: number;
  cost_per_run_usd: number;
  /** 0..1 */
  error_rate: number;
  /** Programs loaded per country (Coverage Map). */
  coverage: Record<CountryCode, number>;
  sample_data: true;
}

/* ---------- GET /api/sample-owners ---------- */

export interface SampleOwner {
  owner_id: string;
  /** Fictional display name. */
  display_name: string;
  /** Fictional demo phone number. */
  phone: string;
  language: LanguageCode;
  /** One short line for the sign-in button, plain English (i18n key "sample_owner.<owner_id>" preferred). */
  tagline: string;
  profile: BusinessProfile;
}

export interface SampleOwnersResponse {
  owners: SampleOwner[];
}

/* ---------- Operator controls (mock-only in demo) ---------- */

export interface AgentRunRequest {
  /** Optional profile for owner-loop agents; scheduled agents ignore it. */
  profile?: BusinessProfile;
}

export interface AgentRunResponse {
  run_id: string;
}

export interface ControlsRequest {
  schedules_paused?: boolean;
  /** Force mock mode on even when a key is set. Cannot force real mode without a key. */
  force_mock?: boolean;
}

export interface ControlsResponse {
  schedules_paused: boolean;
  mock_mode: boolean;
}

/* ---------- Simulated reminders channel (demo) ---------- */

export interface ReminderPrefs {
  enabled: boolean;
  channel: AlertChannel;
}
