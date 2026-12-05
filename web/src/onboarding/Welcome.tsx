/**
 * Start page: what the app is for, then the doors in (create, sign in, or a
 * sample owner).
 */
import { t } from './i18n';
import { SAMPLE_OWNERS } from './types';
import { FeatureIcon, LanguageNotice, SpeakButton } from './ui';

const FEATURES = ['find', 'cost', 'scam', 'papers', 'watch'] as const;
const STEPS = ['one', 'two', 'three'] as const;
const PROMISES = ['data', 'rank', 'decide', 'advice'] as const;

export function Welcome(props: {
  language: string;
  onCreate: () => void;
  onSignIn: () => void;
  onSample: (sampleId: string) => void;
  onReset: () => void;
}) {
  const heroText = `${t('welcome.heroTitle')} ${t('welcome.heroSub')}`;
  return (
    <div className="ob-welcome">
      <section className="ob-hero">
        <div className="ob-hero-inner">
          <LanguageNotice language={props.language} />
          <h1>{t('welcome.heroTitle')}</h1>
          <p>{t('welcome.heroSub')}</p>
          <div className="ob-hero-actions">
            <button type="button" className="ob-btn ob-btn-light" onClick={props.onCreate}>
              {t('welcome.create')}
            </button>
            <button type="button" className="ob-btn ob-btn-outline-light" onClick={props.onSignIn}>
              {t('welcome.signIn')}
            </button>
            <SpeakButton text={heroText} lang="en" />
          </div>
          <div className="ob-samples">
            <p className="ob-samples-title">{t('welcome.sample')}</p>
            <div className="ob-samples-row">
              {SAMPLE_OWNERS.map((s) => (
                <button key={s.id} type="button" className="ob-sample" onClick={() => props.onSample(s.id)}>
                  <strong>{s.name}</strong>
                  <small>{s.label}</small>
                </button>
              ))}
            </div>
            <p className="ob-samples-note">{t('welcome.sampleNote')}</p>
          </div>
        </div>
      </section>

      <section className="ob-section">
        <h2>{t('welcome.doesTitle')}</h2>
        <div className="ob-features">
          {FEATURES.map((f) => (
            <article key={f} className="ob-feature">
              <FeatureIcon name={f} />
              <h3>{t(`welcome.does.${f}.title`)}</h3>
              <p>{t(`welcome.does.${f}.body`)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ob-section ob-section-tint">
        <h2>{t('welcome.howTitle')}</h2>
        <ol className="ob-steps">
          {STEPS.map((s, i) => (
            <li key={s}>
              <span className="ob-step-num" aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{t(`welcome.how.${s}.title`)}</h3>
                <p>{t(`welcome.how.${s}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="ob-section">
        <div className="ob-two-col">
          <div className="ob-promise">
            <h2>{t('welcome.promiseTitle')}</h2>
            <ul>
              {PROMISES.map((p) => (
                <li key={p}>{t(`welcome.promise.${p}`)}</li>
              ))}
            </ul>
          </div>
          <div className="ob-groups">
            <h2>{t('welcome.groupsTitle')}</h2>
            <p>{t('welcome.groupsBody')}</p>
          </div>
        </div>
      </section>

      <section className="ob-section ob-section-tint">
        <h2>{t('welcome.whyTitle')}</h2>
        <div className="ob-stats">
          {STEPS.map((s) => (
            <figure key={s} className="ob-stat">
              <strong>{t(`welcome.why.${s}.figure`)}</strong>
              <p>{t(`welcome.why.${s}.body`)}</p>
              <figcaption>{t(`welcome.why.${s}.source`)}</figcaption>
            </figure>
          ))}
        </div>
        <p className="ob-why-line">{t('welcome.whyLine')}</p>
        <div className="ob-cta-row">
          <button type="button" className="ob-btn" onClick={props.onCreate}>
            {t('welcome.create')}
          </button>
          <button type="button" className="ob-btn ob-btn-ghost" onClick={props.onSignIn}>
            {t('welcome.signIn')}
          </button>
        </div>
      </section>

      <footer className="ob-footer">
        <p>{t('welcome.footer')}</p>
        <button type="button" className="ob-link" onClick={props.onReset}>
          {t('welcome.reset')}
        </button>
      </footer>
    </div>
  );
}
