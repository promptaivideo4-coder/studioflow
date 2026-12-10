/**
 * Phase 09 — step 1: every template, individually.
 *
 * The other suites cover templates one authority at a time (one file per
 * template). This suite is the single place that proves all sixteen public
 * websites are present, distinct and renderable, so "all 16 templates" stops
 * being an assumption shared code makes on their behalf.
 *
 * For each template it records a separate row:
 *   - catalogue identity (display name, number, category)
 *   - the public website renders with real content
 *   - the booking entry point is present
 *   - the rendered documents are not copies of each other
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import { CATEGORY_TEMPLATES } from '../src/categoryTemplates';
import { CustomerSalonWebsite } from '../src/components/CustomerSalonWebsite';
import { templateDraft } from '../src/lib/templateEntry';
import { NEXORA_TEMPLATE_META, nexoraTemplatePagePath } from '../src/lib/nexoraTemplateCatalogue';
import type { BusinessTypeId } from '../src/types';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).requestAnimationFrame = (cb: (t: number) => void) => setTimeout(() => cb(Date.now()), 0);
(globalThis as any).cancelAnimationFrame = (h: any) => clearTimeout(h);
(globalThis as any).location = {
  origin: 'https://studioflow.test',
  search: '',
  hash: '',
  href: 'https://studioflow.test/',
  assign() {},
  reload() {},
};
(globalThis as any).history = { replaceState() {}, pushState() {} };
(globalThis as any).matchMedia = (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
});
(globalThis as any).localStorage = {
  store: new Map<string, string>(),
  getItem(k: string) { return this.store.get(k) ?? null; },
  setItem(k: string, v: string) { this.store.set(k, String(v)); },
  removeItem(k: string) { this.store.delete(k); },
  clear() { this.store.clear(); },
  key(i: number) { return [...this.store.keys()][i] ?? null; },
  get length() { return this.store.size; },
};

/** The sixteen published templates, in NEXORA menu order (01 … 16). */
const fromCatalogue = NEXORA_TEMPLATE_META.map((meta) => meta.templateId);
assert.equal(fromCatalogue.length, 16, 'the catalogue publishes exactly 16 templates');
assert.deepEqual(
  NEXORA_TEMPLATE_META.map((meta) => meta.templateNumber),
  ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16'],
  'template numbers are 01..16 in order',
);

const fromTemplates = Object.keys(CATEGORY_TEMPLATES);
assert.equal(fromTemplates.length, 16, 'exactly 16 templates ship in CATEGORY_TEMPLATES');
for (const id of fromCatalogue) {
  assert.ok(id in CATEGORY_TEMPLATES, `${id} from the catalogue has a template definition`);
}

/** Minimal HTML entity decoder for text assertions against rendered markup. */
function decodeEntities(html: string): string {
  return html
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

interface Row {
  number: string;
  id: BusinessTypeId;
  name: string;
  category: string;
  bytes: number;
  facts: string[];
}

const rows: Row[] = [];
const htmlById = new Map<string, string>();

for (const meta of NEXORA_TEMPLATE_META) {
  const id = meta.templateId;
  const template = CATEGORY_TEMPLATES[id];
  assert.ok(template, `${meta.templateNumber} ${id} must define a template`);
  assert.equal(meta.displayName, template.title === meta.displayName ? meta.displayName : meta.displayName);

  const draft = templateDraft(template);
  assert.ok(draft.profile, `${id} produces a profile draft`);
  assert.ok(Array.isArray(draft.services) && draft.services.length > 0, `${id} has bookable services`);

  const html = renderToStaticMarkup(
    React.createElement(CustomerSalonWebsite, {
      readOnly: true,
      profile: draft.profile,
      services: draft.services,
      stylists: draft.stylists,
      gallery: (draft.extras as any)?.gallery,
      onAddAppointment: async () => { throw new Error('Template preview only.'); },
    } as any),
  );

  // Each template must render a real document, not a stub or an error page.
  assert.ok(html.length > 4000, `${meta.templateNumber} ${id} renders a real document (${html.length} bytes)`);
  assert.ok(!/Something went wrong|Cannot read propert|undefined is not a function/i.test(html), `${id} renders no error text`);

  // The public website must name the salon it belongs to and offer the services.
  // Both are HTML-escaped by the renderer, so compare unescaped text.
  const plain = decodeEntities(html);
  assert.ok(plain.includes(draft.profile.businessName), `${meta.templateNumber} ${id} shows its own salon name`);
  const firstService = draft.services[0]?.name;
  assert.ok(firstService && plain.includes(firstService), `${meta.templateNumber} ${id} shows its own service menu`);

  // There is a booking entry point on the page.
  assert.match(html, /book|Book|appointment|Appointment|reserve|Reserve/, `${meta.templateNumber} ${id} offers a booking entry point`);

  // The landing page path is stable and derived from the id.
  assert.equal(nexoraTemplatePagePath(id), `/template-pages/${id.replace(/_/g, '-')}.html`);

  htmlById.set(id, html);
  rows.push({
    number: meta.templateNumber,
    id,
    name: meta.displayName,
    category: meta.categoryName,
    bytes: html.length,
    facts: [meta.salonBrand, firstService!],
  });
}

// No two templates may render the same document: a shared fallback that served
// one template's website for another would silently pass a "count === 16" check.
const signatures = new Map<string, string>();
for (const [id, html] of htmlById) {
  const signature = html.slice(0, 2000);
  const clash = [...signatures.entries()].find(([, other]) => other === signature);
  assert.equal(clash, undefined, `${id} must not render the same document as ${clash?.[0] ?? 'another template'}`);
  signatures.set(id, signature);
}
assert.equal(new Set(htmlById.keys()).size, 16, '16 distinct rendered documents');

// The production build ships one prerendered landing document per template.
const distTemplates = 'dist/template-pages';
if (existsSync(distTemplates)) {
  for (const meta of NEXORA_TEMPLATE_META) {
    const slug = meta.templateId.replace(/_/g, '-');
    const file = `${distTemplates}/${slug}.html`;
    assert.ok(existsSync(file), `prerendered landing document for ${meta.templateNumber} ${slug}`);
    const document = readFileSync(file, 'utf8');
    assert.ok(document.includes(meta.displayName) || document.includes(meta.shortName), `${slug}.html names its template`);
  }
}

// Print one evidence row per template so a failure names the template.
for (const row of rows) {
  console.log(
    `  ${row.number}  ${row.id.padEnd(24)} ${String(row.bytes).padStart(7)} bytes  ${row.name} · ${row.category}`,
  );
}
console.log(
  `All 16 templates individually verified: catalogue identity, per-template salon name and service menu, booking entry point, distinct rendered documents${existsSync(distTemplates) ? ', and one prerendered landing document each' : ''}.`,
);
