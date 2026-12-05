/**
 * Demo account screens: sign in, sign up, verify code, sign in with a code,
 * and forgot password. Nothing is checked: every button lets you through.
 */
import { useState, type FormEvent } from 'react';
import { t } from './i18n';
import { Card, CodeInput, DemoHint, Field, PasswordInput } from './ui';

const stop = (fn: () => void) => (e: FormEvent) => {
  e.preventDefault();
  fn();
};

function ContactField(props: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label={t('auth.contact')}>
      {(id) => (
        <input
          id={id}
          type="text"
          inputMode="email"
          autoComplete="username"
          placeholder={t('auth.contactPlaceholder')}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

/* Sign in ---------------------------------------------------------------- */

export function SignIn(props: {
  contact: string;
  setContact: (v: string) => void;
  onSubmit: () => void;
  onForgot: () => void;
  onUseCode: () => void;
  onCreate: () => void;
}) {
  const [password, setPassword] = useState('');
  return (
    <Card title={t('auth.signInTitle')} lead={t('auth.signInLead')}>
      <form onSubmit={stop(props.onSubmit)} noValidate>
        <ContactField value={props.contact} onChange={props.setContact} />
        <Field label={t('auth.password')}>
          {(id) => <PasswordInput id={id} value={password} onChange={setPassword} autoComplete="current-password" />}
        </Field>
        <div className="ob-row-end">
          <button type="button" className="ob-link" onClick={props.onForgot}>
            {t('auth.forgot')}
          </button>
        </div>
        <button type="submit" className="ob-btn ob-btn-block">
          {t('auth.signInButton')}
        </button>
      </form>
      <button type="button" className="ob-btn ob-btn-ghost ob-btn-block" onClick={props.onUseCode}>
        {t('auth.useCode')}
      </button>
      <p className="ob-switch">
        {t('auth.newHere')}{' '}
        <button type="button" className="ob-link" onClick={props.onCreate}>
          {t('auth.createLink')}
        </button>
      </p>
      <DemoHint text={t('common.demoAnyDetails')} />
    </Card>
  );
}

/* Sign up ---------------------------------------------------------------- */

export function SignUp(props: {
  name: string;
  setName: (v: string) => void;
  contact: string;
  setContact: (v: string) => void;
  onSubmit: () => void;
  onSignIn: () => void;
}) {
  const [password, setPassword] = useState('');
  return (
    <Card title={t('auth.signUpTitle')} lead={t('auth.signUpLead')}>
      <form onSubmit={stop(props.onSubmit)} noValidate>
        <Field label={t('auth.name')}>
          {(id) => (
            <input
              id={id}
              type="text"
              autoComplete="name"
              placeholder={t('auth.namePlaceholder')}
              value={props.name}
              onChange={(e) => props.setName(e.target.value)}
            />
          )}
        </Field>
        <ContactField value={props.contact} onChange={props.setContact} />
        <Field label={t('auth.newPassword')} hint={t('auth.passwordHint')}>
          {(id) => <PasswordInput id={id} value={password} onChange={setPassword} autoComplete="new-password" />}
        </Field>
        <p className="ob-fine">{t('auth.agree')}</p>
        <button type="submit" className="ob-btn ob-btn-block">
          {t('auth.signUpButton')}
        </button>
      </form>
      <p className="ob-switch">
        {t('auth.haveAccount')}{' '}
        <button type="button" className="ob-link" onClick={props.onSignIn}>
          {t('auth.signInLink')}
        </button>
      </p>
      <DemoHint text={t('common.demoAnyDetails')} />
    </Card>
  );
}

/* Enter a code (used by sign up, code sign-in, and password reset) ------ */

export function VerifyCode(props: { title?: string; contact: string; onSubmit: () => void; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const lead = props.contact.trim() ? t('auth.verifyLead', { contact: props.contact.trim() }) : t('auth.verifyLeadNoContact');
  return (
    <Card title={props.title ?? t('auth.verifyTitle')} lead={lead}>
      <form onSubmit={stop(props.onSubmit)} noValidate>
        <Field label={t('auth.code')}>{(id) => <CodeInput id={id} value={code} onChange={setCode} />}</Field>
        <button type="submit" className="ob-btn ob-btn-block">
          {t('auth.verifyButton')}
        </button>
      </form>
      <div className="ob-row-between">
        <button type="button" className="ob-link" onClick={() => setResent(true)}>
          {t('auth.resend')}
        </button>
        <button type="button" className="ob-link" onClick={props.onBack}>
          {t('auth.wrongContact')}
        </button>
      </div>
      {resent && (
        <p className="ob-notice ob-notice-ok" role="status">
          {t('auth.resent')}
        </p>
      )}
      <DemoHint text={t('common.demoAnyCode')} />
    </Card>
  );
}

/* Ask for a phone or email, then send a code (code sign-in, forgot) ------ */

export function RequestCode(props: {
  title: string;
  lead: string;
  contact: string;
  setContact: (v: string) => void;
  onSubmit: () => void;
  onBack: () => void;
}) {
  return (
    <Card title={props.title} lead={props.lead}>
      <form onSubmit={stop(props.onSubmit)} noValidate>
        <ContactField value={props.contact} onChange={props.setContact} />
        <button type="submit" className="ob-btn ob-btn-block">
          {t('auth.sendCode')}
        </button>
      </form>
      <button type="button" className="ob-btn ob-btn-ghost ob-btn-block" onClick={props.onBack}>
        {t('auth.backToSignIn')}
      </button>
      <DemoHint text={t('common.demoAnyDetails')} />
    </Card>
  );
}

/* Forgot password: new password, then done ------------------------------- */

export function NewPassword(props: { onSubmit: () => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  return (
    <Card title={t('auth.newPasswordTitle')}>
      <form onSubmit={stop(props.onSubmit)} noValidate>
        <Field label={t('auth.newPasswordLabel')} hint={t('auth.passwordHint')}>
          {(id) => <PasswordInput id={id} value={a} onChange={setA} autoComplete="new-password" />}
        </Field>
        <Field label={t('auth.confirmPasswordLabel')}>
          {(id) => <PasswordInput id={id} value={b} onChange={setB} autoComplete="new-password" />}
        </Field>
        <button type="submit" className="ob-btn ob-btn-block">
          {t('auth.savePassword')}
        </button>
      </form>
      <DemoHint text={t('common.demoAnyDetails')} />
    </Card>
  );
}

export function PasswordChanged(props: { onContinue: () => void }) {
  return (
    <Card title={t('auth.passwordChangedTitle')} lead={t('auth.passwordChangedLead')}>
      <div className="ob-success-mark" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="22" fill="#eef7f2" stroke="#1f8a5b" strokeWidth="3" />
          <path d="M14 25l7 7 13-14" fill="none" stroke="#1f8a5b" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <button type="button" className="ob-btn ob-btn-block" onClick={props.onContinue}>
        {t('auth.continue')}
      </button>
    </Card>
  );
}
