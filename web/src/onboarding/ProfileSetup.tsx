/**
 * Profile setup: one short question per screen, any question can be skipped
 * or answered "I don't know" (marked uncertain, never blocks). Ends with a
 * review the owner must confirm before matching runs (AGENTS.md checkpoint).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { BUSINESS_TYPES } from '@gff/shared';
import { t, tList } from './i18n';
import {
  COUNTRIES,
  currencyFor,
  type AgeGroup,
  type Channel,
  type Gender,
  type GroupType,
  type Membership,
  type NeedBy,
  type SetupAnswers,
} from './types';
import { Card, Choice, Field, MultiChoice, yesNoOptions } from './ui';

export const SETUP_STEPS = [
  'agentName',
  'location',
  'businessType',
  'years',
  'registered',
  'workers',
  'sales',
  'need',
  'access',
  'groups',
  'goals',
  'traits',
  'permissions',
  'review',
] as const;
type StepId = (typeof SETUP_STEPS)[number];

/** Profile fields each step fills, for marking "I don't know". */
const STEP_FIELDS: Partial<Record<StepId, string[]>> = {
  location: ['country', 'region', 'town'],
  businessType: ['business_type'],
  years: ['years_operating'],
  registered: ['is_registered'],
  workers: ['worker_count'],
  sales: ['monthly_sales_local'],
  need: ['amount_needed', 'purpose'],
  access: ['has_bank_account', 'has_mobile_money'],
};

/** Steps where "I don't know" makes sense. The rest just offer Skip. */
const UNSURE_OK: StepId[] = ['years', 'registered', 'workers', 'sales', 'need', 'access'];

const GROUP_TYPES: GroupType[] = ['cooperative', 'savings_group', 'association', 'other'];
const NEED_BY: NeedBy[] = ['now', 'within_3_months', 'later', 'not_sure'];
const CHANNELS: Channel[] = ['app', 'sms', 'whatsapp'];
const GENDERS: Gender[] = ['woman', 'man', 'other', 'prefer_not_to_say'];
const AGES: AgeGroup[] = ['under_25', '25_to_35', '36_to_55', 'over_55', 'prefer_not_to_say'];

