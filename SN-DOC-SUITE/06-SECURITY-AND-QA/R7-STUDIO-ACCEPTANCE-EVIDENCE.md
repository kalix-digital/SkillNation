# R7 Design Studio Acceptance and Release-Gate Evidence — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ACC-005 |
| Title | R7 Design Studio Acceptance and Release-Gate Evidence |
| Version | 1.3 |
| Status | Evidence complete for P16-8 plus the live browser review of 22–23 December 2026 (§10) — R7 gate assessed in SN-QG-001 §5.6, **not signed**; the browser review found defects D1–D4; `feature_studio` is false again after a temporary ON for the review only |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Related | SN-REL-001, SN-QG-001 §5.6, SN-FS-STU-001, SN-DSS-001, SN-API-001 §3.12, SN-DBD-001 §14, SN-ACC-004 |

---

## 1. PURPOSE

This file records the P16-8 evidence for Release 7 (SkillNation AI Design Studio, P16): the template and
admin Studio management build, the QA corpus, the acceptance assessment of SN-FS-STU-001 §10, and the cost
review. It does not sign the R7 gate for the Product Owner, Legal Reviewer or QA Lead. `feature_studio`
stays false until SN-QG-001 §5.6 is met and signed in §3.

---

## 2. HOSTED STATE (22 DECEMBER 2026)

| Item | Observed |
|---|---|
| Migration ledger | 86 migrations = 86 files, latest `20261223090000` (`studio_templates_admin`, P16-8) |
| P16-8 migration | Applied to the hosted database on 22 December 2026 at the owner's instruction, in one transaction with its ledger row (85 → 86); the eight functions were read back as security definer, executable by `authenticated` with no PUBLIC grant |
| Feature flags | `feature_studio = false`, `feature_ai = false` — read back from the hosted database after the browser review on 23 December 2026. `feature_studio` was ON from 22 December 12:56 UTC to 23 December 07:17 UTC for the browser review only; both changes are in `admin.audit_log` (`studio.feature_flag_updated`) |
| Studio pricing | Six operations seeded inactive at zero cost (SN-DEC-046); no price has been activated |
| Studio data | P16 builds created no Studio rows. After the browser review of 22–23 December 2026: 1 template `r7-review-starter-flyer` (archived), 5 review projects all `status = deleted` (soft-deleted through the UI), 6 versions and 1 protected region on a deleted review project, 0 Studio jobs. `ai.account_age` holds one review row for the test learner `899fc455-b55c-4d56-bc69-78587264d9f6` (date of birth 1990-01-01, no guardian consent), written through the audited `ai.record_age_details` function by the Admin account (`ai.age_details_recorded`) |
| Provider | No provider account, no live or sandbox call, no Studio cost/margin rows in `ai.runs` |
| Deployment | **Corrected 23 December 2026:** the live URL `https://skillnation-v1.vercel.app` serves the P16-8 build. `/admin/studio`, `/studio/templates`, `/studio/new` and `/studio/[projectId]` were opened there on 22–23 December 2026 (earlier entries that say "nothing deployed" were true of the work check at that time, not of the live URL now). The Vercel deployment ID and commit were not read, and no separate deploy was run by the agent |

---

## 3. P16-8 BUILD (TEMPLATES AND ADMIN STUDIO)

**Migration.** `20261223090000_studio_templates_admin.sql` adds owner-guarded security-definer
`studio.get_published_template(uuid)` and `studio.use_template(uuid, text)`, Administrator functions
`studio.admin_list_templates()`, `studio.save_template(...)`, `studio.set_font_enabled(text, boolean)` and
`studio.set_feature_studio(boolean)`, and staff read functions `studio.admin_studio_overview()` and
`studio.admin_list_pricing()`. Template saves, the flag switch and font switches write `admin.audit_log`
rows (`studio.template_saved`, `studio.feature_flag_updated`, `studio.font_updated`); pricing keeps the
existing `studio.pricing_updated` audit. A font cannot be enabled without recorded licence evidence.

