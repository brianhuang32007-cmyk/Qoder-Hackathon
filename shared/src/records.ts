/**
 * Data records from AGENTS.md <data_records>.
 * Field names are kept exactly as in AGENTS.md (snake_case). Do not rename.
 * Where AGENTS.md writes "a or b" (for example "program_id or pasted_offer"),
 * both fields exist and exactly one is non-null.
 *
 * Conventions
 *  - Dates: ISO 8601 strings. ISODate = "YYYY-MM-DD", ISODateTime = full timestamp.
 *  - Country: ISO 3166-1 alpha-2 code ("KE", "IN", "MX").
 *  - Currency: ISO 4217 code ("KES", "INR", "MXN", "USD").
 *  - Money amounts: plain numbers in the stated currency (not minor units).
 *  - Rates: percentages as numbers (24 means 24%).
 *  - Language: BCP 47 short code ("en", "sw", "hi", "es").
 */

import type { ChecklistItemCode, TrapFlagCode, WarningFlagCode, TrustReasonCode } from './codes';
import type { AgentName } from './agents';

export type ISODate = string;
export type ISODateTime = string;
export type CountryCode = string;
export type CurrencyCode = string;
export type LanguageCode = string;

/* ------------------------------------------------------------------ */
/* BusinessProfile                                                     */
/* ------------------------------------------------------------------ */

/** Optional personal traits. Always optional; asked only with an explanation. */
export interface OptionalTraits {
  gender?: 'woman' | 'man' | 'other' | 'prefer_not_to_say';
  age_group?: 'under_25' | '25_to_35' | '36_to_55' | 'over_55' | 'prefer_not_to_say';
  /** Free-form extra traits some programs target, for example "refugee", "disability". */
  other?: string[];
}

/** Profile fields that may be marked uncertain ("I don't know", rough answers). */
export type ProfileField =
  | 'country'
  | 'region'
  | 'town'
  | 'business_type'
  | 'years_operating'
  | 'is_registered'
  | 'monthly_sales_local'
  | 'local_currency'
  | 'worker_count'
  | 'amount_needed'
  | 'purpose'
  | 'has_bank_account'
  | 'has_mobile_money'
  | 'languages'
  | 'optional_traits';

