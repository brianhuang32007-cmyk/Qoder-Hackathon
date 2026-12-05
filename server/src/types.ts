/**
 * Server-side extensions of the shared records for the personal-agent
 * framing in AGENTS.md (memberships[], goals) and the sample data imported
 * from MicroFind. Kept here so shared/ stays untouched until it is updated.
 */
import type { BusinessProfile, EligibilityRule, RuleCheck, SampleProgram, TrustRating } from '@gff/shared';

export type GroupType = 'cooperative' | 'savings_group' | 'association' | 'other';

export interface Membership {
  group_type: GroupType;
  name: string;
  borrows_through_it: boolean | null;
}

/** BusinessProfile plus the AGENTS.md additions. */
export interface OwnerProfile extends BusinessProfile {
  /** Neighborhood within the city, when the app sends it separately (e.g. "Mission District"). */
  neighborhood?: string;
  memberships?: Membership[];
  goals?: string;
}
export type DraftOwnerProfile = Partial<OwnerProfile>;

/** Extra rule checks the MicroFind sample data needs. */
export type ExtRuleCheck =
  | RuleCheck
  | { kind: 'member_of'; group_type: GroupType }
  | { kind: 'max_years_operating'; value: number }
  | { kind: 'min_monthly_sales'; value: number; currency: string }
  | { kind: 'city_in'; values: string[] }
  | { kind: 'neighborhood_in'; values: string[] };

export interface ExtEligibilityRule extends Omit<EligibilityRule, 'check'> {
  check: ExtRuleCheck;
}

/** Program as stored in server/data/programs.sample.json. */
export interface StoredProgram extends Omit<SampleProgram, 'eligibility_rules' | 'is_sample'> {
  eligibility_rules: ExtEligibilityRule[];
  is_sample: boolean;
  /** A real program checked against its official page (sourceLink). */
  is_real?: boolean;
  trust_rating: TrustRating;
  late_payment: string | null;
  early_repayment: string | null;
}

/** Owner's own notes from MicroFind's memory system (Profile > Memory). Owner-provided, never verified. */
export interface MemoryNote {
  title: string;
  body: string;
  tags: string[];
}
export interface OwnerMemory {
  /** Plain-text block the owner allowed the agent to use. */
  context?: string;
  notes?: MemoryNote[];
}