**Templates.** Published templates are listed publicly (`SN-API-183`, document only for a signed-in 18+
account). Using a template through `SN-API-171` `POST /api/v1/studio/projects` with `templateId` calls
`studio.use_template`, which copies the template document into a new owned project as immutable version 1;
later template edits never alter the project copy. The `/studio/templates` page groups published templates
by category and shows an honest empty state; it has a "Use template" control for signed-in users and no
fake templates.

**Admin management.** `/admin/studio` and `SN-API-184`/`SN-API-185` give an Administrator the `feature_studio`
switch, template create/edit/publish/archive/reorder, the font enable switch and price editing. Finance
Manager and Super Administrator read the overview (flag, fonts, prices, queue depth, failed jobs and usage)
and prices without any write path. The overview reports credits held/captured/released and states honestly
that Studio provider cost and margin are **not recorded** in this build.

**Screens.** `/admin/studio` (built in the Next.js build as a dynamic route) and `/studio/templates`
(880 B). The admin navigation shows Studio to Administrator, Finance and Super Administrator only.

---

## 4. QA CORPUS (SN-DSS-001 §11)

**Stored corpus.** `tests/studio-evals/corpus.json` v1 (22 December 2026) holds **34 automated cases** and
**6 pending cases**:

| Group | Automated cases | What it measures |
|---|---|---|
| Mode 1 — create from text | 5 | Business flyer, event flyer, religious event flyer with Arabic, product advert and social post: parsing, real text preservation, schema v1 validation, quality check, and critical-fact questions asked only when a critical fact is missing |
| Mode 2 — analysis | 1 | Real-looking flyer report parses with at least six named sections, `edited = false`, and the "not changed" limit |
| Mode 3 — precision editing | 8 | Replace text, background colour and photograph in Editable layers; preserve a Protected logo, organisation name and Arabic text; hold an Optional element until confirmation; a synthetic unintended change on a Protected layer raises a diff flag |
| Mode 4 — role-tagged references | 4 | Layout, colour, typography and photo references each change only their own role; a photo reference changes nothing in the document |
| Mode 5 — consultation | 3 | Composition, colour and typography answers parse as consultation reports with `edited = false` |
| Renderer and text checks | 5 | Arabic text with `direction:rtl` and Noto Naskh Arabic; mixed English/Arabic line with `unicode-bidi:plaintext`; long-text overflow warning; missing font reported; 300-element stress document validates and renders |
| Adverse | 8 | 21st MB upload, fake extension and SVG upload refused by the validator; under-18, anonymous caller, flag off, credit hold failure and protected-region save refusal pointed at the database suites that prove them |

**Runner.** `tests/unit/studio/qa-corpus.test.ts` runs every automated case through the deterministic app
layer with no provider call: **35/35 tests passed** (34 cases plus the structure check). Database-evidence
cases check that the named SQL suite file contains the assertion; those SQL suites run in the fresh-database
harness below.

**Fresh-database harness.** `/tmp/pgdata-studio-p168` with the local shim, every migration on disk with the
two contrib-dependent migrations skipped, then `rls_smoke.sql`, `studio_core.sql`, `studio_fonts.sql`,
`studio_mode1.sql`, `studio_modes25.sql`, `studio_mode3.sql` and the new `studio_templates_admin.sql`
(owner template document read and use, copy isolation from later template edits, archive refusal, admin
create/edit/publish/archive/reorder with audit, slug conflict refusal, non-admin and Finance write refusals,
Finance read-only overview and pricing read, feature flag switch and audit, font enable switch with licence
evidence, overview queue/usage read-back, anon refusal, cleanup to `feature_studio` false): **0 failures**.

**Unit and build checks.** Focused vitest `tests/unit/studio` **129/129** (`qa-corpus.test.ts` 35,
`templates-admin.test.ts` 6); `npm run typecheck` **0**; `npm run build` **0**. There is no lint command in
this repository; lint is not reported.

**Pending — not claimed green.** The corpus lists six pending cases with reasons: golden PNG at 1×/2× with
SSIM ≥ 0.995, JPG quality 90 and PDF text extraction, worker timeout, duplicate worker callback, deleted
project purge, and human visual review of the golden set. They need the pinned Chromium worker container,
a worker host, a browser or a human reviewer (SN-DEC-047, SN-DEC-051, SN-QG-001 §5.6).

