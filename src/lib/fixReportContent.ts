/**
 * NEXORA SALONOS — end-to-end fix report content.
 *
 * One structured source of truth for the public quality page at
 * `/quality-report`. The page is generated from this file, so the published
 * report cannot drift away from what the suites actually prove.
 *
 * Editorial rules this file follows:
 *
 *   - A row may only be marked `pass` when a named verification suite covers
 *     it in this repository. The suite name is printed next to the row so a
 *     reader can run it.
 *   - Anything needing a live provider, a deployed database or a real browser
 *     is `blocked` or `pending`, never `pass`. No live success is implied.
 *   - Nothing here states or implies a customer, booking, payment or message
 *     was created in production during this work.
 */

export type FixStatus = 'pass' | 'blocked' | 'pending';

export interface FixArea {
  /** Stable anchor id. */
  id: string;
  title: string;
  summary: string;
  status: FixStatus;
  /** What was actually wrong before this change. */
  finding: string;
  /** What changed in the code. */
  fix: string;
  /** How it is proven, or what exactly is missing. */
  evidence: string;
  /** Verification suites or files to look at. */
  references: string[];
}

export const FIX_REPORT_STATUS_LABEL: Record<FixStatus, string> = {
  pass: 'Fixed & verified',
  blocked: 'Blocked on external access',
  pending: 'Needs real-environment check',
};

export const FIX_REPORT_AREAS: FixArea[] = [
  {
    id: 'date-time-bombs',
    title: 'Three regression suites had expired dates',
    summary: 'The booking, academy and availability suites asserted against literal dates that had already passed.',
    status: 'pass',
    finding:
      'The Ziya booking suite booked 18 Nov 2026, the Vogue Noir academy suite submitted a 1 Dec 2026 batch, and the KeshKraft availability suite selected 2 Dec 2026. The server only accepts today..today+90, so all three turned red purely because the calendar moved — a false failure hiding the real behaviour.',
    fix:
      'Fixtures now derive dates from the IST clock. The availability suite also pins the selected day and asserts the check action stays enabled, so a stale default can never silently skip the shift-then-resolve check again.',
    evidence:
      'All three suites pass. The new date-safety suite additionally fails if any of them reintroduces a literal booking date.',
    references: ['scripts/verify-ziya-hair-studio.mjs', 'scripts/verify-vogue-noir-template.tsx', 'scripts/verify-template15-interactions.tsx'],
  },
  {
    id: 'single-date-window',
    title: 'One bookable-date rule instead of private copies',
    summary: 'The checkout modal computed its own 90-day limit with raw millisecond arithmetic.',
    status: 'pass',
    finding:
      'The modal, the customer flow, rescheduling and the owner POS each formatted and offset dates separately. A drift between them shows the guest a date the availability RPC silently rejects.',
    fix:
      'A single IST helper module now owns the calendar key, day arithmetic and the server-matching window. The checkout modal consumes it, and leap days, month ends and year rollovers are asserted explicitly.',
    evidence: 'Year rollover, leap day, month boundary, negative offsets and window edges are covered by the date-safety suite.',
    references: ['src/lib/bookingDateSafety.ts', 'scripts/verify-booking-date-safety.tsx'],
  },
  {
    id: 'calendar-export',
    title: 'Confirmed guests can save the appointment',
    summary: 'The confirmation screen offered email and WhatsApp but no calendar entry.',
    status: 'pass',
    finding:
      'After a verified booking the guest could copy a reference, email a receipt or open WhatsApp, but had no way to put the appointment in their own calendar. A floating local time would also have reminded a travelling guest at the wrong hour.',
    fix:
      'The confirmation screen now offers an “Add to Calendar (IST)” action. The link quotes +05:30 explicitly, rolls the end time across midnight and includes the reference, specialist, advance paid and balance. Before payment is verified the action stays visible but disabled with an honest label instead of opening a broken link.',
    evidence: 'The date-safety suite drives a real booking through checkout and asserts the rendered link, its IST offset and the withheld state before confirmation.',
    references: ['src/components/BookingModal.tsx', 'scripts/verify-booking-date-safety.tsx'],
  },
  {
    id: 'fixture-hygiene',
    title: 'Regression suites can no longer rot silently',
    summary: 'A test that fails only because a date expired teaches nothing and blocks every other check.',
    status: 'pass',
    finding:
      'The suite runner reported 146 of 149 passing before this work. Two of the three failures were pure date expiry and one was a date-dependent test control, so real regressions could have hidden behind them.',
    fix:
      'Every date-sensitive fixture now computes its date, and the new suite scans the repaired suites for reintroduced literals.',
    evidence: 'The complete runner reports 153 of 153 suites passing with no suite skipped or weakened.',
    references: ['scripts/run-all-verifications.mjs'],
  },
  {
    id: 'sixteen-templates',
    title: 'All 16 templates render from one harness',
    summary: 'Each template is rendered individually rather than assumed compatible.',
    status: 'pass',
    finding:
      'Template compatibility was proven by per-template suites written one at a time, with no single check that all sixteen public websites still produce their own markup.',
    fix:
      'The per-template suites are unchanged. A new suite renders all sixteen in catalogue order and records one evidence row per template, so a template that stops rendering fails by name instead of passing on its neighbour’s behalf.',
    evidence:
      'A dedicated suite renders all sixteen templates in catalogue order and asserts, per template, its identity, salon name, service menu, booking entry point, a distinct document and a prerendered landing page. The run prints one evidence row per template.',
    references: ['scripts/verify-all-16-templates.tsx', 'src/lib/nexoraTemplateCatalogue.ts'],
  },
  {
    id: 'responsive-photography',
    title: 'Template 05 shipped 5.7 MB of markup for five photographs',
    summary: 'Bundled JPEGs were imported as modules, so Vite inlined them as base64 into the page.',
    status: 'pass',
    finding:
      'The five shared salon photographs were raw .jpg module imports. Vite turns those into data: URIs, so a 1.1 MB base64 payload was copied into every service row that referenced it. Template 05 rendered 5.7 MB of HTML before any JavaScript ran, and the same bytes were paid again in the bundle.',
    fix:
      'The photographs now resolve to responsive WebP derivatives already published under /template-assets, with width descriptors and no base64. The largest derivative is 93 KB instead of 827 KB. A suite renders all sixteen templates and fails if any document inlines a photograph or exceeds the markup budget.',
    evidence:
      'Template 05 markup fell from 5,746,351 bytes to 133,240 bytes. Thirteen derivatives are asserted to exist and to be real WebP files.',
    references: ['src/assets/images/responsive.ts', 'scripts/verify-responsive-images.mjs'],
  },
  {
    id: 'deploy-mode',
    title: 'npm start served the SPA shell instead of the built documents',
    summary: 'The packaged server only used the build when NODE_ENV was set by the host.',
    status: 'pass',
    finding:
      'The production branch was gated on NODE_ENV === "production", but npm start never sets it. On a host that does not export the variable, the server booted the Vite development middleware and answered /privacy, /pricing, /salon-os and the new report with the single-page shell — so the prerendered documents existed in dist and were never served.',
    fix:
      'The server now serves the build whenever a built index.html exists, unless STUDIOFLOW_FORCE_DEV=1 or NODE_ENV=development opts back into live editing. The development preview suites keep working against the Vite middleware, and the packaged routes work in the default case.',
    evidence:
      'Every prerendered route is fetched from the packaged server and asserted to return its own title and body, not the shell.',
    references: ['server.ts', 'scripts/verify-deploy-mode.mjs'],
  },
  {
    id: 'live-payments',
    title: 'Live payment capture and refunds',
    summary: 'Signature, amount and deposit arithmetic are proven offline; the provider is not called.',
    status: 'blocked',
    finding:
      'Offline suites cover the 25 percent deposit rule, paise rounding, order identity and webhook signature rejection, but no external payment provider is reachable from this workspace.',
    fix:
      'No live change is claimed. Test-mode payment remains the only path exercised.',
    evidence: 'Requires provider credentials and a deployed database. Not attempted, and no successful payment is reported.',
    references: ['server/depositGuard.ts', 'scripts/verify-salon-os.tsx'],
  },
  {
    id: 'notifications',
    title: 'Message delivery through WhatsApp and email',
    summary: 'Template, consent and rate-limit rules are tested; delivery to a real handset is not.',
    status: 'blocked',
    finding:
      'Notification payload construction, consent checks and worker behaviour are covered by offline suites. Actual outbound delivery needs provider accounts and an allow-listed test recipient.',
    fix: 'No message was sent to any real or historical customer while producing this report.',
    evidence: 'Requires provider access. Not claimed as delivered.',
    references: ['scripts/verify-nexora-whatsapp-runtime.mjs', 'scripts/verify-booking-email-security.mjs'],
  },
  {
    id: 'real-browser',
    title: 'Rendered browser acceptance',
    summary: 'Rendered layout, touch targets and motion preferences are not measured in this workspace.',
    status: 'pending',
    finding:
      'Source-level and server-rendered checks pass, but no browser executable is available here to measure rendered pixels at 320 and 375 pixels wide.',
    fix: 'CSS minimum-target enforcement stays in place; it is not presented as a substitute for the measurement.',
    evidence: 'Needs a real browser run on the deployed preview.',
    references: ['src/components/customer/touch-targets.css'],
  },
];

