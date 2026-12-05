/**
 * The whole demo onboarding flow in one component: start page, sign in,
 * sign up, code sign-in, forgot password, profile setup, and "ready".
 * No database: any sign in or sign up gets you in. State is kept in the
 * browser so the owner can finish later.
 *
 * Mount it anywhere and handle onDone (for example, navigate to Home):
 *   <Onboarding onDone={(session) => navigate(ROUTES.home)} />
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import './onboarding.css';
import { t } from './i18n';
import { ProfileSetup, placeName } from './ProfileSetup';
import { NewPassword, PasswordChanged, RequestCode, SignIn, SignUp, VerifyCode } from './Auth';
import { clearAll, load, newOwnerId, save } from './storage';
import { SAMPLE_OWNERS, emptyAnswers, type DemoSession, type SetupAnswers, type SignInMethod } from './types';
import { Card, LanguageNotice, TopBar } from './ui';
import { Welcome } from './Welcome';

export type OnboardingScreen =
  | 'welcome'
  | 'signIn'
  | 'signUp'
  | 'verifySignUp'
  | 'codeRequest'
  | 'codeVerify'
  | 'forgot'
  | 'forgotCode'
  | 'forgotNew'
  | 'forgotDone'
  | 'setup'
  | 'ready';

export interface OnboardingProps {
  /** Called when the owner is in. Navigate to Home here. */
  onDone: (session: DemoSession) => void;
  /** Where to start. Defaults to the start page. */
  initialScreen?: OnboardingScreen;
}