**Honest limits of the automated evidence.** Mode 3 diff flags are computed at document level
(`detectMode3DiffFlags`); the worker pixel-difference map from SN-DSS-001 §5 is not built. Arabic shaping is
checked in the renderer markup and real text output; real glyph shaping and PDF font embedding were not
executed in a browser. PNG/JPG/PDF exports were not run in this environment.

---

## 5. ACCEPTANCE CRITERIA (SN-FS-STU-001 §10)

| # | Criterion | Assessment | Evidence or gap |
|---|---|---|---|
| 1 | Signed-in 18+ learner writes a flyer brief, gets an editable Flyer with real text, edits a text layer, exports PNG and PDF without text becoming an image | CONDITIONAL | Mode 1 planning, real text, quality report and editable version are covered by `generate.test.ts` and corpus M1-01…05. Manual canvas editing is covered by `render-editing.test.ts`; exports are browser-only and were not run in a browser. No live provider call |
| 2 | A project saves, reloads and restores an earlier version; every save keeps history | PASS (automated) | `studio_core.sql` append-only versions, restore-as-new-version and cross-owner isolation; `studio.test.ts` project and version use cases |
| 3 | Arabic text renders shaped and right-to-left, stays editable, and exports intact in PNG and PDF | CONDITIONAL | Renderer markup carries real Arabic text with `direction:rtl` and the Noto font, and the corpus checks it (R-01, M1-03, M3-06). Real shaping in a browser and PDF export text extraction were not run |
| 4 | An uploaded flyer is analysed without change; a Mode 3 instruction changes only the editable region, preserves Protected regions and flags at least one synthetic unintended-change fixture | PASS (automated document level) | Corpus M2-01, M3-01…08; `analyse.test.ts`, `precision.test.ts`; `studio_mode3.sql`. Pixel-difference map by the worker is not built |
| 5 | A `layout` reference affects layout only and a `colour` reference affects palette only | PASS (automated) | Corpus M4-01…04 and `reference.test.ts` prove per-role separation and no text/logo copying |
| 6 | Under-18 accounts are refused by every Studio route; an anonymous caller gets 404 while the flag is off | PASS (database and route unit level) | `studio_core.sql` under-age, no-age, unverified and feature-off refusals; `requireStudioUser` returns 404 while the flag is off; no under-18 browser session was run |
| 7 | Credits are held, captured on success and fully released on failure; no path overdraws or moves credits to cash | PASS (automated) | `studio_core.sql` hold/capture/release, pricing and insufficient-credit cases; `generate.test.ts` release on failure and provider error; no cash-out path exists |
| 8 | The golden QA corpus in SN-DSS-001 §11 passes for text accuracy, Arabic shaping, protected-region diff and export output, and all adverse cases are recorded honestly | CONDITIONAL | 34 automated cases pass; 6 pending cases are recorded with reasons in §4 and the corpus; golden PNG/JPG/PDF comparisons and human visual review are not performed |

---

## 6. COST REVIEW (P16-8)

**Recorded facts.** Studio pricing rows are seeded inactive at zero cost and no price has been activated on
the hosted database. No Studio provider call has been made; `ai.runs` holds no Studio cost or margin rows
because the Studio jobs from P16-4…P16-7 do not write `ai.runs` rows (SN-DEC-048…051). The admin overview
therefore shows credits held/captured/released only and returns `providerCostMicros: null` with a plain
limit note.

**Verdict.** The provider cost and margin review required by SN-QG-001 §5.6 and SN-FS-STU-001 §7 is **NOT
COMPLETE**. A real cost review needs: activated prices, one capped provider sandbox run, and Studio jobs
writing provider cost, FX, credit charge and margin into `ai.runs` (or an agreed Studio cost record). Those
items remain open and block the R7 gate. No cost or margin figure is claimed here.

---

## 7. R7 GATE ASSESSMENT SUMMARY (SN-QG-001 §5.6)

The full row-by-row assessment is recorded in SN-QG-001 §5.6 (P16-8 assessment, 22 December 2026).
**Overall verdict: NOT SIGNED / NOT PASSED.** Open items:

