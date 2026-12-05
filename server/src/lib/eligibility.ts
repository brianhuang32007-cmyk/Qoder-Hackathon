/**
 * Eligibility in ordinary code (AGENTS.md "Keeping it cheap", guardrail 1).
 * Each rule returns pass, fail, or unknown (a fact is missing or the owner
 * said "I don't know"). Unknown makes the match "likely", never a guess.
 */
import type { RuleResult } from '@gff/shared';
import type { ExtEligibilityRule, OwnerProfile } from '../types';

export interface RuleOutcome {
  rule: ExtEligibilityRule;
  result: RuleResult;
  /** Profile field the rule needs, for follow-up questions. */
  field: string | null;
}

const isUnknown = (p: OwnerProfile, field: string, value: unknown) =>
  value === null || value === undefined || value === '' || (p.uncertain_fields as string[] | undefined)?.includes(field);

export function checkRule(rule: ExtEligibilityRule, p: OwnerProfile): RuleOutcome {
  const c = rule.check;
  const out = (result: RuleResult, field: string | null): RuleOutcome => ({ rule, result, field });
  const cmp = (field: string, value: unknown, ok: (v: never) => boolean) =>
    isUnknown(p, field, value) ? out('unknown', field) : out(ok(value as never) ? 'pass' : 'fail', field);

  switch (c.kind) {
    case 'country_in':
      return cmp('country', p.country, (v: string) => c.values.includes(v));
    case 'region_in':
      return cmp('region', p.region, (v: string) => c.values.some((r) => r.toLowerCase() === v.toLowerCase()));
    case 'business_type_in':
      return cmp('business_type', p.business_type, (v: string) => c.values.includes(v));
    case 'min_years_operating':
      return cmp('years_operating', p.years_operating, (v: number) => v >= c.value);
    case 'max_years_operating':
      return cmp('years_operating', p.years_operating, (v: number) => v <= c.value);
    case 'max_worker_count':
      return cmp('worker_count', p.worker_count, (v: number) => v <= c.value);
    case 'amount_needed_between':
      return cmp('amount_needed', p.amount_needed, (v: number) => v >= c.min && v <= c.max);
    case 'max_monthly_sales':
      return cmp('monthly_sales_local', p.monthly_sales_local, (v: number) => v <= c.value);
    case 'min_monthly_sales':
      return cmp('monthly_sales_local', p.monthly_sales_local, (v: number) => v >= c.value);
    case 'must_be_registered':
      return cmp('is_registered', p.is_registered, (v: boolean) => v === true);
    case 'requires_mobile_money':
      return cmp('has_mobile_money', p.has_mobile_money, (v: boolean) => v === true);
    case 'requires_bank_account':
      return cmp('has_bank_account', p.has_bank_account, (v: boolean) => v === true);
    case 'gender_is':
      return cmp('optional_traits', p.optional_traits?.gender, (v: string) => v === c.value);
    case 'age_group_in':
      return cmp('optional_traits', p.optional_traits?.age_group, (v: string) => c.values.includes(v as never));
    case 'city_in': {
      // Accept the city itself, a "City, Neighborhood" town, or a known neighborhood of that city.
      const place = `${p.town ?? ''} ${p.neighborhood ?? ''}`.toLowerCase().trim();
      if (!place) return out('unknown', 'town');
      const hit = c.values.some((v) => place.includes(v.toLowerCase()) || (NEIGHBORHOODS[v.toLowerCase()] ?? []).some((n) => place.includes(n)));
      return out(hit ? 'pass' : 'fail', 'town');
    }
    case 'neighborhood_in': {
      const place = `${p.neighborhood ?? ''} ${p.town ?? ''}`.toLowerCase().trim();
      if (!place || !p.neighborhood && !/,/.test(p.town ?? '') && !c.values.some((v) => place.includes(v.toLowerCase()))) return out('unknown', 'neighborhood');
      return out(c.values.some((v) => place.includes(v.toLowerCase())) ? 'pass' : 'fail', 'neighborhood');
    }
    case 'member_of': {
      if ((p.uncertain_fields as string[] | undefined)?.includes('memberships')) return out('unknown', 'memberships');
      const ms = p.memberships ?? [];
      return out(ms.some((m) => m.group_type === c.group_type) ? 'pass' : 'fail', 'memberships');
    }
    case 'manual':
      return out('unknown', null);
  }
}

/** Neighborhoods that count as being in a city (demo: San Francisco). Lower case. */
const NEIGHBORHOODS: Record<string, string[]> = {
  'san francisco': ['mission district', 'mission', 'outer sunset', 'inner sunset', 'sunset', 'chinatown', 'bayview', 'tenderloin', 'richmond', 'soma', 'north beach', 'excelsior', 'castro', 'haight', 'nob hill', 'potrero hill', 'dogpatch', 'marina', 'japantown', 'visitacion valley'],
};

/** Plain question to ask when a rule's fact is unknown (sent back through the Profile Agent). */
export const FOLLOW_UP_QUESTIONS: Record<string, string> = {
  country: 'Which country is your business in?',
  region: 'Which state is your business in?',
  town: 'Which city is your business in?',
  neighborhood: 'Which neighborhood is your business in?',
  business_type: 'What kind of business do you run?',
  years_operating: 'How many years has your business been running?',
  worker_count: 'How many people work with you?',
  amount_needed: 'How much money do you need?',
  monthly_sales_local: 'About how much do you sell in a month?',
  is_registered: 'Is your business formally registered?',
  has_mobile_money: 'Do you use mobile money?',
  has_bank_account: 'Do you have a bank account?',
  optional_traits: 'Some programs are only for women or young people. Would you like to tell us your gender or age group? You can skip this.',
  memberships: 'Are you part of a lending circle, cooperative, or merchants association?',
};
