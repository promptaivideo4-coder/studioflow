import { NEXORA_PUBLIC_ORIGIN } from './publicSeo';
import { FIX_REPORT_AREAS } from './fixReportContent';

/**
 * Public metadata and structured data for `/quality-report`.
 *
 * Kept in one module so the build-time prerenderer, the client renderer, the
 * sitemap and the verification suite all describe the page identically. The
 * page is a marketing document: it boots without the owner workspace and it
 * publishes no rating, review, customer count or revenue figure.
 */
export const NEXORA_FIX_REPORT_PATH = '/quality-report';

export const NEXORA_FIX_REPORT_SEO = {
  path: NEXORA_FIX_REPORT_PATH,
  label: 'Fix Report',
  title: 'End-to-end Fix Report | NEXORA SalonOS Quality Checks',
  description:
    'The bugs NEXORA SalonOS fixed across booking, availability and academy flows, the verification suite that proves each one, and the items still blocked on live access.',
  ogImagePath: '/nexora-homepage-og.jpg',
  ogImageAlt: 'NEXORA SalonOS end-to-end fix and quality report',
  themeColor: '#CC1C1C',
  /**
   * Sentence that must appear in the rendered document. The prerenderer and
   * the suite assert it, so a document produced from the wrong component fails
   * the build instead of publishing an empty shell.
   */
  contentMarker: 'What was actually broken',
} as const;

export function nexoraFixReportCanonicalUrl(): string {
  return `${NEXORA_PUBLIC_ORIGIN}${NEXORA_FIX_REPORT_PATH}`;
}

/**
 * Schema.org description of the report page.
 *
 * `about` lists only the areas the page itself publishes, and there is no
 * `aggregateRating`, `review` or `award` node — this page reports engineering
 * work, it does not market a score.
 */
export function nexoraFixReportSchema() {
  const url = nexoraFixReportCanonicalUrl();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: NEXORA_FIX_REPORT_SEO.title,
        description: NEXORA_FIX_REPORT_SEO.description,
        isPartOf: {
          '@type': 'WebSite',
          name: 'NEXORA SalonOS',
          url: `${NEXORA_PUBLIC_ORIGIN}/`,
        },
        about: FIX_REPORT_AREAS.map((area) => ({
          '@type': 'Thing',
          name: area.title,
          description: area.summary,
        })),
        primaryImageOfPage: {
          '@type': 'ImageObject',
          contentUrl: `${NEXORA_PUBLIC_ORIGIN}${NEXORA_FIX_REPORT_SEO.ogImagePath}`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'NEXORA SalonOS',
            item: `${NEXORA_PUBLIC_ORIGIN}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: NEXORA_FIX_REPORT_SEO.label,
            item: url,
          },
        ],
      },
    ],
  };
}
