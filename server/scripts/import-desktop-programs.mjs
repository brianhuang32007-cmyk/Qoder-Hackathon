#!/usr/bin/env node
/**
 * Converts MicroFind's sample programs (desktop/app/data.js) into the
 * backend's SampleProgram format (server/data/programs.sample.json), so the
 * desktop app and the agent backend always use the same sample data.
 *
 *   node server/scripts/import-desktop-programs.mjs
 *
 * data.js is project code (plain JS that sets window.MF). It runs here in a
 * vm sandbox with only a fake `window`.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const src = path.join(root, 'desktop/app/data.js');
const outPrograms = path.join(root, 'server/data/programs.sample.json');
const outOwners = path.join(root, 'server/data/owners.sample.json');

const sandbox = { window: {}, console };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(src, 'utf8'), sandbox, { filename: 'data.js' });
const MF = sandbox.window.MF;
if (!MF || !Array.isArray(MF.PROGRAMS)) throw new Error('desktop/app/data.js did not define MF.PROGRAMS');

/** MicroFind business types -> backend BUSINESS_TYPES codes. */
const TYPE_MAP = {
  food: ['food_truck', 'restaurant'],
  food_truck: ['food_truck'],
  restaurant: ['restaurant'],
  retail: ['retail_shop'],
  retail_shop: ['retail_shop'],
  salon: ['salon'],
  tailoring: ['tailor'],
  tailor: ['tailor'],
  repair: ['repair_shop'],
  repair_shop: ['repair_shop'],
  other: ['other'],
};
const COUNTRY_MAP = { 'United States': 'US', USA: 'US', US: 'US', 'San Francisco': 'US', Kenya: 'KE', India: 'IN', Mexico: 'MX' };
const countryOf = (p) => {
  const c = (p.rules || []).find((r) => r.key === 'country');
  return c ? [COUNTRY_MAP[c.value] ?? c.value] : ['US'];
};

let CUR = 'USD';
function toCheck(r) {
  switch (r.key) {
    case 'country':
      return { kind: 'country_in', values: [COUNTRY_MAP[r.value] ?? r.value] };
    case 'region':
      return { kind: 'region_in', values: Array.isArray(r.value) ? r.value : [r.value] };
    case 'town':
    case 'city':
      return { kind: 'city_in', values: Array.isArray(r.value) ? r.value : [r.value] };
    case 'neighborhood':
      return { kind: 'neighborhood_in', values: Array.isArray(r.value) ? r.value : [r.value] };
    case 'businessType': {
      const vals = Array.isArray(r.value) ? r.value : [r.value];
      return { kind: 'business_type_in', values: vals.flatMap((v) => TYPE_MAP[v] ?? [v]) };
    }
    case 'yearsOperating':
      if (r.op === 'gte') return { kind: 'min_years_operating', value: r.value };
      if (r.op === 'lte') return { kind: 'max_years_operating', value: r.value };
      break;
    case 'monthlySales':
      if (r.op === 'gte') return { kind: 'min_monthly_sales', value: r.value, currency: CUR };
      if (r.op === 'lte') return { kind: 'max_monthly_sales', value: r.value, currency: CUR };
      break;
    case 'womanOwned':
      if (r.value === true) return { kind: 'gender_is', value: 'woman' };
      break;
    case 'registered':
      if (r.value === true) return { kind: 'must_be_registered' };
      break;
    case 'hasBank':
      if (r.value === true) return { kind: 'requires_bank_account' };
      break;
    case 'hasMobileMoney':
      if (r.value === true) return { kind: 'requires_mobile_money' };
      break;
    case 'memberships':
      if (r.op === 'has') return { kind: 'member_of', group_type: r.value };
      break;
  }
  return { kind: 'manual' };
}