const toNumber = (raw: string): number | null => {
  const cleaned = raw.replace(/[^\d.]/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

export function formatMoney(amount: number | null, currency: string): string {
  if (amount === null) return '';
  try {
    if (/^[A-Z]{3}$/.test(currency)) {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
    }
  } catch {
    // Unknown currency code: fall through to a plain number.
  }
  return `${new Intl.NumberFormat().format(amount)}${currency ? ` ${currency}` : ''}`;
}

export function placeName(a: SetupAnswers): string {
  const country = a.country === 'other' ? a.other_country : a.country ? t(`country.${a.country}`) : '';
  return [a.town, a.region, country].filter((s) => s.trim()).join(', ');
}

export function ProfileSetup(props: {
  initial: SetupAnswers;
  initialStep: number;
  onSave: (answers: SetupAnswers, step: number) => void;
  onConfirm: (answers: SetupAnswers) => void;
  onExit: () => void;
}) {
  const [a, setA] = useState<SetupAnswers>(props.initial);
  const [i, setI] = useState(Math.min(Math.max(props.initialStep, 0), SETUP_STEPS.length - 1));
  const step = SETUP_STEPS[i];
  const isReview = step === 'review';
  const total = SETUP_STEPS.length - 1; // review is not counted as a question

  const { onSave } = props;
  useEffect(() => {
    onSave(a, i);
  }, [a, i, onSave]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [i]);

  /** Set answers and clear any "unsure" mark on the fields touched. */
  const answer = (patch: Partial<SetupAnswers>) =>
    setA((prev) => {
      const touched = Object.keys(patch);
      return { ...prev, ...patch, uncertain_fields: prev.uncertain_fields.filter((f) => !touched.includes(f)) };
    });

  /** Yes / No / Not sure. Unanswered shows nothing selected; "Not sure" marks the field uncertain. */
  type YesNoField = 'is_registered' | 'has_bank_account' | 'has_mobile_money' | 'borrows_through_group';
  const ynValue = (field: YesNoField, value: boolean | null) =>
    value === null && !a.uncertain_fields.includes(field) ? undefined : value;
  const answerYN = (field: YesNoField, v: boolean | null, patch: Partial<SetupAnswers>) =>
    setA((prev) => {
      const rest = prev.uncertain_fields.filter((f) => f !== field);
      return { ...prev, ...patch, uncertain_fields: v === null ? [...rest, field] : rest };
    });

  const go = (n: number) => setI(Math.min(Math.max(n, 0), SETUP_STEPS.length - 1));
  const next = () => go(i + 1);
  const back = () => (i === 0 ? props.onExit() : go(i - 1));
  const markUnsure = () => {
    const fields = STEP_FIELDS[step] ?? [];
    setA((prev) => ({ ...prev, uncertain_fields: Array.from(new Set([...prev.uncertain_fields, ...fields])) }));
    next();
  };

  const currency = a.local_currency || currencyFor(a.country);
  const head = (
    <div className="ob-setup-head">
      <div className="ob-progress-row">
        <span>{isReview ? t('setup.review.title') : t('setup.progress', { n: i + 1, total })}</span>
        <button type="button" className="ob-link" onClick={props.onExit}>
          {t('setup.exit')}
        </button>
      </div>
      <div className="ob-progress" aria-hidden="true">
        <i style={{ width: `${Math.round(((isReview ? total : i) / total) * 100)}%` }} />
      </div>
    </div>
  );

  const footer = (
    <div className="ob-setup-foot">
      {i > 0 ? (
        <button type="button" className="ob-btn ob-btn-ghost" onClick={back}>
          {t('common.back')}
        </button>
      ) : (
        <span />
      )}
      {isReview ? (
        <button type="button" className="ob-btn" onClick={() => props.onConfirm(a)}>
          {t('setup.review.confirm')}
        </button>
      ) : (
        <div className="ob-setup-foot-right">
          <button type="button" className="ob-link" onClick={UNSURE_OK.includes(step) ? markUnsure : next}>
            {UNSURE_OK.includes(step) ? t('common.dontKnow') : t('common.skip')}
          </button>
          <button type="button" className="ob-btn" onClick={next}>
            {t('common.next')}
          </button>
        </div>
      )}
    </div>
  );

  let body: ReactNode = null;
  switch (step) {
    case 'agentName':
      body = (
        <>
          <Field label={t('setup.agentName.label')}>
            {(id) => (
              <input id={id} type="text" placeholder={t('setup.agentName.placeholder')} value={a.agent_name} onChange={(e) => answer({ agent_name: e.target.value })} />
            )}
          </Field>
          <p className="ob-hint">{t('setup.agentName.suggestions')}</p>
          <div className="ob-chips">
            {tList('agentIdeas').map((idea) => (
              <button key={idea} type="button" className={`ob-chip${a.agent_name === idea ? ' is-on' : ''}`} onClick={() => answer({ agent_name: idea })}>
                {idea}
              </button>
            ))}
          </div>
        </>
      );
      break;

    case 'location':
      body = (
        <>
          <p className="ob-label">{t('setup.location.country')}</p>
          <Choice
            label={t('setup.location.country')}
            options={COUNTRIES.map((c) => ({ value: c.code, label: t(`country.${c.code}`) }))}
            value={a.country}
            onChange={(code) => answer({ country: code, local_currency: currencyFor(code) })}
          />
          {a.country === 'other' && (
            <>
              <Field label={t('setup.location.otherCountry')}>
                {(id) => <input id={id} type="text" value={a.other_country} onChange={(e) => answer({ other_country: e.target.value })} />}
              </Field>
              <Field label={t('setup.location.currency')}>
                {(id) => (
                  <input
                    id={id}
                    type="text"
                    maxLength={3}
                    value={a.local_currency}
                    onChange={(e) => answer({ local_currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })}
                  />
                )}
              </Field>
            </>
          )}
          <Field label={t('setup.location.region')}>
            {(id) => <input id={id} type="text" autoComplete="address-level1" value={a.region} onChange={(e) => answer({ region: e.target.value })} />}
          </Field>
          <Field label={t('setup.location.town')}>
            {(id) => <input id={id} type="text" autoComplete="address-level2" value={a.town} onChange={(e) => answer({ town: e.target.value })} />}
          </Field>
        </>
      );
      break;

    case 'businessType':
      body = (
        <Choice
          label={t('setup.businessType.title')}
          options={BUSINESS_TYPES.map((b) => ({ value: b as string, label: t(`business_type.${b}`) }))}
          value={a.business_type}
          onChange={(v) => answer({ business_type: v })}
        />
      );
      break;

    case 'years':
      body = (
        <>
          <Field label={t('setup.years.label')}>
            {(id) => (
              <input id={id} type="text" inputMode="decimal" value={a.years_operating ?? ''} onChange={(e) => answer({ years_operating: toNumber(e.target.value) })} />
            )}
          </Field>
          <div className="ob-chips">
            <button type="button" className={`ob-chip${a.years_operating === 0.5 ? ' is-on' : ''}`} onClick={() => answer({ years_operating: 0.5 })}>
              {t('setup.years.lessThanOne')}
            </button>
            {[1, 2, 3, 5, 10].map((n) => (
              <button key={n} type="button" className={`ob-chip${a.years_operating === n ? ' is-on' : ''}`} onClick={() => answer({ years_operating: n })}>
                {n}
              </button>
            ))}
          </div>
        </>
      );
      break;

    case 'registered':
      body = <Choice columns={3} label={t('setup.registered.title')} options={yesNoOptions()} value={ynValue('is_registered', a.is_registered)} onChange={(v) => answerYN('is_registered', v, { is_registered: v })} />;
      break;

    case 'workers':
      body = (
        <>
          <Field label={t('setup.workers.label')}>
            {(id) => <input id={id} type="text" inputMode="numeric" value={a.worker_count ?? ''} onChange={(e) => answer({ worker_count: toNumber(e.target.value) })} />}
          </Field>
          <div className="ob-chips">
            {[0, 1, 2, 3, 5].map((n) => (
              <button key={n} type="button" className={`ob-chip${a.worker_count === n ? ' is-on' : ''}`} onClick={() => answer({ worker_count: n })}>
                {n === 5 ? '5+' : n}
              </button>
            ))}
          </div>
        </>
      );
      break;

    case 'sales':
      body = (
        <Field label={t('setup.sales.label', { currency: currency || '?' })}>
          {(id) => (
            <input
              id={id}
              type="text"
              inputMode="numeric"
              value={a.monthly_sales_local ?? ''}
              onChange={(e) => answer({ monthly_sales_local: toNumber(e.target.value) })}
            />
          )}
        </Field>
      );
      break;

    case 'need':
      body = (
        <>
          <Field label={t('setup.need.amount', { currency: currency || '?' })}>
            {(id) => <input id={id} type="text" inputMode="numeric" value={a.amount_needed ?? ''} onChange={(e) => answer({ amount_needed: toNumber(e.target.value) })} />}
          </Field>
          <Field label={t('setup.need.purpose')}>
            {(id) => (
              <input id={id} type="text" placeholder={t('setup.need.purposePlaceholder')} value={a.purpose} onChange={(e) => answer({ purpose: e.target.value })} />
            )}
          </Field>
          <p className="ob-label">{t('setup.need.when')}</p>
          <Choice
            label={t('setup.need.when')}
            options={NEED_BY.map((n) => ({ value: n, label: t(`needBy.${n}`) }))}
            value={a.need_by || undefined}
            onChange={(v) => answer({ need_by: v })}
          />
        </>
      );
      break;

    case 'access':
      body = (
        <>
          <p className="ob-label">{t('setup.access.bank')}</p>
          <Choice columns={3} label={t('setup.access.bank')} options={yesNoOptions()} value={ynValue('has_bank_account', a.has_bank_account)} onChange={(v) => answerYN('has_bank_account', v, { has_bank_account: v })} />
          <p className="ob-label">{t('setup.access.mobile')}</p>
          <Choice columns={3} label={t('setup.access.mobile')} options={yesNoOptions()} value={ynValue('has_mobile_money', a.has_mobile_money)} onChange={(v) => answerYN('has_mobile_money', v, { has_mobile_money: v })} />
        </>
      );
      break;

    case 'groups': {
      const types = a.memberships.map((m) => m.group_type);
      const setTypes = (next: GroupType[]) => {
        const kept: Membership[] = next.map(
          (g) => a.memberships.find((m) => m.group_type === g) ?? { group_type: g, name: '', borrows_through_it: null },
        );
        answer({ memberships: kept });
      };
      const borrows: boolean | null = a.memberships.some((m) => m.borrows_through_it === true)
        ? true
        : a.memberships.some((m) => m.borrows_through_it === false)
          ? false
          : null;
      body = (
        <>
          <MultiChoice
            label={t('setup.groups.title')}
            options={GROUP_TYPES.map((g) => ({ value: g, label: t(`group.${g}`) }))}
            values={types}
            onChange={setTypes}
          />
          {a.memberships.map((m) => (
            <Field key={m.group_type} label={`${t('setup.groups.groupName')}: ${t(`group.${m.group_type}`)}`}>
              {(id) => (
                <input
                  id={id}
                  type="text"
                  placeholder={t('setup.groups.groupNamePlaceholder')}
                  value={m.name}
                  onChange={(e) =>
                    answer({ memberships: a.memberships.map((x) => (x.group_type === m.group_type ? { ...x, name: e.target.value } : x)) })
                  }
                />
              )}
            </Field>
          ))}
          {a.memberships.length > 0 && (
            <>
              <p className="ob-label">{t('setup.groups.borrows')}</p>
              <Choice
                columns={3}
                label={t('setup.groups.borrows')}
                options={yesNoOptions()}
                value={ynValue('borrows_through_group', borrows)}
                onChange={(v) => answerYN('borrows_through_group', v, { memberships: a.memberships.map((m) => ({ ...m, borrows_through_it: v })) })}
              />
            </>
          )}
        </>
      );
      break;
    }

    case 'goals':
      body = (
        <textarea
          aria-label={t('setup.goals.title')}
          placeholder={t('setup.goals.placeholder')}
          value={a.goals}
          onChange={(e) => answer({ goals: e.target.value })}
          rows={4}
        />
      );
      break;

    case 'traits':
      body = (
        <>
          <p className="ob-label">{t('setup.traits.gender')}</p>
          <Choice
            label={t('setup.traits.gender')}
            options={GENDERS.map((g) => ({ value: g, label: t(`gender.${g}`) }))}
            value={a.optional_traits.gender}
            onChange={(v) => answer({ optional_traits: { ...a.optional_traits, gender: v } })}
          />
          <p className="ob-label">{t('setup.traits.age')}</p>
          <Choice
            label={t('setup.traits.age')}
            options={AGES.map((g) => ({ value: g, label: t(`age.${g}`) }))}
            value={a.optional_traits.age_group}
            onChange={(v) => answer({ optional_traits: { ...a.optional_traits, age_group: v } })}
          />
        </>
      );
      break;

    case 'permissions':
      body = (
        <>
          <label className="ob-toggle">
            <input type="checkbox" checked={a.reminders} onChange={(e) => answer({ reminders: e.target.checked })} />
            <span className="ob-toggle-track" aria-hidden="true" />
            <span>{t('setup.permissions.reminders')}</span>
          </label>
          {a.reminders && (
            <>
              <p className="ob-label">{t('setup.permissions.channel')}</p>
              <Choice
                columns={3}
                label={t('setup.permissions.channel')}
                options={CHANNELS.map((c) => ({ value: c, label: t(`channel.${c}`) }))}
                value={a.reminder_channel}
                onChange={(v) => answer({ reminder_channel: v })}
              />
            </>
          )}
          <div className="ob-always">
            <p className="ob-label">{t('setup.permissions.alwaysTitle')}</p>
            <ul>
              <li>{t('setup.permissions.always.share')}</li>
              <li>{t('setup.permissions.always.submit')}</li>
              <li>{t('setup.permissions.always.rank')}</li>
            </ul>
          </div>
        </>
      );
      break;

    case 'review':
      body = <Review a={a} onEdit={(s) => go(SETUP_STEPS.indexOf(s))} />;
      break;
  }

  const lead = t(`setup.${step}.lead`);
  return (
    <Card title={t(`setup.${step}.title`)} lead={lead} above={head}>
      <div className="ob-setup-body">{body}</div>
      {footer}
    </Card>
  );
}

/* Review ----------------------------------------------------------------- */

function Review(props: { a: SetupAnswers; onEdit: (step: StepId) => void }) {
  const { a } = props;
  const unsure = (fields: string[]) => fields.some((f) => a.uncertain_fields.includes(f));
  const yn = (v: boolean | null) => (v === true ? t('common.yes') : v === false ? t('common.no') : t('common.notSure'));
  const currency = a.local_currency || currencyFor(a.country);

  const rows: { key: string; step: StepId; value: string; fields?: string[] }[] = [
    { key: 'agentName', step: 'agentName', value: a.agent_name },
    { key: 'location', step: 'location', value: placeName(a), fields: STEP_FIELDS.location },
    { key: 'businessType', step: 'businessType', value: a.business_type ? t(`business_type.${a.business_type}`) : '', fields: STEP_FIELDS.businessType },
    {
      key: 'years',
      step: 'years',
      value: a.years_operating === null ? '' : a.years_operating < 1 ? t('setup.years.lessThanOne') : t('setup.review.yearsValue', { n: a.years_operating }),
      fields: STEP_FIELDS.years,
    },
    { key: 'registered', step: 'registered', value: a.is_registered === null && !unsure(['is_registered']) ? '' : yn(a.is_registered), fields: STEP_FIELDS.registered },
    { key: 'workers', step: 'workers', value: a.worker_count === null ? '' : String(a.worker_count), fields: STEP_FIELDS.workers },
    { key: 'sales', step: 'sales', value: formatMoney(a.monthly_sales_local, currency), fields: STEP_FIELDS.sales },
    {
      key: 'need',
      step: 'need',
      value: [formatMoney(a.amount_needed, currency), a.purpose, a.need_by ? t(`needBy.${a.need_by}`) : ''].filter(Boolean).join(' · '),
      fields: STEP_FIELDS.need,
    },
    {
      key: 'access',
      step: 'access',
      value: a.has_bank_account === null && a.has_mobile_money === null && !unsure(['has_bank_account']) ? '' : `${yn(a.has_bank_account)} / ${yn(a.has_mobile_money)}`,
      fields: STEP_FIELDS.access,
    },
    {
      key: 'groups',
      step: 'groups',
      value: a.memberships.length
        ? a.memberships.map((m) => (m.name ? `${t(`group.${m.group_type}`)}: ${m.name}` : t(`group.${m.group_type}`))).join(', ')
        : t('setup.review.noGroups'),
    },
    { key: 'goals', step: 'goals', value: a.goals },
    {
      key: 'traits',
      step: 'traits',
      value: [a.optional_traits.gender && t(`gender.${a.optional_traits.gender}`), a.optional_traits.age_group && t(`age.${a.optional_traits.age_group}`)]
        .filter(Boolean)
        .join(', '),
    },
    {
      key: 'reminders',
      step: 'permissions',
      value: a.reminders ? t('setup.review.remindersOn', { channel: t(`channel.${a.reminder_channel}`) }) : t('setup.review.remindersOff'),
    },
  ];

  return (
    <dl className="ob-review">
      {rows.map((r) => {
        const isUnsure = !!r.fields && unsure(r.fields) && !r.value.includes(t('common.notSure'));
        return (
          <div key={r.key} className="ob-review-row">
            <dt>{t(`setup.review.rows.${r.key}`)}</dt>
            <dd>
              {r.value ? <span>{r.value}</span> : <span className="ob-muted">{t('common.notAnswered')}</span>}
              {isUnsure && <span className="ob-tag">{t('common.markedUnsure')}</span>}
            </dd>
            <button type="button" className="ob-link" onClick={() => props.onEdit(r.step)}>
              {t('common.change')}
            </button>
          </div>
        );
      })}
    </dl>
  );
}
