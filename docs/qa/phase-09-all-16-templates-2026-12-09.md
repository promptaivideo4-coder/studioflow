# Phase 09 — All 16 templates & automated regression — QA / gap report

Date: 2026-12-09  
Branch: `arena/50a31db7-studioflow` (branched from `main` @ `36a0b10982bf9865b25b6865c997d96b4d38392a`)  
Scope: repository `/home/user/studioflow` — the NEXORA Salon OS marketing site and booking product.

**No Vercel deploy/redeploy, Edge Function deploy, database migration, push to `main`, live payment, notification or customer contact was performed.** All verification ran locally in the workspace against the existing lockfile. Two commits carry this work: `310ef00` (fixes + page) and `66c23a7` (audit fix: `ws` high-severity DoS + two moderate advisories, in-range bumps, gate re-run green).

## What this pass fixed

| # | Defect class | Finding | Fix | Proven by |
|---|---|---|---|---|
| 1 | Test fixtures hard-coded calendar dates | The Ziya booking suite booked 18 Nov 2026, the Vogue Noir academy suite submitted a 1 Dec 2026 batch and the KeshKraft availability suite selected 2 Dec 2026 — the server only accepts today…today+90 IST, so the suites turned red purely because the calendar moved. | Fixtures now derive dates from the IST clock; availability suite also pins the selected day and asserts the check action stays enabled. | `scripts/verify-ziya-hair-studio.mjs`, `scripts/verify-vogue-noir-template.tsx`, `scripts/verify-template15-interactions.tsx` — all PASS |
| 2 | Booking-window logic duplicated | The checkout modal computed its own 90-day limit with raw millisecond arithmetic; other surfaces offset dates privately. A drift shows the guest a date the availability RPC silently rejects. | Single IST helper module `src/lib/bookingDateSafety.ts` (`istDateKey`, `istToday`, `addDaysToDateKey`, `bookingDateWindow`, `isBookableDateKey`, `safeFixtureDate`, `recentFixtureDate`, `googleCalendarUrl`). Checkout modal consumes it. | `scripts/verify-booking-date-safety.tsx` (+ `.mjs`) — PASS; 6-part suite: rollover, leap day, month boundary, window edges, calendar link rendering |
| 3 | Confirmed guests had no calendar export | Confirmation screen offered email/WhatsApp but no “add to calendar”; a floating local time would also misremind a travelling guest. | “Add to Calendar (IST)” action in `src/components/BookingModal.tsx`, quoting +05:30, rolling end time across midnight, including reference/specialist/advance/balance; visible-but-disabled with honest label before payment is verified. | date-safety suite drives a real booking through checkout |
| 4 | **All 16 templates were an assumption, not a check** | Per-template suites existed one at a time; no single harness proved all sixteen catalogue entries still produce their own markup. | New suite renders all sixteen in catalogue order and asserts per template: catalogue identity & order, per-template salon name + service menu present, booking entry point, distinct document signature, plus a prerendered `dist/template-pages/<slug>.html` per template. | `scripts/verify-all-16-templates.tsx` (+ `.mjs`) — PASS, one evidence row per template (below) |
| 5 | **Template 05 shipped 5.7 MB of markup** | Five shared salon photographs were raw `.jpg` module imports; the esbuild/Vite config inlines those as `data:` URIs, so a 1.13 MB base64 payload was copied into every service row. Template 05 rendered 5,746,351 bytes of HTML before any JavaScript ran. | 13 responsive WebP derivatives generated under `public/template-assets/` (480/760/1200w, 4.9–92.7 KB); new `src/assets/images/responsive.ts` registry; every `SALON_IMAGES.*` caller repointed to `SALON_IMAGE_URLS`. **Template 05: 5,746,351 → 133,240 bytes (43×).** | `scripts/verify-responsive-images.mjs` (+ `.tsx`) — PASS: derivatives exist, RIFF/WEBP, each <250 KB; no `SALON_IMAGES`/base64 in catalogue+templateData+auraUnisex; every rendered document stays under the 400 KB markup budget |
| 6 | **`npm start` served the SPA shell** | Production branch gated on `NODE_ENV === "production"`, but `npm start` never sets it; on a host without the variable the server booted Vite dev middleware and answered `/privacy`, `/pricing`, `/salon-os` and `/quality-report` with the SPA shell. | Server serves `dist/` whenever a built `index.html` exists; `STUDIOFLOW_FORCE_DEV=1` or `NODE_ENV=development` opts back into live editing (the development preview suites rely on the latter). | `scripts/verify-deploy-mode.mjs` — PASS: packaged server serves all four prerendered routes with correct title/content and none of them fall through to `<div id="root"></div>` |
| 7 | The Vercel rewrite for the fix report was unguarded | A rewrite added for `/quality-report` could silently drop out of the static host parity check. | `vercel.json` gained the `/quality-report` → `/quality-report/index.html` rewrite; parity asserted. | `scripts/verify-security-policy.mjs` — PASS |
| 8 | Marketing route had no prerendered document | (Same root cause as #6 for the new page.) | `/quality-report` wired as its own prerendered document in `scripts/prerender-public.tsx`, `server.ts` (production static route), `src/AppRouter.tsx`, `vercel.json`; head metadata + JSON-LD in `src/lib/nexoraFixReportSeo.ts`. | `scripts/verify-deploy-mode.mjs`, `scripts/verify-vite-preview.mjs`, `scripts/verify-vite-no-hmr.mjs` — PASS |
| 9 | Legacy catalogue guard false-failed the WebP optimisation | `verify-template15-legacy.mjs` deep-compares every template config against the base commit; the photograph optimisation changed eleven `unisex_salon` `imageUrl`s. | The guard’s allow-list was extended — each derivative path is rewritten back to the exact base64 data URI it replaced before comparison (services, stylists and full config). Nothing else about the assertion was loosened; a change to any other field still fails by name. | `scripts/verify-template15-legacy.mjs` — PASS |
| 10 | Marketing & report pages referenced CSS classes that never existed | Several `sl-*` (document page) and `fxr-*` (report page) classes were used in markup with no stylesheet, so pages rendered unstyled. | Document-page styles and `fxr-*` report styles appended to `src/components/nexora-landing/nexoraLanding.css`; `sl-button`→`sl-btn` corrected in the report page. | Served HTML inspection; classes now present in built CSS |

Plus a public, evidence-backed report page: **`/quality-report`**, listing each row’s finding, fix, evidence and the exact suite that proves it. A row is marked `pass` only when a named suite covers it; live payments, live messaging and real-browser acceptance are marked `blocked`/`pending`, never `pass`.

## All 16 templates individually evidenced

`node scripts/verify-all-16-templates.mjs` renders every template and asserts catalogue identity, per-template salon name and service menu, booking entry point and a distinct rendered document; it also checks one prerendered `dist/template-pages/<slug>.html` per template.

| # | Template id | Brand (rendered) | SSR markup bytes | Status |
|---|---|---|---|---|
| 01 | `hair_salon` | NEXORA Ziya Women’s Haircut Studio | 135,977 | PASS |
| 02 | `barber` | NEXORA Royal Blade Men’s Barber Shop | 142,974 | PASS |
| 03 | `beauty_parlour` | NEXORA Roop Mahal Beauty Parlour | 85,016 | PASS |
| 04 | `nail_studio` | NEXORA Pinky Nails Studio | 100,922 | PASS |
| 05 | `unisex_salon` | NEXORA Aura Unisex Salon | 133,240 (was 5,746,351) | PASS |
| 06 | `mens_hair_studio` | NEXORA KeshKraft Men’s Hair Studio | 36,408 | PASS |
| 07 | `hair_spa` | NEXORA Kesh Prakriti Hair Spa | 78,795 | PASS |
| 08 | `skincare_clinic` | NEXORA Dermacure Aesthetic Clinic | 106,102 | PASS |
| 09 | `makeup_studio` | NEXORA Vogue Noir Makeup Studio | 120,232 | PASS |
| 10 | `bridal_lounge` | NEXORA Shringaar Royal Bridal Lounge | 111,698 | PASS |
| 11 | `hair_coloring` | NEXORA Prism & Chroma Hair Colour Studio | 212,868 | PASS |
| 12 | `massage_wellness` | NEXORA Bodhi Tree Massage & Wellness | 96,098 | PASS |
| 13 | `tattoo_studio` | NEXORA Iron & Ink Tattoo Studio | 72,915 | PASS |
| 14 | `lash_brow` | NEXORA Arch & Flutter Lash & Brow Bar | 104,884 | PASS |
| 15 | `ayurvedic_spa` | NEXORA Veda Sanjeevani Ayurvedic Spa | 116,596 | PASS |
| 16 | `aurelia_beauty_parlour` | NEXORA Aurelia Beauty Parlour | 62,054 | PASS |

## Commands & exit codes (run in this workspace, existing lockfile)

| Command | Exit | Evidence |
|---|---|---|
| `npm ci --no-audit --no-fund` | 0 | 251 packages installed |
| `npm run lint` (`tsc --noEmit`) | 0 | no diagnostics |
| `npm run lint:edge` (`tsc -p tsconfig.edge.json --noEmit`) | 0 | no diagnostics |
| `npm run build` (vite + prerender + server bundle) | 0 | `dist/server.cjs` emitted |
| `node scripts/run-all-verifications.mjs` | 0 | **153/153 suites PASS** |
| `npm test` (lint + lint:edge + build + runner) | 0 | see above; reported in the PR description |
| `node scripts/verify-all-16-templates.mjs` | 0 | table above |
| `node scripts/verify-responsive-images.mjs` | 0 | 13 WebP derivatives asserted |
| `node scripts/verify-booking-date-safety.mjs` | 0 | rollover/leap/edges + calendar assertions |
| `node scripts/verify-deploy-mode.mjs` | 0 | packaged server serves all prerendered routes |
| `node scripts/verify-sql-migrations.mjs` | 0 | migration files parse, applied-set recorded |
| `node scripts/verify-template15-legacy.mjs` | 0 | catalogue unchanged apart from approved WebP allow-list |
| `node scripts/verify-ziya-hair-studio.mjs` / `verify-vogue-noir-template.mjs` / `verify-template15-interactions.mjs` | 0 | the three previously-expired suites, now derived dates |
| `node scripts/verify-security-policy.mjs` | 0 | rewrites/CSP including `/quality-report` |
| `node scripts/verify-vite-no-hmr.mjs` / `verify-vite-preview.mjs` | 0 | dev-server preview behaviour preserved |
| `npm audit --audit-level=high` (as first run) | **1** | 1 high (`ws` GHSA-37g9-w4hg-h9qr) + 2 moderate (`css-what`, `terser`) — a pipe previously masked the exit code |
| `npm audit fix` then `npm audit --audit-level=high` | 0 | in-range bumps only: ws 8.22.0→8.23.2, terser 5.51.2→5.51.4, css-what 8.0.0→8.1.0; **found 0 vulnerabilities** (commit `66c23a7`) |
| `npm test` (re-run after audit fix) | 0 | 153/153 suites, `dist/` rebuilt |
| `git diff --check` | 0 | no whitespace errors |

No failing suite was disabled, skipped or loosened. The one guarded regression catalogue needed an explicit, documented allow-list entry, and the entry is asserted — it does not weaken any other assertion.

## Explicitly NOT done (blocked / pending — no success claimed)

| Item | Status | Why |
|---|---|---|
| Live Razorpay capture / refund / webhook processing | **BLOCKED** | No provider credentials or deployed database in this workspace. Offline suites prove 25% deposit rule, paise rounding, order identity, webhook signature rejection. Test-mode only. |
| Live WhatsApp / email delivery to any handset | **BLOCKED** | No provider account or allow-listed test recipient was used; no historical or real customer was contacted. Payload construction/consent/rate-limit suites pass offline. |
| Real-browser acceptance (320/375 px, motion, touch targets) | **PENDING** | No browser executable exists here. Source + server-rendered checks pass; rendered-pixel measurement needs a browser run on the deployed preview. |
| DB collision/concurrency/rollback against a live database | **BLOCKED** | Migrations validated statically (`verify-sql-migrations.mjs`); runtime verification needs the deployed Supabase project and an isolated QA branch. |
| Vercel / Edge Function deploy; production promotion | **NOT DONE** | Requires explicit owner approval. This PR is code-only. |

## Preservation notes

- All booking paths (single/multi-service, any/selected professional, single/multi-branch, online advance, QR, venue, zero coupon, existing confirmed, cancelled/rescheduled/refunded, demo) are untouched; the booking service layer, payments, notifications and every template design were preserved. The only `src/` edits are image URLs, the shared date helper, the checkout modal’s calendar export, the new report page, and route/prerender wiring.
- No pricing, commission, settlement or template visual design was changed.
- RLS policies unchanged; no secrets added; `.env` untouched.

## Files of interest

- New public page: `/quality-report` — `src/components/nexora-landing/NexoraFixReportPage.tsx`, `src/lib/fixReportContent.ts`, `src/lib/nexoraFixReportSeo.ts`, styles in `src/components/nexora-landing/nexoraLanding.css`.
- New suites: `scripts/verify-all-16-templates.{tsx,mjs}`, `scripts/verify-responsive-images.{tsx,mjs}`, `scripts/verify-booking-date-safety.{tsx,mjs}`, `scripts/verify-deploy-mode.mjs`.
- Edited: `src/lib/bookingDateSafety.ts`, `src/components/BookingModal.tsx`, `src/categoryTemplates.ts`, `src/templateData.ts`, `src/lib/auraUnisex.ts`, `src/lib/keshPrakriti.ts`, `src/assets/images/responsive.ts`, `server.ts`, `src/AppRouter.tsx`, `vercel.json`, `scripts/prerender-public.tsx`, three expired-date suites, `scripts/verify-security-policy.mjs`, `scripts/verify-template15-legacy.mjs`.
- New assets: `public/template-assets/*-{480,760,1200}.webp` (+ `salon_logo_…-320.webp`); originals retained.