- human visual review of the golden set and browser verification of editor, exports, Arabic shaping and
  the Studio and admin screens at 320 px and desktop;
- worker container: HMAC dispatch/callback, timeout, duplicate callback, purge job, server-side exports
  (SN-API-181/182), OCR/segmentation/masks/compositing/pixel-diff map;
- capped provider sandbox run, cost/margin review and Studio provider cost rows;
- legal review of Studio terms, upload rights, generated-image wording and privacy/retention;
- child-safety review recorded;
- hosted backup passing (re-measured `FAIL` on 22 December 2026: no completed backup);

`feature_studio` and `feature_ai` stay **false**. Nothing was deployed and the deployment was not verified. The P16-8
commit and this record are local until the owner asks for a push.

---

## 8. FRESH CLIENT-BUNDLE AND SECRET SCAN (22 DECEMBER 2026)

**Scope.** The local production build of HEAD (`npm run build`, 22 December 2026, BUILD_ID `kHEZyZpYoqi8K-fi4XAMy`): every file under `.next/static` and `public`, plus server chunks under `.next/server` as a boundary control. This is a pattern inspection of the local build, not the deployed chunks and not an entropy scan. The scanner is `artifacts/scan-r7-bundle.mjs` (gitignored, read-only).

**Result — PASS.** 316 client files / 17,729,401 bytes scanned; **0 hits** across 12 matchers: JWT-shaped tokens, `sb_secret_`, `sb_publishable_`, `sbp_`, `re_`, `sk-`, `AKIA…`, private-key block, server-only variable names (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ACCESS_TOKEN`, `JOBS_SECRET`, `EMAIL_WEBHOOK_SECRET`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, `RESEND_API_KEY`, `BANK_ACCOUNT_ENCRYPTION_KEY`, `REFERRAL_HASH_SECRET`, `DATABASE_URL`, `POSTGRES_URL`, `AI_API_KEY`, `STUDIO_WORKER_SECRET`, `STUDIO_WORKER_URL`, `LIBRARY_STORAGE_BUCKET`, `STUDIO_ASSETS_BUCKET`), `service_role` literal, provider URLs (`api.openai.com`, `api.anthropic.com`, `openrouter.ai`, `generativelanguage.googleapis.com`, `api.fireworks.ai`, `api.deepseek.com`, `api.groq.com`, `api.mistral.ai`, `api.together.xyz`) and the worker callback path. No `NEXT_PUBLIC_…` variable names appear in the client output (Next.js inlines the values at build time). The `--self-test` proved all 12 matchers fire on a synthetic sample.

**Boundary control.** `.next/server` (800 files) names server-only variables in server chunks: `SUPABASE_SERVICE_ROLE_KEY=20`, `JOBS_SECRET=5`, `RESEND_API_KEY=1`, `PAYSTACK_SECRET_KEY=2`, `AI_API_KEY=1`; `STUDIO_WORKER_SECRET=0` because no worker dispatch or callback code exists yet. This confirms the secret-bearing code is on the server side of the build.

**Limit.** The deployed bundle was not checked (nothing was deployed), and the `feature_studio` flag is false. Re-run the same scan on the release build before enabling Studio.

---

## 9. HOSTED BACKUP RE-MEASUREMENT (22 DECEMBER 2026)

The Supabase Management API `GET /database/backups` for the hosted project answered `200` with `backups: []`, `physical_backup_data: {}`, `pitr_enabled: false`, `walg_enabled: true`, region `eu-west-1` and no latest backup. No completed backup exists, so the hosted backup row stays **FAIL**; creating a backup and running a restore drill are owner actions on the hosted project.

---

## 10. LIVE BROWSER AND VISUAL REVIEW (22–23 DECEMBER 2026)

**Scope and method.** This is an agent-driven browser and visual review of the live site, not a human reviewer
sign-off. The owner supplied `sample_user` (not committed) and asked for the browser checks and other necessary
review; the legal review was left for the owner. The work used headless Chromium (`@sparticuz/chromium` via
`puppeteer-core`) at 1440×1000 and 320×900 against `https://skillnation-v1.vercel.app`. Screenshots and JSON
reports are in the gitignored `artifacts/r7/` folder; the scripts are `artifacts/r7-review-*.mjs` (gitignored).
No credentials are recorded here.

**Accounts and setup.** Signed in through `/login` as the Admin from `sample_user` (`kalix581@me.mail.co`) and as
the verified learner `isiaqmudathir5@gmail.com` from `sample_user`. Both accounts had no `ai.account_age` row, so
`/studio` refused both with "An age record is required". The learner's age record (date of birth 1990-01-01, no
guardian consent) was written for this review through the audited `ai.record_age_details` function acting as the
Admin (`ai.age_details_recorded`); `/studio` then opened. The Admin opened `/admin/studio`, switched
`feature_studio` ON (audit `studio.feature_flag_updated`, 22 December 2026 12:56 UTC), created and published the
template "R7 review starter flyer" (slug `r7-review-starter-flyer`, audit `studio.template_saved`), archived the
template and switched `feature_studio` OFF (audit, 23 December 2026 07:17 UTC). Hosted read-back after the
review: `feature_ai = false`, `feature_studio = false`, template `archived`, all review projects `status = deleted`,
0 jobs. `feature_ai` was never switched on.

