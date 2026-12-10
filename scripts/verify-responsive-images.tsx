import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';

import { CATEGORY_TEMPLATES } from '../src/categoryTemplates';
import { CustomerSalonWebsite } from '../src/components/CustomerSalonWebsite';
import { templateDraft } from '../src/lib/templateEntry';
import { SALON_IMAGE_URLS } from '../src/assets/images/responsive';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).requestAnimationFrame = (cb: (t: number) => void) => setTimeout(() => cb(Date.now()), 0);
(globalThis as any).cancelAnimationFrame = (h: any) => clearTimeout(h);
(globalThis as any).location = { origin: 'https://studioflow.test', search: '', hash: '', href: 'https://studioflow.test/', assign() {}, reload() {} };
(globalThis as any).history = { replaceState() {}, pushState() {} };
(globalThis as any).matchMedia = (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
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

// The helper must resolve to public URLs, never to a bundled module value.
for (const [slot, url] of Object.entries(SALON_IMAGE_URLS)) {
  assert.ok(url.startsWith('/template-assets/'), `${slot} resolves to a public asset URL`);
  assert.ok(url.endsWith('.webp'), `${slot} resolves to a WebP derivative`);
  assert.ok(!url.startsWith('data:'), `${slot} is not a data URI`);
}

// No rendered template may inline a photograph. A base64 JPEG appears as a
// multi-hundred-kilobyte `data:image/...;base64,` attribute before JS runs.
const offenders: string[] = [];
for (const [id, template] of Object.entries(CATEGORY_TEMPLATES)) {
  const draft = templateDraft(template as any);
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
  const dataUriChars = (html.match(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{500,}/g) || [])
    .reduce((total, uri) => total + uri.length, 0);
  assert.equal(dataUriChars, 0, `${id} inlines ${dataUriChars} characters of base64 photography`);
  // Server-rendered marketing markup has no reason to exceed 400 KB.
  assert.ok(html.length < 400_000, `${id} renders ${html.length} bytes of markup (budget 400 KB)`);
  offenders.push(`${id} ${html.length}`);
}

console.log(`Template image audit: ${offenders.length} templates render URL-based photography with no inlined base64 payload.`);