const programs = MF.PROGRAMS.map((p) => {
  CUR = p.currency || 'USD';
  const loan = p.loan;
  const weekly = loan && loan.freq === 'week';
  return {
    id: p.id,
    name: p.name,
    provider: p.provider,
    type: p.type,
    countries: countryOf(p),
    regions: [],
    amount_min: p.amountMin,
    amount_max: p.amountMax,
    currency: p.currency || 'USD',
    eligibility_rules: (p.rules || []).map((r, i) => ({
      id: `${p.id}-r${i + 1}`,
      text: r.text,
      source_link: r.sourceLink || p.sourceLink,
      check: toCheck(r),
    })),
    // A rate the program does not state stays null: Terms then says "not stated" and never estimates.
    interest_rate: loan && typeof loan.rate === 'number' ? { rate: loan.rate, period: loan.ratePer || 'year', method: loan.flat ? 'flat' : 'declining' } : null,
    fees: loan && typeof loan.upfrontFee === 'number' && loan.upfrontFee > 0 ? [{ name: 'Processing fee', amount: loan.upfrontFee, percent: null, timing: 'deducted_upfront' }] : [],
    repayment_term: loan && typeof loan.months === 'number'
      ? { payment_count: weekly ? Math.max(1, Math.round((loan.months * 52) / 12)) : loan.months, frequency: weekly ? 'weekly' : 'monthly', grace_payments: 0 }
      : null,
    deadline: p.deadline || null,
    required_documents: p.requiredDocuments || [],
    apply_route: p.applyRoute || 'direct',
    field_partner_name: p.fieldPartner || null,
    application_link: p.applyLink || p.sourceLink || null,
    languages: p.languages || ['en', 'es', 'zh', 'vi', 'tl'],
    status: p.status,
    last_verified: p.lastVerified,
    summary: p.story || '',
    is_sample: p.sample !== false && !p.real,
    is_real: !!p.real,
    // Demo-only fields kept from MicroFind (not in the AGENTS.md record):
    trust_rating: p.trust || 'unverified',
    late_payment: loan ? loan.lateFee : null,
    early_repayment: loan ? loan.earlyRepay : null,
  };
});

const BT = { food: 'food_truck', food_truck: 'food_truck', restaurant: 'restaurant', retail: 'retail_shop', retail_shop: 'retail_shop', salon: 'salon', tailoring: 'tailor', tailor: 'tailor', repair: 'repair_shop', repair_shop: 'repair_shop' };
const owners = (MF.SAMPLE_OWNERS || []).map((o) => {
  const p = o.profile;
  return {
    owner_id: o.id,
    display_name: o.name,
    phone: o.phone,
    language: (p.languages && p.languages[0]) || 'en',
    tagline: `${p.businessName}, ${p.neighborhood || p.town}`,
    profile: {
      id: `profile-${o.id}`,
      owner_id: o.id,
      country: COUNTRY_MAP[p.country] ?? p.country ?? 'US',
      region: p.region,
      town: p.town || 'San Francisco',
      neighborhood: p.neighborhood || undefined,
      business_type: BT[p.businessType] ?? 'other',
      years_operating: p.yearsOperating,
      is_registered: p.registered,
      monthly_sales_local: p.monthlySales,
      local_currency: p.currency || 'USD',
      worker_count: p.workers,
      amount_needed: p.amountNeeded,
      purpose: p.purpose,
      has_bank_account: p.hasBank,
      has_mobile_money: p.hasMobileMoney,
      languages: p.languages || ['en'],
      optional_traits: p.womanOwned === true ? { gender: 'woman' } : {},
      uncertain_fields: (p.uncertain || []).map((f) => (f === 'registered' ? 'is_registered' : f)),
      updated_at: new Date().toISOString(),
      memberships: (p.memberships || []).map((m) => ({ group_type: m.groupType, name: m.name, borrows_through_it: m.borrowsThroughIt })),
      goals: p.goals || '',
    },
  };
});

fs.mkdirSync(path.dirname(outPrograms), { recursive: true });
fs.writeFileSync(outPrograms, JSON.stringify(programs, null, 2) + '\n');
fs.writeFileSync(outOwners, JSON.stringify(owners, null, 2) + '\n');
console.log(`Wrote ${programs.length} programs and ${owners.length} sample owners to server/data/`);