| # | Check | Result | What was observed |
|---|---|---|---|
| B1 | Flag off: Studio is dark | **PASS** | `/studio`, `/studio/templates`, `/studio/new` answer 404 and `GET /api/v1/studio/templates` answers 404 `not_found` while `feature_studio` is OFF; `/admin/studio` still opens and shows the switch OFF. Re-checked after switching OFF again at the end |
| B2 | Admin Studio screen at 1440 and 320 | **PASS** | `/admin/studio` opens in both states, no horizontal overflow (0 px) and no page errors at 1440 or 320. Switch saves ("Studio feature setting saved"); template create/publish/archive and reorder forms work; six fonts show OFL-1.1 source links; six prices show inactive at 0; queue and usage show 0 jobs and "provider cost and margin: not recorded". The archived review template remains listed in the Admin screen as `archived` |
| B3 | Studio pages at 1440 and 320 | **PASS** | Signed-in learner: `/studio` ("Recent projects", New design, Templates, 0 credits), `/studio/templates` (published template, Use template) and `/studio/new` (five modes: Create from text, Analyse existing, Precision edit, Reference-based, Consultation) open with no horizontal overflow (0 px) at 1440 and 320. Client console showed only prefetch 404s from the learner sidebar (defect D5), not from the Studio code. Signed-out `/studio` and `/studio/templates` showed the public description |
| B4 | Template use → project | **PASS** | "Use template" on `/studio/templates` created a project and opened `/studio/<id>` titled "R7 review starter flyer", mode Create from text, flyer, version 1 ("Created from template: R7 review starter flyer"), canvas 1080 × 1350 px with a Headline text layer |
| B5 | Editable canvas and Arabic/RTL text | **PASS** | Added a text layer, set name "R7 Arabic line", text `مرحبا بكم في سكنيشن`, font Noto Sans Arabic 700, 56 px, centre, direction rtl, box x=90 y=330 w=900 h=120; the layer saved (`Saved`, version 2). DOM read-back: `dir="rtl"`, computed `direction: rtl`, font-family `"Noto Sans Arabic", sans-serif`; the Arabic glyphs render shaped right-to-left in the canvas screenshot |
| B6 | Drag, resize handle, undo, redo | **PASS** | Added a rectangle and dragged its canvas overlay by 60 × 30 screen px at 50% zoom: x 200 → 320, y 200 → 260. Undo restored the pre-drag placement (x 108, y 270); Redo restored x 320, y 260. The resize handle was present on the editable selected layer |
| B7 | Save a design that has a rectangle | **FAIL — D1** | After adding a default rectangle, "Save version" returned **422** and the editor showed "Save failed" with the error "Unknown layer field: strokeWidth". A text-only design saved correctly as version 2 ("Manual save"). The same validation error blocks export on a design with a rectangle because export saves first |
| B8 | Version history, compare, restore | **PASS** | Text-only project: Versions tab listed Version 2 (current, "Manual save") and Version 1 ("Created from template"); Compare Version 1 showed "Before and after compare" with Before Version 1 and After current (headline plus the Arabic line); "Restore as new version" created Version 3 "Restored from version 1" and the canvas returned to 1 layer. No restore button appeared for the current version |
| B9 | PDF print view and text retention | **PASS** | PDF opened the standalone print page with `@page{size:810.00pt 1012.50pt;margin:0;}` and real text. Chromium `Page.printToPDF` produced a 9,352-byte PDF; `pypdf` extracted `Your headline` and the Arabic string in shaped presentation forms (`ﻣﺮﺣﺒﺎ ﺑﻜﻢ ﻓﻲ ﺳﻜﻨﻴﺸﻦ`), so the Arabic is real, searchable text, not an image |
| B10 | PNG and JPG export (1× and 2×) | **FAIL — D2** | Clicking PNG (1×) and JPG (2×) on a saved text-only design produced no file and showed the error "The design could not be drawn for export." (the `loadImage` failure of the SVG/foreignObject render). Reproduced in a separate run (PNG and JPG, no download, no console error). Root cause not established; observed in this Chromium build |
| B11 | Editor layout at 320 px | **FAIL — D3** | `/studio/<id>` at 320 px has horizontal overflow of 83 px (`scrollWidth 403` against 320); the screenshot shows the toolbar, alerts, layer list and canvas cut off at the right edge. 1440 px has no horizontal overflow (0 px) |
| B12 | Mode 3 Precision edit tab and protection regions | **PARTIAL — D4** | Created a project in Precision edit mode: the Precision edit tab is selected by default and the flattened-image limit note is shown. Save protection region for the Headline element returned **422** "The region element is not in the current design." while no version existed yet, even though the element was listed. After saving the starter version first, the same Protected region saved ("Protection regions saved. Protected wins over Optional and Editable on overlap.") and was listed as `protected · element Headline`. Screenshot recorded |
| B13 | Modes 1, 2, 4, 5 provider actions | **NOT PERFORMED** | Only the Create tab UI was viewed. No generation, analysis, consultation or reference run was made: 0 credits, pricing inactive at zero, `feature_ai` false and no provider account. No claim about live provider behaviour |
| B14 | Image upload in the browser | **NOT PERFORMED** | No image was uploaded in this review; upload guards remain covered by the unit and SQL suites only |
| B15 | Human visual review and child-safety review | **NOT PERFORMED** | The review above was done by the coding agent (not a human reviewer). The child-safety review, legal review and gate signatures are still human actions; the owner said the legal review will be handled later |