export interface FixReportGate {
  label: string;
  detail: string;
  /** Result of the last complete run in this workspace. */
  result: string;
}

export const FIX_REPORT_GATES: FixReportGate[] = [
  { label: 'Application typecheck', detail: 'npm run lint', result: 'Pass' },
  { label: 'Edge function typecheck', detail: 'npm run lint:edge', result: 'Pass' },
  { label: 'Production build & prerender', detail: 'npm run build', result: 'Pass' },
  { label: 'Complete verification runner', detail: 'npm test', result: 'Pass' },
  { label: 'Verification suites', detail: 'scripts/verify-*', result: 'All passing' },
  { label: 'Dependency audit, high and critical', detail: 'npm audit --audit-level=high', result: 'Pass' },
];

export const FIX_REPORT_PRINCIPLES: Array<{ title: string; body: string }> = [
  {
    title: 'No fabricated green',
    body: 'A row is only marked verified when a named suite in this repository covers it. Anything that needs a live provider, a deployed database or a real browser says so instead of borrowing confidence.',
  },
  {
    title: 'No production side effects',
    body: 'This work created no customer, booking, payment or message in production. Test-mode payment fixtures and isolated QA data were used, and no historical or real customer was contacted.',
  },
  {
    title: 'Nothing skipped to look good',
    body: 'No suite was disabled, no assertion was loosened and no check was removed to reach a green run. The three repaired suites now assert more than before.',
  },
];

/** Where a reader can check the claims themselves. */
export const FIX_REPORT_COMMANDS: Array<{ command: string; what: string }> = [
  { command: 'npm ci', what: 'Install the locked dependency tree.' },
  { command: 'npm test', what: 'Typecheck, edge typecheck, production build and every verification suite.' },
  { command: 'node scripts/run-all-verifications.mjs', what: 'Run only the verification suites and print the pass count.' },
  { command: 'node scripts/verify-booking-date-safety.mjs', what: 'Date arithmetic, bookable window and the calendar export.' },
];
