/**
 * Small building blocks shared by the onboarding screens.
 */
import { useEffect, useId, useState, type ReactNode } from 'react';
import { LANGUAGES, t } from './i18n';

/* Top bar: brand, Demo label, language button. ------------------------- */

export function TopBar(props: { language: string; onLanguage: (code: string) => void; onHome?: () => void }) {
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === props.language) ?? LANGUAGES[0];
  return (
    <header className="ob-top">
      <button type="button" className="ob-brand" onClick={props.onHome} disabled={!props.onHome}>
        <Logo />
        <span>{t('brand')}</span>
      </button>
      <span className="ob-demo">{t('demo')}</span>
      <button type="button" className="ob-lang-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <GlobeIcon />
        <span>{current.name}</span>
      </button>
      {open && (
        <LanguageSheet
          current={props.language}
          onPick={(code) => {
            props.onLanguage(code);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </header>
  );
}

function LanguageSheet(props: { current: string; onPick: (code: string) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props]);
  return (
    <div className="ob-sheet-backdrop" onClick={props.onClose}>
      <div className="ob-sheet" role="dialog" aria-modal="true" aria-label={t('common.chooseLanguage')} onClick={(e) => e.stopPropagation()}>
        <h2>{t('common.chooseLanguage')}</h2>
        <div className="ob-lang-list">
          {LANGUAGES.map((l) => (
            <div key={l.code} className="ob-lang-row">
              <button
                type="button"
                className={`ob-lang-option${l.code === props.current ? ' is-on' : ''}`}
                aria-pressed={l.code === props.current}
                onClick={() => props.onPick(l.code)}
                lang={l.code}
              >
                <span className="ob-lang-name">{l.name}</span>
                {!l.ready && <span className="ob-lang-soon">{t('common.comingSoon')}</span>}
              </button>
              <SpeakButton text={l.name} lang={l.speechLang} compact />
            </div>
          ))}
        </div>
        <button type="button" className="ob-btn ob-btn-ghost" onClick={props.onClose}>
          {t('common.close')}
        </button>
      </div>
    </div>
  );
}

/** Shown when a language without its own text yet is picked. */
export function LanguageNotice(props: { language: string }) {
  const lang = LANGUAGES.find((l) => l.code === props.language);
  if (!lang || lang.ready) return null;
  return <p className="ob-notice">{t('common.langFallback', { lang: lang.name })}</p>;
}

/* Read aloud. ---------------------------------------------------------- */

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function SpeakButton(props: { text: string; lang?: string; compact?: boolean }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => {
    if (canSpeak()) window.speechSynthesis.cancel();
  }, []);
  if (!canSpeak()) return null;
  const toggle = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(props.text);
    if (props.lang) u.lang = props.lang;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  };
  const label = speaking ? t('common.stop') : t('common.listen');
  return (
    <button type="button" className={`ob-speak${props.compact ? ' is-compact' : ''}`} onClick={toggle} aria-label={label} title={label}>
      <SpeakerIcon />
      {!props.compact && <span>{label}</span>}
    </button>
  );
}

/* Layout. -------------------------------------------------------------- */

export function Card(props: { title: string; lead?: string; children: ReactNode; listen?: string; above?: ReactNode }) {
  return (
    <section className="ob-card">
      {props.above}
      <div className="ob-card-head">
        <h1>{props.title}</h1>
        <SpeakButton text={props.listen ?? [props.title, props.lead].filter(Boolean).join('. ')} lang="en" />
      </div>
      {props.lead && <p className="ob-lead">{props.lead}</p>}
      {props.children}
    </section>
  );
}

export function Field(props: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="ob-field">
      <label htmlFor={id}>{props.label}</label>
      {props.children(id)}
      {props.hint && <p className="ob-hint">{props.hint}</p>}
    </div>
  );
}

export function PasswordInput(props: { id: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="ob-password">
      <input
        id={props.id}
        type={show ? 'text' : 'password'}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
      />
      <button type="button" className="ob-link" onClick={() => setShow((s) => !s)}>
        {show ? t('common.hide') : t('common.show')}
      </button>
    </div>
  );
}

export function CodeInput(props: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <input
      id={props.id}
      className="ob-code"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="000000"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
    />
  );
}

/* Choices: big tappable buttons. --------------------------------------- */

export function Choice<T extends string | boolean | null>(props: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3;
  label?: string;
}) {
  return (
    <div className={`ob-choices cols-${props.columns ?? 2}`} role="group" aria-label={props.label}>
      {props.options.map((o) => {
        const on = props.value === o.value;
        return (
          <button key={String(o.value)} type="button" className={`ob-choice${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => props.onChange(o.value)}>
            <span className="ob-check" aria-hidden="true">{on ? <CheckIcon /> : null}</span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function MultiChoice<T extends string>(props: {
  options: { value: T; label: string }[];
  values: T[];
  onChange: (v: T[]) => void;
  label?: string;
}) {
  return (
    <div className="ob-choices cols-1" role="group" aria-label={props.label}>
      {props.options.map((o) => {
        const on = props.values.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            className={`ob-choice${on ? ' is-on' : ''}`}
            aria-pressed={on}
            onClick={() => props.onChange(on ? props.values.filter((v) => v !== o.value) : [...props.values, o.value])}
          >
            <span className="ob-check is-square" aria-hidden="true">{on ? <CheckIcon /> : null}</span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function yesNoOptions(): { value: boolean | null; label: string }[] {
  return [
    { value: true, label: t('common.yes') },
    { value: false, label: t('common.no') },
    { value: null, label: t('common.notSure') },
  ];
}

export function DemoHint(props: { text: string }) {
  return (
    <p className="ob-demo-hint">
      <InfoIcon />
      <span>{props.text}</span>
    </p>
  );
}

/* Icons (inline SVG, no image downloads). ------------------------------ */

export function Logo() {
  return (
    <svg className="ob-logo" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#1f8a5b" />
      <path d="M9 19c2.5 3.5 11.5 3.5 14 0M11 12.5h.01M21 12.5h.01" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}
function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ob-icon" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ob-icon" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      <path d="M16 8.5c1.5 1.8 1.5 5.2 0 7M18.5 6c3 3.2 3 8.8 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ob-icon" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ob-icon" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 11v6M12 7.5h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
export function FeatureIcon(props: { name: 'find' | 'cost' | 'scam' | 'papers' | 'watch' }) {
  const paths: Record<typeof props.name, ReactNode> = {
    find: <><circle cx="11" cy="11" r="6" /><path d="M16 16l5 5" /></>,
    cost: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
    scam: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
    papers: <><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></>,
    watch: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" className="ob-feature-icon" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {paths[props.name]}
    </svg>
  );
}
