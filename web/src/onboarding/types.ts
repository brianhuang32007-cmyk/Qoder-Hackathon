/**
 * Data shapes for the demo onboarding flow. Field names follow
 * BusinessProfile in AGENTS.md (including memberships[] and goals), so the
 * answers can become a BusinessProfile record without renaming.
 */

export type YesNoUnsure = boolean | null;
export type GroupType = 'cooperative' | 'savings_group' | 'association' | 'other';
export type NeedBy = 'now' | 'within_3_months' | 'later' | 'not_sure';
export type Channel = 'app' | 'sms' | 'whatsapp';
export type Gender = 'woman' | 'man' | 'other' | 'prefer_not_to_say';
export type AgeGroup = 'under_25' | '25_to_35' | '36_to_55' | 'over_55' | 'prefer_not_to_say';
export type SignInMethod = 'password' | 'code' | 'sign_up' | 'reset' | 'sample';

export interface Membership {
  group_type: GroupType;
  name: string;
  borrows_through_it: YesNoUnsure;
}

export interface SetupAnswers {
  agent_name: string;
  /** "KE", "IN", "MX", or "other" (then other_country holds the name). */
  country: string;
  other_country: string;
  region: string;
  town: string;
  business_type: string;
  years_operating: number | null;
  is_registered: YesNoUnsure;
  worker_count: number | null;
  monthly_sales_local: number | null;
  local_currency: string;
  amount_needed: number | null;
  purpose: string;
  need_by: NeedBy | '';
  has_bank_account: YesNoUnsure;
  has_mobile_money: YesNoUnsure;
  memberships: Membership[];
  goals: string;
  optional_traits: { gender?: Gender; age_group?: AgeGroup };
  reminders: boolean;
  reminder_channel: Channel;
  /** Fields the owner answered "I don't know" to or skipped. */
  uncertain_fields: string[];
}

export interface DemoSession {
  owner_id: string;
  name: string;
  contact: string;
  language: string;
  method: SignInMethod;
  signed_in_at: string;
  /** True once the owner pressed "Confirm my profile" (required before matching). */
  profile_confirmed: boolean;
  answers: SetupAnswers | null;
}

export const COUNTRIES: { code: string; currency: string }[] = [
  { code: 'US', currency: 'USD' },
  { code: 'other', currency: '' },
];

export function currencyFor(country: string): string {
  return COUNTRIES.find((c) => c.code === country)?.currency ?? '';
}

export function emptyAnswers(): SetupAnswers {
  return {
    agent_name: '',
    country: '',
    other_country: '',
    region: '',
    town: '',
    business_type: '',
    years_operating: null,
    is_registered: null,
    worker_count: null,
    monthly_sales_local: null,
    local_currency: '',
    amount_needed: null,
    purpose: '',
    need_by: '',
    has_bank_account: null,
    has_mobile_money: null,
    memberships: [],
    goals: '',
    optional_traits: {},
    reminders: true,
    reminder_channel: 'whatsapp',
    uncertain_fields: [],
  };
}

/** Made-up sample owners for "Try a sample owner". Not real people. San Francisco demo. */
export const SAMPLE_OWNERS: { id: string; name: string; label: string; answers: SetupAnswers }[] = [
  {
    id: 'o1',
    name: 'Maria Lopez',
    label: 'La Palma Taqueria, food truck, Mission District',
    answers: {
      ...emptyAnswers(),
      agent_name: 'Money helper',
      country: 'US',
      region: 'California',
      town: 'San Francisco, Mission District',
      business_type: 'food_truck',
      years_operating: 4,
      is_registered: true,
      worker_count: 2,
      monthly_sales_local: 28000,
      local_currency: 'USD',
      amount_needed: 25000,
      purpose: 'A commercial kitchen fridge and equipment for a second truck',
      need_by: 'within_3_months',
      has_bank_account: true,
      has_mobile_money: true,
      memberships: [{ group_type: 'association', name: 'Mission Merchants Association', borrows_through_it: false }],
      goals: 'Run a second truck at weekend markets',
      optional_traits: { gender: 'woman' },
    },
  },
  {
    id: 'o2',
    name: 'Kevin Tran',
    label: 'Sunset Spokes, bike repair, Outer Sunset',
    answers: {
      ...emptyAnswers(),
      agent_name: 'My helper',
      country: 'US',
      region: 'California',
      town: 'San Francisco, Outer Sunset',
      business_type: 'repair_shop',
      years_operating: 1.5,
      is_registered: true,
      worker_count: 1,
      monthly_sales_local: 9000,
      local_currency: 'USD',
      amount_needed: 8000,
      purpose: 'Tools and inventory',
      need_by: 'now',
      has_bank_account: true,
      has_mobile_money: true,
      goals: 'Stock e-bike parts',
      reminder_channel: 'sms',
    },
  },
  {
    id: 'o3',
    name: 'Grace Chen',
    label: 'Golden Thread Alterations, tailoring, Chinatown',
    answers: {
      ...emptyAnswers(),
      agent_name: 'Business buddy',
      country: 'US',
      region: 'California',
      town: 'San Francisco, Chinatown',
      business_type: 'tailor',
      years_operating: 12,
      is_registered: null,
      worker_count: 0,
      monthly_sales_local: 6500,
      local_currency: 'USD',
      amount_needed: 5000,
      purpose: 'Two industrial sewing machines',
      need_by: 'within_3_months',
      has_bank_account: true,
      has_mobile_money: true,
      memberships: [{ group_type: 'savings_group', name: 'Chinatown Lending Circle', borrows_through_it: true }],
      goals: 'Take more wedding and uniform orders',
      optional_traits: { gender: 'woman' },
      uncertain_fields: ['is_registered'],
    },
  },
];
