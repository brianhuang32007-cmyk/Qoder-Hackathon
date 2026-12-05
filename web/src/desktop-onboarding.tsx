/**
 * Desktop bridge: runs the React onboarding flow inside the MicroFind Electron
 * app, then hands the demo session to MicroFind's own saved state
 * (localStorage key "microfind") and opens the MicroFind home screen.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Onboarding, type DemoSession } from './onboarding';

const BUSINESS_TYPES = ['food', 'retail', 'tailoring', 'farming', 'repair'];

function toProfile(s: DemoSession) {
  const a = s.answers;
  if (!a) return null;
  const memberships = (a.memberships || []).map((m) => ({
    groupType: m.group_type,
    name: m.name,
    borrowsThroughIt: m.borrows_through_it === true,
  }));
  return {
    businessName: '',
    businessType: BUSINESS_TYPES.includes(a.business_type) ? a.business_type : 'other',
    country: a.country === 'KE' ? 'Kenya' : a.country === 'IN' ? 'India' : a.country === 'MX' ? 'Mexico' : a.other_country || 'Other',
    region: a.region,
    town: a.town,
    yearsOperating: a.years_operating,
    registered: a.is_registered,
    monthlySales: a.monthly_sales_local,
    workers: a.worker_count,
    amountNeeded: a.amount_needed,
    purpose: a.purpose,
    hasMobileMoney: a.has_mobile_money === true,
    hasBank: a.has_bank_account === true,
    womanOwned: a.optional_traits?.gender === 'woman' ? true : a.optional_traits?.gender ? false : null,
    memberships,
    goals: a.goals,
    uncertain: a.uncertain_fields || [],
    agentName: a.agent_name,
    currency: a.local_currency,
  };
}

function handOff(s: DemoSession) {
  let state: Record<string, unknown> = {};
  try { state = JSON.parse(localStorage.getItem('microfind') || '{}') || {}; } catch { state = {}; }
  const profile = toProfile(s);
  state.user = { name: s.name || 'Friend', phone: s.contact || '' };
  if (profile) state.profile = profile;
  state.profileConfirmed = !!s.profile_confirmed && !!profile;
  // Sign in skips the setup questions; only sign up asks them.
  state.skippedSetup = s.method !== 'sign_up' && !state.profileConfirmed;
  if (s.language === 'en' || s.language === 'sw') state.lang = s.language;
  try { localStorage.setItem('microfind', JSON.stringify(state)); } catch { /* storage unavailable */ }
  window.location.href = '../index.html#' + (state.profileConfirmed || state.skippedSetup ? '/home' : '/setup');
}

const initial = new URLSearchParams(window.location.search).get('screen') as never;
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Onboarding initialScreen={initial || undefined} onDone={handOff} />
  </StrictMode>,
);