**Defects recorded by this review.**

- **D1 — rectangle save fails.** Adding a default rectangle and saving returns 422 `Unknown layer field: strokeWidth`
  (API `POST /api/v1/studio/projects/{id}/versions`; the editor validates with the database document validator).
  Blocks saving and exporting any design that contains a rectangle.
- **D2 — PNG/JPG raster export fails.** "The design could not be drawn for export."; no download. PDF works.
- **D3 — editor overflows at 320 px.** 83 px horizontal overflow on the project page.
- **D4 — Mode 3 region save before the first version.** The element is offered but the API refuses it with 422
  "The region element is not in the current design." until the project has a saved version.
- **D5 — learner sidebar prefetch 404s (pre-existing, outside Studio).** Signed-in Studio pages prefetched
  `/my-quiz-results`, `/my-wallet` and `/account-security` and received 404 (`?_rsc=…`), which also logs console
  errors. Recorded because it appeared while reviewing Studio.

**Gate impact.** The browser/visual review item in SN-QG-001 §5.6 moves from OPEN to **FAIL/PARTIAL** because of
D1–D4 (D5 outside Studio). The canvas, Arabic RTL rendering, drag, undo/redo, compare, restore, PDF text retention
and the Mode 3 region flow after a first save are now evidenced in a live browser. The R7 gate remains **NOT
SIGNED**; `feature_studio` is OFF again and `feature_ai` stays false. The open gate items that need humans or an
account (worker container, capped provider sandbox run and cost/margin review, legal review, child-safety review,
human visual review, hosted backup) are unchanged.
