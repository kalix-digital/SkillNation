# Resume State — read this first

| Field | Value |
|---|---|
| Updated | 2026-11-24 — **P10-3 is `IN PROGRESS`**: the step is opened with [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) v0.1, which maps SN-FS-CM-001 F01–F04/F11/F12 onto the six instructor authoring routes SN-API-001 already defines (043–048) and records ten decisions — free courses only until R3, https media links until P10-4, submission itself in P10-5, metadata and lesson content autosaved while structural changes stay explicit. Slice A is documentation only; no code, migration or test changed. Earlier: 2026-11-23 — **P10-2 is `DONE` and P10-3 is next**: the step is opened with [SN-IAD-001](P10-2-INSTRUCTOR-DASHBOARD-PLAN.md) v0.1, which maps SN-FS-IM-001 F09/F10 and SN-FR-057 onto the ownership-scoped reads the instructor module will expose and records the scope decisions (no earnings until R3, no course actions until P10-3/P10-5, a display name plus progress in the student list, no public students endpoint). All five slices are on `main`: the ownership-scoped SQL with its suite (26 migrations, `npm run db:verify` exit 0), the module with both endpoints, and the three surfaces (`npx tsc --noEmit`, `npm run lint` at 0 errors and `npm run build` exit 0; `npx vitest run --coverage` at 26 files / 385 tests). Earlier: **P10-1 is `DONE` and the project stood at the start of R2**: the roadmap row carries the six commit SHAs — `bcba682`, `d9e10f0`, `47f6da9`, `173b063`, `45035dd`, `c108294` — and an evidence paragraph, the whole step has been verified (25 migrations and three SQL suites on `npm run db:verify`; `npx tsc --noEmit`; `npm run lint` 0 errors; `npm run build` at slice E; `npx vitest run --coverage` at 25 files / 371 tests), and §2 now holds the R2 position with **P10-2** as the next row, which the roadmap still marks `DEFERRED-R2`. Earlier: **P10-1 slices A–F are implemented and the slice A migration is live**: slice F adds the two G1/G2 escalation regressions to `rls_smoke.sql` (an applicant cannot write an application's state, reviewer or payload, cannot insert an application or profile, and cannot promote a profile, while an approved instructor keeps the four presentation columns) and `tests/unit/instructor/state-machine.test.ts`, which pins every edge of the application state machine at the use-case boundary. `npm run db:verify` (all migrations, `rls_smoke.sql`, `instructor_application.sql`, `lesson_read_rpc.sql`), `npx tsc --noEmit`, `npm run lint` (0 errors, the same 7 warnings) and `npx vitest run --coverage` (**25 files / 371 tests**) all exit 0. Earlier, slice E adds the five surfaces — `/teach`, `/instructor/apply`, `/instructor`, `/admin/instructors` and `/instructors/[slug]` with `GET /api/v1/instructors/{slug}` behind it — so the two slice C server actions now have the page they redirect to and F07's profile is public: the apply form mirrors the §7 limits and requires the agreement consent, the status page renders F03 including the new `profileSlug` after approval, the console queue carries the decision and revocation dialogs and the marketing header its secondary "Teach on SkillNation" entry. `npx tsc --noEmit`, `npm run lint` (0 errors, 7 warnings), `npm run build` (all five routes in the table) and `npx vitest run --coverage` all exit 0, the last at 24 files / 348 tests with 100% line coverage of `public-profile.ts`. Earlier: **P10-1 slices A–D are implemented and the slice A migration is live**: slice D adds the five instructor notification templates, so the notices the SQL already queued now render instead of dead-lettering; slice C adds the staff queue, the decision endpoint and revocation (with the two console server actions); slice B adds `modules/instructor` (domain types, port, Postgres adapter, validator, two use cases) and the two applicant endpoints — `POST /api/v1/instructor/applications` (SN-API-040) and `GET /api/v1/instructor/applications/me` (SN-API-041) — and the slice A migration is applied to the hosted database with its `schema_migrations` row, so the version list matches the repository 25 = 25. `npx tsc --noEmit`, `npm run lint` (0 errors, 7 warnings), `npm run build` and `npx vitest run --coverage` all exit 0, the last with 27 new unit tests and 100% line coverage of the new application modules. 2026-11-23 — **P10-1 slice A is implemented**: the instructor application write path exists as one migration (`20261123120000_instructor_application_workflow.sql`) — the self-approval hole is closed (both instructor tables lose INSERT/UPDATE for `authenticated`, the four self policies are dropped, and an approved instructor keeps a column-level UPDATE grant on headline/biography/expertise/portfolio_links), `decided_at` and the audit correlation parameter are added, the cooling and response-time figures are seeded, and `submit_application`, `resubmit_application`, `decide_application`, `revoke_instructor`, `public_profile` and an internal notice queue are defined. `npm run db:verify` exits 0 with the new `supabase/tests/instructor_application.sql`, which proves the §10 security cases; no TypeScript changed, so `tsc` and the unit suite are unaffected. **Not done:** nothing is applied to the hosted database, and slices B–G (module, endpoints, admin surface, notification templates, four surfaces, unit tests) remain. 2026-11-23 — **§3.4's 500-concurrency row is `PASS`**: the Product Owner approved the target the eighth run was missing — no errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 lesson reads in flight, with the ≤ 300 ms payload target kept as a single-read figure (SN-DEC-018, SN-DEC-REG-001 3.1). The eighth run passes it on both sides (server p95 1 431 ms, 28% inside; client p95 2 274 ms, 24% inside) with zero errors and zero refreshes, and the 11× ratio to the 127.5 ms single-read baseline is reported but not gated. R1's verdict is still *not passed* on its other rows, and P10-1 is now unblocked. The prior state is kept below as recorded. 2026-11-23 — **Warm-cookie burst run: §3.4 still `FAIL`, now on latency alone**: `artifacts/cohort.mjs` gained `SESSIONS=warm` — mint a session, keep the `sn_session` + `sn_at` pair its first read returns, send both into the burst — and **five** pairs carried **500 concurrent reads to 500 `200`**, with **zero cookie writes** (so zero refreshes), server p95 **1 431 ms**, client p95 2 274 ms, 5.8 s; a burst a minute earlier was also 500/500 `200` at p95 2 051 ms. Minting stopped at 5 (`verify 429`) because the earlier burst had spent the quota of 30. Against the seventh run's 31 799 ms with 306 `401` and 189 `500`, the errors clause is now met and the latency clause is not: 1 431 ms against the 300 ms target, which is written for a single read — a Product Owner wording decision. 2026-11-22 — **SN-ADR-026 slice 4 run and recorded**: `artifacts/cohort.mjs` was re-run unchanged at 500 in flight against the deployment and answered **5 `200`, 306 `401`, 189 `500`**, server p95 **31 799 ms**. Minting stopped at 30 sessions (`verify 429`, the limit restored to 30), so 500 reads shared ~33 refresh tokens. The harness sends only `sn_session`, so every read in the burst was a session's first read and refreshed — the one shape SN-ADR-026 does not make cheaper — which means the run neither passes the row nor tests the decision. The `401`s fit the provider's burst guard, measured directly (40 concurrent refreshes of one token: 29 `200`, 11 `429 over_request_rate_limit`); the `500`s are unattributed, because the diagnostic header is gone and the Management API's log endpoint has migrated. §3.4 stays `FAIL` and closing it needs a warm-cookie burst that carries the written `sn_at`. 2026-11-22 — **SN-ADR-026 slice 3 observed**: the deployed lesson route was caught refreshing a session that carried no access token — it answered `200` and set both cookies, with `sn_session` rotated to a different token and `sn_at` at `Max-Age=3600` — and a second read carrying that written token answered `200` with **no** cookie written back (`Server-Timing lesson;dur=111.3` against `917.9` for the refreshing read), so a cached-token read really is one stateless call. The provider's rotation was read as enabled with a 10-second reuse interval, and a superseded refresh token was accepted again at 0 s, 60 s and 120 s with the same successor: `getActor`'s discarded rotated token cannot break a session, and rotation revokes nothing here. The provider's `jwt_exp` was then set from 3600 to **900**, read back as `900`, and confirmed on a fresh token (`exp − iat = 900`) and on the route's own `sn_at` (`Max-Age=900`). §3.4 stays `FAIL` until slice 4 re-runs the cohort unchanged. 2026-11-22 — **SN-ADR-026 slice 2 implemented**: both read paths now go through `resolveSession`. `getActor` verifies a cached token with the provider before handing its subject to row-level security (a token taken from `sn_at` has been verified by nobody, and its `sub` becomes `auth.uid()`), while a refresh's own answer carries the identity and costs no second call. `readLessonStateless` spends no provider call on a token still outside the skew, refreshes once and retries the RPC once when PostgREST refuses a cached token, drops `sn_at` when that retry is refused too, and reports the cookie write-back the route applies. Login, verify-email and reset-password write both cookies; logout clears both. The focused suite is 28/28 (`tests/unit/auth`), the full suite 20 files / **271 tests**, `npm run typecheck`, `npm run lint` (0 errors) and `npm run build` all exit 0. §3.4 stays `FAIL` — no cohort run since — until slices 3–4 (the provider's `jwt_exp` read back, then `artifacts/cohort.mjs` unchanged). 2026-11-22 — **SN-ADR-026 slice 1 implemented**: `lib/auth/session.ts` reads and writes the session as the pair `sn_session` + `sn_at` (the access token's `Max-Age` is its own remaining life), and `lib/auth/resolve-session.ts` returns the cached token while its `exp` is more than the 60 s skew away and otherwise refreshes once and returns the rotated refresh token for write-back; 19 unit tests cover the skew boundary, the malformed-token cases and both cookie writers (`npx vitest run tests/unit/auth/resolve-session.test.ts` 19/19, `npm run typecheck` exit 0). 2026-11-21 — **SN-ADR-026 accepted**: the session will carry its access token (`sn_at`) beside the refresh token (`sn_session`) and refresh only inside a 60 s skew, with the provider's `jwt_exp` tightened to 900 s, so §3.4's outstanding decision is taken and only the code remains (not written). The provider's verification limit was raised to 2000 long enough to mint **500 distinct sessions** and the cohort was re-run through the live PostgREST route: **496 `200`, 4 `429 rate_limited`, zero `5xx`**, server p95 **15 801 ms**. Distinct sessions did not help — the route refreshes on every read and the provider sustains only ~25–30 refreshes/s (a 24-way probe: p95 554 ms, the same on one account as on three), while the read itself is ~7 ms of database time; a 100-in-flight control was 100/100 `200` in 4 568 ms. The limits are restored (verify 30, refresh 150). §3.4 therefore still reads `FAIL`, and closing it needs a session-model decision (carry the access token, refresh near expiry), not another run (SN-QG-001 §3.4a cont.). Earlier the same day: `LESSON_READ_PATH=postgrest` went live and the fourth run answered **468 `200`, 32 `401`, zero `5xx`, zero `429`** with a server p95 of **10 648 ms**, its queue then attributed to the three shared sessions. 2026-11-20 (staff and learner sittings run in a cloud browser: C1 in one session, C1.5/1.6/1.11, C2.1–2.5, C4 in full, C6.1–6.6, an axe scan and the C7 paint numbers recorded; C2.6/2.7 `N/A` — no signed-in-but-unverified session is reachable. The one defect the walkthrough found — unpublish dropping entitled learners — is fixed in the app gate and two RLS helpers, the migration is applied to the hosted database, and the behaviour is re-observed on the deployment. P9-5 is **DONE** — every walkthrough criterion is `PASS` or a recorded `N/A`, and the lesson payload's p95 fell from 1 992 ms to **127.5 ms** against a 300 ms target by colocating the functions to the database's region and collapsing the payload read to one statement. The release gate is still open on its own rows — and its 500-concurrent-session load test has now been **run and fails**: 176 of 500 concurrent reads answered `500`/`401` with a server p95 of 3 425.6 ms, clean only to 60 concurrent (SN-QG-001 §3.4a). Run 2 (after pool max 1, Fluid compute, transaction-mode pooler): 326 `200`, 36 `401`, 138 `500` (EMAXCONN 200), server p95 8 903 ms. Run 3 (2026-11-21, EMAXCONN/ECONNREFUSED made retryable with jittered backoff, `2bae36f`): **485 `200`, 4 `401`, 11 `500`**, server p95 **13 543 ms** — the 500s are nearly gone but latency is still far outside the 300 ms target because the `max: 1` pool serialises (§3.4a cont.). Bundle inspection, SN-RTM-001, SN-CR-005 and the operations evidence remain open too) |
| Branch | `main` (pushed to `origin`) |
| Last code commit | `P10-1 slice F` (`c108294`) — the escalation regressions and the state-machine tests; slice G closed the step with documentation only |
| Release in progress | R1 — Core Learning Platform |
| Roadmap | [AI-EXECUTION-ROADMAP](AI-EXECUTION-ROADMAP.md) |
| History | [EXECUTION-LOG](EXECUTION-LOG.md) |

Documentation-only commits (including the one that added this file) do not move the “Last code commit” pointer; a
new agent should still run `git log -1` to see the real HEAD.

---

## 1. WHERE THE PROJECT IS

R1 flows are implemented end to end for free courses: identity and account lifecycle, public site and SEO,
catalogue, course detail, free enrolment, gated lessons, player with progress, staff console with authoring and
basic reporting, notification outbox and in-app notices, security headers, lesson and catalogue rate limits, the
email-verification gate, and the CI pipeline.

CI now has a secret-scan gate: the `Security — secret scan` job runs gitleaks 8.30.1 over the full git history, so a
committed secret fails the build (P8-7). The scanner choice and the reasons for the alternatives are recorded in the
`EXECUTION-LOG` entry for that step.

Accessibility work has a controlled document: [SN-A11Y-001](../06-SECURITY-AND-QA/ACCESSIBILITY-EVIDENCE.md) holds the
static audit of the UI, the token-contrast numbers and the complete script for the browser half of P8-6. The four
serious findings are **fixed** (`cabb634`, §9.1): muted text is now 5.46:1 (was 3.70), form controls carry a
`line-strong` border at 3.05:1 (was 1.24), category-card body text is solid white at ≥4.5:1 (was 3.85), and 12 form
controls now expose `aria-invalid`/`aria-describedby` with focus moved to the first rejected field (previously none).
The five moderate findings are fixed too (`cbd6f59`, §9.3): live regions on submit outcomes (A11Y-05), a shared dialog
focus contract that moves, traps and restores focus (A11Y-06), the avatar menu's unbacked `role="menu"` replaced by a
plain disclosure (A11Y-07), media titles plus `cc_load_policy` for YouTube (A11Y-08 — captions for protected media
accepted, no captions asset exists), and an `sr-only` heading over the catalogue grid (A11Y-09).

The six actionable minor findings are fixed as well (`c873897`, §9.4): `aria-current` and a non-colour cue on the
catalogue chips (A11Y-10), focusable labelled `region` wrappers around the five admin table scrollers (A11Y-11),
`scope="col"` and hidden captions on every table (A11Y-12), a `prefers-reduced-motion` block that also removes the
hover lift (A11Y-13), `aria-hidden` check marks (A11Y-14), and a branded `app/not-found.tsx` (A11Y-15).

**A11Y-16 is closed on owner acceptance:** the repository owner reviewed the whole site in a browser (2026-11-17), reported
it working perfectly as intended with no issues found, and approved the human audit. RWD-01…13 and the 640 px
(A11Y-16) behaviour are recorded as confirmed by that observation in SN-A11Y-001 v0.9 §7–§9.5. No separate axe export,
screen-reader transcript or instrumented p95/LCP sheet was attached, so any later tool-measured pass or defect is
follow-up evidence rather than a contradiction of that approval.

A separate mobile reflow audit of every route at 320 CSS px (`c68b3ad`, SN-A11Y-001 §10) found six more defects, all
fixed: the **admin drawer opened as a strip the height of the header**, because its `fixed inset-0` overlay sat
inside the `backdrop-blur` header — a filter makes the element a containing block for fixed descendants — so overlays
now portal into `document.body` via `components/shells/dialog-layer.tsx` (RWD-01); the marketing menu could not
scroll on short viewports (RWD-02); and four control rows could not stack or wrap — admin user search (RWD-03),
catalogue filters (RWD-04), audit and add-category forms (RWD-05), and five button-with-status-message rows (RWD-06).
These are source-level findings and fixes: none of them has been seen rendered.

A second pass over the two bands where the layout changes — **768–1023 px** and **1024–1279 px** — found five more
(`f16c234`, SN-A11Y-001 §11): the **admin console ran its full 260 px sidebar from 768 px**, against DESIGN-SYSTEM §9
("sidebar collapses to rail") and UI-SPEC §8 (260 px is a ≥1024 affordance), so it now mirrors the learner shell with a
64 px rail at `md` and the labelled 260 px panel at `lg` (RWD-07); the **lesson page split into two columns at `lg`**,
the same breakpoint at which the shell's own sidebar widens from 64 to 260 px, squeezing the player from 911 px to
364 px for one pixel of viewport — the split now waits for `xl` (RWD-08); **both overlay menus could leave the body
scroll-locked** when the viewport crossed 768 px while open, and now close themselves at the boundary (RWD-09); two
grids ran 4–5 columns at `lg` inside the 260 px inset and are 3-up there now (RWD-10); and the **marketing header
overflowed a 768 px window for signed-in visitors** (≈810 px of content), fixed with a tighter nav gap at `md` and by
showing the non-spec fifth link only from `lg` (RWD-11). Tailwind's `sm` (640 px) against the design's 480 px band stays as it is — do not re-base the shared breakpoint (RWD-12/13);
surfaces the spec places in that band take explicit `min-[480px]:grid-cols-2` steps instead: the catalogue (`0a7af73`) and,
in `f3c34c9`, the home, dashboard, course-outcome and admin-tile grids. Two-field authoring forms and horizontal action
rows stay stacked at 640 on purpose.

The production dependency audit is clean (`npm audit --omit=dev` reports 0 vulnerabilities) and the CI job blocks on
high or critical there (P8-4). The full audit currently reports 21 high findings, all cascading from the newly reviewed
picomatch advisory `GHSA-fc5q-39xc-vjpf` / `CVE-2026-112366`, which affects every `picomatch <= 4.0.7` with no patched
release and only reaches development tooling; that report is non-blocking until a fix ships (`db12424`). Vitest was
moved to 5 to drop the tinypool/glob/mocker advisory chain, and a `postcss` override keeps Next on a patched PostCSS
without upgrading Next.

The unit suite now exists: `npm test` / `npm run test:coverage` run Vitest over `tests/unit` (16 files, 227 tests)
against the use cases and pure helpers with adapter mocks, and `vitest.config.ts` enforces 80% lines, statements,
functions and branches for `modules/*/application` and the pure `lib` helpers. Domain modules are declarations only
(guarded by a test), so their rules are covered where they are enforced: the use cases here and the SQL in
`supabase/tests`. The CI pipeline runs the same command as `Test — unit suite and coverage` (P8-8).

Navigation shells match the R1 specs for the implemented surfaces (learner P2-7, marketing P2-8, admin P6-7). The
notification system records provider bounce/complaint events and suppresses invalid addresses after repeated hard
bounces or a complaint (P7-6). Provider configuration and live delivery are verified (2026-11-19), so no part of the
bounce path is blocked. The intake route verifies the provider's
Svix signature (`lib/webhooks/svix.ts`: `v1` HMAC over `id.timestamp.body`, five-minute replay window, `webhook-`
header prefix accepted) and still accepts a bearer token for manual tests. The secret itself is now loaded: checked
from this shell on 2026-11-18, the production endpoint answers `401 {"error":"unauthorised"}` rather than `503`, and
refuses a wrong bearer and a malformed body with the same `401`, so authentication runs before parsing. The owner's
runs on 2026-11-18/19 go further (screenshots): the bearer path records an event (`200`, `recorded: true`,
`kind: "soft_bounce"`), an authenticated malformed body returns `400 invalid_json`, and `notify.email_suppressions` in
the hosted database holds account `91006482-9e8e-4a7e-914b-649425260977` with `hard_bounce_count = 2` and
`suppressed_at 2026-11-19 14:18:32 UTC` (`suppression_reason = hard_bounce`), so suppression is proven and both
`notify` tables exist. The provider round trip closed the same way on 2026-11-19: the Resend send log shows real
deliveries and the two hard bounces that raised that counter (trap 11).

The Validate stage now has a real lint check: `npm run lint` runs the ESLint CLI against the shared Next.js rule
sets and the CI pipeline runs it as its own job (P0-4, P8-5). The format check in SN-CICD-001 §2 is deferred as a
recorded decision, because adopting Prettier reformats the whole repository and deserves its own approved change.

The email worker now runs on a schedule instead of only on demand: `.github/workflows/email-worker.yml`
(`3a14269`) calls `GET /api/internal/jobs/email?limit=25` with `Authorization: Bearer $JOBS_SECRET` every five
minutes and fails the run on any non-200, because Vercel's Hobby-plan cron is daily-only. The repository owner ran the
production endpoint with the deployed secret on 2026-11-18 and got `HTTP 200` after an earlier `401` from a mismatched
value, which confirms the endpoint's bearer auth on the live deployment (P9-4, P7-5). The response body was not
captured in that run, so the claimed/sent counters and inbox arrival timing are owner-reported, not measured here.

The app is reported live on Vercel at `https://skillnation-v1.vercel.app` (admin at `/admin`) and the hosted database
migrations are reported applied through `20261117140000_email_bounce_handling.sql` by the repository owner (P9-1,
P9-2). Supabase Auth mail now sends through Resend, and the Resend integration has been linked to the Vercel project
(owner-reported 2026-11-18), which supplies `RESEND_API_KEY` to the deployment. The SMTP half of P9-3 is therefore
configured. The two auth templates are now versioned in `supabase/email-templates/` — `confirmation.html` and
`recovery.html`, both building their links from `{{ .TokenHash }}` so they land on the app's own `/verify` and
`/reset-password` pages, with `apply.mjs` for the Management API and paste-in instructions in that folder's README.
They were applied to the hosted project on 2026-11-18 through `apply.mjs`, with the read-back matching all four fields
byte for byte, and `site_url` was corrected from `https://skillnation-v1-kalix-digital.vercel.app/` — a different alias
whose trailing slash would have produced `//verify` in the templates — to `https://skillnation-v1.vercel.app`. The
redirect allow-list already contained that origin and `smtp_host` is set, so the provider sends auth mail itself rather
than the shared sender. The delivery path is now **verified end to end on the live deployment** (owner-supplied screenshots, 2026-11-18): the confirmation mail reached the inbox at 02:10 with a `https://skillnation-v1.vercel.app/verify?token_hash=…&type=signup` link and that page answered "Your email is verified and you are signed in."; the recovery mail arrived at 02:12 with a `/reset-password?token_hash=…&type=recovery` link, its form accepted a new password, and the page reported the account signed in at 02:15. The owner reports each mail landing within a second of the request, so P1-6's 2-minute criterion is met with a wide margin (P9-3, P1-6).

The four flagship courses are now published across all four launch categories (P9-6, 2026-11-19), so the catalogue has
its launch content, and the live provider webhook round trip is closed (P7-6 live, 2026-11-19). The acceptance
walkthrough is now partly recorded: from the owner's browser on 2026-11-20 a learner completed a lesson and reached
100% on the dashboard, and the anonymous, un-enrolled and positive-control gating paths were observed. What is left of
R1 is the rest of that walkthrough (admin authoring, the authenticated refusals, keyboard/width and latency) and the
release signature. See **Blocked on humans** below.

---

## 2. NEXT STEPS

P8-6 is complete (human audit approved), and P9-1, P9-2, P9-3 and P9-4 are complete on the repository owner's
reports, with auth mail delivery now measured live. The remaining R1 work is **P9 — launch readiness**, mostly
owner configuration and human content (see §5):

| Order | Step | Status / blocker |
|---|---|---|
| 1 | **P9-1** — application deployment with production env vars | **DONE (owner-reported).** Live at `https://skillnation-v1.vercel.app` (admin `/admin`); production-header verification not independently re-run here. |
| 2 | **P9-2** — apply migrations to hosted database (through `20261117140000_email_bounce_handling.sql`) | **DONE (owner-reported).** Applied by owner using their configured Supabase credentials; not independently verified from this shell. |
| 3 | **P9-3 / P1-6** — Supabase auth URLs, redirect allow-list, SMTP; verification/reset delivery verified | **DONE (owner-verified 2026-11-18).** Both mails arrived in the inbox (02:10 and 02:12), landed on `/verify` and `/reset-password` on the deployed origin with the `token_hash` intact, and both flows completed on screen; the owner reports sub-second delivery, well inside the 2-minute criterion. Evidence is owner-supplied screenshots |
| 4 | **P9-4 / P7-5** — email worker schedule (`JOBS_SECRET`, cron/scheduler) and delivery verification | **DONE (owner-reported).** Five-minute `Email worker` Actions schedule (`3a14269`); owner confirmed the live endpoint returns HTTP 200 with the production secret (2026-11-18). Body and delivery timing not observed here. |
| 5 | **P7-6 live** — bounce/complaint intake against the live provider | **DONE (owner-verified 2026-11-19).** `EMAIL_WEBHOOK_SECRET` is loaded (production answers `401`, not `503`); the owner's runs return `401` for no or wrong credentials, `200 {ok:true, recorded:true, duplicate:false, accountId:null, suppressed:false, kind:"soft_bounce"}` on the bearer path, and `400 {error:"invalid_json"}` for an authenticated malformed body. The production SQL Editor shows `notify.email_suppressions` holding account `91006482-9e8e-4a7e-914b-649425260977` with `hard_bounce_count = 2`, `suppressed_at = 2026-11-19 14:18:32.688964+00`, `suppression_reason = hard_bounce`, so two hard bounces were recorded and suppression followed. The Resend send log then showed genuine deliveries and two hard bounces to `test@this-domain-does-not-exist-12345.com`, which is what raised that counter — so signed provider events were accepted. Not captured: the `notify.email_provider_events` rows themselves and the webhook page's `2xx`. Procedure (now a re-verification recipe): [SN-WHK-001](../07-DEVOPS-AND-DEPLOYMENT/EMAIL-WEBHOOK-RUNBOOK.md) §5.4a |
| 6 | **P2-5** — contact routing to the support inbox (`SUPPORT_EMAIL`) | **DONE (owner-verified 2026-11-18).** `SUPPORT_EMAIL` is live in the hosting environment: a submission on `/contact` answered `SUP-A2E3E729` and that mail reached the inbox with the reference in the subject and the sender as Reply-To. Evidence is owner-supplied screenshots; the delivery interval is not measurable from them |
| 7 | **P9-5** — R1 acceptance walkthrough (criteria 1–7) | **DONE (2026-11-20).** C1 in one session, C1.5/1.6/1.11, C2.1–2.5 with 2.6/2.7 `N/A`, C4 in full, C6.1–6.6, an axe scan and all three C7 numbers; one defect found (C4.8) and closed. Detail below. Staff sitting as `kalix581@me.mail.co` (`admin` granted on the Product Owner's instruction, read back from `identity.role_assignments`): C4 ran in full — draft, two chapters, three lessons, reorder and body edit persisting, an empty draft refused with `course_has_no_lessons`, publish with **Course updated**, anonymous public listing and detail, the frozen published curriculum, and `course.publish`/`course.unpublish` audit rows. **C4.8 failed, then passed:** unpublishing dropped an entitled learner ("This lesson is not available yet"), against SN-FS-CM-F16. Three layers were fixed — `checkAccess` ordered the entitlement after the publication flag, and `identity.can_view_course` and `identity.can_read_lesson` both required the course to be published for an entitled reader. Migration `20261120120000_unpublish_keeps_entitlement.sql` is applied to the hosted database and pinned by `rls_smoke.sql`; `tests/unit/learning/access-gate.test.ts` pins the app orderings. Re-observed on the deployment: the learner opens the unpublished lesson with its iframe and the payload answers `200`, while an unentitled reader is still refused and the catalogue still hides the course. C6.4, C6.6 and axe-core 4.10.2 (0 violations, five pages) were closed in the same sitting, and C2.6/2.7 are `N/A` because no shipped route leaves a session unverified. **C7 closed at `PASS`.** `Server-Timing` showed the payload at p95 **1 992 ms** against the 300 ms target, and the client total sat only ~50 ms above it, so the earlier transport-floor explanation was withdrawn: ~110 ms per round trip between `iad1` and the eu-west-1 database, taken about fourteen times. `0070bec` folded the lesson, reading-order and progress reads into one statement and put the functions in `dub1`; the same 20-read measurement then gave **p50 108.4 ms, p95 127.5 ms, max 130.7 ms**, all `200`, with the payload's content unchanged. Earlier learner-sitting detail follows. [SN-ACC-001](../06-SECURITY-AND-QA/ACCEPTANCE-EVIDENCE.md) v0.2 records C1 steps 1.7–1.10 (lesson **Completed**, curriculum ✓, dashboard *3 of 3 lessons, 100%* with **Review course**) and C2 steps 2.1–2.4 + 2.8 (lesson URL → `/login?next=…`; payload API `401 unauthenticated` for real and fabricated ids; un-enrolled gate; enrolled positive control). Register/verify (C1) and mail timing (C5) were already live; C6 is approved by the human audit and C3 is `N/A` for R1. **Outstanding:** all of C4 (admin authoring/publish/audit), C2 steps 2.5–2.7 (`403 entitlement_required` / `email_verification_required` — sign-in now refuses an unverified address), C1 steps 1.5/1.6/1.11 and its *one session* property, C6's flow-level keyboard and width checks, and C7's four latency numbers. An ordered C4 capture pass — 15 frames, one sitting, verbatim console labels — is written at SN-ACC-001 §5.4a; run that before anything else, sequenced with the rest in SN-ACC-001 §2.1 (one ~90-minute sitting: C4, C1.5/1.6/1.11, C2.5–2.7, C6, C7 and an axe scan; the C1 one-session repeat is a separate window). 2.5/2.7 have their own pass at SN-ACC-001 §5.2a: a console `fetch` (there is no payload request in the Network panel — the player's read is server-rendered), and, for the unverified session that 2.7 needs, the reset-password path, since register sets no cookie and sign-in refuses an unconfirmed address. Expected bodies: `403 entitlement_required` / "You do not have access to this lesson." and `403 email_verification_required` / "Verify your email address to open lessons." |
| 8 | **P9-6** — flagship course content (four courses authored/published) | **DONE (owner-verified 2026-11-19).** Four platform-owned courses published, one per launch category — Practical Project Management, Digital Marketing 101, Web Development Essentials, UI/UX Design Fundamentals — each free with 2 chapters and 3 lessons, all `Published` + `Approved` in `/admin`, with four `course_publish` audit entries at 13:19 on 19/11. `/courses` and each `/courses/<slug>` answered 200 from this shell. Evidence is owner-supplied screenshots plus those HTTP checks. Thumbnails are still the placeholder block and the "What you will learn" copy is one line per course — content polish, not a P9-6 criterion |
| 9 | **P9-7** — release history and gate evidence | **IN PROGRESS — drafts written 2026-11-19.** SN-REL-HIST-001 v1.4 §4.1 (R1.0 release candidate: scope, verification, known issues, flag state, rollback, links) and §5 (six configuration changes); SN-QG-001 v1.1 §3.8 (every §3.1–§3.7 item marked `PASS`/`OPEN`/`CONDITIONAL`/`N/A`, overall **not passed**). Remaining: approver name/role/signature, plus the gate rows held open by P9-5, P7-6 live, unmeasured §3.4 rows, backup/monitoring evidence and SN-CR-005 |
| 10 | **P10-1** — instructor application, review queue, decisions with reasons, notifications | **DONE (2026-11-23).** `bcba682`, `d9e10f0`, `47f6da9`, `173b063`, `45035dd`, `c108294`; evidence in `EXECUTION-LOG` and the roadmap row. Both applicant endpoints, the three staff endpoints, the five notification templates, the five surfaces and both regression suites are in place. The surfaces have not been opened in a browser. **R2's next row is P10-2**, still `DEFERRED-R2` in the roadmap, so starting it needs the owner's go-ahead |
| 12 | **P10-3** — course authoring for instructors with autosave and validation | **IN PROGRESS (2026-11-24).** Slice A is documentation only: [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) v0.1, the roadmap row opened, this file and the log. Slices B–E (audit function and ownership guard with its SQL suite; the module, readiness checklist and six endpoints; the editor with autosave and the checklist; closure) follow. **Not done:** nothing is implemented, no surface has been opened in a browser, and the hosted database is unchanged |
| 11 | **P10-2** — instructor dashboard scoped to ownership | **DONE (2026-11-23).** `4d3ca52`, `66b90f5`, `74c4c3b`, `b21dfc2`; evidence in `EXECUTION-LOG` and the roadmap row. [SN-IAD-001](P10-2-INSTRUCTOR-DASHBOARD-PLAN.md) v0.1 maps F09/F10 and SN-FR-057 to the ownership-scoped reads, The ownership filter lives in SQL (`my_courses`, `my_analytics`, `my_students`, behind `require_approved`), both endpoints answer with the shared refusals, and `/instructor`, `/instructor/courses` and `/instructor/students` render for an approved instructor while applicants keep the P10-1 status page. **Not done:** no surface was opened in a browser, and the migration has not been applied to the hosted database. **P10-3 is the next row**, still `DEFERRED-R2`, so starting it needs the owner's instruction. Scope decisions are recorded in the plan (§6): no earnings tile before R3, read-only course rows until P10-3/P10-5, no contact details in the student list |

**State — P9-7 (`DONE`, 2026-11-20).** The R1 release-candidate entry is in SN-REL-HIST-001 v1.7 §4.1 and the per-gate
assessment in SN-QG-001 v1.5 §3.8, both against recorded evidence. The Product Owner, **Isiaq Mudathir Bolakale of Kalix
Digital Solution**, reviewed the documentation suite and the R1 recommendation and approved both in writing on
2026-11-20; the signature is in SN-REL-HIST-001 §9 and SN-QG-001 §9, and the release-approval row of SN-QG-001 §8 is
signed. The overall §3.8 verdict is still **not passed** and has not been edited to suit the signature: approval is a
decision, not a measurement, so the rows without evidence stay `OPEN` and are named in §3.8's closing paragraph.
Nothing is left to draft here; the remaining rows close only through C4, C2.6/2.7, a load test, an a11y scan, a bundle
inspection, SN-RTM-001, SN-CR-005 and the operations evidence.

**State — P9-5 (`IN PROGRESS`).** Done: C1's register → verify legs (2026-11-18), mail timing (C5), the human
a11y/responsive audit, C3's `N/A` record, and on 2026-11-20 a full signed-in sitting in a cloud browser as learner
`kalix581@me.mail.co` — C1 end to end in one session (enrol → 33/66/100% → **COMPLETED** 3 of 3), C1.5/1.6/1.11
(**Sign in to enrol**, **Continue learning**, **Resume lesson**), C2.1–2.5 including the authenticated `403
entitlement_required` body, C6.1–6.3 tab orders with 2 px rings and 6.5 at 360/768/1024 px (bottom tab bar, 63 px rail,
259 px rail, no horizontal scroll), and C7 `/courses` LCP 1.71 s plus lesson first frame 3.16 s under Fast 3G + 4× CPU.
All of it is in SN-ACC-001 §6.1 with the exact text seen. **Left:** C4 in full and C6.4 — the supplied account holds the
learner role, so `/admin` redirects to `/dashboard`; C2.6/2.7 — the unverified session needs a mailbox this session could
not read; C6.6; an automated accessibility scan; the payload p95, which measured 2.06 s against a 1.345 s transport
floor in the same browser and so is still unsettled; and the 500-session load test. §7's four questions are resolved or
narrowed: the single-session property holds from sign-in onward, the text + video mix is confirmed (lesson 2 carries a
video iframe), and the mobile tab bar exists at 360 px — the earlier "rail only" reading was a wider viewport.

P9-5 needs nothing further: no credential, no browser sitting, no sitting of any kind. What remains for **R1** is the
gate's own evidence, and none of it is a walkthrough criterion — a client-bundle secret inspection, SN-RTM-001's
re-check, SN-CR-005's legal review, and the §3.6 operations rows plus rollback rehearsal (SN-QG-001 §3.8). The 500-concurrent-session load test has been run eight times and its row **passes** since the Product Owner set the target on 2026-11-23 (§3.4a (cont.), SN-DEC-018 — no errors, server p95 ≤ 2 000 ms, client p95 ≤ 3 000 ms at 500 in flight): runs 1–3 failed on
Postgres `(EMAXCONN) max client connections reached, limit: 200` against the Supabase pooler, which the PostgREST path
removed — that path is **live** (`LESSON_READ_PATH=postgrest`), `public.lesson_read` costs ~7 ms of database time, and
the 2026-11-21 fourth run answered **468 `200`, 32 `401`, zero `5xx`, zero `429`** at a server p95 of **10 648 ms**.
The fifth run then removed the last excuse — the provider's verify and refresh limits were raised long enough to mint
**500 distinct sessions**, which answered **496 `200`, 4 `429`, zero `5xx`** at a p95 of **15 801 ms** — and showed the
ceiling is the refresh that precedes every read (~25–30/s, the same on one account as on three) rather than the read or
the cohort. The seventh run (2026-11-22) took the session model to the cohort — **SN-ADR-026** slices 1–3 landed that day — and answered 5 `200`, 306 `401`, 189 `500` at a 31 799 ms p95, which measures cold arrival only: the harness carries no `sn_at`, so every read refreshed before doing any work (§3.4a cont.). The harness then changed, and the eighth run (2026-11-23) presented the written `sn_at`: **500 `200`, zero errors, zero cookie writes**, at a server p95 of **1 431 ms** (§3.4a cont.). The ADR's claim is measured, the errors are gone, and 1 431 ms / 2 274 ms sit inside the approved burst ceiling; the 300 ms figure stays the single-read target and is not applied at 500 concurrency. §3.4 no longer holds R1 back — its other §3.8 rows do. Keep using `Server-Timing` on the payload route for any future payload figure; a browser round trip
cannot separate handler time from the caller's network."

**State — P10-1 (`DONE`, 2026-11-23): all seven slices are implemented and verified.** Slice F closed the test half of the step:
`rls_smoke.sql` now carries the G1/G2 escalation regressions in a section of its own, and
`tests/unit/instructor/state-machine.test.ts` pins every transition — submit, resubmit, approve, reject, request
changes, revoke, the cooling period and the revision history — at the use-case boundary, where each answer is what
the SQL function's result maps to. Slice G closed the step: the roadmap row moved to `DONE` with the six commit SHAs and the evidence paragraph, and this
file carries the R2 position below. The five surfaces are in place and
wired to the slice B/C use cases: `/teach`, `/instructor/apply` (prefilled for a `changes_requested` revision,
closed while a cooling period runs), `/instructor` (F03 status with the revision table and the approved profile
link), `/admin/instructors` (F04 queue plus the decision and revocation dialogs) and `/instructors/[slug]` with
`GET /api/v1/instructors/{slug}` (F07, anonymous read of `instructor.public_profile`). Three decisions were
recorded rather than invented, and two of them are owner questions in §5: the agreement consent is a required
form-level checkbox because neither SN-API-040 nor the table has a field for it; an approved account saw its
status page rather than a redirect into the P10-2 dashboard, which did not exist then — P10-2 has since landed, so
`/instructor` now renders the overview for an approved account and keeps this page for everyone else; and the four launch
categories are used as the expertise suggestions because SN-MOD-006 §7 names a "controlled list" without
enumerating one. The instructor application
write path is in `20261123120000_instructor_application_workflow.sql`, and the security cases SN-IAP-001
§10 lists are proven by `supabase/tests/instructor_application.sql` under `npm run db:verify`. Three
things follow from that work and shape slice B:

1. **The migration is everywhere it needs to be.** The local harness and the hosted database both carry
   `20261123120000` with its `schema_migrations` row — 25 versions on disk, 25 hosted, no gaps either way. It
   was applied as one `begin; … commit;` batch through the Management API because this shell has no
   `DATABASE_URL`; `artifacts/apply-instructor-migration-api.mjs` does that and proves the post-conditions, and
   stays untracked with the other helpers.
2. **A revision is a row that advances in place.** SN-IAP-001 §5 A2 describes a resubmission as a new row
   with `revision = max + 1`, but `uq_applications_open` refuses a second open row while the previous
   `changes_requested` one is open, and the enum has no superseded state. The open row is advanced in
   place (revision increments, state returns to `submitted`, the reviewer's note is kept for F03) and
   decided rows stay as history. Slice B's status endpoint should read revisions that way; the plan
   wording needs reconciling when the owner next touches SN-IAP-001.
3. **D3 stands; D4, D5, D6 and D8 still need a record.** Self-decision is refused inside `decide_application`, and the
   response time and cooling period run at their recommended values (5 and 30 days) from `admin.settings`. The
   submission rate limit (D4), the public learner count (D5) and the rejected-profile lifecycle (D6) are still
   open questions for the Product Owner, as is D8 — whether the agreement consent is persisted somewhere, since
   SN-API-040 carries no field for it. The surfaces shipped without those records and none of the four changes a
   verdict on P10-1; each is recorded as the decision it is rather than invented.

**State — R2 (`IN PROGRESS`): P10-2 is `DONE` and P10-3 is `IN PROGRESS`.** P10-3 was opened on the owner's
instruction of 2026-11-24 with [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) v0.1 (slice A, documentation
only). The plan maps SN-FS-CM-001 F01–F04/F11/F12 and SN-API-043…048 onto the existing `modules/authoring` use
cases and names the two gaps to close: a course-scoped audit function (the staff `record_audit` refuses an
instructor) and an author guard in the adapter (another instructor's published course is readable, so an UPDATE
could match zero rows and still answer ok). It records ten decisions, including free courses only until R3,
https media links until P10-4, submission itself in P10-5, and autosave for metadata and lesson content with
structural changes explicit. P10-2 shipped all five slices on 2026-11-23 — the plan, the ownership-scoped SQL and
its suite, the module with `GET /api/v1/instructor/courses` and `GET /api/v1/instructor/analytics`, and the three
surfaces — with `npm run db:verify`, `npx tsc --noEmit`, `npm run lint`, `npm run build` and
`npx vitest run --coverage` all exit 0. P10-1 is complete and unchanged by this. P10-4 (uploads) and P10-5
(submission and moderation) still read `DEFERRED-R2`. R1's release gate keeps the rows SN-QG-001 §3.8 names as
open, and P9-7's verdict is unchanged.

---

## 3. LAST VERIFIED

| Date | Check | Result |
|---|---|---|
| 2026-11-24 | P10-3 slice A — the step is opened with its plan | Documentation only: the roadmap row moves from `DEFERRED-R2` to `IN PROGRESS`, [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) v0.1 states the authority map, the two gaps, the five slices, ten recorded decisions and eleven security cases, and this file takes the P10-3 position. **No command was run and none was needed:** no code, migration, test or deployment changed. **Not done:** nothing has been implemented yet, no browser exists in this shell, and nothing was pushed beyond `main` at `6c3b89d` |
| 2026-11-23 | P10-2 slice E — the closure and the P10-3 handoff | Documentation only: the roadmap row moves to `DONE` with the four code SHAs and the step's evidence (26 migrations and four SQL suites on `npm run db:verify`; `npx tsc --noEmit`; `npm run lint` 0 errors and the same 7 warnings; `npm run build`; `npx vitest run --coverage` at 26 files / 385 tests), SN-IAD-001 moves to `Delivered`, and this file takes the P10-3 position. **No command was run and none was needed:** no code, migration, test or deployment changed in this slice. **Not done:** none of the three surfaces was opened in a browser, and the migration is not on the hosted database |
| 2026-11-23 | P10-2 slice D — the overview, course list and student list | `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npm run build` **exit 0** with `/instructor`, `/instructor/courses`, `/instructor/students`, `/api/v1/instructor/courses` and `/api/v1/instructor/analytics` in the route table. `/instructor` now branches: an approved instructor gets the overview (courses, published, learners, completions, average progress and the owned-course table), everyone else keeps the P10-1 status page; `/instructor/courses` is read-only; `/instructor/students` filters by a course id only when it is one of the instructor's own, so a stray query parameter falls back to the full list. The sidebar shows Overview/Courses/Students for an approved instructor and the overview carries "Switch to learning". **Not run:** no browser, so none of the three surfaces was seen rendered and the filter form's behaviour is the shared markup contract, not an observation |
| 2026-11-23 | P10-2 slice C — the dashboard module and its two endpoints | `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npx vitest run --coverage` **exit 0** at **26 files / 385 tests**, with `tests/unit/instructor/dashboard.test.ts` adding 14 cases (owned courses, analytics, the forbidden and unauthenticated mappings, the 200-row default, a trimmed course filter, a blank filter, a malformed id and limits 0/501/1.5 refused before any query, and an empty list passed through). `dashboard.ts` reports 100% lines, branches, functions and statements. `GET /api/v1/instructor/courses` and `GET /api/v1/instructor/analytics` are in the build route table in slice D. **Not run:** `npm run build` (no page changed yet), no browser, and the endpoints were not exercised against the hosted database |
| 2026-11-23 | P10-2 slice B — ownership-scoped dashboard functions and their suite | `SN_PGDATA=/tmp/pgdata-p102d /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0**: 26 migrations (the new `20261123140000_instructor_dashboard.sql`), then `rls_smoke.sql`, `instructor_application.sql`, the new `instructor_dashboard.sql` and `lesson_read_rpc.sql`. The suite proves: account 2 sees two courses with one learner on c1 and 50% progress, and account 14 sees only its own c7 with two learners, 75% average and one completion; passing c7 to account 2's `my_students` and c1 to account 14's both return zero rows; a learner, the pending applicant, a revoked instructor and `anon` all raise `42501`; a limit of 0 or 501 raises `22023`; and a soft-deleted course leaves both the list and the analytics count. **Not run:** `npx tsc --noEmit` (no TypeScript changed), no browser, and the migration has not been applied to the hosted database |
| 2026-11-23 | P10-2 slice A — the step is opened with its plan | Documentation only: the roadmap row moves from `DEFERRED-R2` to `IN PROGRESS`, [SN-IAD-001](P10-2-INSTRUCTOR-DASHBOARD-PLAN.md) v0.1 states the authority map, the four ownership-scoped functions, the five slices, eight recorded decisions and nine security cases, and this file takes the P10-2 position. **No command was run and none was needed:** no code, migration, test or deployment changed. **Not done:** nothing has been implemented yet, no browser exists in this shell, and nothing was pushed beyond `main` at `6c3b89d` |
| 2026-11-23 | P10-1 slice G — roadmap closure and the R2 handoff | Documentation only: P10-1's roadmap row moves to `DONE` with the six commit SHAs and an evidence paragraph, an `EXECUTION-LOG` entry records the step, and this file takes the R2 position with P10-2 as the next row. **No command was run and none was needed:** no code, migration, test, build or deployment changed in this slice, so its evidence is the slice A–F runs recorded below. **Not done:** none of the five surfaces was opened in a browser (the cloud shell has none), and nothing was pushed — `bcba682`, `d9e10f0`, `47f6da9` and `173b063` are on `main`, while `45035dd`, `c108294` and this closure commit are local until push is authorised |
| 2026-11-23 | P10-1 slice F — escalation regressions, state-machine tests, local database suite | `npm run db:verify` (`SN_PGDATA=/tmp/pgdata-p101f /tmp/pgvenv/bin/python supabase/tests/verify_local.py`) **exit 0**: 25 migrations, then `rls_smoke.sql` (including the new G1/G2 section), `instructor_application.sql` and `lesson_read_rpc.sql`, so the new regressions run before the suite that relies on the same fixtures. The regressions prove, as the applicant: the four application writes (state → `approved`, the reviewer/reason, a submitted revision and its payload, and an insert with an approved state) all raise `42501`; the profile insert and the promotion raise `42501`; a granted column on a **pending** row changes 0 rows (the row policy, not only the column grant, refuses it); the approved owner's `status`/`approved_at`/`approved_by` write raises `42501` while a `headline` edit still changes 1 row; the seeded rows are unchanged; and `identity.is_public_instructor` is false for the pending profile and true for the approved one. `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npx vitest run --coverage` **exit 0** over the whole suite at **25 files / 371 tests**, adding `tests/unit/instructor/state-machine.test.ts` (23 cases: first submission at revision 1, resubmission at revision n+1, seven submission refusals, the reapply instant, each of the three decisions recording its resulting state, a second decision and a `changes_requested` row refused as `invalid_state`, self-decision refused, revocation with and without an approved profile, the four states reported by the status use case, and revision history newest first). **Not run:** `npm run build` (nothing under `app/`, `lib/` or `modules/` changed — the diff is one SQL test file and one unit test file), no browser (the cloud shell has none), and the regressions were not executed against the hosted database; they run in the local harness, which carries the same migration |
| 2026-11-23 | P10-1 slice E — surfaces, TypeScript, lint, build, unit suite | `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 pre-existing warnings); `npm run build` **exit 0** with `/teach`, `/instructor`, `/instructor/apply`, `/instructors/[slug]`, `/admin/instructors` and `/api/v1/instructors/[slug]` in the route table; `npx vitest run --coverage` **exit 0** over the whole suite at **24 files / 348 tests**, adding `tests/unit/instructor/public-profile.test.ts` (3 cases: slug normalisation, malformed slug refused without a query, a null projection as `not_found`), with `public-profile.ts` at 100% lines/statements/functions and branches ≥80. Two existing fixtures gained the new required members (`publicProfile` on the injected repositories, `profileSlug` on the status fixture), which is what `tsc` initially flagged. **Not run:** no browser — the cloud shell has none, so none of the five surfaces has been seen rendered and the dialogs' keyboard behaviour is the shared contract's, not an observation; `npm run db:verify` was not needed (no SQL changed); the adapter's new anonymous `public_profile` query was not executed against the hosted schema from here (the function and its `anon` grant were verified when slice A was applied). |
| 2026-11-23 | P10-1 slice D — notification templates, TypeScript, lint, build, unit suite | `npx tsc --noEmit` **exit 0**; `npx vitest run --coverage` **exit 0** — the whole suite at **23 files / 345 tests**, with 29 new cases in `tests/unit/notifications/templates.test.ts` (version keys and parsing for all five, one render per event asserting the response time, the reviewer reason, the reapply period, the profile URL, the commission rule and the unlisted-course count, a missing-variable refusal for each, HTML escaping of the reason and the name, and the two optional-field branches). `npm run lint` **exit 0** (0 errors, the same 7 warnings) and `npm run build` **exit 0**. **Not run:** nothing was dispatched to a provider (no key in this shell), so no real mail was sent, and `npm run db:verify` was not needed — no SQL changed |
| 2026-11-23 | P10-1 slice C — TypeScript, lint, build, unit suite, adapter SQL | `npx tsc --noEmit` **exit 0**; `npx vitest run --coverage` **exit 0** with 29 new cases in `tests/unit/instructor/review.test.ts` (queue defaults, both filter refusals, every decision and revocation validation path, approval without a reason, the trimmed reason, the correlation ID and every refusal mapping); `npm run lint` **exit 0** (0 errors, 7 warnings); `npm run build` **exit 0** with `/api/v1/admin/instructors/applications`, `.../applications/[applicationId]/decision` and `.../[accountId]/revoke` in the route table. Statements run against the hosted schema: both queue variants (open and a single-state filter) executed, and both RPCs raised `42501 unauthenticated` without a session, the case the adapter maps to `401`. **Not run:** `npm run db:verify` (no SQL changed) and no browser — `/admin/instructors` is slice E, so the two new server actions redirect to a page that does not exist yet |
| 2026-11-23 | P10-1 slice A migration applied to the hosted database (`acfeorsescznlduojrxb`) | Applied through the Management API's query endpoint as one transaction (`begin; <migration>; insert into supabase_migrations.schema_migrations …; commit;`), then read back from the database rather than trusted from the script's exit code: `applications.decided_at` present, the four self policies **4 → 0** (`applications_self_insert/update`, `instructor_profiles_self_insert/update` gone), seven workflow functions and both `admin.record_audit` overloads present, the two `instructor.*` settings rows present, and `schema_migrations` **24 → 25** with the new row `20261123120000 / instructor_application_workflow`. A `diff` of the 25 versions on disk against the 25 hosted is empty. `authenticated` holds no table-level INSERT/UPDATE on `instructor.applications` or `instructor.instructor_profiles`, and only the column-level UPDATE on `biography, expertise, headline, portfolio_links`. **Not run:** `npm run db:verify` against the hosted project (the local harness carries the same migration and passed); the apply did not touch application code |
| 2026-11-23 | P10-1 slice B — TypeScript, lint, build, unit suite, adapter SQL | `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 pre-existing warnings); `npm run build` **exit 0** with `/api/v1/instructor/applications` and `/api/v1/instructor/applications/me` in the route table; `npx vitest run --coverage` **exit 0** over the whole suite, adding `tests/unit/instructor/apply.test.ts` (24 cases — every §7 limit by field, the omitted-link default, each refusal mapping, the profile slug on `already_instructor`, the reapply instant on `cooling_period`) and `tests/unit/instructor/status.test.ts` (3 cases); `apply.ts` and `status.ts` report 100% lines/statements/functions. Every statement the adapter sends was also run against the hosted schema through the Management API: the three read shapes returned rows (`expected_days` 5, `cooling_days` 30) and both RPCs raised `42501 unauthenticated` without a session, which is the case the adapter maps to `401`. **Not run:** `npm run db:verify` (no SQL changed), and no browser — no `/instructor` surface exists until slice E, so the endpoints have no caller yet |
| 2026-11-23 | P10-1 slice A — local database suite (`SN_PGDATA=/tmp/pgdata-p101g /tmp/pgvenv/bin/python supabase/tests/verify_local.py`) | **exit 0**: every migration including the new `20261123120000_instructor_application_workflow.sql`, then `rls_smoke.sql`, the new `instructor_application.sql` and `lesson_read_rpc.sql`. The new suite proves the §10 cases in order: validation by field (0/6 expertise, 79-character biography, 6 links, invalid URL, 2-character identity reference, each `validation_failed`), submission at revision 1 with the in-app acknowledgement and one queued email whose digest is 64 characters, a second open application refused (`23505`), the four escalation attempts refused with `42501` (approve own application, write a decision reason, insert an approved profile, flip own profile), an unverified account refused, reapplication refused inside the cooling period and accepted at revision 2 after it, a non-staff decision and a nine-character rejection reason refused, `request_changes` recorded with its correlation ID and the applicant's route back, a decided application refused a second decision (`23514`), resubmission incrementing to revision 2 while keeping the reviewer note, approval creating the profile with `approved_by` and answering `public_profile`, self-decision refused, and revocation unlisting the one published course, recording the count and `entitlementsRetained`, returning `null` from the public profile and leaving a revoked instructor unable to reapply. `npx tsc --noEmit` exit 0 (no TypeScript changed). **Not run:** the unit suite and `npm run build` (nothing under `app/`, `lib/` or `modules/` changed), and no migration was applied to the hosted database |
| 2026-11-23 | §3.4 gate wording — SN-NFR-004's 500-concurrency target recorded | Documentation only: the Product Owner approved Option B from the 23 November decision paper, and the wording moved into SN-QG-001 §3.4 (table row, note, new §3.4a (cont.) *Gate-wording decision*, §3.8 row, overall-verdict paragraph), SN-NFR-004 in SN-PRD-001 1.3 and SN-SRS-001 1.1, SN-TEST-171 in SN-TC-001 1.1, the new SN-DEC-018 in SN-DEC-REG-001 3.1, this file, the roadmap's P10-1 row and the DOCUMENT-REGISTER. **No command was run and none was needed:** no code, migration, deployment or measurement changed, and the evidence is the eighth run already recorded below. The row is `PASS` on that run (500/500 `200`, zero refreshes, server p95 1 431 ms against 2 000 ms, client p95 2 274 ms against 3 000 ms); the ratio to the 127.5 ms baseline (≈11×) is reported, not gated |
| 2026-11-23 | §3.4 warm-cookie burst (500 in flight carrying the written `sn_at`) | `SESSIONS=warm node --env-file=.env.local artifacts/cohort.mjs 500` against `https://skillnation-v1.vercel.app` (lesson `2d8cfd15-…` in `c5192298-…`): **500 `200`, zero errors of any kind**, and **zero `Set-Cookie` headers across the 500**, so not one read refreshed. Server p50 699 ms, p95 **1 431 ms**, max 1 617 ms; client p95 2 274 ms; burst 5.8 s. **Five** warm pairs carried it — 100 reads each — because minting stopped at 5 (`mintStop: "verify 429"`, the 30-request verify quota already spent by a first burst a minute earlier at 07:10:46–07:10:50 UTC, which was also 500/500 `200` with zero cookie writes, server p95 2 051 ms, client p95 4 128 ms). All five confirmation reads answered `200` with no rotation, so each pair was stateless before the burst. Against the seventh run: server p95 **31 799 → 1 431 ms**, `401` **306 → 0**, `500` **189 → 0**. **Not done:** the burst's remaining latency is unattributed (500 sockets from one VM mix function queueing with handler time; the in-minute sequential controls read 1 154/876/284 ms), and the `ops.rate_limit_counters` read-back was skipped because `SUPABASE_ACCESS_TOKEN` in `.env.local` is rejected (`401 Invalid access token`), so which read path answered rests on run 5's bucket evidence. §3.4 stays `FAIL` on latency (1 431 ms v. the 300 ms single-read target) |
| 2026-11-22 | SN-ADR-026 slice 4 (cohort re-run unchanged, 500 in flight) | `SESSIONS=distinct node --env-file=.env.local artifacts/cohort.mjs 500` against `https://skillnation-v1.vercel.app` (lesson `2d8cfd15-…`): **5 `200`, 306 `401 unauthenticated`, 189 `500 internal_error`**; server p50 20 008 ms, p95 **31 799 ms**, max 32 450 ms; client p95 32 839 ms; burst 34.2 s. Minting stopped at **30** (`mintStop: "verify 429"`, `rate_limit_verify` back at 30), so 500 reads shared ~33 refresh tokens. The harness presents only `sn_session`, so all 500 reads were cold and refreshed — the shape SN-ADR-026 does not change. Provider config read: `jwt_exp` 900, `rate_limit_verify` 30, `rate_limit_token_refresh` 150, rotation on, reuse interval 10. The `401`s fit the provider's burst guard, measured directly: 40 concurrent refreshes of one token → **29 `200` / 11 `429 over_request_rate_limit`** (p95 1 144 ms), and that token's next refresh was `429` 217 ms later; the route maps a failed refresh to `401`. **Not attributed:** the 189 `500`s — the diagnostic header is gone and Supabase's log endpoint has migrated (`logs.all` → `410`; `/analytics/endpoints/logs` answered "Backend error"), so the attempt-exhaustion reading is an inference from run 6. Deployment healthy around the burst: 20 in flight on one session **20/20 `200`**, 60 across three **60/60 `200`** (client p95 2 610 ms), three sequential reads after it `200` at 72/75/107 ms of server time with both cookies written. **Not proven:** the warm-cookie path at any concurrency, and therefore the ADR's own claim. §3.4 stays `FAIL` |
| 2026-11-22 | SN-ADR-026 slice 3 (rotation observed on the deployment, `jwt_exp` 3600 → 900) | Against `https://skillnation-v1.vercel.app` with a session minted by service-role magic link (no credential changed): a lesson read carrying only `sn_session` answered **`200`** (*Defining Project Scope*) with **two** `Set-Cookie` headers — `sn_session` rotated to a different refresh token, `sn_at` at `Max-Age=3600` with a 3600 s life — `Server-Timing lesson;dur=917.9`, client 1 916 ms. The same read carrying that written `sn_at` answered **`200`** with **zero** `Set-Cookie` headers, `lesson;dur=111.3`, client 319 ms, so the cached-token read spends no provider call. Provider config read: `jwt_exp` 3600, `refresh_token_rotation_enabled` true, `security_refresh_token_reuse_interval` 10, `rate_limit_token_refresh` 150. Rotation probed directly: first refresh returned a new token, and presenting the superseded token answered `200` at 0 s, 60 s and 120 s with the **same** successor; the route given a token rotated 12 s earlier still answered `200` and wrote both cookies. `jwt_exp` PATCHed to 900, read back **900**, a newly minted token's `exp − iat` **900** with `expires_in` 900, and the route's `sn_at` `Max-Age=900`. **Not proven:** the cohort has not been re-run, so §3.4 is untouched; no browser held the cookies, so the write-back was observed on the HTTP response rather than in a cookie jar |
| 2026-11-22 | SN-ADR-026 slice 2 (both paths switched over, cookie write-back, one retry) | `npx vitest run` **20 files / 271 tests**, `npm run typecheck` exit 0, `npm run lint` exit 0 (0 errors, the same 7 pre-existing warnings), `npm run build` exit 0. `getActor` and `readLessonStateless` call `resolveSession`; neither calls `refreshSession`. A cached token is used with no provider call (`readLessonStateless`: one PostgREST call, nothing written back); a refresh writes both cookies through the route; a cached token PostgREST refuses costs **one** refresh and **one** retry, and a refusal that survives it drops `sn_at` while keeping `sn_session`; a 401 on a token the provider has just issued is not retried. `getActor` verifies a cached token with `/auth/v1/user` before using its subject, so a forged `sn_at` cannot act as another account. **Not proven:** no cohort run since slice 1 (so §3.4 is untouched), the provider's `jwt_exp` is still the default, and nothing here was exercised against the deployment |
| 2026-11-22 | SN-ADR-026 slice 1 (helper, cookie pair, unit tests) | `npx vitest run tests/unit/auth/resolve-session.test.ts` **19/19**, the full suite 19 files / **258 tests**, `npm run typecheck` exit 0, `npm run build` exit 0, `npm run lint` exit 0 (0 errors, 7 warnings, none in the files touched). `lib/auth/resolve-session.ts` uses `sn_at` while `exp - now > SN_SESSION_REFRESH_SKEW` (default 60 s; exactly 60 s left refreshes), refreshes on a missing, malformed or expired token, returns the rotated refresh token for write-back, and maps a failed refresh to `401 unauthenticated`. `lib/auth/session.ts` writes both cookies with HttpOnly/SameSite=Lax/path `/`, `Max-Age` = the token's remaining life (cleared when it is already over). **Not wired in yet:** `getActor` and `readLessonStateless` still refresh per request, no route writes `sn_at`, the provider's `jwt_exp` is unchanged, and §3.4 has not been re-run |
| 2026-11-21 | PostgREST route end to end, flag on, local production build | `LESSON_READ_PATH=postgrest` with `next start` against the hosted Supabase and **no `DATABASE_URL`** in the environment, so only the stateless branch can answer: real learner refresh token → **`200`** with the live lesson (*Defining Project Scope*); unknown id → `404 lesson_not_found`; no cookie → `401`; garbage cookie → `401`. Warm sequential reads **0.40–0.45 s** door to door from this shell (≈180 ms transport each way plus the auth refresh and one RPC), first request 1.66 s cold. Proves the branch itself, not only its unit tests, ahead of the production flag |
| 2026-11-21 | 500 concurrent lesson reads with 500 **distinct** sessions (provider verify/refresh limits raised to 2000 for the exercise, then restored to 30/150 and read back) | **496 `200`, 4 `429 rate_limited`, zero `5xx`**; server p50 14 771 ms, p95 **15 801 ms**, max 16 304 ms; client p95 16 813 ms. The 4 `429`s are the lesson limit (that minute's counters read 233/244/234, so one account crossed 240/minute). The limit is not in the cohort: 100 in flight gave 100/100 `200` in 4 568 ms (~22 reads/s), and a refresh-only probe cost ~40/s regardless of account spread (24 concurrent refreshes: p95 554 ms on one account, 542 ms across three; single refresh 203 ms), so 500 reads each preceded by a refresh take the ~15 s the route reported. An immediate second 500-way burst answered 500 `500`s in 33.5 s with only 68 limiter executions — every read exhausted its three PostgREST attempts — and the deployment recovered unaided (three sequential reads `200` at 815/295/616 ms; `/courses` `200`). §3.4 row stays **FAIL** on latency |
| 2026-11-21 | 500 concurrent lesson reads, production, `LESSON_READ_PATH=postgrest` live | Same 3-account cohort, 500 reads in flight (167/167/166), warm-up burst first: **468 `200`, 32 `401 unauthenticated`, 0 `5xx`, 0 `429`**; server-side p50 9 387 ms, p95 **10 648 ms**, max 11 181 ms; client p95 11 413 ms. The flag was proved from `ops.rate_limit_counters`: the `lesson:payload:` buckets are keyed by account id (174/166/169), which only `public.lesson_read` writes. Latency scales with reads per shared session, not with concurrency (3 in flight 129 ms, 60 → 1 640 ms, 500 → 10 648 ms), so the queue is the provider serialising the per-token refresh; the 32 `401`s are refresh failures in the same queue (11.6 s burst against a 10 s reuse window). A session per read could not be minted — `/auth/v1/verify` answered `429` after 28 — so this is still a shared-session measurement. §3.4 row stays **FAIL** on latency |
| 2026-11-21 | Hosted migration history reconciled | `supabase_migrations.schema_migrations` held 20 rows against 24 repo files. Each of the four was **proved applied before being recorded**: `identity.email_verified()` exists; `enrolment.enrol_free` carries the `email_unverified` gate; `identity.can_view_course` and `identity.can_read_lesson` both contain the 20120 "Retained entitlement" branches; `notify.email_suppressions` and `notify.email_provider_events` exist with exactly the columns the file defines, RLS on, and `email_provider_events_message_idx` present; `public.lesson_read` exists. Inserted the four `(version, name)` rows with `statements = null`, matching the existing rows. After: **24 repo / 24 hosted**, none missing, none hosted-only, no duplicate versions |
| 2026-11-21 | PostgREST read path, local verification | `npm run db:verify` (`SN_PGDATA=/tmp/pgdata-final /tmp/pgvenv/bin/python supabase/tests/verify_local.py`) exit 0: every migration including `20261121120000_postgrest_lesson_read.sql`, then `rls_smoke.sql` and the new `lesson_read_rpc.sql`, which exercises `public.lesson_read` end to end (`401` no session, `401` suspended, `403` unverified/`entitlement_required`/`preview_not_available`, `404`, preview without entitlement, entitled access while archived, per-account progress isolation, reading order, `429` at the 241st read). `tsc --noEmit` exit 0; `vitest run` 18 files / 239 tests; `next build` exit 0. **Deployed 2026-11-21** with the project's `SUPABASE_ACCESS_TOKEN` through the Management API (no `DATABASE_URL` in the shell): `public.lesson_read` is `SECURITY DEFINER`, `authenticated` holds execute, `anon` was revoked (Supabase grants it by default) and an anonymous call answers `401`; a learner JWT returns `200` with the live lesson, an unknown id `{status:404}`. Measured: `explain (analyze)` **13.7 / 6.8 / 12.3 / 6.9 / 6.5 ms** (~7 ms warm); 500 concurrent PostgREST calls over 3 accounts — **500/500 `200`, zero errors, zero rate-limited**, p50 2 745 / p95 **4 033** / max 4 267 ms, against a no-op control p95 3 234 ms, so the burst is client transport rather than the path. **Not measured:** the deployed endpoint — `LESSON_READ_PATH` is unset and there is no Vercel credential here |
| 2026-11-21 | 500 concurrent lesson sessions, production, EMAXCONN retry live (`2bae36f`) | Same 3-account cohort, 500 reads in flight, warm-up burst first: **485 `200`, 4 `401 unauthenticated`, 11 `500 internal_error`**; server-side p50 6 790 ms, p95 **13 543 ms**, max 14 288 ms (200-only client p95 14 189 ms). The retry (`lib/db/index.ts`: `XX000`+EMAXCONN and `ECONNREFUSED` transient, four attempts, 100–800 ms jitter) cut 500s from 176 to 11, but a retried request holds its place in the `max: 1` pool queue longer, so latency moved further from the 300 ms target. §3.4 row → **FAIL** on latency and 11 residual errors |
| 2026-11-20 | 500 concurrent lesson sessions, production, 15:01–15:09 UTC | 3 enrolled accounts (`kalix581`, `isiaqmudathir5`, `mudathirbolakale`), 500 reads in flight spread 167/167/166 so the 240/min per-user limit was never hit (0 limiter responses): **324 `200`, 110 `500 internal_error`, 66 `401 unauthenticated`**; server-side p95 **3 425.6 ms**, p99 3 859.4 ms, max 5 089.5 ms. Step-up: 60 concurrent → 60/60 `200`, p95 380.5 ms; 150 → 22 `500`s + 10 `401`s, p95 1 790.1 ms; 400 → 101 `500`s + 102 `401`s, p95 3 009.2 ms. The player-page phase is unusable as a capacity figure (312 of 500 landed on `/login`). §3.4 row → **FAIL**; the throwing statement is not yet attributed (no Vercel logs from here) |
| 2026-11-20 | Lesson payload p95 after colocation and a single-statement read (production, `0070bec`) | Functions confirmed in `dub1` (`x-vercel-id: sfo1::dub1::…`, Supabase `eu-west-1`). 20 sequential authenticated reads of `2d8cfd15-…` as `kalix581@me.mail.co`: **p50 108.4 ms, p95 127.5 ms, max 130.7 ms**, min 92.5 ms, all `200`, client p95 245 ms. Rungs (median of five): malformed `404` **68.4 ms**, unknown `404` **82.8 ms**, full `200` **53 ms** (max 117.9). Target ≤ 300 ms → **PASS**. Payload unchanged: page renders the lesson, `nextLessonId: 9c5a529b-…`, `completed: true`, header *3 OF 3 LESSONS · 100%* |
| 2026-11-20 | Lesson payload p95 before the fix, server-side (`Server-Timing`, `ca911fe`) | 20 sequential authenticated reads of `2d8cfd15-…` as `kalix581@me.mail.co`: **p50 1 594 ms, p95 1 992 ms, max 1 994 ms**, all `200`, 509-byte bodies; client total only 34–61 ms more. Breakdown (median of five): `404` malformed id (identity + rate limit) **976 ms**, `404` unknown id (+ gate) **1 474 ms**, `200` (+ payload/navigation/progress) **1 794 ms** — about 300–500 ms per database round trip. Target ≤ 300 ms → **FAIL**. An unauthenticated call reports `lesson;dur=0.3`, so the timer excludes transport |
| 2026-11-20 | C4.8 re-check on the deployed fix (production, learners `isiaqmudathir5@gmail.com` and `mudathirbolakale@gmail.com`) | Course **published** → learner opens `Welcome video` with its iframe → **unpublished** → the same learner reloads the same URL and still gets `Welcome video`, the iframe and the curriculum, with the payload API answering **`200`** `{"data":{"lesson":{"id":"6c58a375-…"`. Still refused: the verified but unentitled learner (`"This lesson is not available yet"`, `403 preview_not_available`), the same learner on a published course (`403 entitlement_required`), and anonymous readers (`/courses` omits the course, detail URL `404`). Audit shows `course.publish` 13:44:11 and `course.unpublish` 13:44:40 by `kalix581@me.mail.co` |
| 2026-11-20 | RLS suite, `SN_PGDATA=/tmp/pgdata-unpublish3 /tmp/pgvenv/bin/python supabase/tests/verify_local.py` | exit 0 — every migration including `20261120120000_unpublish_keeps_entitlement.sql`, then `rls_smoke.sql` with the new retained-entitlement asserts (unpublish, archive, unverified still refused, `can_view_course` after unpublish) |
| 2026-11-20 | P9-5 staff sitting in the cloud browser (`kalix581@me.mail.co` as `admin`, production) | `/admin/courses` header `kalix · admin`; created, chaptered, lessoned, reordered, body-edited, published (`Course updated`, row `Published`/`Approved`/3 lessons) and unpublished *Acceptance Walkthrough Course*; an empty draft was refused with `course_has_no_lessons`; anonymous `/courses` listed it when published and dropped it after, with the detail URL answering `404`; the published editor showed the frozen-curriculum explanation with 0 **Add chapter**/**Rename** controls; `/admin/audit` held `course.publish` (13:10:46) and `course.unpublish` (13:15:08) with actor, timestamp and before → after JSON and no edit/delete control. **C4.8 FAIL:** after unpublish the enrolled learner reloading the lesson got "This lesson is not available yet" — reproduced with a learner holding no staff role — so unpublish violates SN-FS-CM-F16; `checkAccess` now checks entitlement first (fix committed, not deployed). C6.4: lifecycle select at tab stop 19, audit region scrolled 40 px on ArrowRight. C6.6: short password kept focus with `aria-invalid`/`aria-describedby` and the live region reading *Please correct the highlighted fields.* axe-core 4.10.2: 0 violations on `/register`, `/courses`, a course page, the player and `/admin/courses` |
| 2026-11-20 | P9-5 learner sitting in the cloud browser (learner `kalix581@me.mail.co`, production) | Signed in: **Enrol for free** → three lessons **Completed** at 33/66/100% → dashboard **COMPLETED**, *3 of 3 lessons*, 100%; signed out the CTA reads **Sign in to enrol**, signed in **Continue learning**, and at 0% the dashboard offered **Resume lesson**; the un-enrolled payload returned `403 {"error":{"code":"entitlement_required",…}}` with `content-type: application/json`; register, learner-shell and player tab orders were clean with 2 px rings; 360/768/1024 px gave the bottom tab bar, a 63 px rail and a 259 px rail with no horizontal scroll; Fast 3G + 4× CPU (cache off) gave `/courses` LCP **1.71 s** and the lesson first frame **3.16 s**; the payload p95 read **2.06 s** against a 1.345 s transport floor in the same browser, so it is unsettled. `/admin` redirected to `/dashboard` — the account is a learner, so C4 is not covered |
| 2026-11-19 | Production security headers (§3.2) | `/` and `/courses` both return CSP with `frame-ancestors 'none'`, `strict-transport-security: max-age=31536000`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy` and `permissions-policy` |
| 2026-11-19 | Catalogue p95 (§3.4) | **0.551 s** p95 (median 0.492 s, min 0.413 s, max 0.561 s) over 20 sequential requests to `/courses?search=design&price=free&sort=newest`, target ≤ 800 ms. Single client, one VM, no concurrency — not a load test |
| 2026-11-20 | P9-5 walkthrough, learner legs (owner screenshots, six attached) | Signed-in learner at `/learn/ee4803a…` saw lesson *What is UI/UX Design?* with **Completed**, **Next lesson** and ✓ on the first curriculum row (10:03); `/dashboard` read *COMPLETED — UI/UX Design Fundamentals, 3 of 3 lessons, 100%* with **Review course** (10:05); anonymous lesson URL landed on `/login?next=/learn/…` (10:06); `curl -i` to `/api/v1/learn/ee4803a…/lessons/{real-id,1234567890}` returned `HTTP/2 401` `{"error":{"code":"unauthenticated"}}` (10:23); un-enrolled learner saw "This lesson is part of the course" + **Browse courses** (10:27); unverified sign-in refused with "Verify your email address before signing in." (10:44). Not shown: course CTA states, the dashboard click-through landing, authenticated `403` bodies, admin authoring, C7 numbers |
| 2026-11-19 | Live catalogue and flagship pages (P9-6) | `/courses` and the four `/courses/<slug>` pages return 200 on `https://skillnation-v1.vercel.app`; the catalogue lists all four launch categories and each page carries its own title (23.4–23.5 KB). Lesson media types are not exposed in the HTML, so the text + video mix is unproven from here |
| 2026-11-17 | `./node_modules/.bin/tsc --noEmit` | exit 0 |
| 2026-11-17 | `npm run test:coverage` | exit 0, 13 files / 207 tests, 98.10% statements / 94.94% branches / 97.18% functions (thresholds 80) |
| 2026-11-17 | `npm run lint` | exit 0, 0 errors / 5 warnings |
| 2026-11-17 | `npm run build` | exit 0, all routes compile (including `/api/internal/webhooks/email`) |
| 2026-11-17 | `npm audit --omit=dev --audit-level=high` (blocking gate) | exit 0, 0 production vulnerabilities |
| 2026-11-17 | `npm audit --audit-level=high` (reported) | exit 1, 21 high findings, all dev-only via picomatch `GHSA-fc5q-39xc-vjpf`; non-blocking per the P8-4 decision |
| 2026-11-17 | `gitleaks git . --redact --no-banner --exit-code 1` | exit 0, no leaks in 50 commits (gate proven to fail in a throwaway repo) |
| 2026-11-17 | `verify_local.py` (migrations + RLS) | not rerun in this turn (local pg harness not present; new migration `20261117140000_email_bounce_handling.sql` added) |
| 2026-11-17 | Token contrast (static, WCAG 2.1 formula) | after the A11Y fix: muted 5.46/5.79, control border 3.05/3.23, category-card body ≥5.18 — all pass; focus ring, primary/secondary text and button labels already passed |
| 2026-11-17 | Compiled stylesheet contains both new tokens | `rgb(138 138 150)` (ink-muted) and `rgb(97 97 109)` (line-strong) present in `.next/static/css`, so neither class is a silent no-op |
| 2026-11-17 | Mobile reflow audit at 320 px (static, SN-A11Y-001 §10) | 6 findings (RWD-01…06), all fixed in source; none rendered |
| 2026-11-17 | Tablet reflow audit at 768/1024 px (static, SN-A11Y-001 §11) | 5 findings fixed (RWD-07…11); none rendered |
| 2026-11-17 | Catalogue two columns from 480 px (RWD-12) | Explicit `min-[480px]:` step; shared `sm` untouched; cascade order checked in the built CSS |
| 2026-11-17 | 480–639 band card-grid audit (SN-A11Y-001 §12, RWD-13) | Home, dashboard, course outcomes and admin tiles moved to explicit `min-[480px]:grid-cols-2`; forms and action rows left stacked at 640; none rendered |
| 2026-11-17 | Whole-site browser acceptance audit (human, owner) | Approved — owner reports site working perfectly as intended, no issues found; RWD-01…13 and A11Y-16 accepted by observation. Evidence in SN-A11Y-001 v0.9 §7–§9.5 (no separate axe/screen-reader/perf artefacts) |
| 2026-11-17 | P9-1 production deployment (owner-reported) | Live on Vercel at `https://skillnation-v1.vercel.app` (admin `/admin`), reported working by owner; production headers not independently re-verified here |
| 2026-11-17 | P9-2 hosted migrations (owner-reported) | Reported applied to hosted database through `20261117140000_email_bounce_handling.sql` by owner using configured Supabase credentials; not independently verified here |
| 2026-11-18 | `npm run typecheck` / `npm run test:coverage` / `npm run lint` / `npm run build` (support inbox routing) | exit 0 each; 223 tests pass, including `tests/unit/support/support-request.test.ts` (6 cases) and `send-support-request.ts` at 100% lines/functions, 77.77% branches; lint 0 errors, the same 5 warnings; build compiles `/api/v1/contact` |
| 2026-11-18 | `npm run typecheck` / `npm run test:coverage` / `npm run lint` / `npm run build` (webhook Svix verification) | exit 0 each; `tests/unit/lib/svix.test.ts` adds 10 cases and `lib/webhooks/svix.ts` reports 100% lines/statements/functions, 92.59% branches; lint 0 errors, the same 5 warnings; build compiles every route including `/api/internal/webhooks/email` |
| 2026-11-18 | Deployed origin serves both link targets | `GET https://skillnation-v1.vercel.app/verify` → 200, `/reset-password` → 200, `POST /api/v1/auth/verify-email` present (405 to `GET`); the templates' targets therefore exist on the origin now configured as the Site URL |
| 2026-11-18 | Supabase auth config, applied and re-read (Management API) | `apply.mjs` PATCH succeeded, read-back matched all four fields (both subjects, 4688- and 4456-byte bodies); `site_url` corrected to `https://skillnation-v1.vercel.app`; allow-list contains `https://skillnation-v1.vercel.app/**`; `smtp_host` set |
| 2026-11-18 | `npm run lint` (after adding `supabase/email-templates/apply.mjs`) | exit 0, 0 errors, the same 5 pre-existing warnings; `node --check` on the script exits 0 |
| 2026-11-18 | Supabase Auth SMTP + Resend–Vercel link (owner-reported) | Reported configured by the owner: Supabase Auth sends through Resend and the Resend integration is linked to the Vercel project (`RESEND_API_KEY`). Not observed here — no template, redirect or delivery-time check was performed |
| 2026-11-18 | `npm run typecheck` / `npm run test:coverage` / `npm run lint` (course search limit at the endpoint) | exit 0 each; 16 files / 227 tests, including `tests/unit/catalogue/course-search-limit.test.ts` (4 cases: 429 + `Retry-After`, hashed `course-search` bucket, no catalogue query when refused, 200 at the 120th request); 98.50% lines / 94.44% branches overall; lint 0 errors, the same 5 warnings |
| 2026-11-18 | Auth mail delivery and landing pages, production (owner-supplied screenshots) | Confirmation mail in the inbox at 02:10 → `/verify?token_hash=…&type=signup` reports "Your email is verified and you are signed in."; recovery mail at 02:12 → `/reset-password?token_hash=…&type=recovery` accepts a new password and reports signed in at 02:15. Owner reports sub-second delivery; not independently timed from this shell |
| 2026-11-18 | Contact delivery to the support inbox, production (owner-supplied screenshots) | Submission on `https://skillnation-v1.vercel.app/contact` returned "Your reference ID is SUP-A2E3E729"; the configured inbox received `[SUP-A2E3E729] Account Disable` from the provider sender with `Reply to` set to the submitting address, subject/name/email/body rendered, TLS, dated 18 Nov 2026 9:01 am. Both clocks read 9:01 (one marked P, one `am`), so the delivery interval is not measurable here |
| 2026-11-18 | Webhook endpoint auth posture, production (from this shell) | `POST /api/internal/webhooks/email` → `401 {"error":"unauthorised"}` unauthenticated — not `503`, so `EMAIL_WEBHOOK_SECRET` is loaded in the running deployment; wrong bearer → `401`; wrong bearer + truncated body → `401` rather than `400`, so authentication precedes parsing. The stale-timestamp case was not isolated (an otherwise-valid signature needs the secret). No genuine provider delivery was sent or observed |
| 2026-11-18 | Email worker endpoint, production (owner-run) | `HTTP 200` from `https://skillnation-v1.vercel.app/api/internal/jobs/email?limit=5` with `JOBS_SECRET`, after an earlier `401 {"error":"unauthorised"}` from a mismatched value; the JSON body was not captured (curl error 23 writing to `/tmp`), so `claimed`/`sent`/`failed`/`deadLettered` and delivery timing were not seen here |

Re-run these before starting a new step; earlier green runs do not cover later changes.

---

## 4. ENVIRONMENT FACTS

- **Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind, `pg` (direct Postgres, not PostgREST).
- **Node:** local sessions have used Node 26; CI pins Node 22 LTS.
- **Install:** `npm ci` from `package-lock.json`. Dependencies are **not** preserved across cloud runner restarts —
  reinstall before building.
- **Database:** all access is server-side via `DATABASE_URL` (or `POSTGRES_URL`). Reads run as the
  anon/authenticated Postgres roles so RLS applies (`lib/db`).
- **Local database harness:** `pgserver` in a venv; see AI-EXECUTION-ROADMAP §6.
- **Modules:** `account`, `admin`, `authoring`, `catalogue`, `enrolment`, `learning`, `notifications` — each with
  `domain`, `ports`, `adapters`, `application`.
- **Secret scan:** gitleaks 8.30.1, pinned in `.github/workflows/ci.yml` with a sha256-verified download. Locally the
  binary is not installed; fetch the same release tarball if a scan is needed outside CI.
- **Migrations:** `supabase/migrations/`, applied in filename order. Latest:
  `20261117140000_email_bounce_handling.sql`.
- **Auth email templates:** `supabase/email-templates/{confirmation,recovery}.html` with `apply.mjs` and a README.
  They live with the auth project, not in `supabase/migrations/`, and were applied to the hosted project on
  2026-11-18; `{{ .SiteURL }}` resolves to the configured Site URL (`https://skillnation-v1.vercel.app`), so local mail
  tests point at production unless the Site URL is changed temporarily.
- **Tests:** unit suite in `tests/unit/` (Vitest 5 + `@vitest/coverage-v8` 5, config in `vitest.config.ts`), run with
  `npm test` / `npm run test:coverage`. Database-level integration stays in `supabase/tests/verify_local.py`. The
  unit suite needs no database and no environment variables; adapters are mocked.
- **Lint:** `npm run lint` runs the ESLint CLI (`eslint.config.mjs`, ESLint 9 + `eslint-config-next`).
- **Operations runbooks:** `SN-DOC-SUITE/07-DEVOPS-AND-DEPLOYMENT/EMAIL-WEBHOOK-RUNBOOK.md` (SN-WHK-001) covers the
  provider webhook wiring and its verification.
- **Acceptance evidence:** `SN-DOC-SUITE/06-SECURITY-AND-QA/ACCEPTANCE-EVIDENCE.md` (SN-ACC-001) is the P9-5 run
  sheet and result record. It is the place to write walkthrough outcomes; do not restate criteria elsewhere.
- **Accessibility:** no axe, pa11y or Lighthouse dependency exists. Static findings, token contrast numbers and the
  browser script live in `SN-DOC-SUITE/06-SECURITY-AND-QA/ACCESSIBILITY-EVIDENCE.md` (SN-A11Y-001); `jsx-a11y` rules
  reach lint only through `next/core-web-vitals`, which does not check contrast, label association or focus order.
- **Accessibility tokens and helpers:** `ink.muted` is `#8A8A96` and `line.strong` is `#61616D` in `tailwind.config.ts`;
  form controls use `border-line-strong` while dividers and cards keep `surface-line`. Field errors go through
  `components/forms/field-error.tsx` (`FieldError`, `fieldA11y`, `focusFirstInvalid`) — do not hand-roll error
  paragraphs, or the association this fix added will drift apart again. Modal surfaces use
  `components/shells/use-dialog-focus.ts` (move, trap, restore) and must keep `role="dialog" aria-modal="true"` +
  `tabIndex={-1}` on the panel; the avatar menu is deliberately a plain disclosure, not an ARIA menu — adding
  `role="menu"` back without the keyboard model would re-open A11Y-07. Reduced motion is handled once, in
  `app/globals.css`, and unknown routes are served by `app/not-found.tsx` — add pages, not another pair of those.
- **Provider auth config (read 2026-11-22):** `jwt_exp` **900** (set from 3600 that day and read back), `mailer_otp_exp`
  3600, `refresh_token_rotation_enabled` true, `security_refresh_token_reuse_interval` 10,
  `rate_limit_token_refresh` 150, `rate_limit_verify` 30 (restored after the 2026-11-21 exercise, re-read 2026-11-22).
  Rotation reissues but does not revoke on reuse here (measured at 0/60/120 s), so revocation rests on the 900 s access
  token and the database re-reads — see SN-ADR-026 Consequences. The refresh endpoint's burst guard is real: 40
  concurrent refreshes of one token answered 29 `200` / 11 `429 over_request_rate_limit`.

### Configuration names (values never recorded here)

`DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, `JOBS_SECRET`, `EMAIL_WEBHOOK_SECRET`, `SUPPORT_EMAIL`, `STREAM_API_TOKEN`,
`PAYSTACK_SECRET_KEY`, `COMMISSION_BPS`, `SETTLEMENT_DAYS`, `MIN_WITHDRAWAL_MINOR`.

Never print, read or commit `.env.local` or any secret value.

---

## 5. BLOCKED ON HUMANS

The PostgREST function is applied to the hosted database, measured at the function level (§3), and selected by the
deployment (`LESSON_READ_PATH=postgrest`). Nothing is blocked on the owner for it: the remaining §3.4 gap is a
session-model change, decided in **SN-ADR-026** and implemented in slices 1–3 (rotation observed on the deployment on 2026-11-22, `jwt_exp` set to 900 and read back). Slice 4 — the unchanged cohort re-run — was taken on 2026-11-22 and failed (5 `200`, 306 `401`, 189 `500`, p95 31 799 ms) without testing the decision, because the harness sends no `sn_at`. The warm-cookie burst that followed on 2026-11-23 answered **500 `200` with zero refreshes** at a server p95 of **1 431 ms**, so the session-model gap is closed, and the Product Owner then took the wording decision that was left: on 2026-11-23 the 500-concurrency target became no errors, server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms (SN-DEC-018), against which the eighth run's 1 431 ms / 2 274 ms pass, so §3.4 is closed and P10-1 is unblocked. Nothing else is blocked on the owner for it. The remaining human-gated items — the rest of the P9-5 browser walkthrough
and the P9-7 approver signature — are items only a person at a browser or in a signing role can complete, and they are
tracked in §2 and §3. The walkthrough is no longer blocked at its start: the owner's 2026-11-20 session produced the
learner completion legs and the gating refusals, and what remains is a browser session in the admin console plus the
four flagged questions in SN-ACC-001 §7.

P9-1, P9-2 and P9-4 are reported complete by the repository owner (production: `https://skillnation-v1.vercel.app`,
admin `/admin`; hosted migrations through `20261117140000_email_bounce_handling.sql`; scheduled email worker), and the
auth SMTP path, the Resend–Vercel link, the auth templates, the Site URL and the redirect allow-list are all in place.
The owner verified both auth mails end to end on the live origin on 2026-11-18, so P1-6 and P9-3 are closed, and
delivered a production contact submission to the support inbox, which closes P2-5.
Production headers have since been measured directly (2026-11-19), and the hosted `notify` tables are confirmed to
exist by the owner's suppression query, the provider round trip by the Resend send log; worker run logs and the
delivery timings themselves have not been independently measured from this shell, so they rest on the owner's reports
and screenshots.

**PostgREST cutover and the fifth run (2026-11-21) — nothing left to configure, one decision left to take.**
`LESSON_READ_PATH=postgrest` is set on the deployment (confirmed from the rate-limit counters:
`lesson:payload:<account-id>` buckets, which only `public.lesson_read` writes). The fourth run answered **468 `200`,
32 `401`, zero `5xx`** with a server p95 of **10 648 ms**; the fifth run then raised the provider's `rate_limit_verify`
and `rate_limit_token_refresh` to 2000 through the Management API (restored to 30/150 afterwards, both read back) and
minted **500 distinct sessions** — **496 `200`, 4 `429 rate_limited`, zero `5xx`**, server p95 **15 801 ms**. So the row
is now measured exactly as written, and it fails on latency, not on errors: 100 in flight is 100/100 `200` in 4.6 s,
500 reads cost ~15 s, and a refresh-only probe costs ~40/s whether the reads share one account or three, while
`public.lesson_read` itself is ~7 ms of database time. The limiter is the refresh that precedes every read, and 500 real
visitors would each carry their own session and each refresh once, so it applies to production as measured.

The decision is taken and recorded. **SN-ADR-026** (Accepted 21 November 2026, `SN-ADR-REG-001` v2.1) makes the
session the pair `sn_session` (refresh token, unchanged) + `sn_at` (access token, same flags), used while its `exp` is
more than 60 s away and refreshed otherwise; one shared `resolveSession` serves both read paths, a refresh writes both
cookies back, a cached token rejected with `401` costs one refresh and one retry, and the provider's `jwt_exp` is
tightened to 900 s so revocation lag stays bounded. Slices 1–2 are done (2026-11-22): the helper, the `sn_at` cookie pair, 28 unit tests at the skew boundary and on the
identity rule, both read paths switched over with cookie write-back in the routes that create a session, and one bounded
refresh-and-retry when PostgREST refuses a cached token. What is left is slices 3–4 — the provider's `jwt_exp` read back,
and the cohort re-run unchanged — and the row can only close on the last of them. No new secret and no new flag: the old code ignores `sn_at`, so a revert is clean.
Reverting the flag is unsetting the variable and redeploying — the function is additive and stays.

Migration history reconciled 2026-11-21: `supabase_migrations.schema_migrations` now holds all 24 repo versions (it
held 20; the four applied outside the CLI — `20261117130000_email_verification_gate`,
`20261117140000_email_bounce_handling`, `20261120120000_unpublish_keeps_entitlement` and
`20261121120000_postgrest_lesson_read` — were recorded only after each one's objects were verified present).
`supabase db push` now finds nothing pending. Keep applying through the CLI (or record the row in the same breath) so
this does not drift again.

**One privacy question from P10-1 slice C (owner).** The review queue shows the applicant's display name to all three
reviewing roles, but the address only to `admin`: `identity.accounts` is readable by `admin` alone, and the queue joins
it with `LEFT JOIN` so a moderator sees the row without an address rather than losing it. The suite does not say which
roles may see an applicant's address (SN-FS-IM-F04 asks only for an "applicant summary"), so this is recorded rather
than widened. Giving moderators and course managers the address needs either a definer projection or a policy change,
and both are the owner's call — D7 in SN-IAP-001's numbering if it is taken up.

**One consent question from P10-1 slice E (owner).** SN-FS-IM-F01 requires consent to the Instructor Agreement
(SN-LEG-003) as part of the application, but SN-API-040's contract has no consent field and
`instructor.applications` has no column or audit attribute for it. Slice E therefore renders a required checkbox and
refuses to submit the form until it is ticked; acceptance is **not persisted**, so it cannot be shown after the fact
or to a reviewer. Recording it needs either a payload field and a migration, or an audit row written by
`submit_application` — both are the owner's call (D8 in SN-IAP-001's numbering if taken up). The remaining P10-1
decisions stay as recorded: D4 (submission rate limit) is still unbuilt and D6 (rejected-profile lifecycle) is still
unstated, while D5's figure is now on the public page because F07 asks for an aggregate learner count —
`instructor.public_profile` returns it and the owner is asked to confirm publishing it is intended.

---

## 6. KNOWN TRAPS AND LIMITS

1. **No browser in the cloud shell.** Visual, keyboard, accessibility and performance checks must be reported as
   not performed unless the user provides a browser session. The full script for that session is in SN-A11Y-001 §6;
   do not re-invent it, and do not mark P8-6 done from static analysis alone.
2. **Lint is `eslint .`, not `next lint`.** `next lint` is deprecated in this Next version; the script calls
   the ESLint CLI directly. `next build` also lints `app/`, `components/` and `lib/` and prints warnings,
   but only errors fail it.
3. **The production dependency gate is strict; the full audit is reported.** `npm audit --omit=dev --audit-level=high`
   must stay at 0 and is the blocking CI gate. `npm audit --audit-level=high` currently exits 1 with 21 high findings,
   all dev-only through the unpatched picomatch advisory `GHSA-fc5q-39xc-vjpf` (no fixed release as of 2026-11-17), so
   that report is non-blocking. Do not “fix” it with `npm audit fix --force`: it downgrades Vitest to 3.1.4 and brings
   back the tinypool/glob chain. Remove the split and restore the single full gate when a patched picomatch ships.
   Vitest must stay on 5, and the `"overrides": { "next": { "postcss": "^8.5.23" } }` entry in `package.json` must
   stay while Next 15 pins the vulnerable PostCSS 8.4.31; upgrading Next properly is a separate major upgrade, not a
   quiet dependency bump.
4. **Contact submissions** are accepted and logged even when no inbox is configured; `modules/support` emails the
   shared inbox through the same provider port as notifications, so delivery needs `RESEND_API_KEY`, `EMAIL_FROM` and
   `SUPPORT_EMAIL`. A provider failure is logged with the `SUP-` reference and never shown to the sender, because the
   message is already accepted by then. **Delivered end to end in production on 2026-11-18** (owner screenshots): a
   submission answered with `SUP-A2E3E729` and arrived at the configured inbox with that reference in the subject and
   the sender as Reply-To, so the destination and the reply path are proven rather than merely configured.
5. **CSP still allows `'unsafe-inline'` scripts** because Next's hydration bootstrap needs it without a nonce
   middleware. A nonce-based policy is a follow-up hardening item.
6. **Preview framing is intentionally open in development** so the editor preview panel works; production denies it.
   Never "fix" this by removing the production denial.
7. **Uncommitted documentation drift:** `SN-DOC-SUITE/09-IMPLEMENTATION-ROADMAP/IMPLEMENTATION-PLAN.md` has a stray
   table row added by someone else. It is deliberately left uncommitted; do not delete it silently.
8. **Legacy roadmap documents remain authoritative for scope** (SN-IMP-001, SN-REL-001). This file tracks
   execution only.
9. **Admin nav beyond R1:** the sidebar currently shows the R1 set (Overview, Users, Courses, Categories, Audit);
   later-release destinations (Instructors, Orders, Withdrawals, Ledger, Settings, Reports) are deferred.
10. **No format check yet.** SN-CICD-001 §2 lists a format check beside lint. Prettier is not installed and the
    tree is not Prettier-formatted; enabling `prettier --check` without a repo-wide reformat would fail. That
    reformat is a separate, recorded follow-up (see P0-4), not a silent omission.
11. **Email bounce/complaint intake:** implemented with a bearer-secret endpoint
    (`POST /api/internal/webhooks/email`, `EMAIL_WEBHOOK_SECRET`) and Resend-shaped event parsing. It suppresses
    after repeated hard bounces (threshold 2) or any complaint and skips suppressed addresses at send time. Its auth
    posture is verified in production (`401`, not `503`, so a secret is loaded), and suppression is verified against
    the hosted database: account `91006482-9e8e-4a7e-914b-649425260977` reached `hard_bounce_count = 2` with
    `suppressed_at 2026-11-19 14:18:32 UTC` and `suppression_reason = hard_bounce` (owner screenshot), which also
    proves both `notify` tables exist there. The provider round trip is verified too: the Resend send log (2026-11-19)
    shows real deliveries and two hard bounces to `test@this-domain-does-not-exist-12345.com`, the sends that raised
    that counter. Not captured: the `notify.email_provider_events` rows themselves and the webhook page's `2xx` — the
    acceptance is inferred from counters that only intake can move. A bounce posted with the bearer token is not that
    proof, and `bounced+runbook@resend.dev` delivers rather than bounces.
    **Resend does not send `Authorization`:** its webhooks carry Svix headers (`svix-id`, `svix-timestamp`,
    `svix-signature`) signed with a `whsec_…` secret. `lib/webhooks/svix.ts` verifies that HMAC (base64 key after
    `whsec_`, `v1` entries, five-minute replay window, `webhook-` prefix accepted) and the route still accepts a bearer
    token for manual tests, so the secret must be the signing secret Resend shows for the webhook rather than an
    arbitrary string, or live deliveries return 401. The route verifies the **raw** body — do not parse and
    re-serialise before checking, because the signature covers the exact bytes. **Wiring and verification:**
    [SN-WHK-001](../07-DEVOPS-AND-DEPLOYMENT/EMAIL-WEBHOOK-RUNBOOK.md) (webhook registration, redeploy, the
    `503`/`401`/`400` checks, a genuine delivery, and the two-hard-bounce suppression test). Note that a bounce to a
    provider test address records an event but suppresses nobody, because no account owns that address. **The two
    tables are in the `notify` schema, which the API does not expose**, so they never appear in the dashboard's Table
    Editor even when they exist — query them from the SQL Editor with the schema qualified, and do not add `notify` to
    the exposed schemas to make them visible (SN-WHK-001 §5.0).
12. **Coverage scope is deliberate.** `vitest.config.ts` counts `modules/<module>/application` and the pure `lib`
    helpers. The domain directories are excluded because they export only types —
    `tests/unit/domain/domain-is-declarative.test.ts` fails if that stops being true. Add a module's domain
    directory to the coverage `include` list (and tests) the moment it gains runtime code. Adapters, routes and
    React components are covered by the database suite and by review, not by this unit suite.
13. **The secret scan reads git history, and a finding means rotation.** `gitleaks git .` scans committed history, so
    deleting the offending commit does not clear the gate. Rotate the credential first, then record the incident
    (SN-RSK-007). A `gitleaks dir` working-tree scan is not the gate: it matches vendored code in `node_modules` and
    build output.
14. **There is no checkout flow.** Payments are R4; `app/`, `components/` and `modules/` contain no cart, checkout or
    payment route. The checkout keyboard pass named in SN-QG-001 §3.5 therefore has no target in R1 and is recorded
    as not applicable in SN-A11Y-001 §3 — do not go looking for the flow, and do not treat its absence as a gap.
15. **Accessibility findings: A11Y-01…15 fixed, A11Y-16 open, captions half of A11Y-08 accepted.** The serious
    findings are closed with measured replacements (§9.1 of SN-A11Y-001), the moderate ones in §9.3, the minor ones in
    §9.4; A11Y-08's captions half is accepted with a reason because the schema has no captions column, and A11Y-16 is
    a 640 px rendered measurement. Do not mark P8-6 done on code alone — §8 requires the §6 run.
16. **Overlay dialogs must go through `DialogLayer`.** A `fixed` overlay rendered inside an ancestor with
    `backdrop-blur`, `filter` or `transform` is sized and positioned against that ancestor, not the viewport — that is
    what made the admin drawer a 64 px strip (RWD-01). Render any new modal or mobile drawer inside
    `components/shells/dialog-layer.tsx`, keep `role="dialog" aria-modal="true"` plus `tabIndex={-1}` on the panel,
    and keep `useDialogFocus` for move/trap/restore. Do not remove the header's blur to "fix" a future recurrence.
17. **Shell breakpoints are load-bearing.** Both consoles use a 64 px rail at `md` and a 260 px panel at `lg`
    (DESIGN-SYSTEM §9, UI-SPEC §8). A page inside a shell that wants a second column must wait for `xl`, because the
    shell has already taken 260 px by `lg` — splitting the lesson page at `lg` squeezed the player from 911 px to
    364 px (RWD-08). The theme's `sm` is 640 px, 160 px later than the design's 480 px band; do not re-base the shared
    token to "fix" a single surface — add an explicit `min-[480px]:` step where the spec needs one, as the catalogue
    does (RWD-12). Overlay menus must also close themselves when the viewport crosses 768 px, or the body scroll lock
    outlives the visible panel (RWD-09).
18. **Contrast is not checked by CI.** The ratios in SN-A11Y-001 §5 are computed by hand from the tokens; nothing in
    the pipeline fails if a token regresses. Re-measure with the one-liner in §5 after touching `tailwind.config.ts`.

---

## 7. HANDOFF CHECKLIST

- [ ] `git status` clean apart from known drift (trap 7)
- [ ] `git log -1` matches the HEAD above (or the state was updated deliberately)
- [ ] Verification commands from §3 re-run and green
- [ ] Current step marked appropriately in the roadmap
- [ ] Log entry written when the step closes, with commit and evidence
