import { useEffect } from 'react';
import { NEXORA_PUBLIC_ORIGIN } from '../../lib/publicSeo';
import {
  FIX_REPORT_AREAS,
  FIX_REPORT_COMMANDS,
  FIX_REPORT_GATES,
  FIX_REPORT_PRINCIPLES,
  FIX_REPORT_STATUS_LABEL,
} from '../../lib/fixReportContent';
import { NexoraMark } from './ui';
import './nexoraLanding.css';

const PAGE_PATH = '/quality-report';
const PAGE_TITLE = 'End-to-end fix report — what NEXORA SalonOS verified and what it did not';
const PAGE_DESCRIPTION =
  'A public fix report for NEXORA SalonOS: the real bugs closed in the booking, availability and academy flows, the exact checks that prove them, and the items still blocked on live access.';

/**
 * Public end-to-end fix report.
 *
 * The page is generated from `fixReportContent.ts`, so the published claims and
 * the named verification suites cannot drift apart. It is deliberately a
 * marketing-route document: it boots without the owner workspace, it is
 * prerendered at build time, and it never implies a live payment or message was
 * delivered.
 */
export function NexoraFixReportPage() {
  useEffect(() => {
    document.title = PAGE_TITLE;
    const upsertMeta = (attribute: 'name' | 'property', key: string, content: string) => {
      let node = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!node) {
        node = document.createElement('meta');
        node.setAttribute(attribute, key);
        document.head.appendChild(node);
      }
      node.setAttribute('content', content);
    };
    upsertMeta('name', 'description', PAGE_DESCRIPTION);
    upsertMeta('name', 'robots', 'index,follow');
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', 'NEXORA SALONOS');
    upsertMeta('property', 'og:title', PAGE_TITLE);
    upsertMeta('property', 'og:description', PAGE_DESCRIPTION);
    upsertMeta('property', 'og:url', `${NEXORA_PUBLIC_ORIGIN}${PAGE_PATH}`);
    upsertMeta('property', 'og:image', `${NEXORA_PUBLIC_ORIGIN}/nexora-homepage-og.jpg`);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', PAGE_TITLE);
    upsertMeta('name', 'twitter:description', PAGE_DESCRIPTION);

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${NEXORA_PUBLIC_ORIGIN}${PAGE_PATH}`;
  }, []);

  return (
    <div className="sl-page">
      <a className="sl-skip" href="#sl-main">
        Skip to main content
      </a>

      <header className="sl-header">
        <div className="sl-container sl-header__inner">
          <a className="sl-brand" href="/" aria-label="NEXORA SALONOS home">
            <NexoraMark />
          </a>
          <nav className="sl-header__nav" aria-label="Primary">
            <a className="sl-header__link" href="/salon-os">
              Product
            </a>
            <a className="sl-header__link" href="/pricing">
              Pricing
            </a>
            <a className="sl-header__link" href="/login">
              Sign in
            </a>
          </nav>
        </div>
      </header>

      <main id="sl-main" className="sl-main">
        <section className="sl-section">
          <div className="sl-container">
            <span className="sl-section-kicker">QUALITY</span>
            <h1 className="sl-section__title">End-to-end fix report</h1>
            <p className="sl-section__lead">
              Everything below was found by running this repository&rsquo;s own checks. Each row names the suite
              that proves it, so the claim can be re-run rather than trusted. Rows that need a live provider, a
              deployed database or a real browser say so.
            </p>

            <div className="fxr-summary" role="list">
              {FIX_REPORT_GATES.map((gate) => (
                <div className="fxr-summary__item" role="listitem" key={gate.label}>
                  <span className="fxr-summary__result">{gate.result}</span>
                  <strong>{gate.label}</strong>
                  <code>{gate.detail}</code>
                </div>
              ))}
            </div>

            <div className="sl-prose">
              <h2>What was actually broken</h2>
              <p>
                The release gate was red before this pass. Three of the 149 verification suites failed, and two
                of those failures were not product defects at all: they were tests whose hard-coded dates had
                expired. That is worth stating plainly, because a suite that fails for calendar reasons is a
                suite nobody can trust to catch a real regression.
              </p>
            </div>

            <ul className="fxr-list">
              {FIX_REPORT_AREAS.map((area) => (
                <li className={`fxr-card fxr-card--${area.status}`} key={area.id} id={area.id}>
                  <div className="fxr-card__head">
                    <h2 className="fxr-card__title">{area.title}</h2>
                    <span className={`fxr-badge fxr-badge--${area.status}`}>{FIX_REPORT_STATUS_LABEL[area.status]}</span>
                  </div>
                  <p className="fxr-card__summary">{area.summary}</p>
                  <dl className="fxr-card__body">
                    <dt>Finding</dt>
                    <dd>{area.finding}</dd>
                    <dt>Change</dt>
                    <dd>{area.fix}</dd>
                    <dt>{area.status === 'pass' ? 'Evidence' : 'Status'}</dt>
                    <dd>{area.evidence}</dd>
                  </dl>
                  <p className="fxr-card__refs">
                    <span>Look at:</span>{' '}
                    {area.references.map((reference, index) => (
                      <code key={reference}>
                        {reference}
                        {index < area.references.length - 1 ? ', ' : ''}
                      </code>
                    ))}
                  </p>
                </li>
              ))}
            </ul>

            <div className="sl-prose">
              <h2>How this was checked</h2>
              <p>
                The same commands run locally and in continuous integration. A row that is not covered by one of
                them is not marked verified anywhere on this page.
              </p>
            </div>

            <ol className="fxr-commands">
              {FIX_REPORT_COMMANDS.map((entry) => (
                <li key={entry.command}>
                  <code>{entry.command}</code>
                  <span>{entry.what}</span>
                </li>
              ))}
            </ol>

            <div className="fxr-principles">
              {FIX_REPORT_PRINCIPLES.map((principle) => (
                <article key={principle.title} className="fxr-principle">
                  <h2>{principle.title}</h2>
                  <p>{principle.body}</p>
                </article>
              ))}
            </div>

            <div className="fxr-cta">
              <p>Want the same checks run against your own salon website?</p>
              <div className="fxr-cta__actions">
                <a className="sl-btn sl-btn--primary" href="/salon-os#demo">
                  Request a demo
                </a>
                <a className="sl-btn sl-btn--ghost" href="/pricing">
                  See plans
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="sl-footer">
        <div className="sl-container sl-footer__inner">
          <p>NEXORA SALONOS · Salon websites, booking and payments for Indian salons.</p>
          <nav className="sl-footer__nav" aria-label="Footer">
            <a href="/salon-os">Product</a>
            <a href="/pricing">Pricing</a>
            <a href="/privacy">Privacy</a>
            <a href={PAGE_PATH}>Fix report</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