export function Onboarding(props: OnboardingProps) {
  const stored = load();
  const [screen, setScreen] = useState<OnboardingScreen>(props.initialScreen ?? 'welcome');
  const [language, setLanguage] = useState(stored.language ?? 'en');
  const [name, setName] = useState(stored.session?.name ?? '');
  const [contact, setContact] = useState(stored.session?.contact ?? '');
  const [pending, setPending] = useState<DemoSession | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const pickLanguage = (code: string) => {
    setLanguage(code);
    save({ language: code });
  };

  /** Build a session. Reuses a saved profile for the same browser if there is one. */
  const makeSession = (method: SignInMethod, answers: SetupAnswers | null, confirmed: boolean, who = name): DemoSession => {
    const prev = load().session;
    return {
      owner_id: prev?.owner_id ?? newOwnerId(),
      name: who.trim(),
      contact: contact.trim(),
      language,
      method,
      signed_in_at: new Date().toISOString(),
      profile_confirmed: confirmed,
      answers,
    };
  };

  const finish = (session: DemoSession) => {
    save({ session });
    props.onDone(session);
  };

  /** Returning owner (password, code, or reset): straight in, keeping any saved profile. */
  const signInReturning = (method: SignInMethod) => {
    const prev = load().session;
    finish(makeSession(method, prev?.answers ?? null, prev?.profile_confirmed ?? false, name || prev?.name || ''));
  };

  const saveDraft = useCallback((draft: SetupAnswers, draftStep: number) => save({ draft, draftStep }), []);

  const confirmProfile = (answers: SetupAnswers) => {
    const session = makeSession(pending?.method ?? 'sign_up', answers, true);
    save({ draft: null, draftStep: 0 });
    setPending(session);
    setScreen('ready');
  };

  const loadSample = (id: string) => {
    const sample = SAMPLE_OWNERS.find((s) => s.id === id);
    if (!sample) return;
    setName(sample.name);
    const session: DemoSession = { ...makeSession('sample', sample.answers, true, sample.name), owner_id: sample.id, contact: '' };
    setPending(session);
    setScreen('ready');
  };

  const resetDemo = () => {
    clearAll();
    setName('');
    setContact('');
    setPending(null);
    setLanguage('en');
    setScreen('welcome');
  };

  const draft = load().draft ?? emptyAnswers();

  let content: ReactNode = null;
  switch (screen) {
    case 'welcome':
      return (
        <div className="ob-root">
          <TopBar language={language} onLanguage={pickLanguage} />
          <Welcome language={language} onCreate={() => setScreen('signUp')} onSignIn={() => setScreen('signIn')} onSample={loadSample} onReset={resetDemo} />
        </div>
      );
    case 'signIn':
      content = (
        <SignIn
          contact={contact}
          setContact={setContact}
          onSubmit={() => signInReturning('password')}
          onForgot={() => setScreen('forgot')}
          onUseCode={() => setScreen('codeRequest')}
          onCreate={() => setScreen('signUp')}
        />
      );
      break;
    case 'signUp':
      content = <SignUp name={name} setName={setName} contact={contact} setContact={setContact} onSubmit={() => setScreen('verifySignUp')} onSignIn={() => setScreen('signIn')} />;
      break;
    case 'verifySignUp':
      content = (
        <VerifyCode
          contact={contact}
          onBack={() => setScreen('signUp')}
          onSubmit={() => {
            const session = makeSession('sign_up', null, false);
            save({ session, draft: emptyAnswers(), draftStep: 0 });
            setPending(session);
            setScreen('setup');
          }}
        />
      );
      break;
    case 'codeRequest':
      content = (
        <RequestCode
          title={t('auth.codeTitle')}
          lead={t('auth.codeLead')}
          contact={contact}
          setContact={setContact}
          onSubmit={() => setScreen('codeVerify')}
          onBack={() => setScreen('signIn')}
        />
      );
      break;
    case 'codeVerify':
      content = <VerifyCode contact={contact} onBack={() => setScreen('codeRequest')} onSubmit={() => signInReturning('code')} />;
      break;
    case 'forgot':
      content = (
        <RequestCode
          title={t('auth.forgotTitle')}
          lead={t('auth.forgotLead')}
          contact={contact}
          setContact={setContact}
          onSubmit={() => setScreen('forgotCode')}
          onBack={() => setScreen('signIn')}
        />
      );
      break;
    case 'forgotCode':
      content = <VerifyCode title={t('auth.forgotCodeTitle')} contact={contact} onBack={() => setScreen('forgot')} onSubmit={() => setScreen('forgotNew')} />;
      break;
    case 'forgotNew':
      content = <NewPassword onSubmit={() => setScreen('forgotDone')} />;
      break;
    case 'forgotDone':
      content = <PasswordChanged onContinue={() => signInReturning('reset')} />;
      break;
    case 'setup':
      content = (
        <ProfileSetup
          initial={draft}
          initialStep={load().draftStep ?? 0}
          onSave={saveDraft}
          onConfirm={confirmProfile}
          onExit={() => {
            // Finish later: the owner is still signed in; the draft is kept.
            const prev = load().session;
            finish(prev ?? makeSession('sign_up', null, false));
          }}
        />
      );
      break;
    case 'ready': {
      const session = pending ?? makeSession('sign_up', null, false);
      content = <Ready session={session} onGo={() => finish(session)} />;
      break;
    }
  }

  return (
    <div className="ob-root">
      <TopBar language={language} onLanguage={pickLanguage} onHome={() => setScreen('welcome')} />
      <main className="ob-narrow">
        <LanguageNotice language={language} />
        {content}
      </main>
    </div>
  );
}

function Ready(props: { session: DemoSession; onGo: () => void }) {
  const a = props.session.answers;
  const agent = a?.agent_name.trim() || t('ready.defaultAgent');
  const place = (a && placeName(a)) || t('ready.yourArea');
  const title = props.session.name ? t('ready.title', { agent, name: props.session.name }) : t('ready.titleNoName', { agent });
  const steps = [t('ready.steps.one', { place }), t('ready.steps.two'), t('ready.steps.three'), t('ready.steps.four')];
  return (
    <Card title={title} lead={t('ready.lead')} listen={[title, t('ready.lead'), ...steps].join('. ')}>
      <ol className="ob-ready-list">
        {steps.map((s, i) => (
          <li key={i}>
            <span className="ob-step-num" aria-hidden="true">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <button type="button" className="ob-btn ob-btn-block" onClick={props.onGo}>
        {t('ready.button')}
      </button>
    </Card>
  );
}
