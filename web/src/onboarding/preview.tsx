/**
 * Stand-alone preview of the onboarding flow, served at /onboarding.html by
 * the Vite dev server. Lets the flow be tried before the main app's router
 * mounts it. After sign in, shows what was saved instead of a real Home.
 */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { t } from './i18n';
import { Onboarding, type OnboardingScreen } from './Onboarding';
import { formatMoney, placeName } from './ProfileSetup';
import { clearAll, load, save } from './storage';
import type { DemoSession } from './types';
import { Card, TopBar } from './ui';

function Preview() {
  const [session, setSession] = useState<DemoSession | null>(null);
  const [start, setStart] = useState<OnboardingScreen>('welcome');
  const [language, setLanguage] = useState(load().language ?? 'en');

  if (!session) {
    return <Onboarding key={start} initialScreen={start} onDone={setSession} />;
  }

  const a = session.answers;
  const rows: [string, string][] = [
    [t('preview.signedInAs'), [session.name, session.contact].filter(Boolean).join(' · ') || '-'],
    [t('preview.method'), t(`preview.methods.${session.method}`)],
    [t('preview.profile'), session.profile_confirmed ? t('preview.confirmed') : t('preview.notYet')],
  ];
  if (a) {
    rows.push([t('setup.review.rows.agentName'), a.agent_name || t('ready.defaultAgent')]);
    rows.push([t('setup.review.rows.location'), placeName(a) || '-']);
    rows.push([t('setup.review.rows.businessType'), a.business_type ? t(`business_type.${a.business_type}`) : '-']);
    rows.push([t('setup.review.rows.need'), formatMoney(a.amount_needed, a.local_currency) || '-']);
  }

  return (
    <div className="ob-root">
      <TopBar
        language={language}
        onLanguage={(c) => {
          setLanguage(c);
          save({ language: c });
        }}
      />
      <main className="ob-narrow">
        <Card title={t('preview.title')} lead={t('preview.lead')}>
          <dl className="ob-preview-list">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {!session.profile_confirmed && (
            <button
              type="button"
              className="ob-btn ob-btn-block"
              onClick={() => {
                setStart('setup');
                setSession(null);
              }}
            >
              {t('preview.setUp')}
            </button>
          )}
          <button
            type="button"
            className="ob-btn ob-btn-ghost ob-btn-block"
            onClick={() => {
              // Demo account stays saved in this browser, so signing back in restores it.
              setStart('welcome');
              setSession(null);
            }}
          >
            {t('preview.signOut')}
          </button>
          <button
            type="button"
            className="ob-link"
            onClick={() => {
              clearAll();
              setStart('welcome');
              setSession(null);
            }}
          >
            {t('welcome.reset')}
          </button>
        </Card>
      </main>
    </div>
  );
}

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root element in onboarding.html');
createRoot(rootEl).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