export interface BusinessProfile {
  id: string;
  owner_id: string;
  country: CountryCode;
  region: string;
  town: string;
  /** Plain category, e.g. "vegetable_seller", "tailor", "food_stall". See BUSINESS_TYPES. */
  business_type: string;
  /** null = unknown. */
  years_operating: number | null;
  /** null = unknown. Never required to continue. */
  is_registered: boolean | null;
  monthly_sales_local: number | null;
  local_currency: CurrencyCode;
  worker_count: number | null;
  /** In local_currency. */
  amount_needed: number | null;
  purpose: string;
  has_bank_account: boolean | null;
  has_mobile_money: boolean | null;
  languages: LanguageCode[];
  optional_traits: OptionalTraits;
  uncertain_fields: ProfileField[];
  updated_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* FundingProgram                                                      */
/* ------------------------------------------------------------------ */

export type ProgramType = 'grant' | 'microloan' | 'crowdfunded_loan' | 'competition';
export type LoanProgramType = 'microloan' | 'crowdfunded_loan';
export type ApplyRoute = 'direct' | 'field_partner';
export type ProgramStatus = 'open' | 'closed' | 'pending_review';

/**
 * Machine-readable form of one eligibility rule, evaluated by
 * server/src/lib/eligibility.ts in ordinary code (never by a model).
 * 'manual' means the rule cannot be checked in code; it yields "likely".
 */
export type RuleCheck =
  | { kind: 'country_in'; values: CountryCode[] }
  | { kind: 'region_in'; values: string[] }
  | { kind: 'business_type_in'; values: string[] }
  | { kind: 'min_years_operating'; value: number }
  | { kind: 'max_worker_count'; value: number }
  | { kind: 'amount_needed_between'; min: number; max: number; currency: CurrencyCode }
  | { kind: 'max_monthly_sales'; value: number; currency: CurrencyCode }
  | { kind: 'must_be_registered' }
  | { kind: 'requires_mobile_money' }
  | { kind: 'requires_bank_account' }
  | { kind: 'gender_is'; value: NonNullable<OptionalTraits['gender']> }
  | { kind: 'age_group_in'; values: NonNullable<OptionalTraits['age_group']>[] }
  | { kind: 'manual' };

/** "rule text + source link" from AGENTS.md, plus an id and a machine check. */
export interface EligibilityRule {
  id: string;
  /** Exact rule text as written by the program (guardrail 1). */
  text: string;
  source_link: string;
  check: RuleCheck;
}

export type RatePeriod = 'day' | 'week' | 'month' | 'year';
/** flat = on the full starting amount; declining = only on what is still owed. */
export type InterestMethod = 'flat' | 'declining';

export interface InterestRate {
  /** Percent per `period`, as quoted by the lender. */
  rate: number;
  period: RatePeriod;
  method: InterestMethod;
}

export type FeeTiming =
  /** Taken out of the money before the owner receives it (a known trap). */
  | 'deducted_upfront'
  /** Paid separately before or at disbursement. */
  | 'paid_upfront'
  /** Charged with every payment. */
  | 'per_payment'
  /** Required savings or deposit held by the lender. */
  | 'required_savings';

export interface Fee {
  name: string;
  /** Fixed amount in the program currency, or null when given as a percent. */
  amount: number | null;
  /** Percent of the amount borrowed, or null when given as a fixed amount. */
  percent: number | null;
  timing: FeeTiming;
}

export type PaymentFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'once';

export interface RepaymentTerm {
  /** Number of payments. */
  payment_count: number;
  frequency: PaymentFrequency;
  /** Payments skipped at the start before the first one is due. */
  grace_payments: number;
}

export interface FundingProgram {
  id: string;
  name: string;
  provider: string;
  type: ProgramType;
  countries: CountryCode[];
  regions: string[];
  amount_min: number;
  amount_max: number;
  currency: CurrencyCode;
  eligibility_rules: EligibilityRule[];
  /** null for grants and competitions. */
  interest_rate: InterestRate | null;
  fees: Fee[];
  /** null for grants and competitions. */
  repayment_term: RepaymentTerm | null;
  /** null = rolling, no fixed deadline. */
  deadline: ISODate | null;
  required_documents: string[];
  apply_route: ApplyRoute;
  field_partner_name: string | null;
  application_link: string | null;
  languages: LanguageCode[];
  status: ProgramStatus;
  last_verified: ISODate;
}

/**
 * Demo-only display extension. NOT part of the AGENTS.md data record.
 * Added so cards can show a short story line and a "Sample" label.
 * Pending owner approval per AGENTS.md ("ask before changing data records").
 * server/data/programs.sample.json stores SampleProgram objects.
 */
export interface SampleProgram extends FundingProgram {
  /** One short warm line for the card, plain words, e.g. "Small loans for women who sell food in local markets." */
  summary: string;
  /** Always true in demo data. Screens must show the "Sample" label when true. */
  is_sample: true;
}

/* ------------------------------------------------------------------ */
/* TrustReport                                                         */
/* ------------------------------------------------------------------ */

export type TrustRating = 'verified' | 'unverified' | 'suspicious';

export interface TrustReason {
  code: TrustReasonCode;
  /** Plain English detail. UI shows the fixed i18n text for `code` first. */
  detail: string;
}

export interface TrustReport {
  id: string;
  program_id: string | null;
  pasted_offer: string | null;
  rating: TrustRating;
  reasons: TrustReason[];
  checked_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Match                                                               */
/* ------------------------------------------------------------------ */

export type MatchStatus = 'qualifies' | 'likely' | 'no';
export type RuleResult = 'pass' | 'fail' | 'unknown';

/** Links a match reason to the saved rule text (guardrail 1). */
export interface RuleReference {
  rule_id: string;
  rule_text: string;
  source_link: string;
  result: RuleResult;
}

export interface Match {
  id: string;
  profile_id: string;
  program_id: string;
  status: MatchStatus;
  /** One plain sentence, e.g. "You qualify because you run a farm in western Kenya and need under $1,000." */
  reason: string;
  rule_references: RuleReference[];
  /** 1 = first. Grants first, then lowest-cost loans, then fit and deadline. */
  rank: number;
  created_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* TermsReport                                                         */
/* ------------------------------------------------------------------ */

export interface TermsReport {
  id: string;
  program_id: string | null;
  pasted_offer: string | null;
  /** Yearly cost in percent, computed in code (loanMath.ts). null if not computable. */
  apr: number | null;
  /** Owner's local currency. */
  total_repaid_local: number | null;
  /** Owner's local currency, per payment. */
  payment_amount: number | null;
  payment_frequency: PaymentFrequency | null;
  currency_risk: 'yes' | 'no';
  warning_flags: WarningFlagCode[];
  created_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* ClearTerms (fine print check)                                       */
/* ------------------------------------------------------------------ */

export interface ClearTermsLine {
  checklist_item: ChecklistItemCode;
  /** Plain-language fact with a number, or "Not stated". */
  plain_fact: string;
  /** Numeric value when there is one (local currency or percent), else a short string, else null. */
  value: number | string | null;
  /** Exact words from the offer this line came from. null when not stated. */
  source_quote: string | null;
  status: 'stated' | 'not_stated';
  trap_flag: TrapFlagCode | null;
}

export interface ClearTerms {
  id: string;
  program_id: string | null;
  uploaded_offer: string | null;
  /** Always 16 lines, one per CHECKLIST_ITEM_CODES entry, in that order. */
  lines: ClearTermsLine[];
  money_in_hand: number | null;
  total_repaid: number | null;
  extra_cost: number | null;
  yearly_rate: number | null;
  /** "Ask before you sign" questions, worded so the owner can read them aloud. */
  questions_to_ask: string[];
  created_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* ApplicationDraft                                                    */
/* ------------------------------------------------------------------ */

export interface ChecklistEntry {
  item: string;
  have_it: boolean;
}

export interface DraftedAnswer {
  question: string;
  /** Uses only facts the owner gave. Never invented. */
  answer: string;
  /** Language the program requires. */
  language: LanguageCode;
}

export type ApplicationStatus = 'drafting' | 'ready_for_review' | 'submitted_by_owner';

export interface ApplicationDraft {
  id: string;
  profile_id: string;
  program_id: string;
  apply_route: ApplyRoute;
  checklist: ChecklistEntry[];
  drafted_answers: DraftedAnswer[];
  /** Same draft in the owner's language so they know what they are sending. */
  owner_language_version: string;
  flagged_items: string[];
  status: ApplicationStatus;
  deadline: ISODate | null;
}

/* ------------------------------------------------------------------ */
/* Alert                                                               */
/* ------------------------------------------------------------------ */

export type AlertType = 'deadline' | 'new_match' | 'missing_item';
export type AlertChannel = 'app' | 'sms' | 'whatsapp';

export interface Alert {
  id: string;
  owner_id: string;
  type: AlertType;
  message: string;
  channel: AlertChannel;
  due_date: ISODate | null;
  /** null = not sent yet. In demo, sending is simulated. */
  sent_at: ISODateTime | null;
}

/* ------------------------------------------------------------------ */
/* SalesEntry and BusinessSummary                                      */
/* ------------------------------------------------------------------ */

export interface SalesEntry {
  id: string;
  owner_id: string;
  date: ISODate;
  type: 'sale' | 'expense';
  amount_local: number;
  note: string;
  /** Owner's original words, always kept. */
  original_message: string;
  created_at: ISODateTime;
}

export interface BusinessSummary {
  id: string;
  owner_id: string;
  /** "YYYY-MM". */
  month: string;
  total_sales: number;
  total_expenses: number;
  days_recorded: number;
  /** Always true. Shown as "self-reported" on every summary. */
  self_reported: true;
  created_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* NextStep                                                            */
/* ------------------------------------------------------------------ */

export type NextStepCode =
  | 'choose_language'
  | 'finish_profile'
  | 'confirm_profile'
  | 'see_matches'
  | 'check_loan_cost'
  | 'check_fine_print'
  | 'get_papers_ready'
  | 'review_draft'
  | 'apply_now'
  | 'deadline_soon'
  | 'add_sales'
  | 'all_done';

export interface NextStep {
  owner_id: string;
  step_code: NextStepCode;
  /** i18n key, e.g. "next_step.confirm_profile.title". Web translates it. */
  title_key: string;
  /** A route path from ROUTES (shared/src/routes.ts), possibly with params filled in. */
  target_screen: string;
  updated_at: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* RunLog                                                              */
/* ------------------------------------------------------------------ */

export type RunStatus = 'running' | 'done' | 'failed' | 'needs_review';

export interface RunLog {
  id: string;
  run_id: string;
  agent_name: AgentName;
  input_summary: string;
  output_summary: string;
  status: RunStatus;
  duration_ms: number;
  tokens_used: number;
  /** USD. 0 in mock mode. */
  cost: number;
  timestamp: ISODateTime;
}
