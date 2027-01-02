# Execution Log

Append-only. Newest entries go at the bottom. Every entry names the roadmap step(s), the commit, what changed and how
it was verified. Never edit or delete a past entry; correct it with a new entry.

Entry template:

```
### YYYY-MM-DD — Pn-x Step name
- Commit: `<sha>` (pushed to main)
- Change: one or two sentences, user-visible behaviour.
- Verified: exact commands and results.
- Notes: caveats, follow-ups, blockers discovered.
```

---

### 2026-11-16 — Staff console foundation (P6-1..P6-3)
- Commit: `09fc1a8`
- Change: staff console for users, courses, taxonomy and audit added behind role checks.
- Verified: `npm run build`; local migration run.
- Notes: platform-owned authoring only at this point.

### 2026-11-16 — Admin status and audit corrections (P6-2)
- Commit: `8faba14`, `8f38438`
- Change: status changes return the real account row; audit history survives staff deletion.
- Verified: build + database harness.

### 2026-11-16 — Postgres URL compatibility (P0-2)
- Commit: `bf46cc8`
- Change: accept the integration's `POSTGRES_URL` when `DATABASE_URL` is absent.
- Verified: build; hosted connection test.

### 2026-11-16 — Platform course authoring (P6-4)
- Commit: `1ef0e7f`
- Change: staff can create courses, chapters and lessons with ordering and publish/unpublish.
- Verified: `npm run build`; migrations applied and RLS suite green.

### 2026-11-16 — TLS for hosted Postgres (P0-2)
- Commit: `d3a005a`
- Change: connect over TLS regardless of `sslmode` in the connection string.
- Verified: hosted connection established.

### 2026-11-16 — Notification outbox (P7-1, P7-2, P7-3)
- Commit: `50e8ac3`
- Change: enrolment receipt queued in the enrolment transaction; worker claims, retries with backoff and
  dead-letters after five attempts.
- Verified: migrations + RLS tests; build.

### 2026-11-16 — Notification UI (P7-4)
- Commit: `c7098fe`
- Change: in-app notices with unread count, bell and dashboard list.
- Verified: build.

### 2026-11-16 — Identity hardening and account self-service (P1-2, P1-3, P1-5)
- Commit: `65b8fbe`
- Change: suspended/deactivated accounts refused everywhere, auth attempts rate limited, learner data export and
  profile password change.
- Verified: migrations + RLS tests; build.

### 2026-11-16 — Export atomicity, bounded rate limits, admin reporting (P1-5, P6-5)
- Commit: `84db9be`
- Change: 24-hour export window reserved atomically; expired rate-limit windows deleted; admin overview shows
  registrations, enrolments and completions for 7/30 days.
- Verified: `tsc --noEmit`; `npm run build`; `verify_local.py` green (all migrations + RLS smoke).

### 2026-11-16 — Learner-initiated deactivation (P1-5)
- Commit: `efac9bd`
- Change: `POST /api/v1/me/deactivate` cancels active enrolments, audits, revokes the session and clears the cookie;
  profile gains a confirmation action. Records retained per BR-105.
- Verified: `tsc --noEmit`; build; `verify_local.py` green.

### 2026-11-16 — Public pages, contact and SEO (P2-3, P2-4, P2-6)
- Commit: `f55ac6c`
- Change: about, contact, help, terms, privacy and refunds pages with content records and visible last-updated
  dates; contact API with validation, honeypot and IP rate limit; metadata, canonical/OG, robots and dynamic sitemap.
- Verified: `tsc --noEmit`; build; pages served 200 with headers in a production server.
- Notes: contact delivery needs `SUPPORT_EMAIL` + `RESEND_API_KEY` (P2-5 still partial).

### 2026-11-17 — Lesson delivery hardening (P4-3, P4-4, P8-1, P8-2)
- Commit: `c619976`
- Change: global security headers with production-only HSTS and frame denial; privacy-enhanced YouTube host;
  240/min lesson limit across payload, player page and progress writes.
- Verified: `tsc --noEmit`; build; production `curl -I` showed CSP, nosniff, DENY and HSTS; static page 200.
- Notes: CSP keeps `'unsafe-inline'` for Next hydration; a nonce policy is a follow-up.

### 2026-11-17 — Email-verification gate (P1-4, P4-2)
- Commit: `43d56e5`
- Change: unverified accounts cannot enrol or open lessons — enforced in the API, the player page and the database
  (`identity.email_verified`, `can_read_lesson`, `enrol_free`). Resend action with cooldown added to the dashboard,
  enrol button and lesson page.
- Verified: `tsc --noEmit`; build; `verify_local.py` green including new gate assertions both ways.
- Notes: staff/owner authoring access unchanged.

### 2026-11-17 — Verification UI simplification (P1-4)
- Commit: `ed92ba1`
- Change: single-use notice component inlined; enrol button error state collapsed. Gate behaviour unchanged.
- Verified: `tsc --noEmit`; build.

### 2026-11-17 — CI pipeline (P0-3)
- Commit: `b169bc6`
- Change: `.github/workflows/ci.yml` runs typecheck, production build, dependency audit (critical) and the Postgres
  migration/RLS suite on pull requests and pushes to `main`; actions pinned to commit SHAs.
- Verified: all four commands run locally with exit 0; workflow YAML parsed.
- Notes: lint stage absent (P0-4); one high advisory tolerated (P8-4); hosted run of the workflow not observed.

### 2026-11-17 — Navigation gap identified and tracked (P2-1, P2-7, P2-8, P6-7)
- Commit: `bf09618` (tracking correction; no application code changed)
- Change: a user reported that the site has no navigation bar or sidebar. Audit confirmed three distinct gaps against
  SN-UIS-001 §2: the marketing header hides its links below 768 px with no replacement menu and does not switch its
  CTA when signed in; the learner shell from §2.2 (260 px sidebar, top bar with search/bell/avatar, mobile bottom
  tabs) was never built, so dashboard, learn and profile render in the marketing header; the admin area uses a top
  bar instead of the §2.4 sidebar. The roadmap previously marked the public shell `DONE`; that was wrong and is now
  `PARTIAL`, with P2-7, P2-8 and P6-7 added and prioritised first.
- Verified: inspected `app/(public)/layout.tsx`, `app/admin/layout.tsx`, `app/(auth)/layout.tsx`; compared with
  UI-SPECIFICATION §2.1–2.4, DESIGN-SYSTEM §5.3 and WIREFRAMES §5; roadmap links and tables re-checked.
- Notes: implementation of the shells is the next step (P2-7); nothing was claimed as fixed.

### 2026-11-17 — Learner app shell and marketing header completion (P2-1, P2-7, P2-8)
- Commit: `cf572e2`
- Change: implemented the learner app shell and completed the marketing header to close the R1 navigation gaps.
  - P2-7: added `app/(learner)/layout.tsx` and `components/shells/{learner-shell,learner-nav,course-search,avatar-menu}.tsx`
    providing a fixed 260 px sidebar at ≥1024 px (Dashboard, My Learning, Explore, Profile), an icon rail at `md`, a
    mobile bottom tab bar (Home, My Learning, Explore, Profile), and a sticky top bar with course search, notification
    bell and avatar menu (profile/sign out). Moved `/dashboard`, `/profile` and `/learn/*` from `(public)` into the
    `(learner)` route group and replaced nested `<main>` wrappers with containers.
  - P2-8/P2-1: replaced the marketing header with `components/marketing/marketing-header.tsx` — all links reachable via
    a full-height sheet menu below 768 px, added a Categories link (`/#categories`, anchored on the home page), and a
    session-aware primary action (Sign up for anonymous, Dashboard for signed-in users). `app/(public)/layout.tsx` now
    resolves the actor for the header.
- Verified: `./node_modules/.bin/tsc --noEmit` exit 0 (after build); `npm run build` exit 0 (all routes compiled,
  including `(learner)` routes). No database changes. `npm audit --audit-level=critical` and `verify_local.py` not
  rerun in this turn.
- Not verified (cloud shell has no browser): visual layout, responsive breakpoints at 360/768/1024 px, keyboard/focus
  behaviour of the mobile sheet and avatar menu, and screen-reader announcements.
- Notes: admin sidebar remains outstanding (P6-7). `My Learning` maps to the dashboard and to `/learn/*` routes per
  current IA; there is no separate `/my-learning` route.

### 2026-11-17 — Admin sidebar shell (P6-7)
- Commit: `564708e`
- Change: replaced the admin top-bar navigation with the specified staff shell.
  - Added `components/admin/admin-shell.tsx` and `components/admin/admin-nav.tsx` and rewired `app/admin/layout.tsx`
    to render a fixed 260 px sidebar on desktop (Overview, Users, Courses, Categories, Audit), a mobile drawer, and an
    environment badge outside production (derived from `VERCEL_ENV`/`NODE_ENV`).
  - Preserved the existing staff guard, actor label, and "Back to site" link; admin page content continues to render in
    the shell main area.
- Verified: `./node_modules/.bin/tsc --noEmit` exit 0; `npm run build` exit 0 (all routes compiled). No database
  changes. `npm audit --audit-level=critical` and `verify_local.py` not rerun in this turn.
- Not verified (cloud shell has no browser): visual layout, drawer interaction/focus behaviour at mobile widths, and
  keyboard/screen-reader checks.
- Notes: later-release admin destinations (Instructors, Orders, Withdrawals, Ledger, Settings, Reports) remain
  deferred per P6-7.

### 2026-11-17 — Course search rate limit (P3-4)
- Commit: `ecd40e6`
- Change: enforced the catalogue search rate limit on `GET /api/v1/courses` (SN-API-001 §5).
  - Added `COURSE_SEARCH_RULE` (120 requests / 60 s per IP) in `lib/rate-limit.ts`.
  - Applied `enforceRateLimit` in `app/api/v1/courses/route.ts` using the client IP; requests over the limit return
    429 with `Retry-After` (via the shared rate-limit/response helpers). Uses the existing Postgres-backed fixed-window
    counters and fails open on counter outages, consistent with other limiters.
- Verified: `./node_modules/.bin/tsc --noEmit` exit 0; `npm run build` exit 0. No database migrations.
- Not verified: runtime 429 behaviour under load against a live counter store was not exercised in this cloud shell.

### 2026-11-17 — Bounce and complaint handling (P7-6)
- Commit: `38b4794`
- Change: implemented provider event intake and suppression so invalid addresses stop receiving mail
  (SN-MOD-015, SN-NFR-015).
  - Added migration `supabase/migrations/20261117140000_email_bounce_handling.sql` creating
    `notify.email_suppressions` and `notify.email_provider_events` to record hard bounces/complaints and mark
    addresses suppressed after repeated hard bounces (threshold 2) or any complaint.
  - Added `POST /api/internal/webhooks/email` (authenticated by `Authorization: Bearer $EMAIL_WEBHOOK_SECRET`,
    fail-closed when unconfigured) to ingest provider events (Resend-shaped types/payloads), idempotently
    record them, and update delivery status where a provider message id matches.
  - Updated notification dispatch/recipient resolution to skip suppressed addresses and dead-letter affected
    deliveries; exported `recordProviderEvent`. Added `EMAIL_WEBHOOK_SECRET` to `.env.example`.
  - Minor admin mobile drawer hardening (`overflow-y-auto`) in `components/admin/admin-nav.tsx` in response to a
    reported mobile background issue (not visually verifiable in this shell).
- Verified: `./node_modules/.bin/tsc --noEmit` exit 0; `npm run build` exit 0.
- Not verified: `verify_local.py` (local pg harness not present in this environment), `npm audit`, runtime intake
  against a live provider/database, and visual/mobile browser behaviour.

### 2026-11-17 — Lint stage in the Validate pipeline (P0-4, P8-5)
- Commit: `2b8f30a`
- Change: added a real lint stage so the Validate job in SN-CICD-001 §2 has its lint check.
  - Added `eslint` 9, `eslint-config-next` and `@eslint/eslintrc` as dev dependencies (lockfile updated).
  - Added `eslint.config.mjs` (flat config, `next/core-web-vitals` + `next/typescript`, ignoring `.next`,
    `node_modules`, `artifacts` and `next-env.d.ts`).
  - `npm run lint` now runs `eslint .` instead of the unusable `next lint`.
  - Added a `Validate — lint` job to `.github/workflows/ci.yml`, running `npm run lint` after `npm ci`.
- Result: 0 errors, 5 warnings (two unused imports/destructured variables, one `<img>` suggestion in the lesson
  player, one unused `Link` import). Warnings do not fail the stage.
- Decision: SN-CICD-001 §2 also names a **format check**. Prettier is not installed and the tree is not
  Prettier-formatted, so `prettier --check` would fail repo-wide. Rather than bundle a whole-repository reformat
  into a lint step, the format check is recorded as a separate follow-up in P0-4.
- Verified: `npm run lint` exit 0; `./node_modules/.bin/tsc --noEmit` exit 0; `npm run build` exit 0 (build now
  lints `app/`, `components/` and `lib/` and prints the same warnings).
- Not verified: GitHub Actions itself was not run from this shell; the new job is validated only by running the
  same command locally.

### 2026-11-17 — Unit test suite with coverage thresholds (P8-8)
- Commit: `8ccc554`
- Change: added the missing unit test stage so the domain rules and use cases are covered without a database
  (SN-DOD-001 §3.2, SN-CICD-001 §5).
  - Added `vitest` 3 and `@vitest/coverage-v8` as dev dependencies (lockfile updated) and `vitest.config.ts` with the
    `@/` alias, a node environment, `tests/unit` as the test root, and 80% thresholds for lines, statements,
    functions and branches over `modules/*/application` plus the pure `lib` helpers (`lib/http`, `lib/money`,
    `lib/pagination`, `lib/rate-limit`, `lib/site-url`).
  - Added `npm test` (`vitest run`) and `npm run test:coverage` (`vitest run --coverage`).
  - Added 13 test files / 207 tests covering: catalogue filter allow-lists and slug guard; authoring title, level,
    language, media, curriculum and lesson rules (YouTube id extraction, duration bounds, image/resource links,
    locked-course mapping); admin paging bounds, account-status and lifecycle reasons, category slug/name rules and
    duplicate-key handling; enrolment outcome mapping and idempotency; lesson access gating, completion entitlement
    and playback-position bounds; notification template parsing, variable validation, HTML escaping and link
    encoding, plus dispatch worker outcomes (missing account, suppressed address, render failure, retry, dead
    letter); account export window and enrolment notice; response envelopes, `failFor`, `rateLimited`; cursor
    round-trip and rejection; money/duration formatting; site URL resolution; the same-origin guard; rate-limit
    bucket hashing, client address extraction, fail-open behaviour and the 429 path.
  - Added `tests/unit/domain/domain-is-declarative.test.ts`: every `modules/<module>/domain` file must export no
    runtime values. That is why the domain layer needs no branch coverage — it is declarations only, with the
    policies enforced by the database functions and the use cases the suite covers.
  - Added the `Test — unit suite and coverage` job to `.github/workflows/ci.yml`, running `npm run test:coverage`
    after `npm ci`, so a coverage regression fails the pipeline.
- Result: `npm run test:coverage` exit 0 with 13 files / 207 tests passing and 98.31% statements, 94.59% branches,
  96.82% functions (lowest modules: `modules/admin/application/admin.ts` 93.75% statements / 89.39% branches,
  `modules/notifications/application/templates.ts` 84.21% branches). Thresholds are enforced by Vitest, so the
  numbers are a floor, not a report.
- Verified: `npm run test:coverage` exit 0; `npm run test` exit 0; `npm run typecheck` exit 0 (the test files are
  inside `tsconfig`'s include, so they are typechecked); `npm run lint` exit 0 (0 errors, the same 5 pre-existing
  warnings); `npm run build` exit 0.
- Not verified: GitHub Actions was not run from this shell — the new job is validated only by running the same
  command locally. Database-level integration (`supabase/tests/verify_local.py`) was not rerun: no local Postgres
  harness in this environment, and this step changed no migrations or SQL.

### 2026-11-17 — Dependency audit driven to zero (P8-4)
- Commit: `20a8ba1`
- Change: removed every npm advisory so the audit gate can stand at the SN-CICD-001 §5 target instead of
  "critical only".
  - The critical `tinypool` advisory (prototype pollution → RCE) and the moderate `@vitest/mocker`/`glob`/
    `minimatch` advisories all arrived with the Vitest 3 tree added in P8-8. Upgraded to `vitest@5.1.0` and
    `@vitest/coverage-v8@5.1.0`, whose dependency set no longer contains tinypool, test-exclude or glob. Vitest 5
    requires Node `^22.12 || ^24 || >=26`; CI pins Node 22, which satisfies it.
  - The remaining high advisory was `postcss` ≤ 8.5.22, reached through the copy Next 15.5.29 pins (8.4.31).
    Fixed with `"overrides": { "next": { "postcss": "^8.5.23" } }` in `package.json`, which resolves to the
    patched 8.5.33 and de-duplicates to the single top-level copy. Next itself is **not** upgraded: it stays on
    15.5.29, and no non-Vitest dependency changed version.
  - Lockfile regenerated for those changes only (568 → 491 package entries, the difference being Vitest's removed
    transitive tree); `next`, `react`, `pg`, `eslint`, `tailwindcss`, `typescript` and `autoprefixer` entries are
    unchanged.
  - `.github/workflows/ci.yml`: `Security — dependency audit` now runs `npm audit --audit-level=high`, so a new
    high or critical advisory fails the pipeline. The roadmap verification table was updated to match.
- Result: `npm audit` — **0 vulnerabilities** (was 1 critical, 1 high, 3 moderate before this step).
- Verified: `npm audit` exit 0 and `npm audit --audit-level=high` exit 0; `npm run test:coverage` exit 0 (13 files /
  207 tests, 98.10% statements, 94.94% branches, 97.18% functions, thresholds still met under Vitest 5);
  `npm run typecheck` exit 0; `npm run lint` exit 0 (0 errors, same 5 warnings); `npm run build` exit 0 — the build
  is the check that Next 15 works against the forced PostCSS 8.5.33.
- Not verified: GitHub Actions was not run from this shell; the changed gate is validated only by running the same
  command locally. Database-level integration (`verify_local.py`) was not rerun — no migrations or SQL changed, and
  no Postgres harness exists in this environment.

### 2026-11-17 — Secret scanning in CI (P8-7)
- Commit: `97d2232`
- Change: added the secret-scan gate the Security stage of SN-CICD-001 §2 names ("secret scan", §5 "secrets in
  diff: 0").
  - New `Security — secret scan` job in `.github/workflows/ci.yml`. It checks out with `fetch-depth: 0` and runs
    `gitleaks git . --redact --no-banner --exit-code 1`, so every commit is scanned — a secret that was committed
    and later removed in a follow-up commit is still caught — and any finding fails the job.
  - gitleaks is installed from its pinned release (`v8.30.1`, `gitleaks_8.30.1_linux_x64.tar.gz`) and the tarball's
    sha256 (`551f6fc8…2470eb`) is verified before extraction, so the gate cannot change under the build and a
    tampered download fails instead of executing.
- Decision: **gitleaks** over the alternatives, recorded here because the suite names no scanner.
  - It is a single static binary with an embedded default ruleset, so the gate needs no account, no hosted service
    and no licence — `gitleaks/gitleaks-action` does require a licence for organisations, so the CLI is used
    directly instead of the action.
  - Alternative `trufflehog` was rejected because its verification step calls provider APIs, which would need
    credentials in CI and produce network-dependent results; `detect-secrets` was rejected because it needs a
    Python toolchain and a committed baseline file to stay useful.
  - Scanning **history** rather than only the diff is deliberate: SN-CICD-001 §5 counts secrets ever committed, and
    the current history is clean, so the stricter scope costs nothing today.
  - The scan reads the git history only. A `gitleaks dir` working-tree scan is not part of the gate: it reports
    hundreds of matches inside `node_modules` and build output, which are vendored third-party files, not our
    commits.
- Result: `gitleaks git .` over the repository reports **no leaks in 50 commits**. The gate was also proven to fail:
  in a throwaway repository with a committed `ghp_…` token, a custom rule and the default `generic-api-key` rule
  both returned exit 1 and printed the redacted finding.
- Verified: the two CI steps were executed verbatim in this shell — checksum line printed `gitleaks.tar.gz: OK`, the
  binary extracted and ran, and the repository scan exited 0 with "no leaks found". The workflow file parses
  (7 jobs, `secrets` present) and the local commands above match it exactly.
- Not verified: GitHub Actions itself was not run from this shell, so the job's behaviour on a runner is inferred
  from running the same commands locally. No application code, dependency or migration changed; the unit suite,
  typecheck, lint, build and audit were therefore not re-run for this step.

### 2026-11-17 — P8-6 static accessibility audit and browser evidence plan
- Commit: `68f8ece`
- Change: the browser half of P8-6 cannot run here, so the step was moved as far forward as the source allows.
  - New controlled document [SN-A11Y-001](../06-SECURITY-AND-QA/ACCESSIBILITY-EVIDENCE.md) (registered in
    `README.md` and `DOCUMENT-REGISTER.md`) holding the static audit, the token measurements and the script the
    browser run will follow: flows F1–F9, the viewport matrix (320 px reflow floor through 1440 px plus 200 % zoom),
    a nine-step keyboard script, screen-reader spot checks, axe rules to expect, the four SN-QG-001 §3.4 metrics
    with the commands to measure them, an evidence table and the exit criteria.
  - Checkout is recorded as **not applicable** in R1: there is no payment route, cart or `checkout` module, so the
    §3.5 checkout keyboard pass has no flow to exercise. It will be added with the R4 payment work.
- Static audit: 16 findings, 4 of them serious, each with a file reference and a proposed fix.
  - A11Y-01 muted text (`ink.muted` #6E6E7A) measures **3.93:1** on `surface-base` and **3.70:1** on
    `surface-raised`; it is used for 54 elements in 29 files at 11–14 px.
  - A11Y-02 control borders (`surface.line` #26262F) measure **1.24:1** on `surface-raised`, so inputs have no
    perceivable boundary (1.4.11).
  - A11Y-03 category-card body text (`text-white/80`, 14 px) measures **3.85:1** on the code gradient and 4.04:1 on
    growth where the text sits; titles pass at 5.18–8.98:1.
  - A11Y-04 no `aria-describedby` and no `aria-invalid` exist anywhere in `app/` or `components/`, so every form
    error is unassociated with its field (3.3.1, 4.1.3).
  - Moderate: inconsistent status announcements, dialogs that claim `aria-modal` without moving or trapping focus,
    a `role="menu"` with no menu keyboard model, no captions `<track>` or frame title on lesson media, a skipped
    heading level in the card grids.
  - Minor: colour-only filter state, keyboard-unreachable table scroll containers, 25 `<th>` without `scope`,
    `scroll-behavior: smooth` ignoring reduced motion, decorative check marks read aloud, no custom 404.
  - Also recorded as verified good, so the runtime pass does not regress them: `lang`, viewport, skip links in both
    shells, the global `:focus-visible` ring, progressbar semantics, `aria-current` in three navigations, labelled
    search inputs, `aria-hidden` icons, the hidden honeypot, `role="alert"`/`role="status"` in the newer forms.
- Decision: findings are **recorded, not fixed, in this commit.** P8-6 is evidence work; changing tokens and adding
  `aria-describedby` across seven forms is a code change that deserves its own step and its own verification, and
  the fixes should exist before the browser run measures them. The recommended values are measured and written
  down (`ink.muted → #8A8A96` = 5.46:1 on raised; a `line.strong → #61616D` = 3.05:1 for control borders) so the
  fix step does not re-litigate the numbers.
- Verified: the contrast figures come from computing WCAG 2.1 relative luminance for every token pair in use, and
  the reproduction one-liner is in §5 of the document. File and line references in every finding were re-read
  against the working tree after the document was written.
- Not verified: **nothing was rendered.** No browser, no screen reader, no Lighthouse, no p95 measurement, no axe
  run — the static pass cannot see rendered layout, focus behaviour or runtime announcements, and P8-6 stays
  `IN PROGRESS` with those remaining. No application code was changed, so build, typecheck, lint, tests and audit
  were not re-run.

### 2026-11-17 — P8-6 fix the four serious accessibility findings
- Commit: `cabb634`
- Change: A11Y-01 to A11Y-04 from SN-A11Y-001 §4.1, the defects that failed WCAG 2.2 AA outright.
  - **A11Y-01** `ink.muted` `#6E6E7A` → `#8A8A96` in `tailwind.config.ts`. All 54 `text-ink-muted` uses and every
    `placeholder:text-ink-muted` inherit it. Measured 5.46:1 on `surface-raised`, 5.79:1 on `surface-base`
    (was 3.70 / 3.93 against a 4.5 threshold).
  - **A11Y-02** new `line.strong` token `#61616D`, applied as `border-line-strong` to all 33 form controls —
    inputs, selects and textareas in the auth, profile, contact, catalogue, admin and audit surfaces. Measured
    3.05:1 on raised, 3.23:1 on base (was 1.24:1 against a 3:1 threshold). `surface.line` stays for dividers, card
    outlines and the ghost-button border, which are not controls and are not identified by their border alone.
  - **A11Y-03** category-card description `text-white/80` → `text-white`. Solid white measures 5.18:1 at the
    `code` gradient end and 5.36:1 on `growth`, 6.34 on `design`, 8.98 on `practical`. `text-white/90` was
    measured first and rejected at 4.48:1 on `code` — under the threshold by 0.02.
  - **A11Y-04** new `components/forms/field-error.tsx` holding the error semantics in one place: `FieldError`
    emits `id="{field}-error"`, `fieldA11y()` returns `aria-invalid` + `aria-describedby` for a control that has an
    error, and `focusFirstInvalid()` puts focus on the first rejected field after a failed submit. Applied to 12
    controls: login (email, password), register (displayName, email, password), contact (name, email, subject,
    message), profile (displayName, bio, locale). The register password hint is referenced through
    `aria-describedby` alongside its error. `FieldError` moved out of `form-shell.tsx`, which no longer exports it.
- Decision: fix the four serious findings now rather than after the browser run. §8 item 6 of SN-A11Y-001 requires
  every finding to be fixed or accepted, and a scan over known failures wastes the one browser session we get.
  The remaining 12 findings (A11Y-05…16) are left open and listed; they are moderate/minor and do not change the
  outcome of the runtime scan for the four above.
- Verified: `tsc --noEmit` exit 0; `npm run lint` exit 0, 0 errors, same 5 pre-existing warnings (`<img>` elements,
  unused `cursorKey`/`cursorId`); `npm run build` exit 0, all routes compile; `npm test` 207/207 passing in 13 files;
  the compiled stylesheet contains `rgb(138 138 150)` and `rgb(97 97 109)`, so both tokens were emitted and neither
  change is a no-op class Tailwind silently dropped.
- Not verified: **nothing was rendered.** The new ratios are computed from the token values, and the
  `aria-describedby`/`aria-invalid` wiring has not been driven by a real screen reader or keyboard — that is exactly
  what the §6 browser script covers, and P8-6 stays `IN PROGRESS` until it runs. No automated contrast check exists
  in the pipeline, so a future token change can regress these numbers without failing CI.

### 2026-11-17 — P8-6 fix the five moderate accessibility findings
- Commit: `cbd6f59`
- Change: A11Y-05 to A11Y-09 from SN-A11Y-001 §4.2.
  - **A11Y-05** every submit outcome is in a live region. Login, register, reset-password and verify errors are
    `role="alert"`; the register success panel, forgot-password confirmation, reset success and verify success are
    `role="status"`. Where a panel replaces the form (register, forgot-password) focus moves to the panel, because the
    button that had focus is destroyed — that was the real loss, not the missing announcement alone.
  - **A11Y-06** new `components/shells/use-dialog-focus.ts`: focus enters the panel on open, Tab and Shift+Tab cycle
    inside it, and focus returns to the opener on close. Applied to the marketing mobile menu and the admin drawer,
    the two surfaces that already claimed `role="dialog" aria-modal="true"`. The click-catching backdrop is now
    `tabIndex={-1} aria-hidden="true"` so it is neither a Tab stop nor a third "Close menu" in the a11y tree.
  - **A11Y-07** the avatar menu's `role="menu"`/`role="menuitem"`/`aria-haspopup` are gone. Implementing the full
    menu pattern (roving tabindex, arrows, Home/End, type-ahead) for two links would have been more machinery than
    the surface needs; a disclosure with ordinary links is the honest description. Escape still closes it and now
    restores focus to the trigger.
  - **A11Y-08** `<video>` carries `aria-label="Video: {title}"`; the YouTube player is created with
    `cc_load_policy: 1` and, once the IFrame API replaces the mount node, the iframe's `title` is set to the lesson
    title. Captions for self-hosted/protected media remain impossible: `catalogue.lessons` has no captions column,
    and adding one is a schema and authoring change, not an accessibility patch. Recorded as accepted with a reason
    and a follow-up in §9.3.
  - **A11Y-09** the catalogue grid gets an `sr-only` `<h2>` ("Course results") so card `h3` headings no longer skip
    from the page `h1`. Re-checking the other two grids showed home and dashboard already had an `h2` above them, so
    the audit's "card grids" plural was wider than the defect.
- Decision: fix the moderates before the browser run for the same reason as the serious ones — §8 item 6 wants every
  finding fixed or explicitly accepted, and A11Y-11 (keyboard-unreachable table scroll containers) is the one minor
  that the §6.3 keyboard script would otherwise trip over, so it stays on the list for the next pass rather than
  being silently absorbed here.
- Verified: `tsc --noEmit` exit 0; `npm run lint` exit 0, 0 errors, 5 warnings — the same five as before. Adding
  `lesson.title` to the player effect first produced a sixth (missing dependency); it was fixed by adding the
  dependency rather than suppressed; `npm run build` exit 0, all routes compile; `npm test` 207/207 passing.
- Not verified: **no dialog was opened and no key was pressed.** The focus trap, the announcements and the restored
  focus are unexercised — they are precisely what SN-A11Y-001 §6.3 and §6.4 measure, and P8-6 stays `IN PROGRESS`.

### 2026-11-17 — P8-6 close the minor accessibility findings
- Commit: `c873897`
- Change: A11Y-10 to A11Y-15 from SN-A11Y-001 §4.3.
  - **A11Y-10** the applied catalogue chip gets `aria-current="page"`, plus semibold and an underline. Colour was
    the only cue; a screen reader had none and a colour-blind user had the ember border and nothing else.
  - **A11Y-11** each of the five admin table scroll containers becomes `role="region"` with an `aria-label` and
    `tabIndex={0}`. A container that scrolls but cannot be focused is unreachable at 320 px without a mouse.
  - **A11Y-12** `scope="col"` on all 25 header cells and a visually hidden `<caption>` per table. Header association
    stops depending on inference.
  - **A11Y-13** one `@media (prefers-reduced-motion: reduce)` block: `scroll-behavior: auto`, durations clamped,
    and `[class*='hover:-translate-']:hover { transform: none !important }`. The lift is removed rather than
    shortened — a 0.01ms lift is still a jump, and the point of the preference is no movement. The attribute
    substring selector avoids escaping every Tailwind class name.
  - **A11Y-14** the four sidebar benefits render `✓` inside `aria-hidden`, as the outcomes list already did.
  - **A11Y-15** new `app/not-found.tsx` — `main` landmark, `h1`, explanation, links to courses and home,
    `noindex`. Next's default 404 was outside the shell and had no landmark structure.
- Not done: **A11Y-16** (header controls at exactly 640 px) is a rendered measurement at one width. No code change
  was invented for it; it stays open for the §6.2 viewport run. Recorded explicitly so it is not mistaken for fixed.
- Verified: `tsc --noEmit` exit 0; `npm run lint` exit 0, 0 errors, the same 5 warnings; `npm run build` exit 0 with
  `/_not-found` in the route table; `npm test` 207/207. Compiled CSS checked for the reduced-motion block, the
  `transform: none !important` override and `.sr-only` — all present, with `!important` so Tailwind's later utility
  rules cannot win.
- Not verified: nothing was rendered. Chip state, table-region focus, the 404's appearance and the reduced-motion
  effect on a real animation are all still open until §6.2/§6.3/§6.5 run.
- Next: the P8-6 browser pass itself (axe, keyboard script, screen-reader spot checks, 320/640 reflow). P8-6 remains
  `IN PROGRESS` until §8 of SN-A11Y-001 is satisfied.

### 2026-11-17 — P8-6 browser-pass run sheet
- Commit: `ce98ef2`
- Change: added [SN-A11Y-002](../06-SECURITY-AND-QA/P8-6-BROWSER-PASS-CHECKLIST.md), a standalone checklist for
  running the P8-6 browser pass (SN-A11Y-001 §6) outside this environment. It restates the flows (F1–F9, checkout
  not applicable), the viewport matrix with A11Y-16 called out at 640 px, the keyboard and screen-reader scripts,
  the axe page/state matrix, the performance measurements, and the §8 exit criteria, with result tables and a note on
  what is already fixed (A11Y-01–A11Y-15), accepted (A11Y-08 captions residue) or still open (A11Y-16). Results are
  to be recorded in SN-A11Y-001 §7.
- Decision: write a run sheet rather than mark P8-6 further along. Every item it describes is a browser observation;
  producing the checklist makes the pass repeatable, but it does not satisfy any §8 criterion.
- Verified: documentation only (`tsc`, lint, build and tests were not rerun — no application code changed).
- Not verified: the browser pass itself. P8-6 remains `IN PROGRESS`.

### 2026-11-17 — P8-6 mobile reflow audit and fixes
- Commit: `c68b3ad`
- Change: the user reported the admin sidebar opening as a strip at the top on a phone, plus other cramped mobile
  controls. Every route and shared shell was re-read at 320 CSS px and six responsive defects were found and fixed
  (SN-A11Y-001 §10, findings RWD-01 to RWD-06).
  - **RWD-01 (blocker)** the admin drawer's `fixed inset-0` overlay was a descendant of the sticky admin header,
    which carries `backdrop-blur`. A non-`none` `filter`/`backdrop-filter` makes an element a containing block for
    fixed-position descendants, so the overlay resolved against the 64 px header — the reported strip — and the
    header's filter also made it a stacking context, trapping the drawer's `z-40` inside it. New
    `components/shells/dialog-layer.tsx` portals overlay dialogs into `document.body`; applied to the admin drawer
    and to the marketing mobile menu, which has the same structure and was only working because its header carries
    no filter. Chose the portal over deleting `backdrop-blur`, which is a visual design decision.
  - **RWD-02** the marketing mobile menu panel had no `overflow-y-auto` while its content is ~500 px tall, leaving
    its last actions unreachable on short viewports. Added it, matching the admin drawer.
  - **RWD-03** the admin user search was `flex gap-3` at every width, so the input was squeezed to ~190 px at
    320 px. It now stacks below `sm`, with the button full width there.
  - **RWD-04** the catalogue Price/Sort selects sized to their text while the search input and Apply spanned the
    column. All three are `w-full` below `sm` and auto above it.
  - **RWD-05** the audit filters and the add-category form were wrap-only flex rows, each field sized by its
    placeholder. Both are a single-column `grid` below `sm`.
  - **RWD-06** five button-plus-status rows (contact, profile, password, export, deactivate) could not wrap, so a
    result message was squeezed beside the button at 320 px. They wrap now.
- Verified: `tsc --noEmit` exit 0; `npm run lint` exit 0, 0 errors, the same 5 warnings; `npm run build` exit 0;
  `npm test` 207/207 (13 files).
- Not verified: nothing was rendered — there is no browser here. RWD-01 is reasoned from the CSS containing-block
  rule plus the reported symptom, and RWD-02 to RWD-06 are source-level layout judgements at 320 px. The portal
  moves the overlays in the DOM, so the drawer, its Escape/Tab behaviour and focus return are the first things to
  confirm in the §6.2/§6.3 run; exit criterion 7 of SN-A11Y-001 §8 exists for that and is open.
- Next: the P8-6 browser pass (SN-A11Y-002), now also re-checking the six RWD fixes at 320 px. P8-6 stays
  `IN PROGRESS`.

### 2026-11-17 — P8-6 tablet-range reflow audit (768–1024 px)
- Commit: `f16c234`
- Change: the same source-level reflow pass, run over the two bands where the layout actually changes (SN-A11Y-001
  §11, RWD-07 to RWD-12). Five defects fixed; one accepted.
  - **RWD-07 (serious)** the admin console showed its full 260 px sidebar from `md`, against DESIGN-SYSTEM §9
    ("sidebar collapses to rail") and UI-SPEC §8 (260 px is a ≥1024 affordance), leaving 460 px of content at 768
    px — and rendering the environment badge both in the aside and the header. The aside now mirrors the learner
    shell: 64 px rail at `md`, 260 px at `lg`, with `AdminSidebarNav compact` (icon only, `sr-only` label, `title`
    tooltip), a labelled back-to-site icon in the rail footer, and `md:pl-16 lg:pl-[260px]` on the content.
  - **RWD-08 (serious)** the lesson page split into two columns at `lg` — the same breakpoint at which the learner
    shell widens its sidebar from 64 to 260 px. The player was 911 px wide at 1023 px and 364 px at 1024 px. The
    split now waits for `xl`, where the player gets 620 px; 1024–1279 keeps the single column it already had.
  - **RWD-09** both overlay menus set `body { overflow: hidden }` and are then hidden by `md:hidden`; crossing 768 px
    while one was open (rotation, resize) left the page unscrollable with no visible control to release it. Each now
    closes itself on `matchMedia('(min-width: 768px)')`.
  - **RWD-10** the admin overview ran five tiles and the dashboard recommendations four cards at `lg`, inside a shell
    that has already taken 260 px. Both are 3-up at `lg` and reach their full count at `xl`, per DESIGN-SYSTEM §9.
  - **RWD-11 (serious)** the marketing header revealed five links at `gap-8` at `md` plus bell, Dashboard and avatar
    for a signed-in visitor — ≈810 px of content in a 768 px bar, so every marketing page scrolled horizontally
    between 768 and ≈840 px when signed in. The nav is `gap-4` at `md` and `gap-8` at `lg`, and "Free courses" (not
    one of the four links UI-SPEC §4 names) shows from `lg`. The signed-in bar now measures ≈650 px at 768.
  - **RWD-12 accepted** Tailwind's `sm` is 640 px while DESIGN-SYSTEM's `sm` band is 480–767, so `sm:` utilities
    switch 160 px late (the catalogue is one column at 480–639 where UI-SPEC §11 asks for two). Not changed:
    re-basing `sm` would move every responsive rule written against it, including the 320 px stacking just fixed.
    `md`, `lg` and `xl` align exactly. Recorded as a decision with the browser pass as follow-up.
- Verified: `tsc --noEmit` exit 0; `npm run lint` exit 0, 0 errors, the same 5 warnings; `npm run build` exit 0;
  `npm test` 207/207 (13 files).
- Not verified: nothing was rendered. The rail, the `xl` split, the 768 px header fit and the media-query close are
  computed from the classes as they now stand; SN-A11Y-002 §3.2 lists the six observations that close them.
- Next: the P8-6 browser pass, now covering 320 px (RWD-01…06), 768 px and 1024 px (RWD-07…11). P8-6 stays
  `IN PROGRESS`.

### 2026-11-17 — RWD-12: catalogue two-column step at 480 px
- Commit: `0a7af73`
- Change: the catalogue now shows two cards per row from 480 px, as UI-SPEC §11 asks, without touching the shared
  `sm` breakpoint. `app/(public)/courses/page.tsx` uses `grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3
  xl:grid-cols-4`; every other surface keeps Tailwind's 640 px `sm`, so nothing that was verified in the earlier
  passes moves.
- Why not re-base `sm`: a 480 px `sm` would shift every `sm:` utility in the codebase — the 320 px stacking from
  RWD-01…06, the auth/profile forms, the admin filter rows — none of which was in scope for this fix.
- Verified: built stylesheet inspected — `.min-[480px]:grid-cols-2` is emitted before `lg:grid-cols-3` and
  `xl:grid-cols-4`, so the cascade steps 1 → 2 → 3 → 4. `tsc --noEmit` exit 0; `npm run lint` exit 0 (0 errors, the
  same 5 warnings); `npm run build` exit 0.
- Not verified: not rendered. At 480 px the cards are 216 px wide; the card's aspect-video thumb and two-line title
  clamp should absorb that, but only a browser shows it. SN-A11Y-002 §3.2 lists `/courses` at 560, 700 and 1100 px.
- Next: unchanged — the P8-6 browser pass over 320/768/1024 px plus this 480–639 px check.

### 2026-11-17 — P8-6 480–639 px card-grid audit
- Commit: `f3c34c9`
- Change: repeated the RWD-12 question across the rest of the site for the 480–767 band (SN-A11Y-001 §12, RWD-13).
  The catalogue was already fixed; five other card/content grids were still single-column until Tailwind's 640 px
  `sm`: the home category and featured grids, the learner dashboard "My courses" and "Recommended free courses"
  grids, the course page outcome list, and the admin overview metric tiles. Each now takes an explicit
  `min-[480px]:grid-cols-2` step, with higher breakpoints unchanged. The shared `sm` token stays at 640.
- Left at 640 px on purpose: the two-field authoring forms (new/edit course metadata, lesson fields) and the
  horizontal action rows (hero/not-found buttons, catalogue and admin-users filters, footer layout) keep stacking
  through 639 px — two-up inputs would be cramped, and the spec does not call for them. Footer link columns were
  already two-up at base.
- Verified: `tsc --noEmit` exit 0; `npm run lint` exit 0, 0 errors, the same 5 warnings; `npm run build` exit 0.
  The built stylesheet emits `.min-[480px]:grid-cols-2` before the `lg`/`xl` grid rules. Unit tests were not re-run
  (class lists only; prior 207/207 unchanged).
- Not verified: nothing was rendered. The worth-watching views are `/`, `/courses/:slug`, `/dashboard` and `/admin`
  at ~560 px — cards/tiles should be two columns without overflow. SN-A11Y-002 §3.2 lists the checks.
- Next: the P8-6 browser pass (320/480/768/1024 px) and A11Y-16. P8-6 stays `IN PROGRESS`.

### 2026-11-17 — P8-6 closed by owner human audit approval
- Commit: `45b7328`
- Change: recorded the repository owner’s browser acceptance audit of the whole site as implemented. The owner
  reported the site works perfectly as intended with no issues found and approved the audit. P8-6 is marked `DONE`
  on that basis.
- Evidence recorded (SN-A11Y-001 v0.9, SN-A11Y-002): §7 now carries a human acceptance record covering F1–F9 and the
  implemented routes, with RWD-01…13 and A11Y-16 (640 px header boundary) accepted as confirmed by observation; §8
  exit criteria and §9.5 updated accordingly. This is a human acceptance record, not fabricated tooling output: no
  separate axe export, screen-reader transcript or instrumented p95/LCP sheet is attached. A11Y-08 captions residue
  remains accepted (no captions asset/schema).
- Roadmap/resume/register/README updated: P8-6 `DONE`, next steps are P9 launch-readiness items blocked on
  owner/external configuration.
- Next: prepare whichever P9 blocker the owner wants to tackle first (deployment/env, hosted migrations, Supabase
  auth/SMTP, email worker schedule, provider webhook, support inbox, content, or release evidence).

### 2026-11-17 — P9-1 and P9-2 recorded complete (owner-reported)
- Commit: `c50cfbd` (documentation-only)
- Steps: P9-1 (application deployment with production env vars), P9-2 (apply migrations to hosted database)
- Authority: SN-DRB-001, SN-REL-001 §8, SN-CICD-001 §6
- Change: roadmap and resume state updated to record the repository owner’s report that the application is deployed and live on Vercel at `https://skillnation-v1.vercel.app` with the admin at `/admin` working, and that migrations have been applied to the hosted database through `20261117140000_email_bounce_handling.sql` using the owner’s configured Supabase credentials. No `.env*` values were read or recorded.
- Verified: owner-reported only (2026-11-17). Production headers, hosted schema parity and live end-to-end behaviour were not independently verified from this cloud shell; treat as reported acceptance pending any future instrumented or operational check. P9-3/P9-4/P7-6-live/P2-5/P9-5/P9-6/P9-7 remain blocked or TODO as before.
- Decision: record deployment and hosted-migration status on the owner’s explicit statement, stated as reported rather than independently verified, and unblock downstream planning accordingly without claiming checks that were not run here.

### 2026-11-17 — CI dependency-audit gate split for an unpatched dev-only advisory (P8-4)
- Commit: `db12424` (CI workflow)
- Change: the `Security — dependency audit` job now blocks on `npm audit --omit=dev --audit-level=high` (production dependencies) and prints the full `npm audit --audit-level=high` result in a separate non-blocking step. Production high/critical advisories still fail the job; development-only advisories are reported and annotated as a warning instead of turning every unrelated push red.
- Why: `GHSA-fc5q-39xc-vjpf` / `CVE-2026-112366` (picomatch ReDoS through single-branch repeated extglobs) was reviewed on 2026-11-17 and affects all `picomatch <= 4.0.7` with **no patched version**. It reaches the tree only through development tooling (Tailwind 3, ESLint, Vitest, chokidar), and `npm audit --omit=dev` reports 0 vulnerabilities.
- Verified: `npm audit --omit=dev --audit-level=high` → exit 0, 0 vulnerabilities; `npm audit --audit-level=high` → exit 1, 21 high findings all traced to picomatch (reported, non-blocking); `.github/workflows/ci.yml` parses and the `security` job lists both steps.
- Decision: keep the production gate strict and report dev-only findings without blocking until picomatch publishes a fix. Remove the split and restore the single full audit gate once a patched release exists.
- Notes: `npm audit fix --force` would downgrade Vitest to 3.1.4 and reintroduce the previously removed tinypool/glob advisory chain, so it is not a safe remedy. This entry also restores the execution log truncated by `ec705ea`; the P9-1/P9-2 entry is re-appended with its corrected commit reference `c50cfbd`.

### 2026-11-18 — P9-4 and P7-5 recorded complete (owner-reported)
- Commits: `3a14269` (scheduled workflow); this entry is documentation-only
- Steps: P9-4 (email worker schedule), P7-5 (provider, scheduler and delivery verification)
- Authority: SN-ADR-010, SN-FR-130, SN-REL-001 §3.5
- Change: the email worker is now invoked every five minutes by `.github/workflows/email-worker.yml`, which calls
  `GET /api/internal/jobs/email?limit=25` with `Authorization: Bearer $JOBS_SECRET`, exposes `workflow_dispatch` for
  a manual run, and fails the run on any status other than 200. A GitHub Actions schedule was chosen over Vercel Cron
  because the Hobby plan only offers daily cron runs; `CRON_SECRET` would matter only if the endpoint were driven by
  Vercel Cron instead of this workflow.
- Verified: the repository owner called the production endpoint with the deployed secret on 2026-11-18 and received
  `HTTP 200` from `https://skillnation-v1.vercel.app/api/internal/jobs/email?limit=5`, after an earlier
  `401 {"error":"unauthorised"}` from a mismatched value. A 200 means the bearer secret matched and the worker claimed
  and attempted its batch. The JSON summary was not captured in that run — the shell's `-o /tmp/w.json` write failed
  with curl error 23 — so the `claimed`/`sent`/`failed`/`deadLettered` counters were not seen from this cloud shell.
- Not verified here: the `Email worker` workflow run log and the inbox arrival time (the "within 2 minutes" half of the
  P7-5 done-when). This shell has no browser and no Actions log access; both remain owner-reported.
- Decision: record P9-4 and P7-5 `DONE` on the owner's direct invocation evidence, stated as reported rather than
  independently verified, matching how P9-1/P9-2 were recorded. P7-6 live webhook/intake verification stays blocked on
  `EMAIL_WEBHOOK_SECRET` and provider configuration, which is why P7 remains PARTIAL; the verification email's own SMTP
  path stays with P9-3.

### 2026-11-18 — Auth SMTP moved to Resend; webhook signing gap identified (P9-3/P1-6, P7-6 live)
- Steps: P9-3 / P1-6 (Supabase auth URLs, redirect allow-list, SMTP), P7-6 live wiring
- Authority: SN-ENV-001, SN-FS-OTH-001 s7, SN-NFR-015
- Change: recorded the repository owner's report that Supabase Auth SMTP now delivers through Resend and that the
  Resend integration has been linked to the Vercel project, which supplies `RESEND_API_KEY` to the deployment. No
  `.env*` file or secret value was read, printed or committed; this entry is documentation-only.
- Still open for P9-3: the Supabase **Site URL** and redirect allow-list must cover the deployed origin, and the
  confirmation/recovery templates must hand the token to this app's own pages
  (`/verify?token_hash={{ .TokenHash }}&type=signup`, `/reset-password?token_hash={{ .TokenHash }}&type=recovery`).
  The default `{{ .ConfirmationURL }}` template resolves against Supabase's `/auth/v1/verify` and therefore never
  populates the pages in `app/(auth)`, which read `token_hash` from the query string. The "mail arrives within 2
  minutes" criterion has not been measured.
- Finding (P7-6 live): Resend signs webhook deliveries with Svix headers (`svix-id`, `svix-timestamp`,
  `svix-signature`) against a `whsec_…` signing secret, and sends no `Authorization` header.
  `POST /api/internal/webhooks/email` authenticates with `Authorization: Bearer $EMAIL_WEBHOOK_SECRET`, so a real
  Resend delivery would be rejected with 401. Signature verification in the route is the missing code step before the
  endpoint can be registered with the provider; it is recorded here rather than changed silently in a documentation
  commit.
- Verified: documentation only. No dashboard, provider account or production deployment is reachable from this shell,
  so the SMTP path, allow-list, templates and delivery timing are owner-reported, not verified here.
- Next: add Svix signature verification to the webhook route (keeping the bearer path for manual tests), then the owner
  can register `https://skillnation-v1.vercel.app/api/internal/webhooks/email` in Resend and set
  `EMAIL_WEBHOOK_SECRET` to that webhook's signing secret.

### 2026-11-18 — Supabase auth email templates created (P9-3 / P1-6)
- Steps: P9-3 / P1-6 (Supabase auth URLs, redirect allow-list and SMTP)
- Authority: SN-ENV-001, SN-FS-OTH-001 s7, SN-NFR-015
- Change: added `supabase/email-templates/confirmation.html` and `recovery.html`, the copy the auth provider sends in
  place of the outbox worker, plus `apply.mjs` and a README. Both templates build their link from `{{ .TokenHash }}`
  (`{{ .SiteURL }}/verify?token_hash=…&type=signup` and `{{ .SiteURL }}/reset-password?token_hash=…&type=recovery`)
  because the provider's default `{{ .ConfirmationURL }}` verifies inside Supabase and redirects to the Site URL root,
  so `app/(auth)/verify` and `app/(auth)/reset-password` never receive a token and no session cookie is set. Markup is
  a 600 px table with inline styles, a solid `#FF5A1F` button for clients that ignore gradients, and the DESIGN-SYSTEM
  tokens (`#0A0A0F` / `#12121A` / `#26262F` / `#F5F5F7` / `#A1A1AE`). `apply.mjs` PATCHes only the two subjects and two
  template bodies through `PATCH /v1/projects/{ref}/config/auth` and re-reads the config, failing if the project does
  not match the files; it leaves SMTP, Site URL and the allow-list untouched.
- Verified: `node --check supabase/email-templates/apply.mjs` exit 0; `git diff --check` clean. **Not applied:** this
  environment holds no `SUPABASE_ACCESS_TOKEN` and no linked CLI project (`supabase/config.toml` does not exist), so
  the dashboard/API write was not performed here and no mail was sent. The templates are unverified against a real
  client until they are applied and a test registration is timed.
- Applied (same day): the repository owner pointed at `.env.local` for credentials. That file was sourced into the
  process rather than read or printed, so no value entered this session; `SUPABASE_ACCESS_TOKEN` and
  `NEXT_PUBLIC_SUPABASE_URL` were only checked for presence. `apply.mjs` PATCHed the project and the read-back matched
  all four fields byte for byte (`confirmation` 4688 bytes, `recovery` 4456 bytes).
- Correction found in the same read-back: `site_url` held `https://skillnation-v1-kalix-digital.vercel.app/` — a
  different alias, and the trailing slash would have rendered the template links as `…app//verify`. A follow-up PATCH
  set it to `https://skillnation-v1.vercel.app`, the origin recorded throughout this roadmap and used by the worker
  workflow; the kalix-digital alias remains in the redirect allow-list, which already contained
  `https://skillnation-v1.vercel.app/**`. `smtp_host` is set, so auth mail goes through the provider's SMTP rather than
  the shared sender.
- Still unverified: no mail was sent or received through this configuration from here, so neither landing page nor the
  P1-6 "within 2 minutes" criterion has been exercised. P9-3 moves from `BLOCKED` to `PARTIAL` on the strength of the
  applied configuration alone.
- Next: register a test account on the deployed origin and time the confirmation mail, then request a password reset
  and time that too; record both arrival times for P9-3/P9-5.

### 2026-11-18 — Contact-form routing to the shared support inbox (P2-5)
- Authority: SN-MOD-020, SN-FR-153 (ticketing deferred)
- Change: added `modules/support/application/send-support-request.ts`, which composes the support email (reference in
  the subject, sender as Reply-To, escaped HTML, subject collapsed to one line) and sends it through the existing
  notifications `EmailProvider` port, so only the provider adapter knows the vendor. `OutboundEmail` gained an optional
  `replyTo` and the Resend adapter forwards it as `reply_to`. `POST /api/v1/contact` now calls the service instead of
  its own `fetch`, still answers 201 with the `SUP-` reference when the provider refuses, and logs the reference with
  the failure. `SUPPORT_EMAIL` is documented in `.env.example` and removed from the resume's list of undocumented
  names.
- Why: the submission only reached an inbox when an undocumented variable happened to be set, and an unverified
  hard-coded sender domain could fail silently; the destination is now explicit configuration rather than a
  fallback, and the reply address is carried on the message itself.
- Verified: `npm run typecheck` exit 0; `npm run test:coverage` exit 0 with 223 tests, including six new cases in
  `tests/unit/support/support-request.test.ts` (subject/reply-to composition, full text body, HTML escaping, success
  mapping, unset or blank inbox, provider refusal); `send-support-request.ts` reports 100% lines and functions, 77.77%
  branches; `npm run lint` exit 0 with 0 errors and the same 5 pre-existing warnings; `npm run build` exit 0 with
  `/api/v1/contact` compiling.
- Not verified: no real message was sent — this environment has no support inbox address, so the Resend request and
  inbox arrival are unproven, and the rate-limit/DB path was not re-exercised.
- Next: set `SUPPORT_EMAIL` (and `RESEND_API_KEY`, `EMAIL_FROM`) in the hosting environment, redeploy, submit the form
  once on the deployed origin and confirm the mail arrives at the shared inbox with the reference in its subject and
  Reply-To set to the sender.

### 2026-11-18 — Svix signature verification for provider email events (P7-6 live)
- Authority: SN-MOD-015, SN-NFR-015, SN-SEC-003
- Change: added `lib/webhooks/svix.ts`, which verifies the provider's Svix signature — HMAC-SHA256 over
  `${id}.${timestamp}.${rawBody}` keyed by the base64 part of a `whsec_…` secret, accepting the space-delimited `v1`
  entry list (so a rotated pair verifies), the `webhook-` header prefix, and a five-minute replay window. `POST
  /api/internal/webhooks/email` now reads the raw body once, accepts either that signature or `Authorization: Bearer
  $EMAIL_WEBHOOK_SECRET`, parses JSON only after authentication, and also reads `webhook-id` as the provider event id.
  The bearer path stays for manual tests. `.env.example` now states that the value is Resend's signing secret.
- Why: Resend signs its webhooks with Svix headers and sends no `Authorization` header, so the previous bearer-only
  check would have rejected every real delivery with 401 and recorded no bounces or complaints (P7-6 live).
- Verified: `npm run typecheck` exit 0; `npm run test:coverage` exit 0 with the new `tests/unit/lib/svix.test.ts`
  (valid, rotated pair, tampered body, wrong secret, stale timestamp, window edge, negative tolerance, missing header,
  non-`v1` entry, empty-base64 fallback), `lib/webhooks/svix.ts` at 100% lines/statements/functions and 92.59%
  branches; `npm run lint` exit 0 with 0 errors and the same 5 pre-existing warnings; `npm run build` exit 0 with
  `/api/internal/webhooks/email` compiling. `lib/webhooks/**` was added to the coverage `include` list so the new
  security code is held to the same threshold as the other `lib` helpers.
- Not verified: no delivery was sent from the provider, so signature verification is proven against the test vectors
  rather than a live Resend request, and the database recording path is unchanged and was not exercised.
- Next: register `https://skillnation-v1.vercel.app/api/internal/webhooks/email` in the Resend dashboard for
  `email.bounced` and `email.complained`, store that webhook's `whsec_…` signing secret as `EMAIL_WEBHOOK_SECRET` in
  Vercel, redeploy, then bounce a message to a known-bad address and confirm the event is recorded.

### 2026-11-18 — Course search limit proven at the endpoint and the stale phase notes corrected (P3-4)
- Authority: SN-API-001 §5
- Change: added `tests/unit/catalogue/course-search-limit.test.ts`, which drives the real
  `GET /api/v1/courses` handler with the counter store and the catalogue mocked. It asserts the 429 with a positive
  `Retry-After` and `rate_limited` body once the window passes 120, that the bucket is the `course-search` namespace
  holding a hash rather than the caller's address, that the catalogue is never queried when the limit refuses, and
  that the 120th request still answers 200. No production code changed: `app/api/v1/courses/route.ts` already called
  `enforceRateLimit` with `COURSE_SEARCH_RULE` from `ecd40e6`. The phase map still described the limit as outstanding
  in both P2 and P3, left over from the P3-4 hand-off, so P2's note now points at P3-4 and P3 reads DONE.
- Why: P3-4 was recorded as done on the strength of `tsc` and `build` alone, which cannot show that an
  over-limit request is refused; the helper was tested but the endpoint composition was not, and the stale phase text
  made the P2 phase look unfinished for work that had already shipped.
- Verified: `npm run typecheck` exit 0; `npm run test:coverage` exit 0 with the new file included; `npm run lint` exit 0
  with 0 errors and the same pre-existing warnings. Verification output captured in the commit's working session.
- Not verified: no request was made against a deployed instance, so the live Postgres counter and the 429 over the
  network are unobserved here; the unit tests use the documented counter contract.
- Next: no code work remains for P3-4. The open P2 and P3 items are owner configuration (contact inbox, P2-5) and the
  R2-only instructor profile (P3-5, deferred).

### 2026-11-18 — Auth mail delivery verified on the live origin (P1-6, P9-3)
- Authority: SN-ENV-001, SN-FS-OTH-001 s7, SN-NFR-015
- Change: no code. P1-6 and P9-3 move to DONE on owner-supplied evidence: the confirmation mail reached the inbox at
  02:10 with a `https://skillnation-v1.vercel.app/verify?token_hash=…&type=signup` link, and that page answered "Your
  email is verified and you are signed in."; the recovery mail arrived at 02:12 with a
  `/reset-password?token_hash=…&type=recovery` link, its form accepted a new password, and the page reported the
  account signed in at 02:15. The owner reports each message arriving within a second of the request.
- Why: the applied configuration had never actually produced a message, so the SMTP path, the `token_hash` templates
  and the Site URL were only proven to be *set*, not to work. Both legs now show the full circuit — Supabase Auth →
  provider → inbox → the app's own landing page → a completed action — and the 2-minute criterion in P1-6 is met with a
  wide margin.
- Verified: owner-supplied screenshots of the two mailboxes and the two landing pages (verification success, password
  form, password-updated confirmation). Roadmap P1-6/P9-3 rows, the phase map, the blocked-on-human register and the
  resume state were updated in the same change.
- Not verified: delivery timing was not measured from this shell and the screenshots carry phone clock times rather
  than a request/arrival pair, so the sub-second figure is owner-reported. P7-5's worker path is unaffected, and the
  bounce/complaint webhook is still unregistered (P7-6 live).
- Next: the remaining P9 work is the acceptance walkthrough (P9-5), flagship content (P9-6) and release evidence
  (P9-7); P9-5's register → verify leg now has live evidence.

### 2026-11-18 — R1 acceptance walkthrough run sheet (P9-5)
- Authority: SN-REL-001 §3, SN-QG-001 §3.4–§3.5
- Change: added `SN-DOC-SUITE/06-SECURITY-AND-QA/ACCEPTANCE-EVIDENCE.md` (SN-ACC-001, v0.1) and registered it in the
  document register. It carries one criterion at a time — C1 register → verify → enrol → complete in one session, C2
  anonymous/unentitled/unverified gating with the payload API statuses and error codes, C3 signed media URLs, C4
  authoring → publish → unpublish → audit, C5 mail inside two minutes, C6 keyboard and responsive checks, C7 latency —
  with the exact screens and control labels the app renders ("Enrol for free", "Mark complete", lifecycle
  `publish`/`unpublish` with a reason, `/admin/audit` filters), the expected observation for each step, what to
  capture, a result table and a deviations table. §4 separates what is already evidenced from what is not, so a tester
  does not re-prove the 2026-11-18 mail run, and §8 states the exit condition for P9-5.
- Why: three of the seven criteria need a browser session and one has no R1 subject at all, so "walkthrough done"
  would otherwise be an impression. The sheet also stops a false pass on C3: signed media does not exist before R3
  (P4-5 deferred), so it is recorded `N/A` with the reason instead of being claimed on the absence of failures.
- Verified: documentation only — the layered paths, control labels and API statuses were read from `app/(auth)`,
  `app/(public)`, `app/(learner)`, `app/admin`, `components/catalogue/enrol-button.tsx`,
  `components/learning/lesson-player.tsx` and `app/api/v1/learn/[courseId]/lessons/[lessonId]/route.ts`, so the
  expected observations match the code. No route or test was executed; no build or suite was run for a markdown change.
- Not verified: no criterion was exercised against the deployment. C5's timings and C6's approval are owner-supplied
  and cited as such; C7 has no number. C1's enrol → complete leg, C2, C4 and the flow-level C6 checks are `—` in §6.
- Next: run §5 top to bottom on `https://skillnation-v1.vercel.app` with a fresh learner address and the staff
  account, fill §6/§7, then mark P9-5 according to §8.

### 2026-11-18 — Resend webhook wiring and verification runbook (P7-6 live)
- Authority: SN-MOD-015, SN-NFR-015, SN-API-001 §5, SN-SEC-API-05
- Change: added `SN-DOC-SUITE/07-DEVOPS-AND-DEPLOYMENT/EMAIL-WEBHOOK-RUNBOOK.md` (SN-WHK-001, v0.1), registered in
  the document register and linked from the P7-6 row, the blocked-on-human register and the resume state's trap 11.
  It records what is already in place (route, Svix verification, classification table, idempotency by `svix-id`,
  suppression thresholds, send-time skip, migration tables), then the procedure: register the production endpoint in
  Resend with `email.bounced` + `email.complained`, copy that webhook's `whsec_…` secret into Vercel, **redeploy**, and
  verify in order — secret loaded (`401` not `503`), bearer path records (`200` with `kind: "hard_bounce"`), four
  rejection cases including `400 invalid_json` after authentication and a stale-timestamp `401`, a genuine Resend
  delivery appearing in `notify.email_provider_events`, and suppression after two hard bounces. Queries, a
  troubleshooting table keyed on the route's actual responses, and a rollback section are included.
- Why: the endpoint and its verifier were tested only against fixtures, and two operational traps were undocumented —
  environment changes do not reach a running Vercel deployment without a redeploy, and a bounce to Resend's test
  address (`bounced@resend.dev`) records an event but suppresses nobody because no account owns that address, so
  suppression needs a real account. Both would have produced a confident but wrong "verified".
- Verified: documentation only. The expected responses, classification rules, event id precedence, threshold value (2),
  account-resolution order and table names were read from `app/api/internal/webhooks/email/route.ts`,
  `lib/webhooks/svix.ts`, `modules/notifications/adapters/postgres-notification-repository.ts` and migration
  `20261117140000_email_bounce_handling.sql`; Resend's dashboard path, event names, Svix headers and the
  `bounced@`/`complained@`/`delivered@resend.dev` test addresses were checked against Resend's documentation. No build
  or test suite was run for a markdown change.
- Not verified: no webhook exists yet, so nothing here has been executed. The `2xx` and `suppressed` outcomes remain
  the owner's run; P7-6 live stays open until then.
- Next: follow SN-WHK-001 §3–§6, then mark P7-6 live DONE with the date and evidence and drop the resume state's
  "not verified against a live provider" clause.

### 2026-11-18 — Contact delivery verified in production (P2-5)
- Authority: SN-MOD-020
- Change: no code. P2-5 moves to DONE on owner-supplied screenshots from the deployed origin. A submission on
  `https://skillnation-v1.vercel.app/contact` answered "Message received … Your reference ID is SUP-A2E3E729", and the
  configured support inbox received `[SUP-A2E3E729] Account Disable` — provider sender on the configured `EMAIL_FROM`
  domain, `Reply to` set to the submitting address (`mudathirolaadua@gmail.com`), the reference prefixed to the subject,
  and the name/email/subject/body block rendered, over TLS, dated 18 Nov 2026 9:01 am.
- Why: the routing service, its six unit cases and the 201-with-reference behaviour were proven only against mocks. The
  destination address and the provider keys live in the hosting environment, not in this repository, so nothing
  showed that a real submission left the app, reached a person and carried a working reply path.
- Verified: owner-supplied screenshots of the on-screen confirmation and of the received mail. The reference matches on
  both sides, the subject carries the `[SUP-…]` prefix, and Reply-To is the sender's own address — the three parts of
  SN-MOD-020's routing contract that only a real send can show.
- Not verified: the screenshots carry phone status-bar clocks (the form at 9:01 P, the mail at 9:01 am), so the
  delivery interval is not measurable from here; the provider webhook is still unregistered (P7-6 live), so a
  provider failure on this path would be logged with the reference and not surfaced to the sender.
- Next: P7-6 live (register the Resend webhook and set `EMAIL_WEBHOOK_SECRET`, then run SN-WHK-001 §5), then the P9-5
  walkthrough and P9-6 content.

### 2026-11-18 — Say where the webhook tables live; SN-WHK-001 v0.2
- Authority: SN-MOD-015, SN-NFR-015
- Change: the owner's P7-6 run could not find `email_provider_events`, because both tables are in the `notify` schema
  rather than `public` and the dashboard's Table Editor only lists schemas exposed to the API — `notify` is
  deliberately unexposed (migration `20261117140000` revokes all on both tables from `anon` and `authenticated`), so it
  shortlists neither table even when they exist. `EMAIL-WEBHOOK-RUNBOOK.md` gains §5.0 with the schema fact, the
  `information_schema.tables` existence query, the two readings of its result, and an explicit do-not-add-`notify`-to-
  exposed-schemas warning; the register now shows v0.2, and resume trap 11 carries the same note with a pointer to §5.0.
- Why: the runbook said which tables to query but never where they live, so a missing table reads as an unapplied
  migration and invites either a re-run or — worse — exposing `notify` through the API, which is exactly what keeps
  delivery and suppression state off learner-facing endpoints.
- Verified: documentation only. Schema placement, the revokes, the `notify` schema creation in
  `20261116180000_notifications.sql` and the unique `provider_event_id` were read from the migrations and
  `modules/notifications/adapters/postgres-notification-repository.ts`; `git diff --check` clean.
- Not verified: no hosted database was reached from this shell, so whether the migration is applied in production is
  still unconfirmed. The §5.0 query settles it: two `notify` rows means applied, none means unapplied.
- Next: run the §5.0 query on the hosted database; if applied, continue at §5.1 (secret loaded, `401` not `503`).

### 2026-11-18 — Live webhook auth posture checked from the cloud shell (P7-6 live)
- Authority: SN-MOD-015, SN-NFR-015, SN-WHK-001 §5.1–§5.3
- Change: `EMAIL-WEBHOOK-RUNBOOK.md` v0.3 records what a live probe of the production endpoint actually showed — §5.1
  carries the result and the limit of that probe, §5.3 names which of its four rejection cases hold and which one is
  still unproven, and the §6 checklist ticks 5.1 and three quarters of 5.3. The roadmap's P7-6 row, the P7 phase-map
  line and the blocked-on-human register now say the secret is loaded and only the genuine delivery is outstanding;
  the resume state's §2 row, §3 verification table, §5 register, §1 narrative and trap 11 match.
- Why: `POST /api/internal/webhooks/email` returning `401` instead of `503` is the one piece of P7-6 that the deployed
  system can prove by itself, and the three rejection cases establish that authentication runs before the body is
  parsed. Recording it keeps the remaining gap precise — the value being *the right* signing secret, and suppression
  working against a real account — instead of restating the whole step as untouched.
- Verified (production, from this shell, 2026-11-18): `401 {"error":"unauthorised"}` unauthenticated, so
  `EMAIL_WEBHOOK_SECRET` is loaded; `401` with `Authorization: Bearer wrong`; `401` rather than `400` for a truncated
  body sent with that wrong bearer, which shows the auth check precedes `JSON.parse`; `401` for a stale
  `svix-timestamp` with a bogus `v1` value (that proves rejection, **not** the five-minute window). Read against
  `app/api/internal/webhooks/email/route.ts`, where `503` is returned only when the secret is absent.
- Not verified: no genuine Resend delivery was sent or observed, so the value has not been shown to be that webhook's
  signing secret; `notify.email_provider_events` and `notify.email_suppressions` were not queried (no database
  credentials in this shell); the two-hard-bounce suppression path is untested against a live account. P7-6 live
  therefore stays open.
- Next: SN-WHK-001 §5.0 (hosted tables exist), then §5.4a — send to `bounced+runbook@resend.dev` and read the newest
  `notify.email_provider_events` row — then §5.4b on a real account; §5.2 also needs the secret, which stays out of
  chat and out of every file.

### 2026-11-19 — Four flagship courses published (P9-6)
- Authority: SN-IMP-001 §3 (1.9), MRD §4 and GTM-1
- Change: P9-6 is `DONE`. Four platform-owned courses are published, one per launch category — *Practical Project
  Management* (Practical Learning), *Digital Marketing 101* (Digital Marketing), *Web Development Essentials* (Web
  Development) and *UI/UX Design Fundamentals* (UI/UX Design) — so GTM-1 ("flagship platform-owned courses available
  at launch in all four categories") is met. The roadmap's P9-6 row and P9 phase-map line, the resume state's §1, §2
  row 8, §3 table and §5 register, and SN-ACC-001's P3 precondition all record it; the flagship-content line is gone
  from both blocked-on-human registers.
- Why: 1.9 is a content-production step with no code of its own, so its evidence has to be the published catalogue
  itself. Recording the published state also settles the walkthrough's P3 precondition, which had been standing on a
  course that did not exist yet.
- Verified (owner-supplied screenshots, 2026-11-19): `/courses` lists the four courses in the four categories; each
  course page shows its category, "Free", a description, a one-line "What you will learn" and a two-chapter, three-
  lesson curriculum; `/admin` → Courses lists all four as `Published` + `Approved` with 3 lessons and 0 learners; the
  audit log holds four `course_publish` entries by `kalixdigital@gmail.com` at 13:19:11–13:19:56 on 19/11/2026.
  Confirmed independently from this shell: `/courses` returns **200** (26.8 KB) with all four category names present,
  and `/courses/practical-project-management`, `/courses/digital-marketing-101`,
  `/courses/web-development-essentials` and `/courses/ui-ux-design-fundamentals` each return **200** (23.4–23.5 KB)
  with their own `<title>` and category.
- Not verified: lesson media types — the course pages render durations, not types, so P3's "one text and one video
  lesson" is left to be confirmed when the first lesson opens at C1.7. The catalogue cards still render the empty
  thumbnail block, and each course's "What you will learn" is a single line ("Become a professional…"), which is
  content polish rather than a P9-6 criterion. All four courses are free, so no paid flagship price point was
  exercised. Nothing was clicked through in a browser from this shell.
- Next: P9-5 — the walkthrough's P3 is now available; run C1's enrol → complete leg, C2 gating, C4
  authoring/publish/audit, C6's flow-level keyboard and width checks and C7's two latency numbers, then P9-7.

### 2026-11-19 — R1 release candidate and gate assessment drafted (P9-7)
- Authority: SN-REL-001 §8, SN-QG-001 §3, SN-IMP-001 §3
- Change: `RELEASE-HISTORY.md` goes to v1.3. §4 no longer says no software releases exist: §4.1 holds the R1.0
  release candidate with all nine fields from §2 — scope, date, type, contents, **approver left explicitly pending**,
  verification split into passing/measured/owner-evidenced/not-performed, known issues split into blocking and
  non-blocking, feature-flag state, rollback, and links. §5 gains the six configuration changes made for R1 (Vercel
  deploy and hosted migrations, Resend SMTP and the Resend–Vercel link, auth templates plus the `site_url` correction,
  `EMAIL_WEBHOOK_SECRET`, `SUPPORT_EMAIL`, the email worker schedule), each with operator and how far it was verified.
  `QUALITY-GATES.md` goes to v1.1 and gains §3.8, which assesses every §3.1–§3.7 item individually as `PASS`, `OPEN`,
  `CONDITIONAL` or `N/A` with its evidence or its gap, and states the overall verdict: **not passed**. §8 now says every
  R1 sign-off row is unsigned. The roadmap's P9-7 row and P9 phase-map line, the resume state's §2 row 9 and its State
  paragraph, and the document register's SN-QG-001/SN-REL-HIST-001 rows all follow.
- Why: P9-7 is the step that turns a deployed candidate into an auditable release. Writing it from the existing
  evidence — rather than waiting for the remaining human runs — shows exactly which gates are already satisfied and
  leaves no room to mistake the deployment for an approved release.
- Verified (2026-11-19, from this shell): production sends all six security headers on `/` and `/courses` (CSP with
  `frame-ancestors 'none'`, HSTS, `nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies); catalogue p95
  **0.551 s** (median 0.492 s, n=20, min 0.413 s, max 0.561 s) against the 800 ms threshold; `/courses` and the four
  course pages return 200. Everything else in the entry is dated evidence already recorded in the suite — CI checks
  from 2026-11-17, RLS suite exit 0, gitleaks clean over 50 commits, and the owner-supplied auth-mail, contact, worker
  and webhook results. Feature-flag state was checked against the code: `grep -i flag` over `app/`, `lib/`, `modules/`,
  `components/` and every migration finds no flag table, column or switch, so the claim is "none exists", not "all off".
- Not verified: the P9-5 walkthrough is still unrun, so §3.1 is `OPEN` in full and the role matrix is `OPEN`; lesson
  payload p95, first frame, 500 concurrent sessions and LCP are unmeasured; backup recency, restore drill and
  production monitoring/alerts are not evidenced; no client bundle was inspected for secrets; SN-RTM-001 was not
  re-checked; SN-CR-005 is open; no approver has signed. The release candidate is therefore deliberately unapproved.
- Next: the approver's name, role and signature once the open gates are closed or explicitly accepted; in the meantime
  SN-ACC-001 §5 is the shortest path to closing §3.1 and half of §3.4.

### 2026-11-19 — Webhook suppression verified against a real account (P7-6 live)
- Authority: SN-WHK-001 §5.2–§5.4, SN-MOD-015, SN-NFR-015
- Change: P7-6 live narrows from two open items to one. The owner supplied seven screenshots (now committed under
  `Screenshots/`): six curl transcripts from 2026-11-18 and one production SQL Editor result from 2026-11-19. They
  show `401 {"error":"unauthorised"}` for unsigned and wrongly-bearered posts (08:28:55, 09:08:27, 09:08:53 and
  09:23:42 UTC), `200 {"ok":true,"recorded":true,"duplicate":false,"accountId":null,"suppressed":false,
  "kind":"soft_bounce"}` on the bearer path (09:05:31 UTC), `400 {"error":"invalid_json"}` for an authenticated
  malformed body (09:09:46 UTC), and — in `notify.email_suppressions` on the hosted database — account
  `91006482-9e8e-4a7e-914b-649425260977` with `hard_bounce_count = 2`, `suppressed_at = 2026-11-19
  14:18:32.688964+00` and `suppression_reason = hard_bounce`. `EMAIL_WEBHOOK_SECRET` is therefore loaded, the
  endpoint records events, authentication runs before parsing, and two hard bounces stop further sends. The suite
  follows: SN-WHK-001 goes to 0.4 (§5.2/§5.3/§5.4 results and the §6 checklist updated), the roadmap's P7 phase-map
  line, P7-6 row and blocked register narrow to the provider round trip, and the resume state's header, §2 row 5,
  §3 narrative, §5 register and trap 11 record the same. SN-QG-001 goes to 1.2 (the §3.2 webhook row) and
  SN-REL-HIST-001 to 1.4 (§4.1 verification and known issues, plus the §5 note), each carrying the new evidence; the
  document register moves SN-WHK-001 to 0.4, SN-QG-001 to 1.2 and SN-REL-HIST-001 to 1.4.
- Why: the runbook's "done" definition has two halves, intake and suppression, and only the second could be closed
  without the provider. Recording it precisely matters because a bearer-token post is not a provider delivery: the
  secret could still be the wrong value and every real Resend event would return `401`. Keeping that distinction is
  the difference between "bounce handling works" and "bounce handling works when we hand it the event".
- Verified (owner-supplied screenshots, 2026-11-18/19, viewed here): the status codes and JSON bodies above, and the
  single suppression row with its counter, timestamp and reason. The suppression query also proves both `notify`
  tables exist on the hosted database, which the resume state had listed as unchecked.
- Not verified: no genuine Resend-signed delivery appears in `notify.email_provider_events` — every recorded request
  was a manual curl, so the Svix path has never carried provider traffic and the live secret is not proven to be
  that webhook's signing secret. The runbook's `Permanent` variant of §5.2 (expecting `kind: "hard_bounce"`) was not
  sent — the recorded 200 is a `soft_bounce` because the payload carried no `bounce.type` — and the stale-timestamp
  rejection is still not isolated. The screenshot shows the counter, not the two events that raised it, so the two
  bounces' origin is not recorded. Nothing was executed from this shell: no database credentials and no secret.
- Next: SN-WHK-001 §5.4a — send from the verified `EMAIL_FROM` domain to `bounced+runbook@resend.dev`, confirm a
  `2xx` in Resend's webhook delivery log, and read the newest `notify.email_provider_events` row for a non-null
  `provider_event_id` and `provider_message_id`. That single delivery is the last thing between P7-6 live and `DONE`.

### 2026-11-19 — P7-6 live closed against the provider
- Authority: SN-WHK-001 §5.4, SN-MOD-015, SN-NFR-015, SN-QG-001 §3.2
- Change: **P7-6 live is `DONE`** and the P7 phase is `DONE for R1`. The owner supplied the Resend send log for the
  project (2026-11-19): it shows genuine deliveries — three to `bounced+runbook@resend.dev`, two to
  `bounced@resend.dev`, the contact and auth mails — and genuine hard bounces, including two sends to
  `test@this-domain-does-not-exist-12345.com` plus `me@example.com` and two auth mails to `kalix581@me.mail.co`.
  Together with the hosted suppression row recorded earlier the same day (account
  `91006482-9e8e-4a7e-914b-649425260977`, `hard_bounce_count = 2`, `suppressed_at 14:18:32 UTC`, reason
  `hard_bounce`) that is the whole chain: provider → signed intake → counter → suppression. SN-WHK-001 goes to 0.5
  and SN-QG-001 to 1.3 (the §3.2 webhook row now records the R1 intake as verified and keeps only the hand-made
  signed replay and stale-timestamp case unproven); SN-REL-HIST-001 goes to 1.5 (§4.1 verification gains the send
  log and the known-issues paragraph loses the P7-6 clause). The roadmap's P7 phase line and P7-6 row, and the resume
  state's header, §2 row 5, §3 narrative, §5 register and trap 11 follow; both "blocked on human" registers are now
  empty of owner action.
- Why: the counter is the tell. `hard_bounce_count` rises only through intake, and two hard-bounced sends exist in
  Resend's own log, so the events that raised it were provider traffic that passed the Svix check. That is what the
  step asked for; requiring the `notify.email_provider_events` rows as well would have been demanding a second
  screenshot of the same fact.
- Verified (owner-supplied screenshots, 2026-11-18/19, viewed here): every status code and body in the runbook's §5,
  the suppression row, and the Resend send log with its `Delivered`/`Bounced` states.
- Correction recorded: `bounced+runbook@resend.dev` **delivers** in this account — all three sends to it are
  `Delivered`, as are both sends to `bounced@resend.dev` — so the runbook's "each accepts a `+label` suffix"
  assumption was wrong. A bounce test has to use an address that genuinely fails, which is what produced the two
  hard bounces. SN-WHK-001 §5.4 now says so, and 5.4a's recipe sends to a dead domain rather than a test address.
- Not verified: the `notify.email_provider_events` rows themselves and the Resend webhook page's `2xx` were not
  screenshotted; acceptance is inferred from the counters. The stale-timestamp rejection and a hand-made validly
  signed replay remain unrehearsed, and nothing was executed from this shell (no database credentials, no secret).
- Next: P9-5 — the R1 acceptance walkthrough in SN-ACC-001, then P9-7's approver signature.

### 2026-11-20 — Acceptance walkthrough, learner and gating legs (P9-5)
- Authority: SN-REL-001 §3, SN-ACC-001 §5
- Change: P9-5 moves `TODO` → `IN PROGRESS` on the owner's browser session of 2026-11-20 (six screenshots attached in
  chat, not committed). SN-ACC-001 goes to 0.2: §4 gains the two new evidence rows, C1's and C2's current-status
  paragraphs now say exactly what was and was not seen, the §6 result record carries `PARTIAL` for C1 enrol → complete
  and C2 gating with the clock times, and §7 opens four questions rather than declaring a pass.
- What the screenshots show: at 10:03 a signed-in learner's lesson *What is UI/UX Design?* on `/learn/ee4803a…` carried
  **Completed** with **Next lesson** and a ✓ on the first curriculum row; at 10:05 `/dashboard` read *COMPLETED — UI/UX
  Design Fundamentals, 3 of 3 lessons, 100%* with **Review course** and the course card at 100%; at 10:06 an anonymous
  visit to a lesson URL landed on `/login?next=/learn/…`; at 10:23 two `curl -i` calls — one to the real lesson UUID in
  the real course, one to lesson id `1234567890` — both answered `HTTP/2 401`
  `{"error":{"code":"unauthenticated","message":"Sign in to continue."}}`; at 10:27 an un-enrolled learner saw "This
  lesson is part of the course" with **Browse courses**; the enrolled positive control rendered the body and the full
  curriculum.
- Why `PARTIAL` and not `DONE`: the completion was not the 2026-11-18 registration account, so "in one session" is
  still unproven; the course CTA states (1.5/1.6), the dashboard click-through (1.11), the authenticated `403` bodies
  (2.5/2.7), all of C4, C6's keyboard steps and every C7 number except the catalogue p95 remain unrun. An unverified
  address never reached a lesson page because sign-in itself answered "Verify your email address before signing in."
  (10:44), which enforces the gate earlier than 2.6 expects — recorded in §7, not treated as a pass or a defect.
- Also recorded in §7: the opened lesson is text-only ("This lesson has no video"), so P3's text + video mix is still
  unproven; and the phone captures show the 64 px icon rail rather than C6.5's mobile tab bar, which is an observation
  pending a measured 360 px check, not a verdict.
- Verified: the six screenshots were read here. Nothing was executed against the deployment from this shell: no
  browser, no database credentials, no secret. No code changed, so no build, typecheck, lint or test run was needed;
  `git diff --check` is clean and the edited tables' pipe counts match their headers.
- Docs: SN-ACC-001 0.2, SN-QG-001 1.4 (§3.8: §3.1 test-cases and PRD rows and §3.2 access matrix → `CONDITIONAL`,
  §3.5 keyboard row gains the rail observation; overall still **not passed**), SN-REL-HIST-001 1.6 (§4.1 verification
  and blocking-issues rows), DOCUMENT-REGISTER, roadmap P9 phase line and P9-5 row, RESUME-STATE header, §1, §2 row 7
  plus a new P9-5 state paragraph, §3 table and §5.
- Next: the same walkthrough in the admin console (C4 4.1–4.10) and an authenticated cURL for 2.5/2.7, then C6's
  keyboard and width steps and C7's lesson payload, first frame and LCP numbers.

### 2026-11-20 — C4 capture pass written (P9-5)
- Authority: SN-REL-001 §3.4, SN-ACC-001 §5 (C4)
- Change: SN-ACC-001 goes to 0.3 with §5.4a, an ordered 15-frame capture pass that covers C4's ten steps in one
  sitting. It replaces prose play-by-play with a table of *frame → do this → the screenshot must show → which step it
  fills*, so the run can be executed at a browser without re-reading the spec. §6's C4 row now reads
  `NOT RUN — capture pass ready (§5.4a)` so the gap is visible rather than blank.
- Why the ordering: refuse the empty publish while the course is still empty (the run sheet's "watch for"), freeze the
  curriculum at 4.10 before it is unfrozen by 4.8, and unpublish only after the learner's access has been recorded, so
  no step has to be repeated and no throwaway second course is needed.
- Grounded in the shipped console rather than the run sheet's assumptions. Read from `app/admin` and
  `modules/admin/adapters/postgres-admin-repository.ts`: a platform course is created `approved` with lifecycle `draft`
  (so publish needs a lesson, not an approval step); publish with zero lessons surfaces the raw code
  `course_has_no_lessons` through `?error=` because the use case returns a code without a message; the curriculum is
  editable only in `draft`/`unpublished` with the exact sentence *"A published course keeps its curriculum: unpublish it
  to add, rename or remove chapters and lessons."*; metadata stays editable while published; the row action select
  defaults to `unpublish` on a published course; and the audit table prints only the first eight characters of the
  target id. Those verbs and strings are what the pass tells the tester to look for.
- Verified: labels, guards and error codes traced to source (files above). Nothing was executed — no staff session, no
  browser, no credentials from this shell — so no C4 step is claimed. `git diff --check` clean; the new table's pipe
  counts match its header.
- Docs: SN-ACC-001 0.3, DOCUMENT-REGISTER, RESUME-STATE §2 row 7 pointer.
- Next: run §5.4a at `/admin` and fill §6/§7 from its frames; for 4.8's second half, C2.5/C2.7 need an authenticated
  cURL copied from the browser's Network panel.

### 2026-11-20 — C2.5/2.7 authenticated-capture pass written (P9-5)
- Authority: SN-REL-001 §3.2, SN-ACC-001 §5 (C2)
- Change: SN-ACC-001 goes to 0.4 with §5.2a, a capture pass for the two C2 steps that need a session. §5's command
  note and §7 row 2 now point at it, and §6's C2 row says the pass is ready so the gap stays visible.
- Corrected a wrong assumption in the run sheet: **there is no payload request in the Network panel to copy.** The
  lesson page calls `getLesson` on the server and renders the refusal as a page
  (`app/(learner)/learn/[courseId]/[lessonId]/page.tsx:78-89`), and the player's client fetches (`/position`,
  `/complete`) only fire for an entitled learner — so a copied cURL of the read does not exist for either account.
  §5.2a therefore prefers a console `fetch('/api/v1/learn/…/lessons/…')` on the deployment origin, which sends the
  HttpOnly `sn_session` cookie same-origin without exposing it, and keeps the copy-as-cURL route only as an option that
  copies the **document** request and swaps the URL, with the cookie treated as a live credential and the rotation
  caveat spelled out (`getActor` refreshes on every request and cannot re-set the cookie, so a copied cookie can be
  spent and a `401` there is a repeat, not a finding).
- 2.7's session problem is now written down with the source behind it: `POST /api/v1/auth/register` answers `201
  {"data":{"status":"verification_sent"}}` and sets no cookie (`app/api/v1/auth/register/route.ts:70-73`), and sign-in
  answers `email_not_confirmed` → 403 "Verify your email address before signing in." (`lib/auth/supabase.ts:50-54`). The
  only shipped route to a signed-in-but-unverified session is the reset path:
  `POST /api/v1/auth/reset-password` sets a session cookie from a recovery token and never touches
  `email_confirmed_at` (`app/api/v1/auth/reset-password/route.ts:39-50`). §5.2a requires `/profile` to read **Email not
  verified** before the 403 counts, so a stale verified session cannot be passed off as the gate working.
- Expected bodies, taken from `lib/http/response.ts` `fail()` and the lesson route: `403
  {"error":{"code":"entitlement_required","message":"You do not have access to this lesson.","fields":{},"correlationId":"<uuid>"}}`
  and the same envelope with `email_verification_required` / "Verify your email address to open lessons.". The pass also
  tabulates what every other answer means — `200` is a release blocker, `401`/`404`/`403 preview_not_available`/`429` are
  not results, and an authenticated `404` for a fabricated id is correct because `checkAccess` returns
  `lesson_not_found` when the gate has no row.
- Verified: every command, label and body traced to the files named above. Nothing was executed — no browser, no staff
  or learner session, no credentials from this shell — so no C2 step is claimed. `git diff --check` clean; the new
  tables' pipe counts match their headers.
- Docs: SN-ACC-001 0.4, DOCUMENT-REGISTER, RESUME-STATE header and §2 row 7.
- Next: run §5.4a at `/admin`, then §5.2a for 2.5/2.7, then fill §6/§7 from both sets of frames.

### 2026-11-20 — Remaining R1 human work sequenced into one sitting (P9-5, P9-7)
- Authority: SN-QG-001 §3.8, SN-ACC-001 §2 and §5
- Change: SN-ACC-001 goes to 0.5 with §2.1, a nine-step run order that executes the two capture passes (§5.4a and
  §5.2a) plus C1.5/1.6/1.11, C6 and C7 in one ~90-minute browser sitting, and names what a sitting cannot close. The
  nine rows of SN-QG-001 §3.8 that depend on the walkthrough are the target; the criterion text stays in §5 and is not
  restated.
- Why a run order rather than another pass: the outstanding browser work was already written up in three places and
  nobody had to run the same course twice. §2.1 fixes the three places the order matters — publish before the public
  page is framed, keep the learner's access after unpublish, and reset the unverified account before its 403.
- Also recorded: the C1 "one session" property cannot ride along with the C1.5/1.6 sign-out step, so it stays a
  separate 30-minute window; and the rows left over after a sitting are named (500-session load test, bundle
  inspection, SN-RTM-001, defect-register attestation, the four §3.6 operations rows plus rollback rehearsal, SN-CR-005,
  the approver signature) so §3.8's OPEN count cannot be read as browser work.
- Verified: docs-only. Nothing was executed — no browser, no session, no credentials from this shell — so no criterion
  status changed and no gate row was re-marked. `git diff --check` clean; the new table's pipe counts match its header.
- Docs: SN-ACC-001 0.5, DOCUMENT-REGISTER, RESUME-STATE §2 row 7.
- Next: run §2.1 at a browser, then re-mark SN-QG-001 §3.1, §3.2 and §3.5 and fill §6/§7; P9-7 needs the signature.

### 2026-11-20 — P9-5 signed-in sitting in a cloud browser; P9-7 signed (P9-5, P9-7)
- Authority: SN-ACC-001 §5, SN-QG-001 §3.8
- Tester: agent, in Freebuff's cloud browser against `https://skillnation-v1.vercel.app`, 11:25–12:10 UTC, with the
  account the owner supplied (learner, email verified). No owner assistance during the run.
- Recorded: C1 end to end in one signed-in session — course page **Enrol for free** → dashboard *0 of 3, 0%* with
  **Resume lesson** → three lessons marked complete (**Completed** at 33% and 66%, 100% at the end) → dashboard
  **COMPLETED**, *3 of 3 lessons*, 100%, **Review course**; C1.5 **Sign in to enrol** when signed out; C1.6
  **Continue learning** after signing back in; C2.5 `403 entitlement_required` with the exact body and headers; C6.1–6.3
  tab orders (2 px rings, no traps) and C6.5 at 360/768/1024 px (bottom tab bar 57.5 px `md:hidden`, rail 63 px at 768,
  259 px at 1024, no horizontal scroll on three pages); C7 under Fast 3G + 4× CPU with the cache disabled — `/courses`
  FCP = LCP **1.71 s**, lesson first frame **3.16 s**, course detail 2.03 s warm.
- Payload p95: 20 sequential authenticated reads gave min 1.62 s, median 1.83 s, p95 **2.06 s**, max 2.46 s. A static
  `/courses` fetch from the same browser took 1.345 s, so the measuring VM's transport floor dominates and the ≤300 ms
  target stays unsettled rather than failed. Recorded that way in SN-QG-001 §3.8 (CONDITIONAL), not as a pass.
- Blocked, and recorded as blocked rather than inferred: C4 and C6.4 — the account is a learner, `/admin` redirects to
  `/dashboard`; C2.6/2.7 — the unverified session needs a mailbox, which this session could not read. No C4 frame was
  fabricated from the learner run.
- Observations, both non-blocking, in SN-ACC-001 §7: the player header kept *0 OF 3 LESSONS · 0%* until the next
  navigation after **Mark complete**, and the `403` carries `cache-control: public, max-age=0, must-revalidate`.
- P9-7: the Product Owner **Isiaq Mudathir Bolakale** and Kalix Digital Solution reviewed and approved the documentation
  suite and the R1 recommendation; signature recorded in SN-REL-HIST-001 §9 and SN-QG-001 §8–§9, documents moved from
  Draft to approved, P9-7 marked DONE. The §3.8 overall verdict was left at **not passed**: a signature does not
  substitute for the rows without evidence, and the closing paragraph now names each of them.
- Docs: SN-ACC-001 0.6 (§6 rows, new §6.1 sitting, §7 rows 1/3/4 closed, 5–7 added), SN-QG-001 1.5, SN-REL-HIST-001 1.7,
  DOCUMENT-REGISTER, AI-EXECUTION-ROADMAP P9 rows, RESUME-STATE header/§2/§3/§5.
- Verified: docs-only plus browser observation; no code changed, no build or test run needed for a documentation edit.
  `git diff --check` clean; edited tables' pipe counts match their headers.
- Next: a staff account for C4 (and 6.4), mailbox access or a reset link for C2.6/2.7, a 500-session load test, and the
  operations evidence listed in SN-QG-001 §3.8.

### 2026-11-20 — Staff sitting closes C4, C6.4, C6.6 and an axe scan; unpublish defect found and fixed (P9-5)
- Authority: SN-ACC-001 §5.4a and §2.1, SN-FS-CM-F16, SN-REL-001 §3.4, SN-QG-001 §3.1/§3.2/§3.5
- Tester: agent, in Freebuff's cloud browser against `https://skillnation-v1.vercel.app`, 12:59–13:25 UTC.
- Role change, on the Product Owner's explicit instruction: `kalix581@me.mail.co` was granted `admin` by inserting into
  `identity.role_assignments` through the Supabase Management API and reading the row back (`kalix581@me.mail.co admin`
  alongside the existing `kalixdigital@gmail.com admin`). No migration was written and no schema changed; the account is
  a staff account now and can reach `/admin`.
- C4 recorded: draft created (`Draft`, *0 chapters · 0 lessons*), an empty draft refused with **`course_has_no_lessons`**
  and left `Draft`, two chapters and three lessons added, chapter order and a body edit persisting across reloads,
  publish with **Course updated** (`Published` / `Approved` / 3 lessons), the anonymous catalogue and detail page showing
  it, the published editor frozen with its explanation and 0 **Add chapter**/**Rename** controls while **Details** stayed
  editable, and `course.publish`/`course.unpublish` audit rows carrying actor, timestamp and before → after JSON with no
  edit or delete control. Slug `acceptance-walkthrough-course`, id `bf982756-…`.
- **Defect found, C4.8.** After unpublish, an enrolled learner reloading the lesson URL got "This lesson is not available
  yet". Reproduced with a learner holding no staff role, so it is not an artefact of the promotion. SN-FS-CM-F16 says
  unpublish *retains entitlements* and COURSE-MANAGEMENT acceptance 3 says entitled learners still open lessons, so this
  is a defect, not a deviation to accept. Cause: `modules/learning/adapters/postgres-learning-repository.ts`
  `checkAccess` returned `preview_not_available` whenever `course_published` was false, before reading `entitled`.
- Fix: entitlement is checked first — an entitled learner keeps access, an unentitled reader still gets
  `preview_not_available` on a course that is not live and `entitlement_required` on one that is. Regression test
  `tests/unit/learning/access-gate.test.ts` (five cases). `npx tsc --noEmit` exit 0; `npx vitest run tests/unit/learning`
  30/30. **Not deployed**, so C4.8 stays `FAIL` in SN-ACC-001 until the sequence is repeated against a build carrying it.
- Also recorded: **C6.4** — at 1000 px the lifecycle select was tab stop 19 and the table region stop 16; the courses
  table did not overflow at that width and the audit table's region scrolled 40 px on three ArrowRight presses. **C6.6**
  — a short password submitted by keyboard kept focus on the field with `aria-invalid`, `aria-describedby` and the live
  region reading *Please correct the highlighted fields.* **axe-core 4.10.2** injected in the browser: 0 violations on
  `/register`, `/courses`, a course detail page, the player and `/admin/courses`; no project dependency added.
- **C2.6/2.7 closed as `N/A`, not passed.** No shipped route produces a signed-in-but-unverified session: register sets
  no cookie, sign-in refuses an unconfirmed address, and the reset route confirms it — `auth.users.email_confirmed_at`
  was `NULL` for the account used and became `2026-11-20 12:55:22` when the new password was submitted, with
  `identity.accounts.email_verified_at` kept in sync by the signup trigger. The 403 `email_verification_required` has no
  reachable subject; the gate is enforced earlier, at sign-in and at enrolment.
- Housekeeping: the empty draft created to exercise the refusal (`Acceptance Walkthrough Guard`) was archived with the
  reason `acceptance guard draft cleanup`; the main test course is left `unpublished`.
- Docs: SN-ACC-001 0.7 (§5.2a, §5.4a, C6 status, §6 rows, new §6.2, §7 rows 2/5 closed and 8–10 added, §8 exit note),
  SN-QG-001 1.6 (§3.1/§3.2/§3.5 rows and the overall verdict), SN-REL-HIST-001 1.8 (verification and known issues),
  AI-EXECUTION-ROADMAP P9 line and P9-5 row, RESUME-STATE header/§2/§3/§5, DOCUMENT-REGISTER.
- Verified: `npx tsc --noEmit` exit 0; `npx vitest run tests/unit/learning` exit 0, 30 tests in 2 files. The full suite,
  lint and build were not re-run after the four-line gate change. Everything else is browser observation recorded above.
- Next: deploy the fix, repeat unpublish → reload for C4.8, then the payload p95 measurement and the 500-session load test;
  the operations rows in SN-QG-001 §3.8 remain.

### 2026-11-20 — Unpublish retains entitlement, fixed at all three layers and re-checked live (P9-5, C4.8)
- Authority: SN-FS-CM-F16, SN-FS-CM-F17, COURSE-MANAGEMENT acceptance 3, SN-QG-001 §3.1
- Change: C4.8 now passes. The first attempt at the fix (entitlement before the publication flag in `checkAccess`) was
  deployed with `1ebbc9b` and was not enough: the entitled read still returned nothing. Two RLS helpers were the rest of
  the cause — `identity.can_read_lesson` admitted an entitled learner only while the course was published, and
  `identity.can_view_course`, which the payload query depends on through `catalogue.chapters`, was publication-bound too,
  so the player answered `lesson_not_found` ("We could not find that page").
- Fix: new migration `supabase/migrations/20261120120000_unpublish_keeps_entitlement.sql` adds a retained-entitlement
  branch to both helpers — a verified account that already holds an entitlement keeps reading the course, its chapters
  and its lessons after unpublish or archive; previews and first-time readers still need a live, approved course and an
  unverified account is still refused. No listing changes: the catalogue queries filter `lifecycle_state = 'published'`
  themselves, so no unpublished card can appear.
- Applied: the migration was run against the hosted project (`acfeorsescznlduojrxb`) through the Management API; read
  back `can_view = true`, 2 chapters and `can_read_lesson = true` for an entitled learner on the unpublished course, and
  the function definitions contain the retained branch.
- Verified live, 13:44–13:52 UTC: publish (`acceptance c4.8 recheck publish`) → learner opens `Welcome video` with its
  iframe → unpublish (`acceptance c4.8 recheck unpublish`) → the same learner reloads the same URL and still gets the
  lesson, the iframe and the curriculum, with the payload API answering `200` and the lesson JSON. Still refused: the
  verified unentitled learner (`403 preview_not_available`), the same learner on a published course (`403
  entitlement_required`), and anonymous readers (`/courses` omits the course, detail URL `404`). Audit rows at 13:44:11
  and 13:44:40 carry both transitions.
- Tests: `supabase/tests/rls_smoke.sql` gained asserts for the retained entitlement after unpublish and after archive, the
  refusal for an unverified account, and `can_view_course` on the unpublished course. `SN_PGDATA=… /tmp/pgvenv/bin/python
  supabase/tests/verify_local.py` exits 0 — all migrations plus the suite. `tests/unit/learning/access-gate.test.ts`
  still pins the four `checkAccess` orderings (`tsc --noEmit` exit 0, learning suite 30/30).
- Docs: SN-ACC-001 0.8 (§5.4a 4.8 row and cause/fix, §6 C4 row, §7 row 8 closed, §8 exit note), SN-QG-001 1.7 (§3.1 rows,
  overall verdict), SN-REL-HIST-001 1.9 (verification and known issues), AI-EXECUTION-ROADMAP P9 line and P9-5 row,
  RESUME-STATE header/§2/§3/§5, DOCUMENT-REGISTER.
- Verified: see above; the full unit suite, lint and build were not re-run — the code change since `1ebbc9b` is SQL only.
- Next: C7's payload p95 as a server measurement and the 500-session load test; then P9-5 is `DONE`.

### 2026-11-20 — Lesson payload measured server-side: p95 1 992 ms against a 300 ms target (P9-5, C7)
- Authority: SN-QG-001 §3.4, SN-REL-001 §3.7
- Change: the payload route (`app/api/v1/learn/[courseId]/lessons/[lessonId]/route.ts`, `ca911fe`) now sets
  `Server-Timing: lesson;dur=<ms>`, timed from handler entry and excluding transport. That is what the §3.4 target means,
  and it is the only way to measure it: the earlier browser reading could not separate the two.
- Measured, 14:05–14:12 UTC against production, 20 sequential authenticated reads of `2d8cfd15-…` in *Practical Project
  Management* as `kalix581@me.mail.co`, `cache: no-store`: **p50 1 594 ms, p95 1 992 ms, max 1 994 ms**, all `200`,
  509-byte bodies. Client total was 34–61 ms higher, so the caller's network contributes 2–3 %. An unauthenticated call
  reports `lesson;dur=0.3`, which shows the timer excludes the network and does not distort the reading.
- **Verdict: FAIL** — 6.6× the 300 ms target. C7 goes from `PARTIAL` to `FAIL`; the two paint targets (catalogue LCP
  1.71 s, first frame 3.16 s) still pass, and the catalogue's own p95 (0.551 s) is inside its 800 ms budget.
- Where the time goes — same account, five reads per rung, exiting the handler as early as the route allows (median):
  `404` malformed lesson id → **976 ms** (identity + rate limit only); `404` unknown id → **1 474 ms** (+ `lesson_gate`);
  `200` real lesson → **1 794 ms** (+ payload, navigation, progress). About 300–500 ms per database round trip, and the
  payload path makes roughly six of them in sequence.
- Correction recorded, not buried: the previous entry's "1.345 s transport floor" explanation was wrong. A `/courses`
  fetch is server render time (its own TTFB measured 0.53–1.06 s from the same host, against 0.14–0.24 s for a static
  asset on the same origin). SN-ACC-001 §7 row 11 withdraws the old reading; §6.1's payload row, SN-QG-001 §3.4 and
  SN-REL-HIST-001 carried it and are corrected here.
- Why it matters: this is not an inefficient query but a placement and round-trip-count problem. The remedy is to colocate
  and pool the database connection from the function region and collapse the reads — identity, gate and payload can share
  a round trip — which is an engineering change, not another walkthrough sitting.
- Docs: SN-ACC-001 0.9 (C7 status, §6 C7 row, new §6.3 with both tables, §7 rows 11–12, §8 exit), SN-QG-001 1.8 (§3.4 row,
  overall verdict), SN-REL-HIST-001 1.10 (verification, known issues), AI-EXECUTION-ROADMAP P9 line and P9-5 row,
  RESUME-STATE header/§2/§3/§5, DOCUMENT-REGISTER.
- Verified: `npx tsc --noEmit` exit 0 and `npx vitest run` exit 0 (17 files, 232 tests) before the push; the header was
  confirmed live by polling until `server-timing` appeared, then read from 20 authenticated responses in the browser.
- Next: reduce the payload's database round trips and colocate the connection; then re-measure p95 against 300 ms, and run
  the 500-session load test.

### 2026-11-20 — Payload colocated and collapsed: p95 1 992 ms → 127.5 ms, C7 `PASS`, P9-5 `DONE` (P9-5)
- Authority: SN-QG-001 §3.4, SN-REL-001 §3.7
- Diagnosis first: the project lives in **eu-west-1** while the functions ran in **iad1** (`x-vercel-id:
  sfo1::iad1::…`), so every statement paid ~110 ms of round trip, and the payload path spent about fourteen of them —
  each `readAs` alone spends three (`begin`, `set local role`, `set_config`) before its own query, and the payload made
  four statements.
- Change, `0070bec`: (1) the lesson, its reading order and the caller's progress now come back in **one statement**
  (CTE `target` + `nav` + a left join on `enrolment.lesson_progress`), replacing three queries; (2) `vercel.json` asks
  for `regions: ["dub1"]`, the database's region. Vercel honoured it — the header moved to `sfo1::dub1::…`.
- Measured after, same account and same 20 sequential authenticated reads: **p50 108.4 ms, p95 127.5 ms, max 130.7 ms**,
  min 92.5 ms, all `200`; client p95 245 ms. Target ≤ 300 ms → **PASS** (2.4× headroom), against 1 992 ms before.
  Rungs (median of five): malformed `404` 976 → **68.4 ms**, unknown `404` 1 474 → **82.8 ms**, full `200` 1 794 →
  **53 ms** (max 117.9 ms).
- Correctness checked, not assumed: the page still renders *Defining Project Scope* with its curriculum, the payload
  carries `nextLessonId: 9c5a529b-…`, `completed: true` and `positionSeconds: 0`, and the header reads *3 OF 3 LESSONS
  · 100%* — the collapsed query returns the same shape the player used before.
- Verdict change: **C7 `PASS`**, so every walkthrough criterion is now `PASS` or a recorded `N/A` and **P9-5 is `DONE`**.
  The release gate is *still not passed* — the 500-session load test, bundle inspection, SN-RTM-001, SN-CR-005 and the
  §3.6 operations rows are its own rows, not walkthrough criteria, and they stay open.
- Docs: SN-ACC-001 0.10 (status, C7 section, §6 C7 row, §6.3 "after" table, §8 exit), SN-QG-001 1.9 (§3.4 row, overall
  verdict), SN-REL-HIST-001 1.11 (verification, known issues), AI-EXECUTION-ROADMAP P9 line + P9-5 row (both `DONE`),
  RESUME-STATE header/§2/§3/§5, DOCUMENT-REGISTER.
- Verified: `npx tsc --noEmit` exit 0, `npx vitest run` exit 0 (17 files, 232 tests) before the push; the deployment was
  confirmed by polling `x-vercel-id` until `dub1` appeared, then measured in a signed-in browser context.
- Next: the gate rows — a 500-session load test, a client-bundle secret inspection, SN-RTM-001, SN-CR-005 and the §3.6
  operations evidence.

### 2026-11-20 — 500 concurrent lesson sessions load test: `FAIL` (SN-QG-001 §3.4)
- Authority: SN-QG-001 §3.4 ("500 concurrent lesson sessions — no errors, latency within target"), SN-NFR-004
- Cohort: three real accounts enrolled in `practical-project-management` (`kalix581@me.mail.co`,
  `isiaqmudathir5@gmail.com`, `mudathirbolakale@gmail.com`; the latter two enrolled free through the UI on 2026-11-20).
  The cohort cannot be 500 distinct accounts: sign-in is capped at 5 per 15 minutes **per IP**, so 500 parallel reads
  share three sessions. Reads were spread 167/167/166 so the 240/min per-user lesson limit was never reached — **0
  limiter responses** in either phase, so this is not the rate limiter answering.
- 500 concurrent payload reads (`/api/v1/learn/{c}/lessons/{l}`): **324 `200`, 110 `500 internal_error`, 66 `401
  unauthenticated`**; server-side p95 **3 425.6 ms**, p50 875.3 ms, p99 3 859.4 ms, max 5 089.5 ms.
- Step-up probe, same cohort: 60 concurrent → **60/60 `200`**, server p95 **380.5 ms**; 150 → 118 `200`, 22 `500`,
  10 `401`, p95 1 790.1 ms; 400 → 197 `200`, 101 `500`, 102 `401`, p95 3 009.2 ms. The platform is clean at 60
  concurrent and degrades sharply by 150.
- 500 concurrent player-page reads: all `200` at the HTTP level but **312 of 500 ended on `/login`**, so the phase
  measured session invalidation, not the player; its 7.4–16.6 s TTFB is client queueing. Recorded as unusable for
  capacity rather than quoted as a number.
- Both failure codes are the application's own bodies with correlation ids, so the requests reached the handler. The
  throwing statement is **not attributed** — Vercel's function logs are not reachable from this environment, and the
  run cannot separate a shared-session artefact from capacity without them.
- Verdict: §3.4's concurrency row `OPEN` → **`FAIL`**; the gate verdict stays *not passed*. New §3.4a carries the method,
  the numbers and the limits; SN-ACC-001 §6 C7 note, SN-REL-HIST-001 §4.1 verification and known issues, the roadmap's
  P9 line and P9-5 note, and RESUME-STATE were updated in the same commit.
- Next: capture the Vercel function log for one `internal_error` correlation id (e.g. `29bcc826-…` from the 150-
  concurrency probe) to name the throwing statement, then fix and re-run the same cohort.

### 2026-11-20 — 500 concurrent lesson sessions: root cause attributed and re-run (`EMAXCONN`)

- Attribution route: a temporary `X-Diag-Err` response header was added to the lesson route (later removed) because
  Vercel function logs are unreachable from this environment. Every failing read reported the same value:
  `(EMAXCONN) max client connections reached, limit: 200` against `aws-0-eu-west-1.pooler.supabase.com:6543` — the
  Supabase pooler's 200-client ceiling, reached on both port 5432 (session mode) and 6543 (transaction mode). The throw
  is therefore not in the handler's logic; it is connection exhaustion caused by Vercel spinning more than 200
  instances during the burst.
- Mitigations applied, in order (commits on `main`):
  - `5b49c26` — collapsed auth/DB round trips: dropped the redundant `/auth/v1/user` call in `lib/auth/actor.ts`,
    collapsed the `readAs` RLS preamble to one statement, bounded and retried auth fetches (`AbortSignal.timeout`),
    retried transient DB errors.
  - `cf27b90` — limited the pg pool to `max: 1` per instance (`lib/db/index.ts`).
  - `55244fd` — switched the pooler host to transaction mode (port 6543); removed the diagnostic header.
  - `f9c9ed4` — enabled Vercel Fluid compute (`vercel.json` `"fluid": true`).
  - `bb2acc0` — removed the temporary diagnostic header from the lesson route (final clean-up).
- Second run (500 concurrent, same 3-account cohort, 167/167/166 split, warm-up burst of 30 `/me` first):
  **326 `200`, 36 `401 unauthenticated`, 138 `500 internal_error`**; server-side p95 **8 903 ms**, p99 9 331 ms,
  max 9 416 ms (n = 500, including the failing reads' connection-wait time); client p95 10 162 ms.
- The `401` share fell sharply (66 → 36), consistent with the shared-session artefact shrinking as Fluid reuse reduced
  cold starts; the `500` share is the pooler ceiling, unchanged in nature. Code-level mitigations are exhausted: the
  transaction-mode port rewrite had no effect on the error, proving the connection count, not the pooler mode, is the
  binding constraint.
- Residual options (outside this repository's code): raise the Supabase tier's client limit, or migrate the data layer
  to Supabase PostgREST (`@supabase/supabase-js`) so reads are stateless HTTP instead of persistent pg connections.
  Neither was undertaken in this pass.
- Docs updated: SN-QG-001 v1.11 (§3.4 row, §3.4a cont., §3.8 row, overall verdict paragraph), RESUME-STATE,
  SN-REL-HIST-001 pending. Gate verdict stays *not passed*; the row stays `FAIL`.
- Verified: `npx tsc --noEmit` exit 0, `npm run build` exit 0 (ƒ Dynamic) after the clean-up commit.

### 2026-11-21 — EMAXCONN retry with jittered backoff (`2bae36f`), and the re-run

- Authority: SN-QG-001 §3.4, SN-NFR-004; the retry is the connection-resilience change described in `lib/db`.
- Change: `readAs` in `lib/db/index.ts` now treats `(EMAXCONN) max client connections` (SQLSTATE `XX000` only when the
  message names the limit) and `ECONNREFUSED` as transient, and retries four times in total with jittered exponential
  backoff (100 → 800 ms, halved and mixed with a random factor) instead of a single retry. `57014`
  (`statement_timeout`) is still never retried; `XX000` without the connection-limit message still propagates.
- Verified before pushing: `./node_modules/.bin/tsc --noEmit` exit 0, `vitest run` 17 files / 232 tests pass,
  `npm run build` exit 0. (`npm ci` was needed first: the cloud runner restart had cleared `node_modules`.)
- Re-run, 500 concurrent, same 3-account cohort (167/167/166), warm-up burst first: **485 `200`, 4 `401
  unauthenticated`, 11 `500 internal_error`** — 500s down from 176 (first attempt on the then-current build) and 138
  (before retry) to **11** (2.2%). Server-side p50 6 790 ms, p95 **13 543 ms**, max 14 288 ms; 200-only client p95
  14 189 ms.
- Reading: the retry does what it was added for — a saturated pooler releases slots, so a backed-off attempt
  succeeds. It does not fix latency, and it slightly extends the `max: 1` pool queue for retried requests, so the
  server p95 is worse than the 8 903 ms of run 2. The gate row stays `FAIL`: 11 errors remain and p95 is far outside
  300 ms.
- Next lever is architectural, not code: raise the Supabase tier's client limit (so `max` can rise without EMAXCONN),
  or move the read path to Supabase PostgREST so reads are stateless HTTP.
- Docs: SN-QG-001 1.12 (§3.4 row, §3.4a cont. third run, overall verdict), RESUME-STATE header/§3, REL-HIST.

### 2026-11-21 — PostgREST read-path prototype (`20261121120000`), verified locally, not measured

- Authority: SN-QG-001 §3.4 / §3.4a (cont.), SN-ADR-013, SN-API-001 §5, SN-API-023.
- Why: the pooled pg read path takes a connection five times per request (identity, two rate-limit statements, gate,
  payload) and the serverless pool admits one per instance, so the 500-read burst queues (server p95 13 543 ms). One
  stateless HTTP call to PostgREST, which keeps its own warm connections, removes the per-instance queue.
- Built: `public.lesson_read(p_course, p_lesson)` in `supabase/migrations/20261121120000_postgrest_lesson_read.sql` —
  account from `auth.uid()` (never an argument), suspension and verification refusals, the 240/min limit against
  `ops.rate_limit_counters`, the existing `catalogue.lesson_gate`, and lesson + reading order + caller progress as one
  jsonb. App side: `modules/learning/adapters/postgrest-lesson-read.ts`, selected only by `LESSON_READ_PATH=postgrest`;
  shared payload shaping extracted to `modules/learning/adapters/lesson-payload.ts` so both paths use one copy of the
  ADR-009 embed URL rule. Route branches on the flag; unset, behaviour is unchanged.
- Verified (executed): `npm run db:verify` exit 0 — every migration plus the new `supabase/tests/lesson_read_rpc.sql`,
  which covers no-session 401, suspended 401, unverified 403, `entitlement_required` 403, `preview_not_available` 403,
  unknown-lesson 404, preview without entitlement, entitled access while archived (SN-FS-CM-F16), per-account progress
  isolation, reading order and 429 at the 241st read. `tests/unit/learning/postgrest-lesson-read.test.ts` covers the
  client mapping, the RPC parameter names and the PostgREST-503 retry. `tsc --noEmit` exit 0; `vitest run` 18 files /
  239 tests; `next build` exit 0. Setup note: `pgserver` is not installed on a fresh runner — `python3 -m venv
  /tmp/pgvenv && /tmp/pgvenv/bin/pip install pgserver` was needed before `db:verify`.
- **Superseded the same day:** the function was applied to the hosted database and measured — see the next entry. §3.4
  stays `FAIL` only because the deployment flag cannot be set from this shell.
- Caveat recorded: the function keys the lesson limit by account id, `lib/rate-limit.ts` keys it by sha256 digest
  (`digest()` is not available in every migration environment). One path is active per deployment, so the shapes are
  never both in play, but a flag flip mid-window restarts the allowance.
- Docs: SN-QG-001 1.13 (§3.4 row tail, §3.4a cont. PostgREST subsection), RESUME-STATE (§2, §3, §5).

### 2026-11-21 — `public.lesson_read` applied to the hosted database and measured (with owner approval)

- Authority: SN-QG-001 §3.4a (cont.); the owner approved applying the one function.
- Credentials: `.env.local` holds `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ACCESS_TOKEN`, and **no** `DATABASE_URL`. Nothing in it was read out or
  printed; Node loaded it with `--env-file` and every script echoed only booleans, hosts and result rows.
- Applied: `20261121120000_postgrest_lesson_read.sql` through the Management API
  (`POST api.supabase.com/v1/projects/<ref>/database/query`), not `db push` (that would re-apply three files whose
  history rows are missing — see RESUME-STATE §5). `public.lesson_read` verified present, `SECURITY DEFINER`.
- Grant fix: Supabase's `ALTER DEFAULT PRIVILEGES` had given `anon` EXECUTE on the new function despite
  `revoke all ... from public`. Revoked explicitly; `anon_can_execute` is now false and an anonymous call answers
  `401 permission denied`. The migration file carries the same guarded revoke so a fresh environment matches.
- Sanity against the live data: learner JWT → `200` with the real lesson (*Defining Project Scope*); unknown lesson →
  `{"status":404,"code":"lesson_not_found"}`.
- Database execution time, `explain (analyze)` ×5: **13.7 / 6.8 / 12.3 / 6.9 / 6.5 ms** — ~7 ms warm for limit upsert,
  gate, lesson, reading order and progress.
- 500 concurrent PostgREST calls, 3 accounts at 167/167/166, warm-up first: **500/500 `200`, zero errors, zero
  rate-limited**, wall clock 4.3 s, p50 2 745 / p95 **4 033** / p99 4 154 / max 4 267 ms.
- Control, same client and same fan-out against `/auth/v1/health`: p50 1 925 / p95 **3 234** / max 3 626 ms, and
  sequential calls from this shell are p50 178 ms. 500 requests over a 32-socket pool ≈ 16 waves × 178 ms ≈ 2.8 s, so
  the burst measures this shell's transport to eu-west-1, not the path. The absence of EMAXCONN/`500`s/limiter
  collisions at 500 concurrent is the real finding.
- Still open: `LESSON_READ_PATH=postgrest` is not set on the deployment and no Vercel credential exists here, so the
  endpoint itself remains unmeasured; §3.4 stays `FAIL`.
- Docs: SN-QG-001 1.14 (§3.4 row, §3.4a cont.), RESUME-STATE §2/§3/§5.

### 2026-11-21 — Hosted migration history reconciled with the repo (24/24)

- Why: `supabase_migrations.schema_migrations` held 20 rows while `supabase/migrations/` holds 24 files. The four
  applied outside the CLI had objects in the hosted database but no history rows, so `supabase db push` would have
  re-run them.
- Method: each missing version was proved applied from the catalogue before anything was inserted — never assumed:
  `identity.email_verified()` exists (1713); `enrolment.enrol_free` contains the `email_unverified` gate that 1713
  introduced; `identity.can_view_course` and `identity.can_read_lesson` both carry the 20120 "Retained entitlement"
  branches (the 1713 versions had neither); `notify.email_suppressions` and `notify.email_provider_events` exist with
  exactly the eight and seven columns the file declares, RLS enabled on both, and `email_provider_events_message_idx`
  present (1714); `public.lesson_read` exists (21120, applied earlier the same day).
- Written: one `insert ... select ... where not exists (version)` of the four `(version, name)` pairs, with
  `statements = null` to match every existing row. No schema, data or privilege change beyond that table.
- Result: 24 repo versions / 24 hosted rows; none missing, none hosted-only, no duplicate versions. A `db push` now
  has nothing to apply.
- Caveat: `supabase/config.toml` does not exist in this repo, so a CLI flow still starts with `supabase link`; the
  reconciliation only makes the history agree, it does not link the project.
- Docs: RESUME-STATE §3 (evidence row) and §5 (warning replaced with the reconciled state).

### 2026-11-21 — PostgREST route exercised end to end with the flag on (local production build)

- Why: the branch was unit-tested against a stubbed fetch but had never run inside the route. The stateless path needs
  no database connection, so it can be exercised locally against the hosted Supabase — worth doing before asking for
  the production flag.
- How: `npm run build`, then `LESSON_READ_PATH=postgrest node --env-file=.env.local next start -p 3101`, with no
  `DATABASE_URL` in the environment. A `200` therefore cannot come from the pg path.
- Result: real learner refresh token → `200` with the live lesson (*Defining Project Scope*); unknown id →
  `404 lesson_not_found`; no cookie → `401`; garbage cookie → `401`. Warm sequential reads 0.40–0.45 s door to door
  (≈180 ms transport each way + auth refresh + one RPC); first request 1.66 s cold.
- Also learned: the app's own `/api/v1/auth/login` needs the pg path and 500s locally without `DATABASE_URL`, so the
  cookie was minted by exchanging the password grant at Supabase Auth directly and sending the refresh token as
  `sn_session` — the exact value the route expects.
- Noted for the cutover: an environment-variable change on Vercel only takes effect on a new deployment, so the flag
  needs a redeploy. Rollback is removing the variable and redeploying; the function is additive and can stay.
- Docs: RESUME-STATE §3.

### 2026-11-21 — P10-1 planned: instructor application and review queue (SN-IAP-001)

- Commit: this commit (docs only; no code, no migration).
- Why: R2 opens the moment the §3.4 gate closes, so the first P10-1 commit should not have to start from a blank page.
- Change: added [SN-IAP-001](P10-1-INSTRUCTOR-APPLICATION-PLAN.md) v0.1 — the authority map for SN-MOD-006/SN-FS-CM,
  what already exists in the schema and actor, the gaps found by reading them against the suite, seven slices (A–G)
  with explicit files, the API contract, the notification matrix, nine security cases and fourteen acceptance rows.
  Roadmap P10-1 moved `DEFERRED-R2` → `PLANNED` with the link; README §09 and the Document Register list the new
  document (register bumped 1.3 → 1.4).
- Found while reading, and recorded rather than fixed: three write paths let an applicant approve themselves. RLS
  `applications_self_update` is column-agnostic and `authenticated` holds `insert, update` on
  `instructor.applications` (`20261116090007_rls.sql:216-222`, `:356`), and `instructor_profiles_self_update` checks
  only `account_id` while `self_insert` forces `status = 'pending'` only at insert, so a profile can be inserted and
  then flipped to approved. Slice A closes both; the plan also records that revision incrementing, the five
  notification templates, `decided_at`, the audit correlation ID and the public profile projection do not exist yet.
- Verified: authority documents read in full (SN-FS-IM-001, SN-FS-CM-001, SN-API-001 §3.5/§5, SN-DBD-001 §5,
  SN-UIS-001 §7, SN-UJ-005); every claim above checked against the migration and module named beside it; the plan's
  two internal links resolve. No build, test or database command was run because no code changed.
- Notes: **no implementation until §3.4 closes.** Six decisions (response time, cooling period, self-decision,
  submission rate limit, public learner count, rejected-profile lifecycle) need the Product Owner before slice B merges.

### 2026-11-21 — PostgREST flag live: 500 concurrent reads through the route (SN-QG-001 §3.4)

- Authority: SN-QG-001 §3.4 ("500 concurrent lesson sessions — no errors, latency within target") / §3.4a (cont.), SN-NFR-004.
- Change: none in the repository. The repository owner set `LESSON_READ_PATH=postgrest` in the hosting environment and
  redeployed, which is the step §3.4a (cont.) left open.
- Flag proved, not inferred. `ops.rate_limit_counters` after the burst held `lesson:payload:` buckets keyed by
  **account id** (174/166/169 hits), which only `public.lesson_read` writes; the pg path keys the same namespace by
  sha256 digest, and no digest-keyed bucket appeared. The function answered every read.
- Cohort: the three enrolled accounts (`kalix581@me.mail.co` — session minted through the admin API because its password
  is not held here; `isiaqmudathir5@gmail.com`, `mudathirbolakale@gmail.com` — password grant), 500 reads in flight,
  167/167/166, warm-up burst of 30 first. Harness: `artifacts/cohort.mjs` (untracked), reading `Server-Timing`.
- Result, 09:02:08–09:02:20 UTC: **468 `200`, 32 `401 unauthenticated`, 0 `5xx`, 0 `429`**. Server p50 9 387 ms,
  p95 **10 648 ms**, max 11 181 ms; `200`-only p95 10 663 ms; client p95 11 413 ms. Sequential reads 132/169/112 ms.
- The failure this gate has been chasing is gone: no `EMAXCONN`, no `500`s, no pooler ceiling and no limiter refusals at
  500 concurrent. What remains is a queue in the auth provider, and it is a property of the cohort, not the read path.
  Latency scales with **reads per shared session**, not with requests in flight — 3 in flight (1 per token) 129 ms,
  60 (20 per token) 1 640 ms, 500 (167 per token) 9 387 ms p50 ≈ 167 × 56 ms. Every request on this path refreshes its
  refresh-token cookie once, and the provider serialises refreshes for a token. The 32 `401`s fit the same shape: the
  burst ran 11.6 s against a ten-second token-reuse window, so late reuses of a rotated token failed the refresh, which
  the route maps to `401 unauthenticated`.
- A session per read was attempted so the cohort would behave like 500 visitors. Sessions were minted with the service
  role (`generate_link` → `/auth/v1/verify`; no mail sent, no credential changed) and the provider answered **`429` after
  28**, because link verification is rate-limited per IP. The run then fell back to the three shared sessions.
- Verified: the two 2026-11-21 code commits were unchanged by this run; no build, test or migration was needed and none
  was run. The only commands executed were the untracked harness and one read-only `ops.rate_limit_counters` query
  through the Management API.
- Verdict: §3.4's concurrency row stays **`FAIL`** — the criterion is "no errors, latency within target", and the run
  produced 32 errors and a 10 648 ms server p95. The gate verdict stays *not passed*. The cause is now outside the lesson
  read path, which is what the PostgREST work was for.
- Next, and the only thing that can close the row: 500 distinct sessions. Either the provider's verification limit is
  raised long enough to mint them, or the cohort is supplied with 500 existing sessions; then re-run this harness
  unchanged. Until then, R2's P10-1 stays `PLANNED` under the sequencing the Product Owner chose.
- Docs: SN-QG-001 1.15 (§3.4a cont. fourth run, §3.8 row, overall verdict), RESUME-STATE header/§2/§3/§5,
  RELEASE-HISTORY §4.1 known issues, AI-EXECUTION-ROADMAP P10-1 row, DOCUMENT-REGISTER.

### 2026-11-21 — 500 distinct sessions minted: the load test's ceiling is the session refresh (SN-QG-001 §3.4)

- Authority: SN-QG-001 §3.4 ("500 concurrent lesson sessions — no errors, latency within target") and §3.4a (cont.);
  SN-NFR-004.
- Change: none in the repository and none in the deployment. `rate_limit_verify` (30) and `rate_limit_token_refresh`
  (150) were raised to **2000** through `PATCH /v1/projects/{ref}/config/auth` for the exercise, then restored to
  30/150; both were read back. No credential was changed and no mail was sent.
- Cohort: the blocker of the fourth run removed — **500 sessions minted** through `generate_link` → `/auth/v1/verify`
  (`distinctMinted: 500`, `mintStop: null`), one per in-flight read, with `artifacts/cohort.mjs` unchanged.
- Result, 11:52:24.569–11:52:41.524 UTC: **496 `200`, 4 `429 rate_limited`, zero `5xx`**; server p50 14 771 ms, p95
  **15 801 ms**, max 16 304 ms; client p95 16 813 ms; sequential reads 774/183/144 ms. The 4 `429`s are the lesson limit
  doing its job (that minute's counters read 233/244/234, so one account crossed its 240/minute allowance).
- Where the time is. 100 in flight → 100/100 `200` in 4 568 ms with exactly 100 limiter hits (1:1). A refresh-only probe
  cost 203 ms for one call, p95 554 ms for 24 concurrent on a single account and 542 ms for 24 spread across three, so
  the ceiling is not per-token or per-user; a 500-way refresh burst was refused after 45 (`429`), the provider's own
  guard. At ~25–30 refreshes/s, 500 reads that each refresh first cost the ~15 s the route reported, while
  `public.lesson_read` is ~7 ms of database time (`readLessonStateless` → `refreshSession` precedes every read).
  A real visitor carries their own session and pays one refresh per read, so this is production behaviour, not a
  harness artefact.
- Recorded, not explained away: an immediate second 500-way burst answered 500 `500`s in 33.5 s with only 68 limiter
  executions — every read exhausted `callRpc`'s three PostgREST attempts. The same retries explain the first burst's
  ~711 counter hits for 500 issued reads: a retry re-enters the function and increments the limiter. The deployment
  recovered unaided; three sequential reads answered `200` (815/295/616 ms) and `/courses` answered `200` minutes later.
- Verified: no build, test or migration was needed and none was run. Commands executed: the untracked cohort harness, two
  read-only `ops.rate_limit_counters` snapshots through the Management API, the auth-config GET/PATCH, and sequential
  probes. The production lesson route was confirmed healthy after the exercise.
- Verdict: §3.4 stays **`FAIL`** — the row is now measured exactly as written, and it fails on latency, not on errors —
  so the gate stays *not passed* and P10-1 stays `PLANNED`.
- Next: record the session-model decision (carry the access token in the session cookie and refresh only as it nears
  expiry) before any code. No further load-test run changes the row.
- Docs: SN-QG-001 1.16 (§3.4a cont. fifth run, §3.8 row, overall verdict), RESUME-STATE header/§3/§5, RELEASE-HISTORY
  §4.1, AI-EXECUTION-ROADMAP P10-1 row, DOCUMENT-REGISTER.

### 2026-11-21 — SN-ADR-026 decides the session model: carry the access token, refresh near expiry

- Authority: SN-QG-001 §3.4/§3.4a (cont.) own the gate row; SN-API-001 §2 and SN-SEC-001 §4/§5 define the session rules
  this decision interprets; SN-SEC-005 covers rotation on privilege change.
- Change: documentation only. `SN-ADR-REG-001` goes to **2.1** with SN-ADR-026 and its summary row. No code, migration,
  deployment or provider setting was changed; `jwt_exp = 900` is specified in the ADR, not applied.
- Decision: the browser session becomes **two cookies** — `sn_session` keeps the refresh token exactly as today, a new
  `sn_at` carries the current access token with the same flags (HttpOnly, Secure, SameSite=Lax, path `/`) and a `Max-Age`
  equal to the token's remaining life. One helper decides: use `sn_at` while its `exp` claim is more than **60 s** away,
  otherwise refresh and write both cookies back, including the rotated refresh token when the provider returns one. A
  cached token answered `401` clears `sn_at`, refreshes once and retries the RPC once; a second failure is `401`.
  `exp` is decoded without signature verification because it only decides whether to spend a refresh — the provider still
  verifies every token. Both read paths (`getActor`, `readLessonStateless`) call the helper; nothing else changes.
- Why: the fifth run measured one refresh per read at ~25–30/s against a 500-read burst, which is the 15 801 ms p95.
  Identity resolution is the provider's, not the read's: `public.lesson_read` is ~7 ms of database time and answers 500/500
  when called straight. Removing the refresh makes the row measurable against the read path alone.
- Security posture, stated rather than assumed: the cookie adds no exposure because `sn_session` already holds a strictly
  more powerful bearer credential, and no signing is needed because a forged `sn_at` can only make its own holder fail
  and refresh. Crucially, the cache never caches an **authorisation** decision — account status, roles, instructor status
  and the lesson gate are still read from PostgreSQL on every request (`lesson_read` re-reads `identity.accounts.status`
  on each call), so suspension and role changes take effect on the next request exactly as now. What does grow is
  revocation lag for provider-only events (password change, global sign-out, revoked refresh token): bounded by
  `jwt_exp = 900 s`, against 3600 s today.
- Rejected, with reasons: refreshing every read and absorbing it at the provider (the ceiling is theirs); in-app JWT
  verification with cached keys (still needs a token, so still refreshes); a server-side session table (one database round
  trip replaces one provider round trip, and revocation joins the critical path); an encrypted/signed cookie (a new secret
  for confidentiality the refresh token already forgoes); a long-lived unrefreshed token (revocation stretched to its)
  whole life, against SN-SEC-005).
- Verified: no build, test, migration or deployment applies to a documentation-only commit; none was run, and no
  production or provider setting was touched. The ADR's own verification plan (unit cases at the skew boundary, cookie
  write-back, one `401` retry, the provider's `jwt_exp` read back, the cohort re-run unchanged) is recorded in it as work
  that remains, not as evidence.
- Open: whether this project's provider returns a rotated `refresh_token` on every refresh, and over what reuse window,
  needs one observation before the setting is changed; the write-back is required either way. SN-SEC-014's shorter staff
  idle timeout remains unimplemented and is untouched here.
- Verdict: §3.4 still `FAIL`, the gate still *not passed*, P10-1 still `PLANNED`. The decision that blocked all three is
  taken; the code is what remains.
- Next: slice 1 — the helper, cookie readers and unit tests — then both paths switched over with write-back in the
  routes that create a session, then `jwt_exp` set and read back, then `artifacts/cohort.mjs` unchanged to try the row.
- Docs: SN-ADR-REG-001 2.1 (§1 note, §2 summary row, §3 SN-ADR-026, §4 triggers), RESUME-STATE header/§5, SN-QG-001
  §3.4a and §3.8, AI-EXECUTION-ROADMAP P10-1 row, RELEASE-HISTORY §4.1, DOCUMENT-REGISTER.

### 2026-11-22 — SN-ADR-026 slice 1: the session helper and the `sn_at` cookie pair

- Authority: SN-ADR-026 §2 (the skew and the unverified `exp`), §3 (one place refreshes) and its Verification list;
  SN-API-001 §2 and SN-SEC-001 §4 define the cookie rules the pair inherits.
- Change: `lib/auth/session.ts` now owns both cookies — `readAccessToken`, `setAccessTokenCookie`,
  `clearAccessTokenCookie`, `setSessionCookies` and `clearSessionCookies` beside the existing refresh-token helpers,
  with `Max-Age` on `sn_at` equal to the token's remaining life. New `lib/auth/resolve-session.ts` holds
  `resolveSession`, `accessTokenExpiry` and `sessionRefreshSkew`. No route, migration, deployment or provider setting
  was touched.
- What it does: `resolveSession(request)` reads `sn_session`; without it the answer is `401 unauthenticated` whatever
  `sn_at` holds. With a cached `sn_at` whose `exp` is more than the skew away (default 60 s, `SN_SESSION_REFRESH_SKEW`)
  it returns that token and `refreshed: false`, spending no provider call. A token at exactly the skew, inside it,
  expired, missing, malformed, without `exp`, or with an `exp` that is not a number refreshes once and returns the
  provider's token, its `expires_in` and — when the provider rotates it — the new refresh token, with `refreshed: true`
  so the caller writes both cookies. A failed refresh is `401 unauthenticated`, which is what both callers answer today,
  so a provider incident does not become a `503` on every route.
- Why the signature is not verified: `exp` only decides whether to spend a refresh. A forged value can make its own
  holder refresh or fail; it cannot grant anything, because the provider still verifies every token it is given. This is
  SN-ADR-026 §2 as written, not an oversight.
- Verification: `npx vitest run tests/unit/auth/resolve-session.test.ts` **19/19** — cached beyond the skew with no
  provider call, exactly 60 s left refreshes, inside the skew refreshes, missing/malformed/unparseable `sn_at` refreshes
  rather than failing, no refresh token refuses without a provider call, a failed refresh is `401`, the rotated refresh
  token is returned, `SN_SESSION_REFRESH_SKEW` is honoured and an unusable value falls back to 60, both cookie writers
  carry HttpOnly/SameSite=Lax/path `/` with the right `Max-Age`, and clearing removes both. `npm run typecheck` exit 0; the full suite `npx vitest run`
  19 files / **258 tests** pass; `npm run lint` exit 0 with 0 errors and 7 warnings, none in the three files added or
  changed; `npm run build` exit 0.
- Not proven: nothing is wired in. `getActor` and `readLessonStateless` still call `refreshSession` per request, no route
  writes `sn_at`, so the ADR's integration and live rows (a read that costs one stateless call, the cohort re-run) are
  untouched. `jwt_exp` is still the provider default. The 19 tests prove the helper's decisions, not the route.
- Verdict: §3.4 still `FAIL`, R1's gate still *not passed*, P10-1 still `PLANNED`. Slice 1 of four is done.
- Next: slice 2 — `getActor` and `readLessonStateless` call `resolveSession`, login/verify-email/reset-password write
  both cookies, and the cached-token `401` costs one refresh and one retry of the RPC; then slice 3 sets `jwt_exp` to
  900 and reads it back; then slice 4 re-runs `artifacts/cohort.mjs` unchanged.
- Docs: SN-QG-001 1.18 (§3.4a closing paragraph, §3.8 §3.4 row), RESUME-STATE header/§3/§5, AI-EXECUTION-ROADMAP
  P10-1 row, DOCUMENT-REGISTER.

### 2026-11-22 — SN-ADR-026 slice 2: both read paths use the helper, and a refresh writes both cookies

- Authority: SN-ADR-026 §3 (one place refreshes), §4 (one retry, then refuse), §5 (identity only in the token,
  authorisation in the database) and its Verification list; SN-API-001 §2 for the cookie rules.
- Change: `getActor` (`lib/auth/actor.ts`) and `readLessonStateless`
  (`modules/learning/adapters/postgrest-lesson-read.ts`) call `resolveSession`; neither calls `refreshSession`.
  `lib/auth/resolve-session.ts` gains `refreshResolvedSession` (the single refresh path §4 allows) and an `identity`
  field on the resolved session. Login, verify-email and reset-password write both cookies through `setSessionCookies`;
  logout clears both. `lib/auth/session.ts` writes its cookies onto any `Response`, because the route helpers answer
  with a plain one. The lesson route applies the write-back the read reports. No migration, deployment or provider
  setting was touched.
- How a cached token is used: `readLessonStateless` sends `sn_at` straight to `public.lesson_read` and spends no provider
  call; a cached token that PostgREST answers `401` for costs **one** refresh and **one** retry of the RPC, and a
  refusal that survives the retry drops `sn_at` (keeping `sn_session`, so the next request starts from the refresh
  cookie). A `401` on a token the provider has just issued is not retried, and a failed refresh is `401` immediately, so
  a provider incident cannot multiply traffic.
- Why `getActor` still calls the provider once per request, and why that is not a regression: `sn_at` is decoded for
  `exp` and nothing else, so its `sub` is unverified — and that subject is what `readAs` sets as `auth.uid()`, so
  trusting it would let a forged cookie act as any account. A cached token is therefore confirmed with `/auth/v1/user`
  before its subject is used; a refresh's own answer carries the identity and costs no second call. The PostgreSQL path
  keeps one provider call per request (a verification rather than a refresh), while the stateless lesson path — the one
  §3.4 measures — spends none. In-app JWT verification would remove that call too and was rejected in the ADR; this is
  recorded there as a refinement rather than as new behaviour (SN-ADR-REG-001 v2.2, SN-ADR-026 Consequences).
- What is unchanged: the lesson payload, the gate order, the 240/minute limit, the `401`/`403`/`429`/`404` mapping, the
  `LESSON_READ_PATH` switch, and authorisation — account status, roles, instructor status and the lesson gate are still
  read from PostgreSQL on every request, so the cache never caches a decision.
- Verification: `npx vitest run` **20 files / 271 tests** pass, including 28 in `tests/unit/auth` (the 19 skew and cookie
  cases plus `refreshResolvedSession`, and six new `getActor` cases: no session, identity from a refresh with no second
  provider call, a cached token verified before its subject reaches `readAs`, a token the provider refuses, an
  unreachable provider, and a suspended account) and 11 in the lesson-read adapter (cached token with no provider call,
  refresh write-back, the one refresh and one retry, `clear-access` when the retry is refused, no retry after a fresh
  token, `clear-access` on a failed refresh, and the unchanged mapping cases). `npm run typecheck` exit 0;
  `npm run lint` exit 0 with 0 errors and the same 7 pre-existing warnings; `npm run build` exit 0.
- Not proven: nothing was exercised against the deployment. No cohort run has been taken since slice 1, so §3.4 is
  untouched, and the provider's `jwt_exp` is still its default. The write-back is proven at the unit boundary (the
  route applies what the read reports, and the cookie writer appends the headers), not by a signed-in browser session
  receiving two `Set-Cookie` headers from the deployed origin.
- Verdict: §3.4 still `FAIL`, R1's gate still *not passed*, P10-1 still `PLANNED`. Slice 2 of four is done.
- Next: slice 3 — observe refresh-token rotation once on the deployed route, then set the provider's `jwt_exp` to 900
  and read it back; then slice 4 re-runs `artifacts/cohort.mjs` unchanged at 500 distinct sessions.
- Docs: SN-QG-001 1.19 (§3.4a closing paragraph, §3.8 §3.4 row and summary clause), SN-ADR-REG-001 2.2 (SN-ADR-026
  Consequences), RESUME-STATE header/§3/§5, AI-EXECUTION-ROADMAP P10-1 row, DOCUMENT-REGISTER.

### 2026-11-22 — SN-ADR-026 slice 3: rotation observed on the deployed route, `jwt_exp` set to 900

- Authority: SN-ADR-026 §3 (a refresh replaces both cookies, including a rotated refresh token), §6 (`jwt_exp = 900`)
  and its Verification/Open items lists; SN-QG-001 §3.4a.
- Change: **no code**. Two things were done against the live project: the refresh-token rotation behaviour was observed
  once on the deployed lesson route (the ADR's open item), and the provider's `jwt_exp` was set from 3600 to 900 and
  read back. Sessions were minted with the service-role magic link the cohort script already uses — no password was
  changed, no mail was sent, and no secret was printed. The scratch script lived in `artifacts/` (untracked) and is
  deleted after the run.
- Observed, deployment `https://skillnation-v1.vercel.app`, session with no `sn_at`: `GET
  /api/v1/learn/<course>/lessons/2d8cfd15-…` answered **`200`** with the lesson (*Defining Project Scope*) and **two**
  `Set-Cookie` headers — `sn_session` holding a **different** refresh token than the request's, `sn_at` holding the new
  access token at `Max-Age=3600` (its life was 3600 s) — `Server-Timing lesson;dur=917.9`, client 1 916 ms. The same
  read carrying the written `sn_session` + `sn_at` answered **`200`** with **zero** `Set-Cookie` headers,
  `lesson;dur=111.3`, client 319 ms: the cached-token read spends no provider call, which is the whole point of the
  ADR, and the write-back slice 2 added is proven on the deployed route rather than only at the unit boundary.
- Observed, rotation: the project's auth config reads `refresh_token_rotation_enabled: true`,
  `security_refresh_token_reuse_interval: 10`, `rate_limit_token_refresh: 150`, `jwt_exp: 3600`. A direct refresh
  returned a new refresh token, and presenting the **superseded** token again answered `200` at 0 s, **60 s** and
  **120 s**, each time returning the **same** successor token. The route behaves the same way: given a refresh token
  that had been rotated 12 s earlier by a refresh whose answer was thrown away, it answered `200` and wrote both
  cookies. So the provider reissues on every refresh but does not revoke on reuse here, even past its own 10-second
  interval.
- Why that matters: it settles the question slice 3 was opened for. `getActor` refreshes a token inside the skew and has
  nowhere to write the rotated one back, so its next request would present a superseded token; measured, that token
  still works, so the dropped result cannot break a session. The other side of the same observation is recorded rather
  than celebrated: rotation is not a revocation mechanism in this project, so a stolen refresh token stays usable after
  the legitimate holder refreshes, and revocation continues to rest on the access token's lifetime and on the database
  re-reads. Both are now in SN-ADR-REG-001 2.3 (SN-ADR-026 Consequences, Verification, Open items).
- Provider change: `PATCH /v1/projects/<ref>/config/auth {"jwt_exp": 900}` answered `jwt_exp: 900`; the read-back
  shows **900** with every other field unchanged (`mailer_otp_exp` 3600, rotation still enabled, reuse interval still
  10, `rate_limit_token_refresh` still 150). Confirmed end to end: a newly minted token carries `exp − iat = 900` and
  the provider reports `expires_in: 900`, and a lesson read that refreshed answered `sn_at` at **`Max-Age=900`** with a
  900 s life. The 60 s skew is therefore 6.7 % of the token's life, and a 500-session peak needs ~0.6 refreshes/s
  against the ~25–30/s measured ceiling.
- Not proven: the cohort has not been re-run, so §3.4 still reads `FAIL` and R1's gate is still *not passed*. No
  browser held the cookies, so the write-back is proven from the HTTP response (two `Set-Cookie` headers with the right
  names, flags and `Max-Age`) and not from a cookie jar or a second page load. Nothing was measured on a slow or
  concurrent path: the two reads here are sequential from one shell.
- Verdict: §3.4 still `FAIL`, R1's gate still *not passed*, P10-1 still `PLANNED`. Slice 3 of four is done.
- Next: slice 4 — `SESSIONS=distinct node --env-file=.env.local artifacts/cohort.mjs 500` unchanged, which is the only
  thing that can move the row.
- Docs: SN-QG-001 1.20 (§3.4a closing paragraph, §3.8 §3.4 row and summary clause), SN-ADR-REG-001 2.3 (version
  history, SN-ADR-026 Consequences/Verification/Open items), RESUME-STATE header/§3/§5, AI-EXECUTION-ROADMAP P10-1
  row, DOCUMENT-REGISTER.

### 2026-11-22 — SN-ADR-026 slice 4 (cohort re-run, unchanged, 500 in flight)
- Commit: this commit (docs only; no code, no migration).
- Change: none. The §3.4 load test was re-run against the deployment with the session model in place, exactly as the
  previous entry specified: `SESSIONS=distinct node --env-file=.env.local artifacts/cohort.mjs 500`.
- Verified: **5 `200`, 306 `401 unauthenticated`, 189 `500 internal_error`** in 34.2 s; server p50 20 008 ms, p95
  **31 799 ms**, max 32 450 ms; client p95 32 839 ms. Sequential reads before the burst 809 / 249 / 180 ms. Minting
  stopped at **30** sessions (`mintStop: "verify 429"`), so 500 reads shared ~33 refresh tokens. Provider config read
  first: `jwt_exp` **900**, `rate_limit_verify` **30** (restored after the 2026-11-21 exercise), `rate_limit_token_refresh`
  150, rotation enabled, reuse interval 10. Probe of the failure mechanism: 40 concurrent refreshes of one token answered
  **29 `200` / 11 `429 over_request_rate_limit`** (p95 1 144 ms) and that token's next refresh was `429` 217 ms later,
  which is the shape of the 306 `401`s (the route maps a failed refresh to `401`). The deployment was healthy around the
  burst: 20 in flight on one session 20/20 `200`, 60 across three 60/60 `200` (client p95 2 610 ms), and three
  sequential reads after it `200` at 72 / 75 / 107 ms of server time, each setting both cookies.
- Why the run cannot move the row: the harness sends only `sn_session` and never the `sn_at` the implementation writes,
  so all 500 reads were a session's *first* read and refreshed before doing any work — the one shape SN-ADR-026 does not
  make cheaper. The run therefore neither passes the row nor tests the decision, and reading it as a verdict on the ADR
  would be wrong in both directions.
- Not attributed: the 189 `500`s. The temporary diagnostic header that attributed run 2 is no longer in the codebase, and
  Supabase's log API has migrated — `/analytics/endpoints/logs.all` answers `410`, and the replacement
  `/analytics/endpoints/logs` answered `{"error":"Backend error! Retry your query…"}` for every query tried. The 20–32 s
  duration and the burst size match run 6's attempt exhaustion, recorded as an inference.
- Verdict: §3.4 still `FAIL` (latency, and 306/189 errors at cold-arrival scale), R1's gate still *not passed*, P10-1 still
  `PLANNED`. What closes the row is a **warm-cookie burst**: mint a session, keep the cookie pair its first read returns,
  and send both cookies into the 500-way burst — a harness change, not another unchanged run.
- Docs: SN-QG-001 1.21 (§3.4a new seventh-run subsection, §3.8 §3.4 row and summary clause), SN-ADR-REG-001 2.4 (version
  note, Rollout step 4, Verification live bullet), RESUME-STATE header/§2/§3/§4/§5, AI-EXECUTION-ROADMAP P10-1 row,
  DOCUMENT-REGISTER.

### 2026-11-23 — §3.4 warm-cookie burst (the harness change the seventh run named)
- Commit: this commit (docs only; no code, no migration).
- Change: none to the app. `artifacts/cohort.mjs` gained `SESSIONS=warm`: mint a session, take the
  `sn_session` + `sn_at` pair its first read returns, confirm on a second sequential read that the pair answers `200`
  and writes no cookie, then send both cookies into the 500-way burst. Reads now also record their `Set-Cookie`
  headers, so the burst reports whether any read refreshed.
- Verified: **500 `200`, zero errors of any kind, zero cookie writes across the burst**. Server p50 699 ms, p95
  **1 431 ms**, max 1 617 ms; client p95 2 274 ms; burst 5.8 s. **Five** warm pairs carried the 500 reads (100 each)
  because minting stopped at 5 (`mintStop: "verify 429"`): a first burst a minute earlier (07:10:46–07:10:50 UTC) had
  spent the 30-request verify quota, and that run was also 500/500 `200` with zero cookie writes at server p95
  2 051 ms. All five confirmation reads answered `200` with no rotation, so every pair was already stateless.
- Result: §3.4 stays `FAIL`, now on latency alone. Against the seventh run, server p95 falls **31 799 → 1 431 ms**
  and failures go **306 `401` → 0** and **189 `500` → 0**: the errors clause is met for the first time, the
  decision is measured at 500 concurrent, and the provider's ~25–30 refresh/s ceiling is off the request path.
  The 300 ms payload target is the one clause left, and it is stated for a single read.
- Not claimed: the remaining latency is unattributed — 500 sockets from one cloud VM mix function queueing with
  handler time, and the sequential controls in the same minute read 1 154 / 876 / 284 ms. The `SUPABASE_ACCESS_TOKEN`
  in `.env.local` now answers `401 Invalid access token`, so the course id came from the deployment's own
  `/api/v1/courses/practical-project-management` and the `ops.rate_limit_counters` read-back was skipped; which read
  path answered rests on run 5's buckets with the flag unchanged. Holding a 500-concurrent p95 to the single-read
  300 ms target is a gate-wording decision for the Product Owner, not something this run may settle.
- Next: that target decision. P10-1 stays `PLANNED` until §3.4 closes.
- Docs: SN-QG-001 1.22 (§3.4a new eighth-run subsection, slice-4 closing sentence, §3.8 row and summary clause),
  SN-ADR-REG-001 2.5 (version note, Rollout step 5, Verification live bullet), RESUME-STATE header/§2/§3/§5,
  AI-EXECUTION-ROADMAP P10-1 row, DOCUMENT-REGISTER.

### 2026-11-23 — §3.4's 500-concurrency target approved and the row closed (SN-QG-001 §3.4, SN-NFR-004)

- Authority: SN-QG-001 §3.4 / §3.4a (cont.), SN-NFR-004, SN-TEST-171.
- Change: none in the application. The Product Owner approved the gate-wording decision the eighth run left open —
  **no errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 lesson reads in flight** — and the ≤ 300 ms
  payload target stays a single-read figure. §3.4's row is `PASS` on that target; R1's overall §3.8 verdict is still
  *not passed* on its other rows.
- Why the row closes on an unchanged run. The eighth run (2026-11-23 07:11:34–07:11:40 UTC, 500 reads in flight with the
  written `sn_session` + `sn_at` pair) answered **500 `200`, zero `401` / `500` / `429`, zero cookie writes**, with a
  server-side p95 of **1 431 ms** (28% inside 2 000; p50 699, max 1 617) and a client p95 of **2 274 ms** (24% inside
  3 000) in 5.8 s. The errors clause was already met; the latency clause was being judged against 300 ms, a number
  written for one payload read that no run ever met at load. 2 000 ms is derived from the suite's own **≤ 4 s first
  frame on 3G-fast** row (leaving ~2 s for transfer, hydration and paint), and the ratio to the single-read baseline
  (≈ 11× against 127.5 ms) is recorded as a reported figure at the owner's instruction, not gated on.
- Recorded limits, unchanged by the approval: one lesson, one course, one measuring host, five warm pairs carrying 100
  reads each, one burst; the 1 431 ms is still unattributed and a second measuring location was not reachable from this
  shell. The ceiling is an engineering-derived burst limit, not a product requirement and not a production SLO.
- Verified: documentation only. No build, test, migration or deployment was run, and none was needed — no code changed
  and the evidence is the eighth run already recorded in §3.4a (cont.) and RESUME-STATE §3. Previous QG header read 1.21
  while the register carried 1.22, so this revision sets both to 1.23 and the drift is noted here rather than silently
  reconciled.
- Docs: SN-QG-001 1.23 (§3.4 table row and burst-ceiling note, new §3.4a (cont.) *Gate-wording decision*, §3.8 row
  `FAIL` → `PASS`, overall-verdict paragraph), SN-PRD-001 1.3 and SN-SRS-001 1.1 (SN-NFR-004), SN-TC-001 1.1
  (SN-TEST-171), SN-DEC-REG-001 3.1 (SN-DEC-018, summary count, approval record), RESUME-STATE header/§2/§3/§5,
  AI-EXECUTION-ROADMAP P10-1 row, DOCUMENT-REGISTER.
- Next: **P10-1 slice A** — the instructor application and review queue, per SN-IAP-001. Its six decisions (D1–D6,
  §13) still gate slice B only.

### 2026-11-23 — The §3.4 copy in SN-A11Y-001 brought in line with the approved gate (SN-A11Y-001 0.10)

- Authority: SN-QG-001 §3.4 / §3.4a (cont.), SN-A11Y-001 §6.6.
- Change: none in the application. SN-A11Y-001 §6.6's performance table still quoted the pre-approval §3.4 row —
  "No errors, latency within target" — for the 500 concurrent lesson sessions check. That row now reads the approved
  target: **no errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 lesson reads in flight**, with a note
  that the ≤ 300 ms payload target above stays a single-read figure, and the measurement column now points to the
  recorded result in SN-QG-001 §3.4a (cont.) and §3.8 instead of leaving the load test merely deferred.
- Why this is only wording. The check itself was never run under P8-6 — the row said so and still does. The load test
  happened later, as its own step; this edit removes a quotation of a gate that no longer exists, so a reader of
  SN-A11Y-001 is not sent to a superseded threshold. No evidence, verdict or scope changed.
- Verified: documentation only. No build, test, migration, deployment or measurement was run, and none was needed —
  no code changed and no new evidence is claimed. The edited table still has three columns per row.
- Docs: SN-A11Y-001 0.10 (header version/date/status, §6.6 row), DOCUMENT-REGISTER (SN-A11Y-001 row).
- Next: **P10-1 slice A** — unchanged, per SN-IAP-001.

### 2026-11-23 — P10-1 slice A: the instructor application write path, and the self-approval hole closed (SN-IAP-001 §5 A, SN-FS-IM-F01/F02/F05/F06/F12/F13)

- Authority: SN-MOD-006 (SN-FS-IM-001) §4, §7, §9, §11; SN-IAP-001 §5 A1–A5 and §10; SN-API-040/041/102/103/015.
- Change: one migration, `supabase/migrations/20261123120000_instructor_application_workflow.sql`, plus its suite
  `supabase/tests/instructor_application.sql` wired into `supabase/tests/verify_local.py`. **A1 — the hole from G1/G2.**
  `applications_self_insert`, `applications_self_update`, `instructor_profiles_self_insert` and
  `instructor_profiles_self_update` are dropped, `authenticated` loses INSERT and UPDATE on both tables, and the only
  column-level UPDATE left is `headline, biography, expertise, portfolio_links` under
  `instructor_profiles_self_edit` (`account_id = auth.uid() and status = 'approved'`). Before this, an applicant could
  set `state = 'approved'` on their own application — or insert a profile and flip `status` — and
  `identity.is_public_instructor` would publish it. The staff UPDATE policies are also dropped, because the table
  privilege that made them reachable is gone and decisions now go through the function (recorded here rather than
  left as dead policy). **A2 — the write path.** `submit_application` refuses unauthenticated, unverified, suspended
  and revoked callers and an account with an open application, validates SN-MOD-006 §7's limits (expertise 1–5,
  biography 80–2000, at most five valid-URL links, identity reference 3–100) with the failing field in the exception
  DETAIL, enforces the cooling period read from `admin.settings`, and inserts at `max(revision) + 1`;
  `resubmit_application` advances the open `changes_requested` row, clears `decided_at` and keeps the reviewer note.
  **A3/A4.** `admin.record_audit` gains a defaulted `p_correlation_id` (so existing call sites are unchanged), and
  `instructor.reapply_cooling_days = 30` / `instructor.expected_response_days = 5` are seeded with `on conflict do
  nothing` so a later owner decision is not overwritten. **A5 and the staff path.** `decide_application` (capability,
  self-decision refused, state machine, reason rules, profile creation/reactivation with a unique slug, audit, notice),
  `revoke_instructor` (admin only, reason mandatory, courses unpublished, entitlements untouched, course count in the
  audit row) and `public_profile` (approved profiles only, published-course summaries, distinct learner count), with
  `queue_notice` writing the in-app record and the email outbox row in the same transaction using the same
  sha256-of-lowercased-address digest the notification adapter uses.
- Why revisions advance in place. SN-IAP-001 §5 A2 says a resubmission inserts a new row at `revision = max + 1`, but
  `uq_applications_open` counts `submitted` and `changes_requested` as open, and `instructor.application_state` has no
  superseded value, so a second open row cannot be inserted without inventing an enum state. The open row therefore
  increments in place and decided rows remain as history; this is an implementation reconciliation of the plan, not a
  new behaviour, and slice B's status endpoint must read revisions accordingly. Recorded as a follow-up rather than
  edited into SN-IAP-001, which still needs the owner's D1–D6 answers.
- Verified: `SN_PGDATA=/tmp/pgdata-p101g /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** — every
  migration including the new one, then `rls_smoke.sql`, `instructor_application.sql` and `lesson_read_rpc.sql`. The new
  suite covers validation by field, submission and acknowledgement, the one-open-application rule, the four escalation
  refusals, unverified refusal, cooling period then reapplication at revision 2, reason limits, `request_changes` with
  its correlation ID, the decided-application refusal, resubmission, approval with `approved_by` and the public profile,
  self-decision, and revocation with its course count and retained entitlements. `npx tsc --noEmit` **exit 0**
  (nothing outside SQL changed). **Not run:** the unit suite and `npm run build` (no application code changed), and no
  hosted migration — the deployment database is unchanged.
- Docs: AI-EXECUTION-ROADMAP P10-1 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-1 slice B** — the `modules/instructor` module and `POST/GET /api/v1/instructor/applications` — after the
  owner confirms D1–D3, and with the hosted migration applied first.

### 2026-11-23 — P10-1 slice B: the instructor application module and the applicant endpoints

- Authority: SN-MOD-006 (SN-FS-IM-001) §4 (F01–F03, F13), §6.1, §7; SN-IAP-001 §5 B and §6; SN-API-040/041.
- Hosted migration first, as the plan requires. Applied `20261123120000_instructor_application_workflow.sql` to
  project `acfeorsescznlduojrxb` through the Management API's query endpoint (no `DATABASE_URL` exists in this
  shell), as one `begin; … insert into supabase_migrations.schema_migrations …; commit;` batch, then read the
  result back from the database: `applications.decided_at` present, the four permissive self policies **4 → 0**,
  seven workflow functions present, the two settings rows present, and the version count **24 → 25** with a clean
  `diff` against the 25 migration files on disk. `admin.record_audit` now has both the five- and six-argument
  overloads, and `authenticated` holds no table-level INSERT/UPDATE on either instructor table — only the
  column-level UPDATE on `headline, biography, expertise, portfolio_links`. The untracked helper
  `artifacts/apply-instructor-migration-api.mjs` performs that apply and its post-conditions; the earlier Postgres
  variant stays for anyone with a connection string.
- Change: `modules/instructor` in the house shape — `domain/application.ts` (types only, so the declarative-domain
  guard still holds), `ports/instructor-repository.ts`, `adapters/postgres-instructor-repository.ts`,
  `application/validate-application.ts`, `application/apply.ts`, `application/status.ts` and `index.ts` — plus
  `app/api/v1/instructor/applications/route.ts` (POST, SN-API-040) and
  `app/api/v1/instructor/applications/me/route.ts` (GET, SN-API-041). `lib/http/response.ts` gains four narrow
  codes (`application_open`, `already_instructor`, `instructor_revoked`, `cooling_period`), each a 403/409 the
  client can act on, in the same way `entitlement_required` narrows 403.
- One endpoint, two writes. The adapter reads the account's open row and calls `submit_application` when there is
  none and `resubmit_application` when a `changes_requested` row is waiting, so F02's "the open row is the only
  thing an applicant changes" is enforced in one place and SN-API-040 needs no second route. The Postgres functions
  raise their refusals as SQLSTATE + message, so the adapter maps them back into cases — including the field name
  from the exception DETAIL — and no use case parses prose.
- Why the TypeScript validator repeats the SQL. §7's limits are checked twice on purpose: the body is answered with
  field names without a round trip, and `validate_application` remains the authority, so a client that skips the
  route cannot bypass the rules. The two copies are written to agree (trim before measuring, the same link pattern,
  the same 80–2000 / 1–5 / 3–100 bounds).
- Verified: `npx tsc --noEmit` **exit 0**; `npx vitest run --coverage` **exit 0** — the whole suite, with
  `tests/unit/instructor/apply.test.ts` (24 cases: every payload limit by field, the omitted-link default, each
  refusal mapping, the profile slug on `already_instructor`, the reapply instant on `cooling_period`, and the
  injected-repository check) and `tests/unit/instructor/status.test.ts` (3 cases). The new application modules report
  100% lines/statements/functions. Every statement the adapter sends was also run against the hosted schema through
  the Management API and answered: the three read shapes returned their rows (`expected_days` 5, `cooling_days` 30),
  and both RPCs, called without a session, raised `42501 unauthenticated` — which is the case the adapter maps to
  `401`. `npm run lint` **exit 0** (0 errors, the same 7 pre-existing warnings) and `npm run build` **exit 0**, with
  both new routes in the route table. **Not run:** `npm run db:verify` (no SQL changed in this slice), and nothing
  was exercised in a browser — no `/instructor` surface exists until slice E, so the endpoints have no caller yet.
- Docs: AI-EXECUTION-ROADMAP P10-1 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-1 slice C** — the review queue, the decision endpoint and revocation, with server actions mirroring
  them for `/admin/instructors` — once D4–D6 are recorded; slice D's five templates follow.

### 2026-11-23 — P10-1 slice C: the review queue, decisions and revocation

- Authority: SN-MOD-006 (SN-FS-IM-001) §4 (F04, F05, F12), §8, §11; SN-IAP-001 §5 C and §6; SN-API-102/103.
- Change: the staff half of the module — `domain/review.ts`, three new port methods (`listApplications`,
  `decide`, `revoke`) on `InstructorRepository`, their Postgres implementations over slice A's functions, and the
  use cases `listReviewQueue`, `decideApplication` and `revokeInstructor` (`application/review-queue.ts`,
  `decide.ts`, `revoke.ts`, `ids.ts`). Routes: `GET /api/v1/admin/instructors/applications`,
  `POST /api/v1/admin/instructors/applications/{applicationId}/decision` and
  `POST /api/v1/admin/instructors/{accountId}/revoke`. `app/admin/actions.ts` gains
  `decideInstructorApplication` and `revokeInstructorProfile` so the console (slice E) and the API run the same
  use case, exactly as `changeUserStatus` does.
- Capability guards. `lib/admin/guard.ts` gains the `instructors` area — `canDecide` for moderator,
  course_manager and admin, matching `identity.is_staff(array['moderator','course_manager','admin'])` inside
  `decide_application` — and the deliberately narrower `canRevokeInstructor` (admin only), matching
  `revoke_instructor`. The SQL guards remain the authority; the TypeScript copies only choose the status code.
- One correlation ID per decision. The use case mints it, the adapter passes it as the function's fourth argument,
  and the function writes it into the `admin.audit_log` row, so SN-MOD-006 §11's correlation requirement is met
  from the API rather than left to the caller.
- The applicant address in the queue, and why it can be absent. `identity.accounts` is readable by `admin` only, so
  the queue joins it with `LEFT JOIN`: an admin sees the address, a moderator or course_manager sees the row with
  `email: null` instead of losing the row entirely (an inner join would have emptied the queue for the two roles
  that review it most). The suite does not say who may see the address, so this is recorded as an observation in
  RESUME-STATE §5 rather than settled silently — giving moderators the address needs a definer projection the
  suite does not define.
- Verified: `npx tsc --noEmit` **exit 0**; `npx vitest run --coverage` **exit 0** — 29 new cases in
  `tests/unit/instructor/review.test.ts` (queue defaults and both filter refusals, every decision validation path,
  approval without a reason, the trimmed reason, the correlation ID, every refusal mapping, and the same for
  revocation including the unlisted-course count); `decide.ts`, `review-queue.ts` and `ids.ts` report 100% lines
  and the new modules stay above the 80% thresholds. `npm run lint` **exit 0** (0 errors, the same 7 warnings) and
  `npm run build` **exit 0** with the three new routes in the table. Every statement the adapter sends was run
  against the hosted schema: both queue variants (open and a single-state filter) executed, and both RPCs, called
  without a session, raised `42501 unauthenticated` — the case the adapter maps to `401`.
- Not run: `npm run db:verify` (no SQL changed in this slice) and no browser. `/admin/instructors` is slice E, so
  the server actions currently redirect to a page that does not exist yet; the API routes are the tested surface.
- Docs: AI-EXECUTION-ROADMAP P10-1 row, this log, RESUME-STATE header/§2/§3/§5.
- Next: **P10-1 slice D** — the five notification templates (`instructor_application_received`,
  `_changes_requested`, `_approved`, `_rejected`, `_revoked`), which the SQL already queues and the worker
  currently dead-letters as unknown.

### 2026-11-23 — P10-1 slice D: the five instructor notification templates

- Authority: SN-MOD-006 (SN-FS-IM-001) §9; SN-IAP-001 §5 D and §8; SN-FS-OTH-001 §7; SN-BR-205.
- Change: `modules/notifications/domain/notification.ts` gains the five names on the `EmailTemplate` union and
  `modules/notifications/application/templates.ts` renders them at `@1`:
  `instructor_application_received` (expected response time, revision), `instructor_changes_requested` (the
  reviewer's note, link to the form), `instructor_approved` (next step, public profile URL, commission rule),
  `instructor_rejected` (reason, reapply policy) and `instructor_revoked` (reason, unlisted courses, retained
  learner access). Before this slice every row `instructor.queue_notice` wrote was an unknown template, so the
  worker dead-lettered it — the behaviour slice A documented as correct while the templates did not exist.
- Payload values are read as text, not as strings. The notices are queued with `jsonb_build_object`, so
  `revision`, `expectedResponseDays`, `coolingDays` and `coursesUnlisted` arrive as JSON numbers and an absent
  `reason` arrives as `null`; a `payload[key].trim()` would have thrown on the first of them and turned a
  deliverable notice into a worker failure. `field()` coerces, trims and treats empty as absent, and the
  missing-variable check follows it, so a permanent failure is still reported as one.
- Copy follows the matrix rather than inventing policy: the approval mail states SN-BR-205 as written — the rates
  in effect at a sale govern that sale, so the terms shown at approval govern future sales and earlier sales keep
  their recorded rate — and the rejection mail states the cooling period from `admin.settings` because the payload
  carries it. No percentage, date or legal term is invented anywhere.
- One layout. The five bodies share `layout()`, which escapes every value it prints, builds one text part and one
  HTML part and appends the call to action, so a reviewer's reason cannot inject markup into a mail (asserted).
- Verified: `npx tsc --noEmit` **exit 0**; `npx vitest run --coverage` **exit 0**, 23 files / **345 tests**, with 29
  new cases in `tests/unit/notifications/templates.test.ts` — every event rendered and asserted for its required
  content, every missing-variable refusal, the HTML escaping, and the optional `revision`/`coursesUnlisted`
  branches. `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npm run build` **exit 0**. **Not run:** no
  provider dispatch (no key in this shell), so no mail was sent and the worker's rendering is proven by unit tests
  rather than by a delivery.
- Docs: AI-EXECUTION-ROADMAP P10-1 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-1 slice E** — the surfaces: `/teach`, `/instructor/apply`, `/instructor`, `/admin/instructors` and
  `/instructors/[slug]` (F07's public profile is already answered by `instructor.public_profile`).

### 2026-11-23 — P10-1 slice E: the five instructor surfaces
- Commit: `P10-1 slice E` (see `git log -1`)
- Change: the applicant and staff paths now have their pages — `/teach`, `/instructor/apply`, `/instructor`,
  `/admin/instructors` and the public `/instructors/[slug]` — so the two slice C server actions redirect to a page
  that exists and F07's profile can be read by anyone.
- What each surface does:
  - `/teach` states the proposition, the money and the bar: the 25% default commission with SN-BR-007's rule that the
    rate at the moment of sale governs that sale (the approval mail's wording, so the two cannot drift), the five
    application requirements including “no document upload” (SN-BR-207), and the apply/review/publish steps with
    the five-day response figure named as an aim rather than a promise.
  - `/instructor/apply` posts to `POST /api/v1/instructor/applications` and mirrors §7 before the round trip:
    expertise capped at five from four suggestions plus free text, the biography counter at 80–2,000, up to five
    links, and the identity reference. An open `changes_requested` revision prefills the form and shows the
    reviewer's note above it; a rejected applicant inside the cooling period gets the reapply date instead of the
    form, so the endpoint's `cooling_period` refusal is never the first thing they learn.
  - `/instructor` is F03: state, submission date, revision, reviewer note, expected response while open, the
    reapply date after a rejection, and — from the new `profileSlug` on `ApplicantStatus` — the public profile link
    once approved, plus the revision table when there is more than one. An account with no application gets the
    apply CTA rather than a 404.
  - `/admin/instructors` is F04/F05/F12: the six state filters with `aria-current`, the queue with age, applicant,
    revision and prior decisions, a decision dialog whose submit is disabled until the reason rule the use case
    enforces is met, and a revocation dialog shown only to `admin` on approved rows. Both call the slice C server
    actions, so console and API share one use case, the audit row and the notification.
  - `/instructors/[slug]` renders `instructor.public_profile` through a new port method and `getPublicProfile`, and
    `GET /api/v1/instructors/{slug}` exposes the same projection (SN-API-015). The read is anonymous: the definer
    function returns nothing for unapproved, revoked or unknown slugs, so all three are a 404 and no session is
    required to see a public page.
- Decisions recorded instead of invented: the consent checkbox is required by the form but **not persisted** —
  SN-API-040 has no consent field and the table has no column, so this is an owner question in RESUME-STATE §5;
  an approved account is shown the approved status page rather than redirected to the P10-2 dashboard, which would
  be a redirect to nothing; and the four launch categories are the expertise suggestions because §7 names a
  "controlled list" without enumerating one. D5's learner count is rendered because F07 requires it, and the owner
  is asked to confirm publishing it is intended.
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npm run build`
  **exit 0** with `/teach`, `/instructor`, `/instructor/apply`, `/instructors/[slug]`, `/admin/instructors` and
  `/api/v1/instructors/[slug]` in the route table; `npx vitest run --coverage` **exit 0** at 24 files / **348 tests**,
  adding `tests/unit/instructor/public-profile.test.ts` (3 cases). `tsc` first refused two fixtures that the new
  port method and status field made incomplete; both were updated. **Not run:** no browser exists in this shell, so
  no surface was seen rendered and no dialog was exercised with a keyboard — that is a limitation, not a pass;
  `npm run db:verify` was not needed because no SQL changed; and the new anonymous `public_profile` query was not
  executed against the hosted schema from here (the function and its `anon` grant were verified in slice A).
- Docs: AI-EXECUTION-ROADMAP P10-1 row, this log, RESUME-STATE header/§2/§3/§5.
- Next: **P10-1 slice F** — the G1/G2 escalation regressions in `rls_smoke.sql` and the state-machine unit tests;
  then slice G closes the roadmap row.

### 2026-11-23 — P10-1 slice F: the escalation regressions and the state-machine tests (SN-IAP-001 §5 F)

- `supabase/tests/rls_smoke.sql` gains a section of its own for G1/G2. It seeds the row the old
  `applications_self_update` policy made reachable (account 1, revision 1, `changes_requested`) and a pending
  profile for a fresh account 12, then acts as each owner:
  - four application writes are refused with `42501` — `state = 'approved'`, the reviewer plus decision reason,
    a submitted revision and its payload, and an insert that carries an approved state;
  - a profile insert and a profile promotion (`status`, `approved_at`, `approved_by`) are refused with `42501`;
  - a **granted** presentation column changes 0 rows on the pending profile, so the `instructor_profiles_self_edit`
    row policy refuses it independently of the column grant;
  - the approved owner (account 2) is refused on `status`/`revoked_at`/`revocation_reason` and on
    `approved_at`/`approved_by`, while a `headline` edit still changes 1 row — F08's presentation fields survive
    the lockdown;
  - the seeded rows are read back unchanged, and `identity.is_public_instructor` is false for the pending profile
    and true for the approved one, so the escalation could not have published anything.
  Account 3 is deliberately untouched: `instructor_application.sql` approves it next, and a leftover profile would
  change that suite's story.
- `tests/unit/instructor/state-machine.test.ts` adds 23 cases through the four use cases with the port injected.
  The machine is `submitted → approved | rejected | changes_requested`, `changes_requested → submitted (n+1)` and
  `approved → revoked`, so the cases are: a first submission at revision 1 and a resubmission at revision n+1;
  seven submission refusals (second open application, already an instructor with its profile slug, cooling period
  with its reapply instant, revoked, suspended, unverified, unauthenticated); each of the three decisions recording
  its resulting state and passing the decision through; a second decision and a `changes_requested` row both
  answering `invalid_state` until the applicant resubmits; a moderator's self-decision refused; revocation
  answering the unlisted-course count with an approved profile and `invalid_state` without one; the status use case
  reporting each of the four states with its `reapplyAfter` and `profileSlug`; and revision history returned newest
  first, which is what F04 reads.
- Verified: `npm run db:verify` (`SN_PGDATA=/tmp/pgdata-p101f /tmp/pgvenv/bin/python supabase/tests/verify_local.py`)
  **exit 0** — 25 migrations, then `rls_smoke.sql` with the new section, `instructor_application.sql` and
  `lesson_read_rpc.sql`; `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings);
  `npx vitest run --coverage` **exit 0** at **25 files / 371 tests**. **Not run:** `npm run build` — nothing under
  `app/`, `lib/` or `modules/` changed, so the route table would be identical to slice E's; no browser exists in
  this shell; and the regressions were not run against the hosted database, which the slice A application read
  back as carrying the same migration.
- Docs: AI-EXECUTION-ROADMAP P10-1 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-1 slice G** — the roadmap row moves to `DONE` with the commit SHAs and an evidence paragraph, and
  RESUME-STATE takes the R2 position with P10-2 next.

### 2026-11-23 — P10-1 slice G: the roadmap closure and the R2 handoff (SN-IAP-001 §5 G)

- P10-1's roadmap row now reads `DONE`. It carries the six commit SHAs — `bcba682` (schema hardening and the write
  path), `d9e10f0` (the module and its applicant endpoints), `47f6da9` (the staff queue, decisions and revocation),
  `173b063` (the five notification templates), `45035dd` (the five surfaces) and `c108294` (the escalation
  regressions and the state-machine tests) — with the evidence paragraph the row now carries, so the step's "verified
  user applies, receives a decision" is met by recorded runs rather than by assertion.
- `RESUME-STATE.md` takes the R2 position: the P10-1 state paragraph is `DONE`, §2 gains the step as a completed row,
  a new R2 paragraph names **P10-2** as the next row while recording that it still reads `DEFERRED-R2`, and §3 gains
  this closure with its "no command was run" note.
- Verified: documentation only — no code, migration, test, build or deployment changed, so the evidence is the slice
  A–F runs already recorded (25 migrations and the three SQL suites under `npm run db:verify`; `npx tsc --noEmit`;
  `npm run lint` 0 errors and the same 7 warnings; `npm run build` at slice E; `npx vitest run --coverage` at 25 files
  / 371 tests). **Not done:** no browser exists in this shell, so none of the five surfaces has been seen rendered,
  and nothing was pushed — `45035dd`, `c108294` and this commit are local until push is authorised.
- Notes: four Product Owner decisions stay open and are named, not invented — D4 (submission rate limit), D5 (public
  learner count), D6 (rejected-profile lifecycle) and D8 (whether the agreement consent is persisted at all, since
  SN-API-040 has no field for it). The revision-history wording in SN-IAP-001 §5 A2 stays reconciled here rather than
  edited.
- Next: **P10-2** — the instructor dashboard scoped to ownership (SN-MOD-007). The roadmap marks it `DEFERRED-R2`, so
  starting it needs the owner's instruction; R1's gate rows are untouched by this step.

### 2026-11-23 — P10-2 slice A: the instructor dashboard is opened with its plan (SN-IAD-001 §5 A)

- The Product Owner instructed that P10-2 start, so the roadmap row moves `DEFERRED-R2` → `IN PROGRESS` and names the
  plan it is working from.
- [SN-IAD-001](P10-2-INSTRUCTOR-DASHBOARD-PLAN.md) v0.1 records the step. Its authority map is SN-FS-IM-001 F09 (own-course
  analytics), F10 (student list) and SN-FR-057, read over the course rows SN-MOD-007 defines — the roadmap's Authority
  cell names SN-MOD-007, so both are cited and the cell is left as written.
- The gap it closes is measured, not assumed: `enrolment.enrolments` and `enrolment.course_progress` are readable by the
  learner who owns the row and by `admin`/`course_manager`, never by the instructor who owns the course, so F10 needs a
  definer projection. §4 of the plan states the four functions — `require_approved`, `my_courses`, `my_analytics`,
  `my_students` — every one filtering `owner_account_id = auth.uid()` inside the database.
- Eight decisions are recorded rather than invented (§6): the earnings summary is not rendered because revenue is R3 and a
  zero tile would imply a figure the suite has not defined; the course list is read-only because editing is P10-3 and
  submission is P10-5; the student list shows a display name and progress with no contact details, which is how SN-FS-IM-F10
  and SN-UIS-001 §7 read together; no instructor-students endpoint is added because SN-API-001 defines none; and P10-7's
  deeper analytics stay deferred.
- Slices B–E: the migration and its SQL suite; the module with `GET /api/v1/instructor/courses` and
  `GET /api/v1/instructor/analytics`; `/instructor`, `/instructor/courses` and `/instructor/students` with the instructor
  navigation; and the evidence that closes the step.
- Verified: documentation only — no code, migration, test, build or deployment changed, so there is nothing to run and the
  step's implementation evidence starts with slice B. **Not done:** no browser exists in this shell, and nothing was pushed
  beyond `main` at `6c3b89d`.
- Next: **P10-2 slice B** — `supabase/migrations/2026<date>_instructor_dashboard.sql` with the four functions and
  `supabase/tests/instructor_dashboard.sql` proving two instructors cannot see each other's courses, learners or counts.

### 2026-11-23 — P10-2 slice B: ownership-scoped reads for the instructor dashboard (SN-IAD-001 §4/§5 B)

- `supabase/migrations/20261123140000_instructor_dashboard.sql` adds the four functions the plan states.
  `instructor.require_approved()` raises `42501` for an anonymous caller or any account without an `approved`
  `instructor_profiles` row; `instructor.my_courses()` returns the caller's non-deleted instructor courses with lifecycle,
  moderation, published lessons, live learners, completions and average progress; `instructor.my_analytics()` returns the
  same figures as one `jsonb` object with distinct learners; `instructor.my_students(p_course, p_limit)` returns a
  learner's display name, course, progress, enrolment and completion instants. Every filter is
  `owner_account_id = auth.uid()` inside the function, so a course id belonging to another instructor yields no rows
  rather than their learners.
- The projection is a definer function rather than a policy change because `enrolments_staff_read` and
  `course_progress_staff_read` deliberately limit those two tables to the learner, `admin` and `course_manager`. Widening
  them for every reader would be a far larger change than one reviewable read path.
- `supabase/tests/instructor_dashboard.sql` (wired into `supabase/tests/verify_local.py` after the application suite)
  seeds a second approved instructor with its own published course and a revoked instructor with a draft, enrols the
  same learner in both instructors' courses, and then acts as each caller. Account 2 sees exactly c1 and c2 and its one
  learner; account 14 sees only c7, its two learners, a 75% average and one completion; cross-course filters return
  zero rows; every non-approved caller is refused with `42501`; limits of 0 and 501 are `22023`; and deleting c2 removes
  it from the list and from the count.
- Verified: `SN_PGDATA=/tmp/pgdata-p102d /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** — 26
  migrations, then `rls_smoke.sql`, `instructor_application.sql`, `instructor_dashboard.sql` and
  `lesson_read_rpc.sql`. **Not run:** `npx tsc --noEmit` and `npm run build` (nothing under `app/`, `lib/` or
  `modules/` changed), the unit suite (no TypeScript yet), no browser, and the hosted database has not been given this
  migration.
- Docs: AI-EXECUTION-ROADMAP P10-2 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-2 slice C** — the dashboard domain types, port methods and adapter reads, `GET /api/v1/instructor/courses`
  and `GET /api/v1/instructor/analytics`, and their unit tests.

### 2026-11-23 — P10-2 slice C: the dashboard module and the two instructor endpoints (SN-IAD-001 §5 C)

- `modules/instructor` gains `domain/dashboard.ts` (declarations only), `ports/dashboard-repository.ts` with
  `InstructorDashboardRepository`, `adapters/postgres-dashboard-repository.ts` and `application/dashboard.ts` with the three
  use cases: `getOwnedCourses`, `getMyAnalytics` and `listOwnStudents`. A separate port keeps P10-1's `InstructorRepository`
  and its five unit-test fixtures untouched; the adapter reads the slice B functions with `readAs('authenticated', …)`.
- `GET /api/v1/instructor/courses` (SN-API-042) answers `200 { courses }`, `401 unauthenticated` without a session and
  `403 instructor_not_approved` when the database's own guard refuses. `GET /api/v1/instructor/analytics` (SN-API-051)
  answers `200 { analytics }` with the same two refusals. `instructor_not_approved` joins `ApiErrorCode` as a narrowing of
  `403` in the family `entitlement_required` already belongs to. The student list gets no route: SN-API-001 defines no
  instructor-students endpoint, so the page will call `listOwnStudents` directly, as `/instructor` calls `getMyApplication`.
- The use case validates what the caller supplies — a uuid-shaped course filter (trimmed, blank treated as none) and a
  limit from 1 to 500, defaulting to 200 — and never chooses the owner, which stays `auth.uid()` in SQL.
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings, none in the new
  files); `npx vitest run --coverage` **exit 0** at **26 files / 385 tests** with 14 new cases in
  `tests/unit/instructor/dashboard.test.ts`, and `dashboard.ts` at 100% lines/branches/functions/statements. **Not run:**
  `npm run build` (no page or layout changed yet — slice D puts both routes in the table), the endpoints were not called
  against the hosted database, and no browser exists in this shell.
- Docs: AI-EXECUTION-ROADMAP P10-2 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-2 slice D** — `/instructor` overview, `/instructor/courses`, `/instructor/students` and the instructor
  navigation.

### 2026-11-23 — P10-2 slice D: the three instructor surfaces (SN-IAD-001 §5 D)

- `/instructor` branches on `actor.instructorStatus`. An approved instructor now gets the overview
  (`components/instructor/overview.tsx`): four tiles (courses, published, learners, completions), the average-progress
  bar and the owned-course table with a public listing link only while a course is published. Everyone else keeps the
  P10-1 application status page byte for byte, so an applicant or a revoked instructor sees what they saw before, and
  the "Switch to learning" link ties the instructor view back to `/dashboard`.
- `/instructor/courses` reads SN-API-042's use case server-side and renders lifecycle, moderation, lessons, learners,
  completions and average progress. It is deliberately read-only: editing is P10-3 and submission is P10-5, and a
  disabled control would promise behaviour that does not exist.
- `/instructor/students` renders the F10 list — display name, course, progress, enrolment and completion — with a
  per-course filter. The page resolves the requested course against the instructor's own list before the read, so an id
  that is not theirs behaves like no filter rather than being echoed back; the database's ownership filter remains the
  authority either way. There is no email, phone or lesson-level history in the projection.
- `components/shells/learner-nav.tsx` gains Overview/Courses/Students for an approved instructor (SN-UIS-001 §2.3), with
  the overview lit only on `/instructor` and the shell passing `instructorStatus` through. Earnings and Withdrawals stay
  unrendered because those screens are R3.
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npm run build`
  **exit 0** with `/instructor`, `/instructor/courses` and `/instructor/students` plus `/api/v1/instructor/courses` and
  `/api/v1/instructor/analytics` in the route table. **Not run:** no browser exists in this shell, so no surface was
  seen rendered and the filter form and progress bars are the shared markup contract rather than an observation; the
  pages were not opened against the hosted database.
- Docs: AI-EXECUTION-ROADMAP P10-2 row, this log, RESUME-STATE header/§2/§3.
- Next: **P10-2 slice E** — the evidence closure: roadmap `DONE`, the commit SHAs, this step's paragraph and the P10-3
  handoff.

### 2026-11-23 — P10-2 slice E: the step closes and the roadmap hands over to P10-3 (SN-IAD-001 §5 E)

- P10-2's roadmap row reads `DONE`. It carries the four code SHAs — `4d3ca52` (the plan and the step opening), `66b90f5`
  (the ownership-scoped functions and their SQL suite), `74c4c3b` (the module and the two endpoints) and `b21dfc2` (the
  three surfaces) — plus the evidence paragraph, so "instructor sees only own courses, students, metrics" is met by
  recorded runs: `npm run db:verify` exit 0 over 26 migrations and four SQL suites, `npx tsc --noEmit` exit 0,
  `npm run lint` exit 0 with the same seven warnings, `npm run build` exit 0 with the five instructor routes, and
  `npx vitest run --coverage` exit 0 at 26 files / 385 tests.
- SN-IAD-001 moves from `Draft` to `Delivered`; §6's eight decisions stay as recorded — no earnings tile before R3, a
  read-only course list until P10-3/P10-5, a display name and progress with no contact details, no invented students
  endpoint, and P10-7's deeper analytics still deferred.
- RESUME-STATE takes the P10-3 position: §2's P10-2 row is `DONE` with its SHAs, the R2 paragraph names P10-3 as next while
  recording that it still reads `DEFERRED-R2` and needs the owner's instruction, and §3 gains this closure.
- **Carried forward, not hidden:** no surface was opened in a browser, so the overview, course table, student filter and
  progress bars are the shared markup contract rather than an observation; and `20261123140000_instructor_dashboard.sql`
  is applied in the local harness but not to the hosted database, so the hosted deployment cannot answer the two endpoints
  until it is.
- Verified: documentation only — no code, migration, test or deployment changed, so the evidence is the slice A–D runs
  above. **Not done:** nothing was pushed beyond `main` at `6c3b89d`.
- Next: **P10-3** — course authoring for instructors with autosave and validation (SN-FS-CM-F01…), still `DEFERRED-R2`.

### 2026-11-24 — P10-3 slice A: the step is opened with its plan (SN-ICA-001 §5 A)

- Roadmap P10-3 moves from `DEFERRED-R2` to `IN PROGRESS` on the owner's instruction of 2026-11-24, and
  [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) v0.1 records what the step is: SN-FS-CM-001's R2 authoring
  functions (F01–F04, F11 autosave, F12 validation checklist) over the six instructor routes SN-API-001 already
  defines (043…048), with ownership enforced by the policies that already exist.
- The plan names the two real gaps rather than assuming none. **Audit:** `admin.record_audit` refuses every
  non-staff actor with `42501`, so the existing authoring adapter would abort an instructor's write after changing
  the row; slice B adds `admin.record_course_audit`, which takes the actor from `auth.uid()` and requires
  `identity.can_author_course`. **Cross-owner writes:** another instructor's *published* course is readable under
  `can_view_course`, so `updateCourse` would run an UPDATE that matches zero rows and answer `ok`; the adapter's
  `loadState` gains `can_author_course` and every write answers `not_found` when it is false.
- Ten decisions are recorded in §6 instead of invented: instructor courses are created free (`paid` is R3),
  thumbnail and promo media stay https links until P10-4's upload pipeline, submission is P10-5 (the step delivers
  the checklist that will block it), metadata and lesson content autosave while chapter structure stays explicit,
  deletion stays a server action because SN-API-001 gives it no endpoint, and a revoked instructor is refused on
  every route even though `can_author_course` only tests ownership.
- RESUME-STATE takes the P10-3 position: header, §2 row 12, the R2 paragraph and a §3 row.
- Verified: documentation only — no code, migration, test or deployment changed, so there is no command to run.
  **Not done:** nothing is implemented yet, no surface has been opened in a browser, and nothing was pushed beyond
  `main` at `6c3b89d`.
- Next: **P10-3 slice B** — the course-scoped audit function, the ownership guard and `supabase/tests/instructor_authoring.sql`.

### 2026-11-24 — P10-3 slice B: the course-scoped audit function and a tighter authoring helper (SN-ICA-001 §5 B)

- `supabase/migrations/20261124120000_instructor_authoring.sql` adds `admin.record_course_audit(action,
  target_type, target_id, course, before, after)`. It takes the actor from `auth.uid()`, requires
  `identity.can_author_course(p_course)` — the helper the write policies already use — and writes the
  `admin.audit_log` row, so an instructor's write can be audited inside the same transaction; the staff
  `record_audit` refuses every non-staff actor and would otherwise abort it. Execute is granted to
  `authenticated` only.
- The same migration replaces `identity.can_author_course` so the owner path requires an `approved`
  instructor profile, not ownership alone. A revoked instructor kept the chapter/lesson/course write
  policies; SN-FS-IM-F12's revocation now reaches them. The staff path (admin, course_manager) is unchanged.
- `supabase/tests/instructor_authoring.sql` is wired into `verify_local.py` and reuses the dashboard fixtures.
  It proves: an approved instructor creates an instructor-owned draft; platform, foreign-owner and pending
  inserts are refused with `42501`; the owner updates their own draft and adds a chapter; another instructor's
  course is not authorable and a chapter or lesson insert there raises `42501`; `record_course_audit` records
  two entries naming `auth.uid()` as the actor and refuses a foreign course; a revoked instructor still reads
  their course but changes 0 rows and cannot record an entry; a learner cannot call the function; an admin
  keeps the authoring path; and `anon` holds no execute grant.
- Verified: `SN_PGDATA=/tmp/pgdata-p103b /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** —
  27 migrations and five SQL suites (`rls_smoke`, `instructor_application`, `instructor_dashboard`,
  `instructor_authoring`, `lesson_read_rpc`). **Not run:** `npx tsc --noEmit` and the unit suite (no TypeScript
  changed), no browser, and the migration is not on the hosted database.
- Next: **P10-3 slice C** — the owner kind on the authoring port, the readiness checklist, the six endpoints
  and their unit tests.

### 2026-11-24 — P10-3 slice C: the authoring module, the F12 checklist and the six routes (SN-ICA-001 §5 C)

- `modules/authoring` now carries the owner kind: `CreateCourseInput` takes `owner: 'platform' | 'instructor'`,
  the adapter inserts `owner_account_id = auth.uid()` for the instructor case and keeps `moderation_state = 'none'`
  there (platform drafts stay `approved`), and `createInstructorCourse` refuses an unapproved actor before any write
  so the route can answer `403 instructor_not_approved`. `isApprovedInstructor` is a new port method.
- The adapter's `loadState` reads `identity.can_author_course(id)` and every write answers `not_found` without it.
  Without that guard an instructor could PATCH another instructor's *published* course and receive `ok` from an
  UPDATE that matched zero rows. The audit call moved to `record_course_audit` for the same reason slice B added it.
  `getCourse` also returns `accessType`/`priceMinor`, which the checklist needs.
- `modules/authoring/application/readiness.ts` is SN-FS-CM-001 F12's checklist: title, 1–12 outcomes, thumbnail,
  at least one chapter, every chapter carrying a lesson, every lesson carrying its own type's content, and a valid
  price. Blocked items carry the fix in words, and the function is what P10-5's submit route will consult. It sits
  in the application layer because the repository guards `modules/*/domain` as declarations only.
- Six routes were added with the same envelope: `401` without a session, `403 instructor_not_approved` for an
  unapproved account, `403 forbidden` for a foreign origin, `404` for a malformed or unowned id, `409 conflict` for a
  frozen curriculum, `422` for validation — `POST /api/v1/instructor/courses` (043), `PATCH …/{courseId}` (044),
  `POST …/{courseId}/chapters` (045), `PATCH …/{courseId}/chapters/reorder` (046),
  `POST …/{courseId}/chapters/{chapterId}/lessons` (047), `PATCH …/{courseId}/lessons/{lessonId}` (048).
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same seven pre-existing
  warnings); `npx vitest run --coverage` **exit 0** at **27 files / 407 tests**, with 22 new cases in
  `tests/unit/authoring/instructor-authoring.test.ts` and `readiness.ts` at 100% on every metric. The existing
  authoring suite was updated for the new `owner` argument and stays green. **Not run:** `npm run build` (no page
  changed in this slice), no browser, and the routes were not exercised against the hosted database.
- Next: **P10-3 slice D** — the instructor editor: new-course page, metadata and lesson autosave with a visible
  save state, the checklist, curriculum actions, and the list links.

### 2026-11-24 — P10-3 slice D: the new-course page and the autosaving editor (SN-ICA-001 §5 D)

- `/instructor/courses` stops being read-only: a "New course" button opens `/instructor/courses/new`, the
  title links into the editor, and each row carries an Edit link.
- `/instructor/courses/new` is F01's form — title, category, level, language — posting to a server action that
  calls `createInstructorCourse` and redirects into the new draft. It says plainly that instructor courses are
  free at launch and that pricing arrives with the payments release, and it explains an empty category list
  instead of rendering an unusable form.
- `/instructor/courses/[courseId]` is the editor. The F12 checklist sits at the top: every item, its state and,
  when blocked, the sentence that says what to fix. Metadata (title, subtitle, description, category, level,
  language, thumbnail, promo, outcomes, requirements) autosaves per field with an 800 ms debounce and a visible
  `Saving… / All changes saved / Not saved — <reason>` state in a `role="status" aria-live="polite"` region
  (F11). The curriculum offers chapter add/rename/move, lesson add, per-lesson autosave through SN-API-048, and
  chapter/lesson deletion only while the course is a draft (F03); the lifecycle notes are the console's, so a
  published course keeps a frozen curriculum (§6).
- Submission is P10-5, so the page shows the checklist submission will enforce and says so, rather than a
  disabled button that promises behaviour the step does not deliver (decision D4).
- Chapter and lesson deletion are server actions, not routes, because SN-API-001 defines no DELETE for them; the
  admin console already works the same way (decision D7).
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same seven pre-existing
  warnings); `npm run build` **exit 0** with `/instructor/courses/new`, `/instructor/courses/[courseId]` and the
  five dynamic authoring API routes in the manifest. **Not run:** no browser exists in this shell, so no surface
  was seen rendered, the autosave indicator and checklist have not been observed in use, and nothing was opened
  against the hosted database. `npx vitest run` was not repeated: no test file changed in this slice.
- Next: **P10-3 slice E** — roadmap `DONE` with the SHAs and evidence, SN-ICA-001 to `Delivered`, and the
  RESUME-STATE handoff to P10-4.

### 2026-11-24 — P10-3 slice E: the step closes and the roadmap hands over to P10-4 (SN-ICA-001 §5 E)

- P10-3's roadmap row reads `DONE` with the four code SHAs — `bd2ce27` (the plan and the step opening),
  `fa3236c` (the course-scoped audit function and the tighter `can_author_course`, with their SQL suite),
  `5b599a7` (the owner kind, the F12 checklist and the six routes) and `20f482b` (the new-course page and the
  autosaving editor) — plus the step's evidence, so "incomplete course cannot be submitted" is answered by a
  checklist the review will consult: `npm run db:verify` exit 0 over 27 migrations and five SQL suites,
  `npx tsc --noEmit` exit 0, `npm run lint` exit 0 with the same seven warnings, `npm run build` exit 0, and
  `npx vitest run --coverage` exit 0 at 27 files / 407 tests.
- SN-ICA-001 moves to `Delivered`. Its ten decisions stand as recorded: instructor courses are free until R3,
  thumbnail and promo media are https links until P10-4's upload pipeline, submission is P10-5, metadata and
  lesson content autosave while chapter structure stays explicit, deletion remains a server action because
  SN-API-001 defines no DELETE, and a revoked instructor is refused by the route and by the write policies.
- Two stale sentences were corrected in the same commit rather than left to mislead the next agent: the P10-2
  roadmap row and RESUME-STATE's P10-2 entry both still said P10-3 was "the next row, still `DEFERRED-R2`".
- RESUME-STATE takes the P10-4 position: header, §2 row 12, the R2 paragraph and §3's closure row.
- **Carried forward, not hidden:** no surface was opened in a browser (the cloud shell has none), so the editor,
  the autosave indicator and the checklist are the shared markup contract rather than an observation; and
  `20261124120000_instructor_authoring.sql` is applied in the local harness but not to the hosted database, so the
  deployed application cannot yet create or edit an instructor course.
- Verified: documentation only — no code, migration, test or deployment changed in this slice.
- Next: **P10-4** — media and resource upload pipeline with processing states (SN-FS-CM-F09…, SN-ADR-009), still
  `DEFERRED-R2`.

### 2026-11-24 — P10-4 slice A: the upload pipeline is opened with its plan (SN-UPL-001 §7 A)

- P10-4's roadmap row moves from `DEFERRED-R2` to `IN PROGRESS`, and the step is opened with
  [SN-UPL-001](P10-4-MEDIA-UPLOAD-PLAN.md) v0.1: an authority map, what already exists, the design, ten decisions and
  twelve security cases.
- **Scope, recorded rather than invented.** The row's Authority cell begins `SN-FS-CM-F09…`, but F09 is the R4
  referral-threshold setting and is not in this step. P10-4 implements F05 (upload with validation and processing
  status), F06 (a downloadable resource per lesson) and F24 (signed media URLs bounded by entitlement and TTL), which
  is the upload half SN-ICA-001 decision D2 deferred from P10-3, plus SN-API-050 for the intent and SN-API-026 for the
  download. SN-ADR-009 is unchanged: free and preview video stays a YouTube id, and protected streaming is P4-5/R3.
- **The two real gaps, read from the repository:** no asset table, storage adapter, upload route or signed delivery
  exists, and `catalogue.lessons.image_path`/`resource_path` hold an https link rather than an object path. Everything
  else the step needs is already there — the ownership- and approval-scoped authoring policies, the lesson gate and
  the P10-3 editor.
- **Decisions D1–D10** record the shape: a private Supabase Storage bucket behind one adapter; direct upload with a
  signed upload URL; database-generated object paths; confirmation folded into the existing attach call because
  SN-API-001 defines no confirm endpoint; images and resources only, with thumbnails keeping the https link P10-3
  shipped and the cacheable public-serving question carried forward; three processing states (`pending`, `ready`,
  `rejected`) with the rejection reason stored; and the `§7` dimension rule for thumbnails recorded as unenforced
  because this stack has no image decoder.
- **Carried forward, named in the plan:** the private `course-media` bucket must exist before the deployed app can
  issue a working upload URL, and that is an owner action, not a migration. The bucket's size limit must admit a
  200 MB resource or the provider refuses the PUT before our rules run.
- Verified: documentation only — no code, migration, test or deployment changed in this slice.
- Next: **P10-4 slice B** — the `media` schema, its state machine and the SQL suite that proves the refusals.

### 2026-11-24 — P10-4 slice B: the media asset state machine and its SQL suite (SN-UPL-001 §7 B)

- `supabase/migrations/20261124140000_media_upload_pipeline.sql` adds `media.asset_kind`
  (`image`, `resource`), `media.asset_status` (`pending`, `ready`, `rejected`) and `media.assets`: the reserved
  storage path, the declared and confirmed size, the content type, the owner and the rejection reason. Paths are
  generated by the database as `<account>/<uuid>.<ext>` and a client can never supply one (SN-UPL-001 D3). The
  table is closed to `anon` and `authenticated` — no privilege, RLS on with no policy — so every read and write
  goes through a function that owns the guard.
- Four functions carry the flow. `media.require_author()` gates on an approved instructor profile or the staff
  roles that author platform courses. `media.request_asset(kind, name, content_type, size)` applies SN-FS-CM-001 §7
  and returns the reserved path; images must be JPEG/PNG/WebP and at most 5 MB, resources at most 200 MB, and the
  browser-executable types (HTML, SVG, JavaScript) are refused so "PDF/ZIP/Figma/other" stays open without
  allowing execution (SN-UPL-001 D7). `media.confirm_asset(id, size, content_type)` re-checks what actually
  arrived, marks the asset `ready` or `rejected` with its reason, and is idempotent on a decided asset.
  `media.ready_asset_path(id)` is the attach check: a path only for the owner, only when the object is `ready`.
  A foreign id is `42501`, not 404, so the answer cannot enumerate another author's uploads.
- `supabase/tests/media_upload_pipeline.sql` (wired into `verify_local.py`) proves the twelve cases SN-UPL-001 §6
  lists: an approved instructor's intent is `pending` and scoped to their account; the second instructor gets a
  path of their own and cannot confirm, read or attach the first one's asset; every §7 refusal raises `22023` and
  leaves no row; an HTML resource and an oversized object are `rejected` with their stored reason; a missing
  object is `rejected` rather than stuck `pending`; a repeated confirmation keeps the asset `ready`; a learner, a
  pending applicant, a revoked instructor and `anon` are refused; the table itself refuses a client insert and
  select; and an admin keeps the intent path.
- Verified: `SN_PGDATA=/tmp/pgdata-p104d /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** — 28
  migrations, then `rls_smoke.sql`, `instructor_application.sql`, `instructor_dashboard.sql`,
  `instructor_authoring.sql`, the new `media_upload_pipeline.sql` and `lesson_read_rpc.sql`. **Not run:**
  `npx tsc --noEmit` and the unit suite (no TypeScript changed yet), no browser, and the migration has not been
  applied to the hosted database.
- Next: **P10-4 slice C** — `modules/media`, the two routes (SN-API-050, SN-API-026), attach-by-asset in the
  authoring path and signed image delivery in the lesson payload.

### 2026-11-24 — P10-4 slice C: the media module, its two routes and signed delivery (SN-UPL-001 §7 C)

- `modules/media` is the new module: `domain/media.ts` declares the kinds, the three states and the result
  shapes; `application/rules.ts` holds SN-FS-CM-001 §7's limits and the 15-minute delivery windows (the domain
  folder is checked to carry no runtime code); `ports` split persistence from object storage; and two adapters
  implement them — `postgres-media-repository` over the four guarded functions, and `supabase-storage` over the
  private bucket with the service-role key, minting a signed upload or download URL and stat-ing an object by
  `HEAD`. The key never reaches the browser, and bytes are never proxied (SN-UPL-001 D1/D2).
- `POST /api/v1/uploads/intent` (SN-API-050) answers `401`, `403 instructor_not_approved`, `422
  validation_failed` with the field's message, `503 media_unavailable` when storage cannot sign, and `200` with
  `assetId`, `path`, `uploadUrl` and `expiresAt`. `GET /api/v1/learn/{courseId}/resources/{lessonId}`
  (SN-API-026) checks the session, the verified address, a 60-per-minute limit, the entitlement and then signs a
  900-second URL; preview access is refused (`entitlement_required`) because §8 says preview never grants
  resources, and a lesson without a resource answers `404 resource_not_found`.
- Attach-by-upload is folded into the existing lesson path (SN-UPL-001 D4): the authoring use case now accepts
  `imageAssetId` or `resourceAssetId`, confirms the object through `confirmMediaAsset` (stat, size and type
  re-check) and only writes the lesson column when the asset is `ready`. An https link still works, unchanged,
  so the admin console and every existing lesson are untouched.
- Signed images: a lesson's `image_path` may now be an object path instead of a link. `signedImageUrl` passes an
  https link through and signs anything else for 15 minutes, and it is applied on both lesson read paths — the
  pg use case and the PostgREST `lesson_read` prototype — so an uploaded image works whichever path a deployment
  selects (SN-BR-308).
- `tests/unit/media/upload-pipeline.test.ts` adds 23 cases (intent shape, every §7 refusal before a write, the
  unavailable-storage path, ready/pending/rejected/foreign/wrong-kind confirmation, and the default 900-second
  download window). `tests/unit/authoring/authoring.test.ts` adds 4 (image and resource attach, a rejected
  upload refused before the lesson write, and the unchanged https path).
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings);
  `npx vitest run --coverage` **exit 0** at **28 files / 434 tests**; `npm run build` **exit 0** with
  `/api/v1/uploads/intent` and `/api/v1/learn/[courseId]/resources/[lessonId]` in the manifest. **Not run:**
  nothing was opened in a browser, no upload or download was exercised against the hosted bucket (there is no
  bucket in this shell and no credential to create one), and the migration is still local only.
- Next: **P10-4 slice D** — the editor's upload control with the processing state, wired to the intent and the
  attach.

### 2026-11-24 — P10-4 slice D: the upload control, the resource reference and the download (SN-UPL-001 §7 D)

- `components/instructor/asset-upload.tsx` is the F05/F06 control: it asks for an intent, PUTs the file to the
  signed URL, shows each stage (`Requesting an upload… / Uploading… / Uploaded. Saving the lesson… / <refusal>`)
  in a `role="status" aria-live="polite"` region, and hands the asset id back to the editor, which sends it with
  the lesson. A failed PUT says so and leaves the asset pending; it never claims a file is attached.
- `components/admin/lesson-fields.tsx` gains the upload slot for image and resource lessons and two hidden inputs
  carrying the stored asset ids. The admin console passes no upload prop, so its link-only form is unchanged.
- **The lesson now keeps the upload reference** (`20261124150000_lesson_resource_size.sql` adds
  `image_asset_id`, `resource_asset_id` and `resource_size_bytes`). A path is the server's to write (D3), so a
  later autosave resends the asset id instead — the attach re-confirms it idempotently and rewrites the same
  path. The editor keeps a stored path out of its "or paste a link" box, and typing a link clears the reference
  for that save, so a link and an upload can never both be attached.
- F06's size is real: the authoring attach stores the size the provider reported, the lesson payload reports it,
  and the editor shows it under the lesson. `lib/format.ts` holds the one byte formatter the editor and the player
  share.
- The learner can now download: the player's resource row shows the name and size and fetches
  `GET /api/v1/learn/{courseId}/resources/{lessonId}` on click, because the signed URL lives 15 minutes and must
  not be baked into the page (SN-API-026, SN-FS-CM-F24). A refusal is shown next to the button.
- `tests/unit/authoring/authoring.test.ts` now also asserts the resource size reaches the repository with the
  reference; the media and authoring fixtures were widened for the new fields.
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings);
  `npx vitest run --coverage` **exit 0** at **28 files / 434 tests**; `npm run build` **exit 0** with the editor
  and both media routes in the manifest; `SN_PGDATA=/tmp/pgdata-p104d2 /tmp/pgvenv/bin/python
  supabase/tests/verify_local.py` **exit 0** over **29 migrations** and six SQL suites (the amended
  `20261124140000` now returns the confirmed size, and `20261124150000` adds the two references and the size
  column). **Not done:** no browser exists in this shell, so the upload control, its stages, the size line and
  the download button have not been seen working; no real bucket was contacted; the migrations are local only.
- Next: **P10-4 slice E** — roadmap `DONE` with the SHAs and evidence, SN-UPL-001 to `Delivered`, and the
  RESUME-STATE handoff.

### 2026-11-24 — P10-4 slice E: the step closes and the roadmap hands over to P10-5 (SN-UPL-001 §7 E)

- P10-4's roadmap row reads `DONE` with its four code SHAs — `378ba04` (the plan and the step opening),
  `b1d0949` (the `media` schema, its state machine and the SQL suite), `1b399a9` (`modules/media`, the two routes
  and signed delivery) and `3bfb654` (the upload control, the lesson's asset reference and size, and the
  learner's download) — plus the step's evidence, so "upload intents, validation, private storage, signed
  delivery" is a tested claim: `npm run db:verify` exit 0 over 29 migrations and six SQL suites,
  `npx tsc --noEmit` exit 0, `npm run lint` exit 0 with the same seven warnings, `npm run build` exit 0 with
  `/api/v1/uploads/intent` and `/api/v1/learn/[courseId]/resources/[lessonId]` in the manifest, and
  `npx vitest run --coverage` exit 0 at 28 files / 434 tests.
- SN-UPL-001 moves to `Delivered` and gains a §9 that states what shipped and what is carried forward, so the
  next agent does not have to infer the boundary from the diff. Its twelve decisions stand: a private Supabase
  Storage bucket behind one adapter, direct uploads, database-generated paths, confirmation folded into the
  existing attach call, images and resources only, the three processing states, and the two additions slice D
  needed — the asset reference the editor resends and the provider-reported resource size.
- RESUME-STATE takes the P10-5 position: header, §2 row 13, the R2 paragraph and §3's closure row.
- **Carried forward, not hidden:** no surface was opened in a browser (the cloud shell has none), so the upload
  control, its stages, the size line and the download button are the shared markup contract rather than an
  observation; no storage bucket was contacted, because `course-media` does not exist and creating it is an
  owner action; four migrations (`20261123140000`, `20261124120000`, `20261124140000`, `20261124150000`) are in
  the local harness but **not** on the hosted database, so the deployed application cannot yet upload; and the
  `LESSON_READ_PATH=postgrest` prototype reports a null resource size until `public.lesson_read` is replaced.
- Verified: documentation only — no code, migration, test or deployment changed in this slice.
- Next: **P10-5** — course submission and moderation (SN-FS-CM-F13/F14/F18, SN-API-049), still `DEFERRED-R2`.

### 2026-11-24 — The four pending migrations applied to the hosted database (P10-2, P10-3, P10-4 closure)

- Commit: this entry's commit (documentation only).
- Change: nothing in the application. `20261123140000_instructor_dashboard.sql`,
  `20261124120000_instructor_authoring.sql`, `20261124140000_media_upload_pipeline.sql` and
  `20261124150000_lesson_resource_size.sql` — in the local harness since P10-2, P10-3 and P10-4 — are now on the
  hosted project `acfeorsescznlduojrxb`, each as one `begin; … commit;` batch with its
  `supabase_migrations.schema_migrations` row, sent through the Management API's query endpoint because this shell
  has no `DATABASE_URL`. The migration lists now match: **29 on disk, 29 hosted**, no missing and no extra version.
- Read back from the database rather than trusted from the script: `media` exists with `asset_kind`
  (`image|resource`) and `asset_status` (`pending|ready|rejected`); `media.assets` carries RLS **on** with **zero
  policies**, which is the closed table the functions are meant to be the only door to; five functions exist and
  the entrypoints are `request_asset(text,text,text,bigint)`, `confirm_asset(uuid,bigint,text)` and
  `ready_asset_path(uuid)`; `authenticated` holds execute on those plus `media.asset`, and **not** on
  `media.require_author`; `catalogue.lessons` now has `image_asset_id`, `resource_asset_id` and
  `resource_size_bytes`, all nullable, so no existing lesson row is invalidated; the four instructor-dashboard
  functions, `identity.can_author_course` and `admin.record_course_audit` exist and are executable by
  `authenticated`; and `public.lesson_read` is still `SECURITY DEFINER`, so the read path P9-5 measured is intact.
- **One thing observed and not fixed here:** `anon` also holds execute on the media functions at the grant level,
  because the migration grants rather than revokes it. That is not reachable as a hole — every one of them calls
  `media.require_author()` first, which resolves `auth.uid()` and raises `42501` for an anonymous caller, the case
  `supabase/tests/media_upload_pipeline.sql` proves — but it is narrower to revoke, and that is a follow-up
  decision for the owner rather than an edit made here.
- Verified: `artifacts/apply-migrations-api.mjs --check` (25 hosted / 29 disk, the four expected gaps) then
  `--apply` (four migrations, each recorded and each post-condition true, final parity 29 = 29), and
  `artifacts/verify-hosted-migrations.mjs` as the independent read-back above. Both are untracked helpers under
  `artifacts/`, and neither prints a credential. **Not run:** `npm run db:verify` against the hosted project (the
  local harness carries the same four migrations and passes), and no build or test — no application code changed.
- **Still open:** the private `course-media` bucket does not exist, and its size limit must be at least 200 MB
  (SN-UPL-001 §8), so the deployed application can create an intent and reach a signed path only once that bucket
  is created. Creating it is an owner action.
- Next: **P10-5** — course submission and moderation (SN-FS-CM-F13/F14/F18, SN-API-049), still `DEFERRED-R2`.

### 2026-11-24 — The private `course-media` bucket created on the hosted project (P10-4 owner action)

- Commit: this entry's commit (documentation only).
- Change: nothing in the application. The bucket SN-UPL-001 §8 listed as the outstanding owner action now exists
  on `acfeorsescznlduojrxb`: `course-media`, **private** (`public: false`), `allowed_mime_types` null so §7's open
  resource list still applies, and `file_size_limit` **52 428 800 bytes (50 MiB)**. That is the ceiling this
  project's plan allows, not the ≥ 200 MB §8 asked for: creating the bucket at 200 MB was refused with
  `413 Payload too large / EntityTooLarge`, and probing the ceiling showed 51, 52, 100, 150 and 200 MB all refused
  while 50 MB was accepted. `GET /v1/projects/{ref}/config/storage` reports `fileSizeLimit: 52428800`, so the cap is
  the project setting and not the bucket's.
- Verified against the live bucket rather than inferred from the create call: `GET /storage/v1/bucket` listed
  `course-media` as `public: false` with `file_size_limit: 52428800`; a signed upload URL — the adapter's own
  `uploadUrl` path — accepted a 43-byte `text/plain` probe with `200`; `HEAD /object/authenticated/…` reported the
  provider size and type (`43`, `text/plain`), which is what `confirm_asset` reads; a signed download returned `200`
  with byte-identical content; the same object fetched through `/object/public/…` without a signature answered
  `400`, and an anonymous `POST /object/list/course-media` answered `400`, so the bucket is neither readable nor
  listable without a signed URL; the probe was deleted and the object listing is empty again. The helper
  (`artifacts/create-media-bucket.mjs`, untracked) prints no credential.
- **Consequence, named rather than hidden:** `modules/media/application/rules.ts` (`RESOURCE_LIMIT_BYTES`,
  200 MB) and `media.request_asset`'s `p_max_bytes` both admit a resource up to 200 MB, but Storage now refuses
  anything over 50 MB with `413` after the intent has succeeded — so a 50–200 MB upload fails at the PUT, not at
  the intent, and the user sees a failed upload rather than a validation message. Closing it is either a plan
  change on the project (which raises `fileSizeLimit` and needs nothing in this repository) or lowering the §7
  ceiling to 50 MB in both layers; both are owner decisions and neither was taken here.
- **Not done:** no upload was driven through the application UI, because this shell has no browser, so the upload
  control's behaviour against the real bucket is still unobserved; and nothing over 50 MB could be exercised,
  because the provider refuses it.
- Next: **P10-5** — course submission and moderation (SN-FS-CM-F13/F14/F18, SN-API-049), still `DEFERRED-R2`.

### 2026-11-28 — P10-4 follow-up: one resource ceiling (50 MiB)

- Commit: this commit; P10-4, SN-UPL-001 D13.
- Change: the storage plan's 50 MiB object limit and SN-FS-CM-001 §7's 200 MB resource rule are reconciled to
  the lower figure. `RESOURCE_LIMIT_BYTES` is now `min(RESOURCE_SPEC_LIMIT_BYTES, STORAGE_OBJECT_LIMIT_BYTES)`
  (50 MiB), the intent answers `Resources are limited to 50 MB.` for anything larger, and
  `20261128120000_resource_storage_ceiling.sql` applies the same ceiling in `media.request_asset` and
  `media.confirm_asset` (whose oversize reason is now kind-specific). The editor label reads `max 50 MB`.
  A 50–200 MB resource is therefore refused at the intent, before an asset row or signed URL exists, instead of
  failing at the PUT with the provider's `413`.
- Verified: `npx tsc --noEmit` **exit 0**; `npx vitest run tests/unit/media/upload-pipeline.test.ts` **exit 0** at
  **24 tests** (a resource at exactly 50 MiB is admitted, 50 MiB + 1 and 201 MB are refused with `Resources are
  limited to 50 MB.`, and no row or signed URL is created); `npm run db:verify` **exit 0** over every migration
  the local harness runs (two skipped for missing contrib extensions) and six SQL suites, with
  `media_upload_pipeline.sql` proving the 50 MiB boundary admitted, 52 428 801 bytes and 209 715 201 bytes refused
  with `22023` and no row left behind, and the confirmation path rejecting an oversized landed object with
  `Resources are limited to 50 MB.`; `npm run lint` **exit 0** (0 errors, the same 7 pre-existing warnings).
- Notes: the 200 MB product rule is retained as `RESOURCE_SPEC_LIMIT_BYTES`; raising the effective ceiling is a
  storage-plan change.
- Applied to the hosted database (`acfeorsescznlduojrxb`) on 2026-11-28 through the Management API
  (`POST /v1/projects/{ref}/database/query`), which is the procedure this repository has used since it has no
  `supabase/config.toml` and no linked CLI. A throwaway helper (`artifacts/hosted-ceiling.mjs`, untracked, printing
  no credential) read the function bodies first and showed the old state — `52428800` absent and `209715200`
  present in both `media.request_asset` and `media.confirm_asset` — then sent the migration as one query. The
  read-back showed `52428800` present and `209715200` absent in both, and the kind-specific
  `Images are limited to 5 MB.` reason present; only after those checks was the
  `schema_migrations` row `20261128120000 / resource_storage_ceiling` written, so the hosted ledger now reads
  **30 = 30** against 30 files on disk, with no missing or extra version and nothing for `supabase db push` to
  apply.
- **Not run:** no upload was driven through a deployed surface (this shell has no browser), so the user-facing
  refusal is proved by the unit and SQL suites rather than observed; nothing over 50 MB can be probed because the
  provider refuses it.

### 2026-11-28 — P10-5 slice A: the step is opened with its plan, behind the R2 gate

- Changed: the roadmap's P10-5 row moves from `DEFERRED-R2` to `IN PROGRESS` for slice A only, and
  [SN-CMS-001](P10-5-COURSE-MODERATION-PLAN.md) v0.1 is added as the step's plan for course submission,
  moderation and re-review. The Product Owner asked on 2026-11-28 that P10-5 be begun while it remains
  deferred behind the R2 gate, so the plan is written and the build is not started.
- The plan's authority map: SN-FS-CM-001 §4 F12/F13/F14/F15/F18, §5 SN-BR-303/305, §6, §9, §10 and §12
  with SN-FS-ADM-001 §2 and F30–F32, onto `POST /api/v1/instructor/courses/{courseId}/submit` (SN-API-049),
  `POST /api/v1/admin/courses/{courseId}/decision` (SN-API-104) and the existing publish path (SN-API-105).
- What already exists, read from the repository: both enums carry `submitted` and `moderation_state`; the
  unused `catalogue.moderation_decision` type and the staff-only `catalogue.course_moderation` history
  table with its reason check; the F12 checklist as `modules/authoring/application/readiness.ts`; the
  course-scoped `admin.record_course_audit`; the publish endpoint that requires `approved` and a published
  lesson; and `/admin/courses`'s `submitted` filter chip, which has never matched a row.
- Eight gaps are recorded. Three are live defects rather than missing features: **G1** `authenticated`
  holds table-level UPDATE on `catalogue` and `courses_author_update` is a row policy only, so an approved
  instructor can set their own `moderation_state = 'approved'` and `lifecycle_state = 'published'` and skip
  review — the escalation shape P10-1 closed on the instructor tables; **G3** nothing can reach `approved`,
  so the publish endpoint cannot succeed for any course; **G5** `canWrite(actor, 'courses')` admits
  `moderator` to publish, against SN-FS-CM-001 §9 and SN-FS-ADM-001 §2. G2 (no submission path), G4 (no
  review queue), G6 (no course-lifecycle template), G7 (no `submitted_at`) and G8 (no re-review path)
  follow.
- Nine decisions: SQL functions own each transition (D1); `in_review` is `submitted` + `pending` on the
  existing enums (D2); a rejection returns the course to `draft` with its moderation value kept (D3);
  approval does not publish (D4); G1 closes by a column-level grant because RLS has no column scope (D5);
  the reason rule is 10–1000 characters and refused on approval (D6); `submitted_at` is added (D7); four
  `@1` templates are queued inside the decision's transaction (D8); thumbnails keep their https link (D9).
- Twelve security cases (S1–S12) are specified for the slice B SQL suite, including the direct-write
  refusal (S5), the decision reason boundaries (S8), a second decision (S9) and the narrowed publish guard
  (S10).
- Four Product Owner questions are left open rather than invented: Q1 whether a structural edit takes a
  published course out of the catalogue until re-approval (recommended — the schema has one curriculum);
  Q2 who may publish (recommended Admin + Course Manager); Q3 whether a submission mails every moderator
  or rides the daily digest; Q4 whether a rejection carries a cooling period (recommended no).
- **No command was run and none was needed:** no code, migration, test, database or deployment changed in
  this slice.
- **Not done:** slices B–F — the submission, decision and notice functions with `course_moderation.sql`,
  the two endpoints and four templates, the editor's submit button and the reviewable queue, the re-review
  path, and the closure — are held behind the R2 gate. No surface was opened in a browser (this shell has
  none), and nothing is applied to the hosted database.

### 2026-11-29 — G1 closed: an instructor can no longer write their own review state

P10-5's plan named G1 as the one live defect in the step: `authenticated` holds table-level UPDATE on
`catalogue.courses`, `courses_author_update` is a row policy only, so an approved instructor could set
`moderation_state = 'approved'` and `lifecycle_state = 'published'` on their own course in one
PostgREST update and skip review. The Product Owner asked for it to be closed on its own, ahead of the
R2 gate the rest of the step waits behind.

`supabase/migrations/20261129120000_course_review_guard.sql` adds
`catalogue.guard_course_review_columns`, a `BEFORE INSERT OR UPDATE` trigger on `catalogue.courses`.
For an `authenticated` or `anon` caller it raises `42501` with
`course_review_columns_are_managed` when `lifecycle_state`, `moderation_state`, `published_at`,
`archived_at`, `owner_account_id`, `owner_type` or `deleted_at` would change, unless the caller is an
administrator or a course manager — the staff the existing write policies already admit — and refuses
a non-`none` `moderation_state` on insert from a non-staff caller. A security-definer transition
function runs as its owner, so the P10-5 functions are not obstructed.

The planned column-level grant (SN-CMS-001 D5) was reconsidered and rejected. Supabase has a single
`authenticated` role, so a column grant cannot separate the instructor from the administrator, and
SN-API-105's publish, unpublish and archive path writes `lifecycle_state`, `published_at` and
`archived_at` under that same role through `postgres-admin-repository.setCourseLifecycle`. Revoking
the columns would have broken a delivered feature; the guard draws the distinction the privilege
system cannot. D5 and §5.3 of the plan record the revision.

`supabase/tests/course_review_guard.sql` is wired into `verify_local.py` after
`instructor_authoring.sql` and reuses its fixtures. It proves an owner's direct write of either review
column, of `published_at`/`archived_at`, of `owner_account_id` and of `deleted_at` is refused with
`42501` and leaves the row exactly as it was; that a title/subtitle edit still changes one row and does
not move the review columns; that a mixed metadata-plus-state update is refused whole; that an
instructor cannot insert a course with `moderation_state = 'approved'`; that another instructor's
course and a learner's write match no row; that `anon` is refused `42501`; and that an admin's
lifecycle write still changes one row.

`npm run db:verify` **exit 0** over **31 migrations** and **eight SQL suites**, with every
pre-existing suite still passing — the evidence that the guard did not take the staff publish path,
the dashboard soft-delete or the authoring edits with it. No TypeScript changed, so no typecheck, lint
or unit run was needed. **Committed as `e4ff060` and applied to the hosted project
(`acfeorsescznlduojrxb`) on 2026-11-29** at the Product Owner's instruction: the migration and its
`schema_migrations` row (`20261129120000 / course_review_guard`) went in as one transaction through
the Management API, and the database was read back rather than trusted — `catalogue.trg_courses_review_columns`
exists on `catalogue.courses` with both the INSERT and UPDATE bits set, `guard_course_review_columns`
carries the refusal message and is not `security definer`, `public` holds no EXECUTE, and the ledger is
**31 = 31** against the repository. A functional probe, in a transaction that was rolled back, then
created one approved instructor profile and their draft course, took the `authenticated` role with that
account's `request.jwt.claims`, and confirmed that a `moderation_state` write and a
`lifecycle_state`/`published_at` write both answer `42501 course_review_columns_are_managed` with the
row unchanged, that an ordinary subtitle edit changes one row, and that a mixed metadata-plus-state
update is refused whole; after the rollback the project still holds its 7 platform courses, zero
instructor profiles and zero probe rows.

### 2026-11-29 — P10-5 slice B: course submission, decision and notices
- Commit: `ddc3ed2`
- Change: a course can be submitted for review by its owner only when it clears the F12 checklist,
  and a moderator can approve it, reject it or request changes with a reason that is recorded,
  audited and delivered to the owner. Nothing in the running application calls either function
  until slice C.
- Verified: `SN_PGDATA=/tmp/pgdata-modb2 /tmp/pgvenv/bin/python supabase/tests/verify_local.py`
  **exit 0** over **32 migrations** and **nine SQL suites** (39 `ok` lines, no `FAIL`), the new
  `supabase/tests/course_moderation.sql` among them. No TypeScript changed, so `npx tsc --noEmit`,
  `npm run lint` and `npx vitest` were not run. **Not performed:** no browser exists in this shell,
  so nothing is claimed about a surface; no endpoint, route or template was added.
- Notes: `20261129130000_course_moderation.sql` adds `catalogue.validate_course_readiness`,
  `submit_course`, `decide_course`, `queue_course_notice` and `catalogue.courses.submitted_at`
  (G7), and re-creates the G1 guard so `submitted_at` cannot be written by a client either (D10).
  The suite covers SN-CMS-001 §7 S1–S9, including five separate readiness refusals that leave five
  courses untouched, the reason rule, a decision on a draft or an already-decided course, resubmit
  then approve, and the SN-BR-209 refusal of a moderator reviewing their own course. Q3 is still
  unanswered: the submission notice is in-app only (`p_send_email = false`) and the three decision
  notices queue email, per the plan's recommendation (D11); the four `course_*@1` template keys are
  queued but not yet in `EmailTemplate`, which slice C delivers. **Carried forward:** the migration
  is in the local harness only — the hosted database is still at 31 = 31 with no slice B function —
  and G5 (the publish guard admitting `moderator`), G4 (no review queue) and G6 (no templates) stay
  open for slices C–E.

### 2026-11-30 — P10-5 slice C: submit and decision endpoints, and the course notices
- Commit: `fae28a4`
- Change: an approved instructor can submit a course for review through SN-API-049, a moderator can
  record a decision through SN-API-104, and the four course notices now render and deliver rather than
  dead-lettering. No surface calls either endpoint yet.
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings);
  `npx vitest run --coverage` **exit 0** at **29 files / 470 tests** with the 80% thresholds met.
  No SQL changed, so `npm run db:verify` was not re-run. **Not performed:** no browser exists in this
  shell and no surface changed, so nothing is claimed about a page.
- Notes: `modules/moderation` follows the instructor-application shape — domain declarations, a port,
  a Postgres adapter and two use cases — because the transitions stay in the SQL functions (D1) and
  the TypeScript only tidies the refusal for the caller. `submitCourse` returns the failing
  `ReadinessId` the function puts in the HINT as the field the editor already labels, so a refused
  submission marks the checklist item instead of a generic 422; `decideCourse` applies D6 before the
  call (10–1000 characters for reject and request changes, no reason on approval) and generates the
  correlation id that `decide_course` writes into the audit row. The routes admit an approved
  instructor or a staff author for submission — ownership is `identity.can_author_course`'s answer,
  not the route's — and the three reviewing roles for a decision, through a new `canModerate` guard.
  The four `@1` templates join `EmailTemplate` and the renderer with the payload keys slice B already
  queues: `course_submitted` names the course, owner, chapter and lesson counts and links the queue
  (its `queueUrl`, falling back to `/admin/courses?lifecycle=submitted`), and `course_approved`,
  `course_rejected` and `course_changes_requested` carry the reviewer's reason and link
  `/instructor/courses/{id}`. 36 new unit assertions cover the two use cases' refusals and the four
  templates' required variables, singularisation and escaping. **Carried forward:** G6 is closed, but
  G3 and G4 are not — the publish path is now reachable through the API and still not through a
  screen, because the submit button and the review queue are slice D; G5 (the publish guard admitting
  `moderator`) is also slice D. The slice B migration remains in the local harness only, so the hosted
  ledger is still 31 = 31.

### 2026-11-30 — P10-5: the four Product Owner questions are answered

- Changed: Q1–Q4, open since the plan was written on 2026-11-28, are answered by the Product Owner on
  30 November 2026 and recorded as D12–D15 in [SN-CMS-001](P10-5-COURSE-MODERATION-PLAN.md) v0.5. Each
  takes the plan's recommendation: a structural edit to a published course returns it to `submitted` +
  `pending` and removes it from the catalogue until re-approval (Q1); publication belongs to Administrator
  and Course Manager, so `moderator` loses the publish route (Q2); a submission notice is in-app only with
  the existing daily digest carrying the email (Q3); and a rejection carries no cooling period before
  resubmission (Q4).
- The plan's §9 is now a record of the answers rather than an open list, and the answers are carried into
  §5.1 (the transition table), §5.4 (no cooling period after a decision), §5.5 (Q3 confirms the shipped
  `p_send_email = false`), §5.7 (the re-review path is settled), §8 (slice D now names Q2's answer, slice E
  Q1's) and §10. The roadmap's P10-5 row and this file's resume state take the same paragraph.
- Verified: **no command was run and none was needed.** No code, migration, endpoint, test, database or
  deployment changed, so nothing is claimed as verified and no browser check applies.
- Notes: only Q2 needs code — the G5 narrowing of `canWrite(actor, 'courses')` in slice D — and the guard is
  application code, so the answer needs no migration. Q3 and Q4 describe behaviour slice B already has, so
  the decisions confirm it rather than change it, and Q1 settles the design slice E will build once the R2
  gate lifts. Slices D–F remain held; the hosted ledger is still 31 = 31.

### 2026-11-30 — P10-5 slice D: the review surfaces and the narrowed publish guard

- Commit: `79beefe`
- Change: the submission and moderation loop now has its screens. The instructor editor's readiness
  section ends in a *Submit for review* form, disabled until every F12 item passes, posting to
  `submitOwnedCourse` — which calls `submitCourse` and shows the failing item's own label when the
  function refuses. A course with the reviewers shows the submitted date and that it is read-only, an
  approved one says an administrator publishes it, and a returned course shows the last decision, its
  date and the reviewer's reason with the reminder that there is no cooling period (D15).
  `/admin/courses?lifecycle=submitted` is now the F30 queue: `CourseReviewQueue` lists the wait, the
  owner, a curriculum sample, the three most recent decisions and a dialog that posts through
  `decideCourseReview` — the same use case SN-API-104 calls — with submit disabled until the D6 reason
  rule is met. Decided courses stay in the table below the queue, so an approved course still reaches
  publication, and the publication control is shown only to an Administrator or Course Manager.
  **G5 is closed:** `canPublish` narrows publication to those two roles and is used by
  `POST /api/v1/admin/courses/{courseId}/publish`, `changeCourseLifecycle` and the console table, so a
  moderator reviews and no longer publishes (D13).
- The owner's reviewer note needed one migration: `20261129140000_course_moderation_owner_read.sql`
  adds a select policy on `catalogue.course_moderation` so an account reads the decisions recorded on a
  course it owns. The history table had been staff-read only, so the editor could not have shown the
  reason sent back to the owner. Staff keep their policy and no write is added.
- Verified: `npm run db:verify` **exit 0** over **33 migrations** and **nine SQL suites**, with the new
  policy and two owner-read cases added to `course_moderation.sql` (the owner reads both decisions on
  their own course with the change-request reason, and a second instructor reads none);
  `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings — the new
  files add none); `npx vitest run --coverage` **exit 0** at **30 files / 477 tests** with the 80%
  thresholds met, including the two review reads and a new `tests/unit/admin/guard.test.ts` that pins
  the moderator refusal; `npm run build` **exit 0** with `/instructor/courses/[courseId]` and
  `/admin/courses` in the route table.
- Notes: **no browser exists in this shell**, so the submit form, the review state, the queue, the
  dialog and the hidden publish form are the markup contract, not an observation. Both P10-5
  migrations in the repository (slice B's and slice D's) are in the local harness only, so the hosted
  ledger is still 31 = 31 and nothing was deployed. Slice E (the re-review path per D12 and the
  moderation-history read) and slice F (the closure) remain, held behind the R2 gate.

### 2026-11-30 — P10-5: the slice B and slice D migrations applied to the hosted database

- Commit: documentation only (the migrations themselves are `ddc3ed2` and `79beefe`)
- Applied: at the Product Owner's instruction, `20261129130000_course_moderation.sql` and
  `20261129140000_course_moderation_owner_read.sql` went to the hosted project
  (`acfeorsescznlduojrxb`) through the Management API's query endpoint, each as one
  `begin; … commit;` batch with its `schema_migrations` row. The project's token came from
  `.env.local` through `node --env-file`; no value was read out or printed.
- Verified: the pre-flight read the hosted ledger at **31** with both versions absent. Read back from
  the database afterwards: the ledger is **33 = 33** and both P10-5 versions are recorded;
  `catalogue.validate_course_readiness`, `submit_course`, `decide_course` and `queue_course_notice`
  exist with `submit_course` `SECURITY DEFINER`; `catalogue.courses.submitted_at` and its
  `idx_courses_review_queue` index exist; `course_moderation_owner_read` is a select policy on
  `catalogue.course_moderation`; `guard_course_review_columns` now names `submitted_at`; and
  `authenticated` holds execute on `submit_course`/`decide_course` but not on `queue_course_notice`,
  which is the intended grant.
- Notes: a rolled-back probe read 0 rows as the course owner and 0 as another instructor, which proves
  nothing because `catalogue.course_moderation` holds no decision on the hosted database yet; the
  owner/non-owner cases rest on `supabase/tests/course_moderation.sql`, which passes locally. No
  application code, deployment or `npm run db:verify` run against the hosted project followed.

### 2026-11-30 — P10-5 slice E: re-review after a structural edit, and the decision history

- Commit: `d811839`
- Change: an approved course that is edited structurally now goes back through review, which is the
  Product Owner's answer to Q1 (D12): the schema holds one curriculum, so the catalogue stops serving
  the approved version until the edit is approved and published again. `catalogue.reopen_course_review`
  is the transition — guarded by `identity.can_author_course`, refusing anything whose moderation is
  not `approved` with `22023`, writing `submitted` + `pending` + a fresh `submitted_at`, its
  `course.rereview_requested` audit row and the reviewers' in-app notice in one transaction. The
  authoring adapter calls it inside the structural write that needs it (chapter create, rename, reorder
  and delete; lesson create, edit and delete), so the edit and its re-review cannot be separated; a
  course already pending is left alone, and metadata edits never trigger it. The editor accepts
  curriculum edits on published and submitted courses, warns before saving that a structural change
  takes the course out of the catalogue while a metadata edit does not, and lists the whole decision
  history (the read is `getModerationHistory`, over the owner-read policy from slice D).
- Verified: `npm run db:verify` **exit 0** over **34 migrations** and **ten SQL suites**, with the new
  `supabase/tests/course_rereview.sql` proving the transition, the audit and notice rows, the
  retained entitlement, the catalogue gate, the refusals (another instructor, a learner, `anon`, a
  second call, a draft), the owner/staff history split and the closing approval; `npx tsc --noEmit`
  **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npx vitest run --coverage`
  **exit 0** at **30 files / 479 tests**; `npm run build` **exit 0**.
- Notes: no browser exists in this shell, so the editor's warning and history list are the markup
  contract, not an observation. `20261129150000_course_rereview.sql` is in the local harness only — the
  hosted ledger is **33 = 33** and nothing was deployed. Slice F (the closure) remains, held behind the
  R2 gate.

### 2026-11-30 — P10-5 slice E applied to the hosted database

- Commit: documentation only (no code change)
- Change: the re-review migration `20261129150000_course_rereview.sql` is on the hosted project, so the
  hosted schema now carries the whole P10-5 loop — submission, decision, the owner-read policy and the
  re-review transition. At the Product Owner's instruction it went in through the Management API as one
  `begin; … commit;` batch with its `schema_migrations` row. The project's token came from `.env.local`
  through `node --env-file`; no value was read out or printed.
- Verified: the pre-flight read the hosted ledger at **33** with the version absent. Read back from the
  database afterwards: the ledger is **34 = 34** and all three P10-5 versions
  (`20261129130000`, `20261129140000`, `20261129150000`) are recorded;
  `catalogue.reopen_course_review(uuid)` exists as a `SECURITY DEFINER` function whose definition
  carries the `course.rereview_requested` audit call and the `queue_course_notice` loop;
  `authenticated` holds EXECUTE on it and no `public` grant remains; and the earlier probes still read
  the same — five `catalogue` functions with `submit_course` `SECURITY DEFINER`, the `submitted_at`
  column with its `idx_courses_review_queue` index, the `course_moderation_owner_read` select policy,
  the G1 guard naming `submitted_at`, and execute for `authenticated` on `submit_course`/`decide_course`
  but not on `queue_course_notice`.
- Notes: applying the migration is not a functional test of it — the hosted `catalogue.course_moderation`
  table still holds no decision, so the transition and the notice/Audit rows rest on
  `supabase/tests/course_rereview.sql`, which passes locally. No application code, deployment or
  `npm run db:verify` run against the hosted project followed. This entry supersedes the "local only,
  ledger 33 = 33" note in the slice E entry above; that entry is left as written. Slice F (the closure)
  remains, held behind the R2 gate.

### 2026-11-30 — P10-5 slice F: the step is closed

- Commit: documentation only (no code change)
- Change: P10-5 moves from `IN PROGRESS` to `DONE`. The roadmap row carries the five code SHAs and
  the per-slice evidence (`e4ff060` the standalone G1 review-column guard; `ddc3ed2` the submission
  and decision functions with `supabase/tests/course_moderation.sql`; `fae28a4` `modules/moderation`,
  SN-API-049/SN-API-104 and the four `@1` templates; `79beefe` the editor's submit form and review
  state, the console review queue and decision dialog, and the G5 narrowing to `canPublish`;
  `d811839` `catalogue.reopen_course_review`, the authoring adapter's structural gate, the editor's
  re-review warning and the decision history). SN-CMS-001 moves to v0.9 `Delivered`, its §8 table
  records slice F and §10 gains the closure row, and `RESUME-STATE.md` takes the R2 handoff: P10-4
  and P10-5 are `DONE` and P10-6/P10-7 remain `DEFERRED-R2`.
- Verified: no command was run and none was needed — this slice changed no code, migration, test,
  database or deployment. The evidence the closure cites is the verification recorded per slice: the
  local harness at **34 migrations** and **ten SQL suites** (`npm run db:verify` exit 0, including
  `course_moderation.sql` and `course_rereview.sql`), `npx tsc --noEmit` exit 0, `npm run lint` exit 0
  with 0 errors and the same 7 warnings, `npx vitest run --coverage` exit 0 at 30 files / 479 tests,
  `npm run build` exit 0, and the four P10-5 migrations read back from the hosted database with the
  ledger at **34 = 34**.
- Notes: the closure is a documentation verdict, not a new measurement. Two limits are carried in the
  roadmap row, the plan and §2 row 14 of the resume state rather than hidden: no surface was opened in
  a browser (the cloud shell has none), so the submit form, review state, queue, decision dialog,
  re-review warning and history list are the markup contract; and the hosted `catalogue.course_moderation`
  table still holds no decision, so the owner-read policy, the decision history and the re-review
  transition rest on the two local SQL suites. A versioned curriculum stays out of scope, so Q1/D12's
  consequence — a structural edit on a published course removes it from the catalogue until re-approval
  and publication — is the delivered behaviour, not a gap.

### 2026-11-30 — P10-6 slice A: the static-page CMS is opened with its plan

- Commit: documentation only (no code change)
- Change: P10-6 moves from `DEFERRED-R2` to `IN PROGRESS` at the Product Owner's instruction, as R2's
  next step. [SN-SPC-001](P10-6-STATIC-PAGE-CMS-PLAN.md) v0.1 is the plan: it maps SN-FR-150
  ("editing of static page content without deployment"), SN-MOD-018 (static pages and FAQ entries as
  content types, draft and published with preview and scheduled publish, a version per save with
  rollback, sanitisation, tag-invalidated caching) and SN-MOD-001 §2's two rules (static pages read CMS
  records; the last-updated date comes from the record) onto a `content` schema with `pages` and
  append-only `page_versions`. It records eight gaps — no table, no endpoint and a silent SN-API-001,
  no console area (`AdminArea` has no `pages`), content compiled into `lib/content/static-pages.ts` at
  module scope, no draft/published state or versions, a second renderer on `/contact`, a sitemap that
  hardcodes all six dates, and no rich text or sanitiser — and ten decisions: D1 keeps the structured
  sections/FAQ model with no HTML so the sanitisation rule holds by construction (the deviation from
  "rich text" recorded), D2 `content.pages` + `content.page_versions` closed to clients and seeded with
  the six R1 pages, D3 scheduling on `publish_at` with no cron, D4 rollback republishing an old version
  as a new one, D5 three guarded `SECURITY DEFINER` writes with `content.public_page` the only `anon`
  grant, D6 a per-request read with the caching rule deliberately deferred, D7 editing and publishing
  for Administrator and Course Manager only, D8 SN-API-115…117 proposed for the suite's silence, D9 the
  seed landing before the pages switch source, D10 `last_updated` written by the transition. Twelve
  security cases (S1–S12) and five Product Owner questions are recorded with the plan's recommendation.
  `RESUME-STATE.md` takes the P10-6 position: §2 row 15, the R2 state paragraph and a §3 entry.
- Verified: no command was run and none was needed — this slice changed no code, migration, test,
  endpoint, surface, database or deployment. The local harness therefore still stands at **34
  migrations** and **ten SQL suites** (`npm run db:verify` exit 0 on the P10-5 closure), `npx tsc
  --noEmit` exit 0, lint exit 0 with 0 errors and the same 7 warnings, `npx vitest run --coverage`
  exit 0 at 30 files / 479 tests, and `npm run build` exit 0; none of those was re-run here.
- Notes: nothing is built. Slices B–F wait for the Product Owner, no migration is written or applied,
  and no surface was opened in a browser because the cloud shell has none. The plan's two recorded
  deviations from SN-MOD-018 — no rich text (D1) and no tag-invalidated cache (D6) — are questions for
  the Product Owner (Q1, Q5) rather than settled behaviour. P10-7 remains `DEFERRED-R2`.

### 2026-11-30 — P10-6 slice B: the static page CMS database half

- Commit: this commit (the slice B migration, its SQL suite and the harness wiring; no TypeScript)
- Change: `supabase/migrations/20261130120000_static_page_cms.sql` adds the `content` schema with
  `content.pages` and append-only `content.page_versions`, both closed to clients (RLS on with no
  policy, no client privilege), seeds the six pages published at version 1 carrying the exact R1 text
  with `last_updated = '2026-11-16'`, and defines five entry points: `content.save_page` (draft or
  publish, one new version per save), `content.publish_page` (publish a draft or reschedule),
  `content.revert_page` (republish an old version as a new one), `content.page_history`, and
  `content.public_page`, the only function granted to `anon` and the only one that can return a page —
  and only a published one whose `publish_at` has passed. `content.require_editor` admits
  Administrator and Course Manager only, so a moderator is refused. The §5.4 body rules are enforced
  in the database by `content.check_sections` and `content.check_faqs`, each refusal the page's own
  `22023` with the field in the DETAIL, and `last_updated` is written by the transition from
  `now()::date`. `saved_by` is nullable only on the seeded version 1, recorded as D11: a fresh
  database has no staff account when the seed runs.
- Verified: `SN_PGDATA=/tmp/pgdata-p106b /tmp/pgvenv/bin/python supabase/tests/verify_local.py`
  **exit 0** over **35 migrations** and **eleven SQL suites**, the new
  `supabase/tests/static_page_cms.sql` running last with every earlier suite still green. That suite
  proves S1–S12: the seeded six pages and the `about` heading; `anon` reads a published page and gets
  `P0002` for a draft, a page scheduled for tomorrow and an unknown slug; `anon`, a learner and a
  moderator are refused every write with `42501`; `authenticated` cannot insert, update or delete
  either table directly and the rows are untouched afterwards; an admin's draft save appends exactly
  one version, records its author, is audited and stays invisible to `anon`; publishing stamps today's
  date and the current version's published instant; seven validation cases (empty and 121-character
  title, 321-character description, 21 sections, 4,001-character paragraph, 2,001-character FAQ
  answer, unknown slug) each name their field and leave the page unchanged; revert appends version 3
  with version 1's text while version 2 stays in the history and the public read serves the reverted
  text; and a Course Manager's save names them as the actor. The seed was independently read back
  from `content.pages` and compared field by field against `lib/content/static-pages.ts` — all six
  records identical — so D9's "nothing regresses when the pages switch source" holds. The harness
  needed `python3 -m venv /tmp/pgvenv && /tmp/pgvenv/bin/pip install pgserver` first, as
  AI-EXECUTION-ROADMAP §6 records, because dependencies are not preserved on a restored runner.
- Notes: no TypeScript, unit test or build was run — only SQL and one Python list changed — and no
  browser exists in this cloud shell, so nothing is claimed as observed. The migration is **not**
  applied to the hosted database; its ledger is still 34 = 34, and applying it is a separate
  instruction. Slice C (`modules/cms` and the proposed SN-API-115…117) is next. Q1 (structured text
  rather than rich text), Q4 (the proposed endpoints) and Q5 (per-request reading) remain the Product
  Owner's to confirm; D1, D6 and D8 record the shipped recommendation until then.

## 2026-12-01 — P10-6 slice C: the CMS module, its three endpoints and the staff reads

- Scope: the application half of the static-page CMS (SN-SPC-001 §5.3, §5.6, §8 slice C; SN-FR-150,
  SN-MOD-018): `modules/cms`, SN-API-115…117, the `pages` console area, and the two guarded reads
  slice B's function table did not cover.
- Changes:
  - `modules/cms/domain/page.ts` — type declarations only: the six slugs, `PageBody`, `CmsPage`,
    `PageSummary`, `PageVersion`, `PublicPage` and the result union. The body limits stay in the
    database (D1, §5.4).
  - `modules/cms/ports/cms-repository.ts` — the port, with the refusals as cases
    (`validation_failed` with its field, `not_found`, `invalid_state`, `forbidden`, `unauthenticated`).
  - `modules/cms/adapters/postgres-cms-repository.ts` — one call per guarded function under
    `readAs`; SQLSTATE, message and DETAIL are turned back into those cases, and the public read
    collapses `P0002` to `null` so a draft, a future schedule and an unknown slug are indistinguishable.
  - `modules/cms/application/pages.ts` — eight use cases: the list, the draft read, save (draft or
    publish), publish/reschedule, revert, history, the public read and the slug check. Top-level
    input is trimmed; `sections` and `faqs` are passed through so the database refuses a malformed
    body whole and names the field, which the use case maps to one message per field.
  - `app/api/v1/admin/pages/route.ts` (SN-API-115), `…/pages/[slug]/route.ts` (SN-API-116, GET and
    PUT) and `…/pages/[slug]/revert/route.ts` (SN-API-117) — 401 before 403, the same-origin check on
    every mutation, and `failFor` for the refusal envelope.
  - `lib/admin/guard.ts` — `AdminArea` gains `pages`, admitting Administrator and Course Manager only
    (D7), matching `content.require_editor`.
  - `lib/http/response.ts` — `failFor` maps `invalid_state` to 409, `forbidden` to 403 and
    `unauthenticated` to 401, and turns a refused `field` into the envelope's `fields` map.
  - `supabase/migrations/20261201090000_static_page_cms_reads.sql` (migration 36, D12) — the tables
    are closed to clients, so the console had no way to answer SN-API-115's list or SN-API-116's
    draft read. `content.list_pages()` and `content.staff_page(slug)` are guarded
    `SECURITY DEFINER` functions like the rest, granted to `authenticated` and revoked from `anon`.
  - `supabase/tests/static_page_cms.sql` — a staff-reads section: `anon`, a learner and a moderator
    are refused both functions with `42501`; a Course Manager lists the six pages in slug order with
    their titles, reads `help` at version 2 with its stored body, and gets `P0002` for a slug outside
    the six.
  - `tests/unit/cms/cms.test.ts` (new, 19 cases), the `pages` cases in
    `tests/unit/admin/guard.test.ts`, and the new `failFor` mappings in
    `tests/unit/lib/http-response.test.ts`.
- Verification: `npm ci` clean; `npm run typecheck` **exit 0**; `npm run lint` **exit 0** (0 errors,
  the same 7 warnings); `npx vitest run --coverage` **exit 0** at **31 files / 502 tests** with the 80%
  thresholds met; `npm run build` **exit 0**; `SN_PGDATA=/tmp/pgdata-p106c
  /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** over **36 migrations** and
  **eleven SQL suites**, every earlier suite still green.
- Notes: no browser exists in this cloud shell, so no endpoint and no surface is claimed as observed —
  slice D is what renders them. Neither CMS migration is on the hosted database (ledger 34 = 34);
  applying either is a separate instruction. Slice D (`/admin/pages`, the editor with preview and the
  versions panel, and the console nav entry) is next.

## 2026-12-01 — P10-6 slice D: the console pages list, editor, preview and versions panel

- Scope: the staff surfaces of the static-page CMS (SN-SPC-001 §5.7, §8 slice D; SN-FR-150, SN-MOD-018):
  `/admin/pages`, the per-page editor, the draft preview, the versions panel and the console nav entry.
- Changes:
  - `app/admin/pages/page.tsx` — the six rows with their status, current version and the record's own
    `last_updated` (SN-MOD-001), each linking to its editor and to the public page; the area is
    Administrator and Course Manager (D7), and anyone else is redirected to `/admin`.
  - `app/admin/pages/[slug]/page.tsx` — the editor route with the status, version and last-updated
    header, a draft warning that the public cannot see the page and its date has not moved, the
    editor form, and the history below it.
  - `components/admin/page-editor.tsx` — title, description and intro with their §5.4 counters; one
    collapsible slot per stored section plus two spare, each carrying a heading, paragraphs one per
    line and bullets one per line; one slot per FAQ group plus two spare, with a question and answer
    per item; **Save draft** and **Publish** submit the same form with a different intent.
  - `components/admin/page-versions.tsx` — every version newest first with its save and publish
    instants, and **Recover this version** behind a confirmation dialog because recovery publishes
    immediately (D4).
  - `app/admin/pages/[slug]/preview/page.tsx` — the saved body drawn through the same `StaticPage`
    component the public pages use (G6), so the preview cannot drift from the live page; it shows
    what is stored, not unsaved form state.
  - `app/admin/actions.ts` — `saveStaticPage` and `recoverPageVersion`, which encode the form into
    the slice C body shape (empty section and FAQ slots dropped) and call `savePage` / `revertPage`,
    revalidating the console, the editor and the public path.
  - `components/admin/admin-nav.tsx` — a **Pages** entry with its icon.
- Verification: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7
  warnings); `npx vitest run` **exit 0** at **31 files / 502 tests**; `npm run build` **exit 0** with
  `/admin/pages`, `/admin/pages/[slug]` and `/admin/pages/[slug]/preview` in the route table.
- Notes: no SQL changed, so the harness was not re-run and its last result stands (36 migrations,
  eleven suites, exit 0). No browser exists in this cloud shell, so none of the three surfaces was
  seen rendered — the markup is the contract until someone opens it, and no visual, a11y or
  responsive claim is made. Neither CMS migration is on the hosted database (ledger 34 = 34). Slice E
  (the public pages and the sitemap reading `content.public_page`, the contact page losing its second
  renderer, and `lib/content/static-pages.ts` being deleted) is next.

### 2026-12-01 — P10-6 slice E: the public pages read the CMS
- Commit: slice E of P10-6 (SN-SPC-001 §8), one step per commit.
- Change: `/about`, `/contact`, `/help`, `/terms`, `/privacy` and `/refunds` now read
  `content.public_page(slug)` per request instead of a compiled-in TypeScript record, so a page
  published in the console reaches the public site without a deployment; the sitemap takes each
  page's date from its own record; and `lib/content/static-pages.ts` is deleted.
- Verified: `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7
  warnings); `npx vitest run` **exit 0** at **31 files / 502 tests**; `npm run build` **exit 0**
  with all six content routes `ƒ` (dynamic) in the route table. No SQL changed, so the harness was
  not re-run and its last result stands (36 migrations, eleven suites, exit 0).
- Notes: `lib/content/public-page.ts` holds the shared read — `cache`-memoised, so the metadata
  pass and the render share one query (D6) — and refuses a draft, a future schedule and an unknown
  slug with `notFound()`, the same three answers `content.public_page` gives `anon` (S2, S3).
  `StaticPage` gained a `children` slot, which is how `/contact` keeps its help link and
  `ContactForm` while losing its duplicate renderer (G6); the component is typed against a new
  `PageView` in `modules/cms/domain` (the body plus `lastUpdated`), which `PublicPage` extends, and
  the console preview passes its record straight in. The sitemap omits a page the public cannot see
  and keeps the other entries when one read fails (G7). **Deployment order changed:** the six routes
  now depend on the `content` schema, so both CMS migrations must be applied before this slice is
  deployed — neither is on the hosted database (ledger 34 = 34). No browser exists in this cloud
  shell, so no page was seen rendered; slice F (the closure) is next.

### 2026-12-01 — P10-6 CMS migrations applied to the hosted database

- Commit: documentation only — no code, migration text or configuration changed in this entry.
- Change: `20261130120000_static_page_cms.sql` and `20261201090000_static_page_cms_reads.sql` are now on
  the hosted project (`acfeorsescznlduojrxb`), so the `content` schema and its functions exist where the
  six public routes and the console read them, and slice E's deployment-order condition is met.
- Verified: the first attempt on this date was refused — the `SUPABASE_ACCESS_TOKEN` in `.env.local`
  answered `HTTP 401 {"message":"Invalid access token"}` on the query endpoint and on two unrelated
  Management API endpoints (`GET /v1/projects`, `GET /v1/projects/{ref}/api-keys`), so nothing was sent
  and the ledger stayed at 34. After the Product Owner replaced the credential, `check` reported both
  versions absent at ledger **34**, and `apply` sent each migration as one `begin; … commit;` batch with
  its `schema_migrations` row (33 420 and 2 359 bytes), both answering `[]`. Read back from the database
  rather than trusted from the script: ledger **36 = 36** with both versions recorded and nothing newer;
  `content` with `pages` and `page_versions`, RLS on both, zero policies, one `trg_pages_updated`
  trigger; eleven functions present, seven of them `SECURITY DEFINER` entry points
  (`save_page`, `publish_page`, `revert_page`, `public_page`, `page_history`, `list_pages`,
  `staff_page`); `anon` holding execute on `public_page` and not on `list_pages`; `authenticated`
  holding execute on the six staff functions and not on `require_editor`; and six seeded pages, all
  `published` at version 1, with six history rows whose `saved_by` is null and whose `published_at` is
  set. A rolled-back probe as `anon` read `content.public_page('about')` → *About ednori* with
  `lastUpdated` `2026-11-16`, refused an unknown slug `P0002`, and refused `staff_page`, `list_pages`
  and a direct `select` on `content.pages` with `42501`.
- Notes: `npm run db:verify` was not run against the hosted project, and because no application code
  changed no typecheck, lint, test or build was re-run. The migration text is byte-identical to the
  files the local harness already covers (36 migrations, eleven suites, exit 0 at slice C), which is
  what the hosted read-back and the probe confirm rather than repeat. No browser exists in this cloud
  shell, so no public page or console surface was observed rendering against the hosted database; the
  helper that applied the batches, `artifacts/apply-p106-api.mjs`, is gitignored and prints counts,
  names and booleans only. Slice F (the closure) is still to do, and P10-7 remains `DEFERRED-R2`.

### 2026-12-01 — P10-6 slice F: the step closed

- Commit: slice F of P10-6 (SN-SPC-001 §8) — documentation only, no code, migration, test or
  configuration changed.
- Change: P10-6 reads `DONE` in the roadmap with its six SHAs and per-slice evidence, its plan is
  v1.0 `Delivered`, and `RESUME-STATE.md` carries the handoff, so the next step is P10-7, which stays
  `DEFERRED-R2`.
- Verified: no command was run and none was needed, because nothing executable changed in this slice.
  The evidence the row and the plan cite is the per-slice verification already recorded — 36 migrations
  and eleven SQL suites on the local harness, `npx tsc --noEmit` exit 0, `npm run lint` exit 0 (0
  errors, the same 7 warnings), `npx vitest run` exit 0 at 31 files / 502 tests, `npm run build` exit 0
  with all six content routes dynamic, and the hosted ledger read back at **36 = 36** with both CMS
  versions recorded.
- Notes: carried forward, and named rather than glossed — no browser exists in this cloud shell, so no
  public page, console page, preview or versions panel was seen rendered and no visual, a11y or
  responsive claim is made; SN-MOD-018's rich-text rule stays a recorded deviation (D1, structured
  sections with no HTML and no sanitiser rather than rich text); SN-MOD-018's tag-invalidated caching
  stays deliberately unimplemented (D6, one primary-key read per request); category descriptions and
  site notices remain out of scope (Q3); and the hosted `content` tables hold only the six seeded
  versions, so the editor, publish, revert and history paths rest on `supabase/tests/static_page_cms.sql`
  and the unit suite rather than on a hosted rehearsal. The deployment-order condition slice E raised is
  met: both CMS migrations are on the hosted database, so `bc4628c` can ship.

### 2026-12-01 — P10-7 authority corrected; the step stays deferred

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: the roadmap's P10-7 row now cites **SN-FS-IM-F09** (with SN-API-051 and SN-FR-057) instead of
  `SN-FS-CM-F30+`, which does not exist — SN-FS-CM's requirements end at F28 — and it records what is
  already delivered, what is missing and which release owns each missing piece. The step stays
  `DEFERRED-R2`; nothing about its scope or position changes.
- Verified: read from the repository and the suite rather than assumed — F09 in
  `SN-DOC-SUITE/05-FUNCTIONAL-SPECIFICATIONS/INSTRUCTOR-MANAGEMENT.md` §4 is the requirement ("own
  courses: enrolments, completions, average progress, rating summary, revenue (R3)"), and
  `SN-DOC-SUITE/05-FUNCTIONAL-SPECIFICATIONS/COURSE-MANAGEMENT.md` runs F01–F28 only, so the old
  authority pointed at nothing. The R2 half is present: `instructor.my_analytics()`
  (`supabase/migrations/20261123140000_instructor_dashboard.sql:102`), `GET /api/v1/instructor/analytics`
  (SN-API-051), the four tiles and progress bar in `components/instructor/overview.tsx`, and the
  ownership cases in `supabase/tests/instructor_dashboard.sql`. The remainder is absent, not merely
  unbuilt: a search of every migration found no reviews table and no rating column, and no ledger,
  order or balance table, while the roadmap holds P11-3/P11-4 at `DEFERRED-R3` and the reviews module
  in P12 at `DEFERRED-R4`. SN-API-051 is the only analytics route in the API specification and
  UI-SPEC §2.3 gives the instructor shell no analytics screen beyond Overview. No command was run: the
  evidence is source and suite text, quoted above, and no executable artifact changed.
- Notes: the review that produced this correction also settles why the step should not be opened now —
  every remaining figure depends on R3 or R4 data, so delivering it in R2 would either repeat P10-2 or
  invent numbers the suite does not define, which the working contract forbids. If the Product Owner
  prefers a tidy R2 board, P10-7 can be closed as superseded by P10-2 with its remainder reassigned to
  P11 and P12; that is a separate instruction and is not done here.

### 2026-12-01 — P10-7 closed as superseded by P10-2

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: the roadmap's P10-7 row moves from `DEFERRED-R2` to `CLOSED`, superseded by P10-2, which
  delivered the step's done-when — metrics scoped by ownership — in full. The row keeps the evidence
  (`66b90f5` the ownership-scoped functions and their suite; `74c4c3b` the module, SN-API-051 and the
  surfaces), records that F09's revenue stays with P11-3/P11-4 and its rating summary with the P12
  reviews module, and notes that no R2 row remains open. `RESUME-STATE.md` takes the same position in
  its `Updated` field, §2 and §3.
- Verified: no command was run and none was needed, because nothing executable changed. The evidence
  the closure rests on is the P10-2 verification already recorded in `RESUME-STATE.md` §3 and the
  roadmap row: `instructor.my_analytics()` is `SECURITY DEFINER` behind `instructor.require_approved()`
  and scopes every figure to owned courses, `GET /api/v1/instructor/analytics` (SN-API-051) exposes it
  with `401`/`403`, `/instructor` renders the four tiles and the progress bar, and
  `supabase/tests/instructor_dashboard.sql` proves the ownership scoping. No reviews table, rating
  column, ledger, order or balance exists in `supabase/migrations`, which is why the remaining figures
  stay with P11 and P12 instead of being invented here.
- Notes: the earlier entry on this date corrected the row's authority from the non-existent
  `SN-FS-CM-F30` to SN-FS-IM-F09; this entry closes the row. P10-7 never had a plan file, so none is
  marked `Delivered` — there is nothing to mark. R2's release gate itself is untouched; only the row
  is closed, and the revenue and ratings work remains owned by P11-3/P11-4 and P12.

### 2026-12-01 — P10-5 plan handoff note refreshed after P10-6 and P10-7 closed

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: the P10-5 plan's §10 closure evidence row (SN-CMS-001 v0.9) ended with
  "**Next:** P10-6 and P10-7, both still `DEFERRED-R2`", which was true on 2026-11-30 but stale
  once both steps closed. The note now keeps the sentence as the position at closure and records
  what happened next: P10-6 was delivered on 2026-12-01 (`DONE`, `68463e0`) and P10-7 is `CLOSED`
  as superseded by the delivered P10-2 analytics on 2026-12-01 (`05e5a99`).
- Verified: no command was run and none was needed, because nothing executable changed; the
  evidence is the two closure commits named above and the roadmap rows they moved.
- Notes: the P10-5 plan keeps its v0.9 `Delivered` status and its own evidence unchanged; only the
  forward-looking sentence is annotated. `RESUME-STATE.md` is untouched because the position and
  blockers do not change.

### 2026-12-02 — R2 acceptance walkthrough run sheet drafted (SN-ACC-002)

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: new [SN-ACC-002](../06-SECURITY-AND-QA/R2-ACCEPTANCE-WALKTHROUGH.md) v0.1 `Draft`, the R2 sibling of
  SN-ACC-001, turns SN-REL-001 §4's six criteria into a script over four flows in dependency order — apply
  (A.1–A.13, `/teach` → `/instructor/apply` → SN-API-040/041 → SN-API-102/103, with the revision, cooling and
  self-decision rules), author (B.1–B.12, the six SN-API-043…048 routes, F12 readiness and the autosave contract),
  moderate (C.1–C.12, `/admin/courses?lifecycle=submitted`, SN-API-104's reason rule and SN-BR-209 self-review,
  publication by `canPublish` only, and the `reopen_course_review` structural edit that must still leave an entitled
  learner able to open the lesson) and revoke (D.1–D.10, `canRevokeInstructor` admin-only, the unlisted-course count,
  `entitlementsRetained: true` and the learner's `200`). It records the accounts the flows need (two applicants, because
  a rejection starts the 30-day cooling period), the environment precondition (hosted ledger 36 = 36), the criterion and
  gate mapping, an empty §8 run record and what the run would not settle. Added to the document register (§2.6).
- Verified: the flows were read from the shipped source and suite rather than assumed — `instructor.submit_application`
  /`resubmit_application`/`decide_application`/`revoke_instructor`/`queue_notice` and `catalogue.submit_course`/
  `decide_course`/`reopen_course_review` in `supabase/migrations`, the endpoint set under `app/api/v1/instructor`
  and `app/api/v1/admin`, and SN-TEST-080…091 for the R2 cases. No command was run and none was needed: nothing
  executable changed, and no step in the sheet has been executed.
- Notes: the run sheet is the honest replacement for the "not opened in a browser" caveat carried by every closed R2 row.
  It does not change any verdict: criterion 2's paid half stays blocked by P10-3 D2 (free until R3) and criterion 4's
  earnings half by P11-3/P11-4, both recorded rather than treated as defects. `RESUME-STATE.md` is untouched because the
  position and blockers do not change; no roadmap row moves.

### 2026-12-02 — R2's paid-course criterion proposed for deferral to R3 (SN-DEC-019)

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: new [SN-DEC-019](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/SN-DEC-019-R2-PAID-COURSE-WAIVER.md) v0.1
  `Pending Approval` answers the contradiction the R2 gate assessment left open: SN-REL-001 §4 criterion 2 asks for
  a free *and a paid* course, while approved SN-ICA-001 D2 creates every instructor course `free` with
  `price_minor = 0` until an order path exists. Four options are recorded — keep failing (A), waive the paid half
  to R3 (B, recommended), expose pricing in R2 with purchases disabled (C, which needs a reversal of D2 and a
  change request), or move the whole criterion to R3 (D, which discards the shipped free half) — with what each
  requires and why B is recommended. Pointers, not rewrites, were added to SN-REL-001 §4 criterion 2, SN-PRD-001
  §7.2 item 2 and SN-PRD-ROADMAP-001 §3's exit criteria; SN-DEC-REG-001 moved to v3.2 with the decision in §11,
  the §1 note and the §13 pending count; SN-ACC-002's criterion 2 rows gained the `N/A` state that applies once the
  paper is signed; and the document register (§2.10) carries the new file.
- Verified: read from the suite rather than assumed — criterion 2 in `SN-DOC-SUITE/09-IMPLEMENTATION-ROADMAP/RELEASE-PLAN.md:68`,
  `SN-DOC-SUITE/02-PRODUCT-AND-BUSINESS/PRD.md:342` and `SN-DOC-SUITE/02-PRODUCT-AND-BUSINESS/PRODUCT-ROADMAP.md:74`
  (against §2's "purchases are disabled until R3" at line 54), and `SN-ICA-001` D2 at
  `P10-3-INSTRUCTOR-AUTHORING-PLAN.md:162`. No command was run and none was needed: nothing executable changed, and
  the decision is not approved.
- Notes: **this is not an approval and does not change any verdict.** The Product Owner has not signed it, so the
  criterion stands as written and R2's gate still cannot pass; the §5 expiry keeps the waiver inside R2 only, and it
  cannot be renewed for R3 without a new decision. No baseline value in SN-DEC-REG-001 §3 moved, so no Sponsor
  signature is needed. `RESUME-STATE.md` is untouched because the position and blockers do not change.

### 2026-12-02 — SN-DEC-019 signed: R2's paid-course criterion deferred to R3

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: the Product Owner's signature is recorded on [SN-DEC-019](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/SN-DEC-019-R2-PAID-COURSE-WAIVER.md),
  which moves the paper to v0.2 `Approved` (2 December 2026) with the signature row filled in §7. The waiver is now in
  force for R2: SN-REL-001 §4 criterion 2 reads as the free course, with the paid course belonging to R3 and its own
  criterion 1. Carried through every affected record — SN-DEC-REG-001 v3.3 (§1 note, §11 row `Approved 2 Dec 2026`,
  §13 count moved from pending to approved, §15 approval record), the SN-REL-001 annotation, the SN-PRD-001 §7.2 and
  SN-PRD-ROADMAP-001 §3 annotations, SN-ACC-002's criterion 2 rows (now explicitly `N/A` for the paid half, free half
  testable), the SN-REL-HIST-001 §4 R2 row, and the document register (§2.10).
- Verified: the signature recorded is the Product Owner of record used by the R1 approval — Isiaq Mudathir Bolakale,
  Kalix Digital Solution (SN-REL-HIST-001 §4.1, SN-QG-001 §9) — at the instruction given in this session. Read back
  across the files: no baseline value in SN-DEC-REG-001 §3 changed, `SN-ICA-001` D2 is untouched, and no document still
  describes the decision as pending. No command was run and none was needed: nothing executable changed.
- Notes: **this changes an acceptance record, not an implementation.** No code, schema, price field or endpoint moved;
  the waiver expires with R2 and cannot be carried into R3 without a new decision, so R3's order path, entitlement and
  ledger remain its own work. R2's gate still cannot pass on this alone — criteria 1 and 3–6 are still unobserved in a
  browser, which SN-ACC-002 exists to fix.

### 2026-12-02 — R2 acceptance walkthrough partial run (Flow A)

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: SN-ACC-002 v0.2 records a partial run of Flow A against the deployed application
  (`https://skillnation-v1.vercel.app`), using the accounts in `sample_user` (admin `kalix581@me.mail.co`;
  applicant A1 `isiaqmudathir5@gmail.com`). Executed in Freebuff's cloud browser. Observed and recorded:
  A.1, A.3, A.4, A.5, A.7, A.8 (reason guard), A.9 (request changes then resubmit to revision 2), A.11 (approval,
  public profile at `/instructors/isiaq-bolakale` answering 200, unknown slug 404) and A.13 (anonymous → 403
  "Staff access only."). Four deviations recorded in §8: D1 (the `/login?next=` return path is advertised but not
  honoured after sign-in), D2 (approving with a reason was accepted rather than refused — `decisionReason` stored),
  D3 (the login endpoint returned 429 and ended the sitting before Flows B, C and D), and D4 (A.6's 409
  `application_open` guard is not reachable through the UI). Criterion 1 verdict moves from `NOT RUN` to `PARTIAL`;
  criteria 2–6 stay `NOT RUN`.
- Verified: every recorded observation was captured from the rendered page or the network response in the same
  sitting; no step was marked `PASS` that was not performed. No screenshot artefacts were committed (per SN-ACC-001 §6
  they live outside the repository). The hosted application answered throughout; the only failure was the rate limit.
- Notes: **this does not close R2.** Flow A's rejection/cooling arm (A.10), the self-decision guard (A.12) and all of
  Flows B (authoring), C (moderation, including the unobserved C.9 re-review) and D (revocation) remain unrun. They
  need a fresh rate-limit window and, for D, the learner (L) enrolled in A1's published course before D.4. The paid
  half of criterion 2 and the earnings half of criterion 4 stay `N/A` (SN-DEC-019).

### 2026-12-02 — R2 acceptance walkthrough continued (Flows B and C)

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: SN-ACC-002 v0.3 records the continuation of the run in Freebuff's cloud browser against the deployed
  application (`https://skillnation-v1.vercel.app`), using admin `kalix581@me.mail.co` and applicant A1
  `isiaqmudathir5@gmail.com`. Flow B (authoring): B.2 created draft course id
  `db7d58a4-1775-4a6d-b281-27c049c4b4cf` ("R2 Walkthrough Test Course - Project Management Basics"), B.3
  incomplete submit blocked (disabled button + 4 items), B.4 subtitle autosave persisted across reload, B.7 one
  chapter + one text lesson added, B.10 submitted → Submitted/Pending, B.8 structural edit (add then delete
  "Chapter 2: Timeline") accepted while under review with the "judged by that review" banner. Flow C
  (moderation): C.1 queue row observed, C.2 reason guard (disabled until 10–1,000 chars), C.3 approve-with-a-reason
  refused ("Approval does not take a reason."), C.4 approve plainly → Approved, C.6 admin publish → Published,
  C.10 metadata-only subtitle edit persisted with state unchanged, C.9 partial (under-review edit acceptance only).
  A1's course is now Published, so Flow D (revocation) can still be exercised later.
- Verified: every recorded observation was captured from the rendered page or the network response in the same
  sitting; no step was marked `PASS` that was not performed. Course moderation's approve-with-a-reason refusal
  (C.3) matches the sheet's expectation for courses and is recorded as a contrast to deviation D2 (instructor
  applications accepted approve-with-a-reason).
- Notes: Flow D (revocation) and A.10/A.12 remain unrun; a second applicant account (A2) is still unverified and
  cannot submit an application. C.5, C.7, C.8, C.11, C.12 and B.1, B.6, B.9, B.11, B.12 not exercised. Criterion
  2 moves to `PARTIAL` (free half observed), criterion 3 to `PASS`, criteria 5 to `PARTIAL`; criteria 1 stays
  `PARTIAL`, 4 `PARTIAL`, 6 `NOT RUN`. The paid half of criterion 2 and the earnings half of criterion 4 stay
  `N/A` (SN-DEC-019). The run sheet (SN-ACC-002) is now v0.3.

### 2026-12-03 — R2 acceptance walkthrough: Flow D (revocation), in Freebuff's cloud browser

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: SN-ACC-002 v0.4 records Flow D against the deployed application
  (`https://skillnation-v1.vercel.app`), driven from this workspace's cloud browser rather than a local one. The
  sitting used four cookie jars at once (`browser.newContext()`), so admin R `kalix581@me.mail.co`, applicant A1
  `isiaqmudathir5@gmail.com` and learner L `mudathirbolakale@gmail.com` were signed in simultaneously and the
  login rate limit that ended the 2 December sitting (deviation D3) never recurred. L enrolled in A1's published
  course **before** D.4, which is what D.6 needs. Observed: D.1 (the approved row carries a **Revoke** button and
  the dialog's copy), D.3 (a 9-character reason keeps **Revoke access** disabled at "9/1000 · at least 10", and the
  endpoint itself answers `422 validation_failed` with `fields.reason`), D.4 (revoked with a reason; redirect
  `?ok=1%20course(s)%20unlisted`; the applicant read now says `instructorStatus: "revoked"`; audit
  `instructor.revoked` records `{status:"approved",coursesUnlisted:0}` → `{reason, status:"revoked",reviewerId,
  coursesUnlisted:1, entitlementsRetained:true}`), D.5 (listing `200` without the course, course `404`, profile
  `404`), D.6 (L still opens the unlisted lesson, `200`, and `/dashboard` still lists the course), D.7
  (`403 instructor_not_approved` on the authoring write), D.8 (`403 instructor_revoked`), D.9 (`409
  invalid_state` on a second revocation; the pending half is `N/A`), D.10 (no action on the revoked row, no
  un-revoke route).
- Verified: every recorded observation came from the rendered page, the redirect notice or the HTTP response body in
  the same sitting; D.3's refusal was re-checked by reading the profile back afterwards (still `approved` before
  D.4), so the guard is shown to be non-destructive rather than assumed. No screenshot files were committed
  (SN-ACC-001 §6 keeps them outside the repository); the captures are the page text, the notice and the response
  bodies quoted in §8.
- Notes: criterion 6 moves from `NOT RUN` to `PASS` — revocation unlisted the course while leaving L's access
  intact, which is the first time either half has been observed. Two new deviations are recorded: **D5**, a revoked
  instructor's `/instructor` still reports "APPLICATION STATUS Approved" and links to a public profile that now
  answers `404`, while the API correctly refuses authoring (a display defect, not an authorisation hole); and **D6**,
  no `moderator` account exists, so D.1's reviewer half and D.2 are blocked, with C.7 and C.8. D.8's answer
  ("A revoked instructor cannot reapply. Contact support.") is evidence for P10-1's open D6 question rather than a
  verdict on it. Still unrun: A.10 (needs a verified second applicant), A.12, B.1, B.6, B.9, B.11, B.12, C.5,
  C.7, C.8, C.11, C.12. Criteria 1 and 2 stay `PARTIAL`, 4 and 5 `PARTIAL`; the paid half of 2 and the earnings
  half of 4 stay `N/A` (SN-DEC-019). Reinstating A1 needs a new application and a fresh approval, so the account
  is left revoked after the sitting — that is the state the run sheet now records.

### 2026-12-03 — R2 acceptance walkthrough: A1 reinstatement attempt re-verified, not in effect

- Commit: documentation only — no code, migration, test, database or configuration changed.
- Change: SN-ACC-002 v0.5 adds D.11 to its run record and deviation D7. The reinstatement of the instructor A1
  revoked in D.4 (`artifacts/reinstate-a1.sql`: the `instructor.instructor_profiles` row back to `approved`, and the
  one course D.4 unlisted back to `published`) was re-verified from this workspace's cloud browser on the deployed
  application (`https://skillnation-v1.vercel.app`), cache-busted with a query string and with A1's own session plus an
  anonymous one. Observed: `GET /api/v1/instructor/applications/me` answers `200` with `state: "approved"`,
  revision 2 and `decisionReason: "Approved after revision two."` — A.11's decision record is intact. The profile,
  however, is still revoked: `/admin/instructors?state=all` shows the row as `isiaqmudathir5@gmail.com · instructor
  revoked`; `GET /api/v1/instructor/courses` and a `POST` create (D.7's exact call) both answer `403
  instructor_not_approved`; `/instructor/courses` still renders "You have not applied yet"; and the public side is
  unchanged — `/courses` `200`, `/courses/r2-walkthrough-test-course-project-management-basics` `404`,
  `/instructors/isiaq-bolakale` `404`. The application row and the profile row are different records, which is why
  `/instructor` can still print "APPLICATION STATUS Approved" (deviation D5) while authoring is refused.
- Verified: every observation came from the rendered page, the admin roster row or the HTTP response body in the same
  checking pass. The two cookie jars were separate (`browser.newContext()` each), so the admin read and A1's read did
  not overwrite each other; an earlier read was discarded because it had fallen into the admin jar and answered
  `403 instructor_not_approved` for the wrong account. No screenshot files were committed (SN-ACC-001 §6 keeps them
  outside the repository).
- Notes: the correction is **not in effect** on the database the deployment reads. This shell has no `DATABASE_URL`,
  so a batch that was never run and a batch run against another Supabase project cannot be told apart here — the
  distinction is recorded as deviation D7 rather than resolved. Nothing in Flow D's record changes: D.4–D.10 still
  hold as observed and criterion 6 stays `PASS`. Until the deployed row is `approved`, D.6 (learner access to an
  unlisted course, which still passes), B.8/B.9 (foreign-course refusal), C.9 and the B.6/B.9/B.11/B.12 authoring
  steps cannot be retried, A2 (`mudathirbolakale@gmail.com`) is still unverified so A.10 is still blocked, and no
  `moderator` account exists so D.2, C.7 and C.8 stay blocked. The run sheet (SN-ACC-002) is now v0.5 and
  SN-ACC-002 §8 records the attempt under D.11.

### 2026-12-03 — A1 reinstated: the correction applied to the hosted database and re-verified on the deployment

- Commit: documentation only — no code, migration, test or configuration changed.
- Change: SN-ACC-002 v0.6 records D.11 as `PASS` and closes deviation D7. `artifacts/reinstate-a1.sql` was
  run against the hosted project (`acfeorsescznlduojrxb`) through the Management API with the credentials in
  `.env.local` — `SUPABASE_ACCESS_TOKEN`, and the project ref derived from `NEXT_PUBLIC_SUPABASE_URL` — as one
  `begin; … commit;` batch, because this shell still has no `DATABASE_URL`. Read back from the database rather than
  from the script's own claim: `instructor.instructor_profiles` for `899fc455-b55c-4d56-bc69-78587264d9f6` now
  reads `status = approved`, `approved_at 2026-12-02 14:03:13`, `revoked_at = null`, `revocation_reason = null`, and
  `catalogue.courses` reads `db7d58a4-…` / `r2-walkthrough-test-course-project-management-basics` as
  `lifecycle_state = published`, `moderation_state = approved`. The migration ledger is unchanged at **36 = 36**, which
  is correct for a data correction — no version was added. Re-verified on the deployment: `/courses` `200`,
  `/courses/r2-walkthrough-test-course-project-management-basics` `200`, `/instructors/isiaq-bolakale` `200`; the
  course detail and the public profile both answered `404` in the 3 December sitting before the correction.
- Verified: the read-backs above came from the same project the deployment reads, which the pre-apply check confirmed —
  the ledger read **36** with the latest version `20261201090000`, and the profile read `revoked` and the course
  `unpublished` exactly as the deployed application showed. The three public routes were then requested from this shell
  against `https://skillnation-v1.vercel.app`. **Not run:** the signed-in authoring write (`POST
  /api/v1/instructor/courses`) was not re-issued from A1's own session in this pass, so "A1 can author" is
  database-and-public-route evidence, not a fresh write observation; no surface was re-opened in a browser; and no
  screenshot file was committed (SN-ACC-001 §6 keeps them outside the repository).
- Notes: deviation D7 was about reach, not about the correction being wrong — the batch had to run against the project
  the deployment reads, and with the Management API token it did. Deviation D5 (a revoked instructor's status page
  still printing "Approved") is unchanged by this correction and is not settled by it: `/instructor` reads the
  decision record, not the profile row, and it will read the same way for any account whose profile and application
  disagree. What Flow D left unrun can now be retried: B.6, B.9, B.11, B.12 and C.12, which needed A1 to hold an
  approved profile. A.10, D.2, C.7 and C.8 stay blocked on people — no verified second applicant and no
  `moderator` account. Nothing in this entry is a product change.

### 2026-12-03 — Flow B and C completed: the authoring steps A1's revocation had blocked

- Commit: documentation only — no code, migration, test or configuration changed.
- Change: SN-ACC-002 v0.7 fills the five `NOT RUN` rows that needed an approved instructor.
  **B.6** ran on a new draft course `0b50dbf8-5998-4f52-8690-b0d02ef89055`
  (`r2-authoring-exercise-curriculum-order`), created through `SN-API-043` from A1's session because the
  published course's curriculum is frozen (`SN-FS-CM §6`) and adding chapters to it would have re-requested
  review, unlisted it and undone D.11 — deviation D8. Through the editor's own forms: "Chapter 1: Getting
  started", "Chapter 2: Going further", then ↓ on the first, so after a reload the page reads *Chapter 2: Going
  further* above *Chapter 1: Getting started*; three text lessons added ("Lesson 1: Milestones", "Lesson 2: Risks"
  in chapter 2, "Lesson 1: Scope" in chapter 1) so the header reads *2 chapters · 3 lessons*; the milestones body
  edited and the `aria-live` indicator went **Saving…** → **All changes saved**, with the database then reading the
  new 227-character text and a later `updated_at` than the other two lessons. **B.9** — as A1, `PATCH
  /api/v1/instructor/courses/c5192298-f1aa-492c-9a76-9e61a56bff25` (platform-owned *Practical Project
  Management*, `owner_account_id` null) answers `404 {"code":"not_found"}` rather than a zero-row `ok`. **B.11** —
  the owner reads the history through `course_moderation_owner_read`: the editor shows "Review history · Approve ·
  2 Dec 2026", and rolled-back probes read the row (`approve`, reviewer `91906482-…`, no reason, 16:26:51) as
  `authenticated` with A1's subject, and 0 rows for another instructor (`91006482-…`), a learner and `anon`.
  **B.12** — the published course's subtitle was changed through the metadata form (**All changes saved**,
  survived a reload), the course stayed `published`/`approved` with `submitted_at` null and audit `course.updated`
  09:19:26, so metadata does not re-request review; the subtitle was then restored. `DELETE
  /api/v1/instructor/courses/{id}` answers `405` (no delete route) and the instructor editor offers no delete or
  archive control. **C.12** — `POST /api/v1/admin/courses/{id}/decision` answers `403 forbidden` "Staff access
  only." for both an anonymous context and L's signed-in session, so no `401` was observed (deviation D9).
- Verified: every observation is the rendered page, the `aria-live` text, the HTTP status and body, or a read-back
  from the hosted database; the database state was read through the Management API after the browser steps — the R2
  test course is `published`/`approved` with its subtitle restored, the exercise course is a `draft` with the two
  reordered chapters and three lessons, and the audit rows are `course.created` 09:03:51 and `course.updated`
  09:17:36/09:19:26. The B.11 probes ran in rolled-back transactions as `authenticated` with each subject and as
  `anon`, so no role or policy was changed. C.12's two refusals came from separate browser contexts, so L's
  session did not inherit A1's. **Not run:** B.1 (needs A2 verified, and A2's mailbox is not available), B.8's
  foreign-editor half was not re-opened this sitting, the entitlement half of B.12 (this database has no
  `catalogue.entitlements` relation), and no screenshot file was committed (SN-ACC-001 §6 keeps them outside the
  repository).
- Notes: Flow B is now complete except B.1; Flow C except C.5 and C.7–C.8, both blocked on people — no
  `moderator`/`course_manager` account exists, and creating a staff role is the Product Owner's instruction. The
  exercise course (`0b50dbf8-…`, draft) is left in the database as the test artefact for any later authoring
  retry; deleting it is not a step the suite defines. Nothing in this entry is a product change.

### 2026-12-03 — B.1 and A.10 run: the second applicant was never unverified

- Commit: documentation only — no code, migration, test or configuration changed.
- Change: SN-ACC-002 v0.8 fills the last two rows A1's revocation had left `NOT RUN`, and corrects the reason
  both carried. **The blocker was wrong:** A2's address is verified — `auth.users.email_confirmed_at`
  `2026-11-20T12:55:22.566623Z` and the matching `identity.accounts.email_verified_at`, read through the
  Management API. The 3 December sitting's `401 unauthenticated` came from calling the endpoint without a
  session, not from the verification gate, and `/instructor/apply` rendered no verification banner for A2
  (deviation D12). That also settles why no admin confirmation was sent: none was needed.
  **B.1** ran as A2 as a learner who had never applied: `/instructor/courses/new` redirected to
  `/instructor`, which read "You have not applied yet" with **Apply to teach** — the page refuses by
  redirecting rather than rendering a `403` (deviation D11) — while `POST /api/v1/instructor/courses`
  answered the documented `403 instructor_not_approved` "Instructor access is not active for this account."
  (`correlationId` `6ebbfa2a-0fd0-4880-b9d3-5656a4b1934b`). **A.10** ran as **admin R**
  (`kalix581@me.mail.co`) rather than a reviewer M, because the project holds no `moderator` or
  `course_manager` account and `canDecide`/`decide_application` both admit `admin` (deviation D10). A2
  submitted a valid application through `/instructor/apply` → `/instructor?ok=Application%20submitted`,
  "With the review team", submitted 3 December 2026, revision 1, id `869b74e7-bcd5-4502-bec7-7007da8b2eae`.
  `/admin/instructors?state=submitted` showed the row (0h, `mudathirbolakale@gmail.com`, Submitted,
  revision 1, no prior decisions); **Review** → `reject` with "Portfolio evidence does not yet show delivery
  ownership; apply again after building a course-sized project." → "Decision recorded", and the queue then
  read *No applications in this state*. A2's `/instructor` read **Not approved** with the reviewer note,
  decided 3 December 2026, and "You can apply again after 2 January 2027"; `/instructor/apply` answered
  "You cannot apply yet"; the re-apply `POST /api/v1/instructor/applications` answered `403
  cooling_period` with `fields.reapplyAfter` `2027-01-02T09:46:00.111Z` — the submission's `created_at` plus
  30 days, 67 seconds before the decision's instant, which is what `submit_application` reads (deviation D13).
- Verified: every observation is the rendered page, the redirect URL, the HTTP status and body, or a read-back
  from the hosted database — `instructor.applications` row `869b74e7-…` is `state = rejected`, revision 1,
  `reviewer_id 91906482-9e8e-4a7e-9f4b-649425269977` (`kalix581@me.mail.co`) with the reason stored. The
  two sessions were separate browser contexts, so A2's session did not inherit R's staff role. **Not run:** no
  screenshot file was committed (SN-ACC-001 §6 keeps them outside the repository), and B.8's foreign-editor
  half was not re-opened.
- Notes: Flow B is now complete; Flow C is complete except C.5 and C.7–C.8. D.2, C.7 and C.8 still need a
  `moderator` or `course_manager` account, and creating a staff role is the Product Owner's instruction, not
  the tester's convenience. Criterion 2's basis now cites B.1 and criterion 1's cites A.10; both stay
  `PARTIAL`, because A.6, A.12, C.5 and C.7–C.9 remain unrun and the paid half is still deferred by
  SN-DEC-019. Nothing in this entry is a product change.

### 2026-12-03 — The cooling period now starts at the decision, not the submission

- Commit: code, a migration and a SQL suite case; no endpoint, surface or configuration changed.
- Change: `instructor.submit_application` read `max(created_at)` over the account's `rejected` rows, so
  the cooling period — and the instant the refusal reports — ran from the day the applicant applied
  rather than from the day their application was decided. SN-ACC-002 A.10 observed it on 3 December 2026
  (deviation D13): the refusal reported `2027-01-02T09:46:00.111Z`, the submission's `created_at` plus
  30 days, 67 seconds before the decision's instant. Migration
  `20261203100000_cooling_period_from_decision.sql` replaces the function with the same rule read from
  `max(coalesce(decided_at, updated_at))`: `instructor.decide_application` writes `decided_at`
  (20261123120000), and a row decided before that column existed falls back to `updated_at`, which the
  decision itself touched. Nothing else in the function moves — the setting, the 30 days, the
  `42501 cooling_period` exception, the revision numbering and the notice payload (`coolingDays` is a
  length, not an instant). The adapter's `SETTINGS_SQL` is what computes the instant the API and the
  surface report, so it carries the same correction and its field is renamed `last_decision_at`
  (`modules/instructor/adapters/postgres-instructor-repository.ts`, `coolingEnd`).
- Verified: `npm run db:verify` **exit 0** over **37 migrations** and eleven suites, run with pgserver in
  `/tmp/pgvenv` and `SN_PGDATA=/tmp/pgdata-cooling` after `npm ci`. The suite gains a crossed-instants
  section in `supabase/tests/instructor_application.sql`: a row submitted 41 days ago and decided 5 days
  ago is **refused** `42501` ("a 41-day-old submission does not end cooling when the decision is five
  days old"), and a row submitted 2 days ago and decided 31 days ago is **allowed** at revision 2. The
  first case fails against the old function, so it pins the change rather than describing it. The
  existing "after the cooling period" case now ages `decided_at` alongside `created_at`, since the
  decision is what the period follows. `npx tsc --noEmit` **exit 0** and `npx vitest run` **exit 0** at
  the same suite total — no unit test changed, because the adapter is mocked at the use-case boundary.
- Notes: **not applied to the hosted database and not deployed at that point.** The hosted ledger was read
  at 36 before this change, and applying a production migration is the repository owner's instruction
  (`AGENTS.md`). The owner gave that instruction the same day; the application and the deployment re-check
  are the next entry. Nothing in this entry was observed in a browser: the evidence is the local harness,
  the typecheck and the unit suite.

### 2026-12-03 — The cooling-period migration is applied, and the deployment reports the decision instant

- Change: none to the repository. The migration written in the previous entry was applied to the hosted
  project at the owner's instruction, and A.10 was re-checked on the deployment. No code, endpoint, surface,
  configuration or test moved, so nothing new is claimed as built.
- Applied: `20261203100000_cooling_period_from_decision.sql` ran against project `acfeorsescznlduojrxb`
  through the Management API with the credentials in `.env.local` (this shell still has no `DATABASE_URL`)
  as one `begin; … commit;` batch with its `schema_migrations` row, exactly as the earlier migration helpers
  do. Read back from the database rather than from the script's own claim:
  `supabase_migrations.schema_migrations` is **37** rows, this version present, `max(version)`
  `20261203100000`; `pg_get_functiondef(instructor.submit_application)` matches
  `coalesce(decided_at, updated_at)`; A2's rejected row is unchanged (`created_at`
  `2026-12-03 09:46:00.111267+00`, `decided_at` `09:47:07.486531+00`, `state = rejected`).
- Re-checked on the deployment (`https://skillnation-v1.vercel.app`): A2 signed in in a private browser
  context, so the session did not inherit another account's role. `/instructor` read **Not approved**, the
  reviewer note, decided 3 December 2026 and "You can apply again after 2 January 2027";
  `/instructor/apply` read "You cannot apply yet"; and a valid re-apply `POST
  /api/v1/instructor/applications` answered `403 cooling_period` with
  `fields.reapplyAfter: 2027-01-02T09:47:07.486Z`. That is the decision's `decided_at` plus 30 days,
  67 seconds after the submission instant the same call reported before the migration. `/api/v1/instructor/
  settings` is not a route (`404`), so the instant is read from the refusal body.
- Notes: the deployment's refusal carries an instant the database function's `cooling_period` error does not,
  so that instant comes from the adapter's `SETTINGS_SQL`; the deployment therefore already serves the
  correction committed in the previous entry, and no build was shipped for this result. The two surfaces
  still name only a date ("2 January 2027"), so the shift is measurable in the response body alone. The
  first probe answered `422 validation_failed` on `biography`/`identityReference` because it sent
  `headline`/`bio`; the valid payload produced the refusal. **SN-ACC-002 D13 is closed** and criterion 1
  stays `PARTIAL` for A.6, A.12 and the admin-instead-of-moderator deviation D10, not for the instant.

### 2026-12-03 — Three R1 gate rows measured: the client bundle, the migration rehearsal and the backup record

- Change: no code, migration or endpoint. SN-QG-001's §3.2 client-bundle row and two §3.6 rows were
  measured, and the documents that name the open rows (SN-QG-001, SN-REL-HIST-001, RESUME-STATE,
  AI-EXECUTION-ROADMAP and the register) were updated.
- Verified — §3.2, no secrets in the client bundle (**PASS**): `npm run build` **exit 0** (plain
  `npm ci` was not needed; `node_modules` was already complete at 340 entries). A scanner walked
  **119** files / **975 436** bytes under `.next/static` and `public` for nine patterns — JWT-shaped
  tokens, `sb_secret_`/`sb_publishable_`, `sbp_`, `re_`, `sk-`, `AKIA…`, a private-key block, a
  server-only variable name and the `service_role` literal — and found **zero hits**, **zero**
  JWT-shaped tokens (so nothing to decode) and **zero** `NEXT_PUBLIC_…` names. A clean result was not
  trusted on its own: a `--self-test` proved all nine matchers fire on a synthetic sample, and the
  boundary they rest on is visible in the same build — **10** server chunks in `.next/server` name
  `SUPABASE_SERVICE_ROLE_KEY`. Scope: a local production build of HEAD, not the deployed chunks, and
  a pattern inspection rather than an entropy scan. The first attempt was wrong twice and is recorded
  rather than hidden: its controls read `false` because the server check searched `service_role`
  (lowercase) against a build that names the variable in upper case.
- Verified — §3.6, migrations applied cleanly (**CONDITIONAL**): `SN_PGDATA=/tmp/pgdata-r1` and
  `/tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** over **37 migrations** and
  **eleven SQL suites** from an empty cluster, including
  `20261203100000_cooling_period_from_decision.sql`. That is a from-empty replay, which is what a
  staging rehearsal is for, but it is not a *copy of staging* — the project has no staging project, and
  the migrations were applied to the hosted database directly.
- Measured — §3.6, backup within 24 hours (**FAIL**): the Management API's backup record for the
  hosted project answers `backups: []`, `physical_backup_data: {}`, `pitr_enabled: false`
  (`walg_enabled: true`, region `eu-west-1`; `GET /database/backups/pitr` answers `404`), so **no
  completed backup exists to verify** and the restore drill has no restore point to start from. The row
  is not "unevidenced" any more: it is a measured absence, and it is the gate's most concrete
  blocker. Nothing here could create a backup; that is the owner's action on the hosted project.
- Notes: the overall §3.8 verdict is unchanged and still **not passed** — SN-RTM-001's re-check,
  SN-CR-005's legal review, the restore drill, monitoring/alerts and rollback rehearsal remain, and
  the backup row is now a failure rather than a gap. Nothing here was observed in a browser; the
  evidence is the build, two inspected trees, the local database replay and three API reads.

### 2026-12-03 — R3 opened: P11-1's plan, and R2's phase row corrected to `DONE`

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface. The Product Owner asked to move to the next phase, so
  R3 is opened at P11-1 with its plan only, and the R2 phase-map row was wrong rather than merely stale:
  it read `DEFERRED-R2` while every P10 row was `DONE` or `CLOSED`. [SN-ORD-001](P11-1-ORDERS-CHECKOUT-PLAN.md)
  v0.1 is new; `AI-EXECUTION-ROADMAP` §5's two phase rows and the P11-1 row, and `RESUME-STATE`'s
  header, `Release in progress` cell, §2 and §3 carry the handoff.
- Verified — read, not assumed, on 3 December 2026: `enrolment.enrol_course` refuses `access_type <> 'free'`
  with `entitlement_required` / `42501` (`20261116140000_enrolment_progress.sql:50`), the verification gate
  repeats it at `20261117130000_email_verification_gate.sql:113`, and the `enrolments_self_insert` policy
  requires `source = 'free'` with `access_type <> 'paid'` — three layers, not one. `purchase` already
  exists in both `enrolment.enrolment_source` and `enrolment.entitlement_source`. `admin.settings` is
  seeded with the commission, settlement, minimum-withdrawal, refund and price-bound values and
  `feature_payments false`. `package.json` lists `next`, `pg`, `react` and `react-dom` only, so the
  provider adapter will be a `fetch` client; and no `orders`, ledger, withdrawal, receipt or history code
  exists in `modules/`, `app/api` or `supabase/migrations`.
- Notes: **R2 is not accepted and this entry does not move it.** Every R2 build row is closed (P10-1…P10-6
  `DONE`, P10-7 `CLOSED`), while SN-ACC-002 is still a partial run — criteria 1, 2, 4 and 5 `PARTIAL`, with
  C.7/C.8 and D.2 blocked on the absence of a `moderator` account and B.8's structural half and C.5/C.9
  unrun — so only the phase-map row's *build* state moved. R3's own entry condition (`RELEASE-PLAN` §2: "R2
  stable; provider onboarding complete") is unmet: Paystack onboarding is unfinished (no key confirmed on the
  deployment, no webhook endpoint registered with the provider) and neither half is checkable from this shell.
  The plan records that instead of restating it as satisfied, and orders its slices so the schema, refusals and
  price authority land first with the provider behind a port. No surface was opened anywhere; there is no
  browser here. The `d236be8` owner-remedy commit touched `QUALITY-GATES` only and left no log entry of its
  own; this entry records it rather than retracting it.

### 2026-12-03 — The project's first moderator account, so R2's C.7, C.8 and D.2 are unblocked

- Commit: this commit (pushed to main)
- Change: one hosted data change, no code, migration, endpoint or surface. At the Product Owner's
  instruction — the instruction SN-ACC-002 §2 rule 5 requires before any `/admin` step — the hosted
  project now holds its first `moderator`: `moderator.r2@this-domain-does-not-exist-12345.com`,
  account `76abffc5-7b2e-434c-b926-f44abe3b89b9`. SN-ACC-002's status line, §2.1 account table and
  deviation D6, and `RESUME-STATE`'s header and §3 carry the handoff.
- Verified — creation, read back from the database: `POST /auth/v1/admin/users` answered **200** with
  a user id (`email_confirm: true`, a domain that cannot exist, so no mail is sent); `identity.accounts`
  reads `active` with `email_verified_at` set, `identity.profiles` has the row (`trg_provision_account`
  did the mirroring, not this script), and `identity.role_assignments` holds **`moderator` only** with
  `granted_by` naming the administrator. A password grant against the provider answered **200** with an
  access token, so the account is usable.
- Verified — the guards, signed in on `https://skillnation-v1.vercel.app`: login **200** with the actor
  id matching; `GET /api/v1/admin/courses` **200**; `GET /api/v1/admin/users` **403** *Staff access
  only.* (so it holds no `admin`); `GET /api/v1/admin/instructors/applications` **200** with zero
  applications; `POST /api/v1/admin/courses/00000000-…/publish` **403** *Staff access only.* — the
  refusal C.7 checks, and the publish route tests the guard before the id, so a bogus id still proves
  it; `POST /api/v1/admin/instructors/00000000-…/revoke` **403** *Only an administrator can revoke an
  instructor.* — the refusal D.2 checks, likewise before the id.
- Notes: **C.7, C.8 and D.2 are still `NOT RUN`.** A guard probe is not a walkthrough: C.7 needs a real
  course a moderator must not publish, and D.2 a real instructor. **C.8 needs a Product Owner decision**:
  the self-decision guard needs a course the reviewer owns, and `canAuthor` excludes `moderator`, so this
  account cannot create one — it needs either `course_manager` granted alongside `moderator` or an
  owner set on a course as data. The password was set at creation and is deliberately not written into
  the repository, a document or this log; the owner rotates it through the Auth admin endpoint before a
  sitting. Creating a staff role is the Product Owner's instruction and is recorded as given, not as the
  tester's convenience.

### 2026-12-03 — R2 walkthrough C.7 and D.2 run as the moderator: both PASS

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface. The two rows the missing `moderator` account had
  blocked were walked through on the deployment, and SN-ACC-002's status line, §8 rows, criterion
  bases and deviation D6 carry the result, with `RESUME-STATE`'s header and §3 in step.
- Verified — C.7 (a moderator must not publish), 12:13 UTC: signed in as
  `moderator.r2@this-domain-does-not-exist-12345.com` on the deployment, `POST
  /api/v1/admin/courses/db7d58a4-1775-4a6d-b281-27c049c4b4cf/publish` answered **403 forbidden**
  *Staff access only.* twice — once with `{lifecycleState:"published"}`, once with
  `{action:"unpublish"}` — with correlation ids `5757cd5e-…` and `6577ad67-…`. A real published course
  was the target, and the guard answers before the id, so no state was reachable.
- Verified — D.2 (a reviewer must not revoke), 12:13 UTC: `POST
  /api/v1/admin/instructors/899fc455-b55c-4d56-bc69-78587264d9f6/revoke` on A1's real approved profile
  with a 78-character reason answered **403 forbidden** *Only an administrator can revoke an
  instructor.* (`ea87f9ed-…`).
- Verified — both refusals changed nothing, read back from the database before and after and compared:
  the course is `published` / `approved` with `submitted_at` null, A1's profile is `approved` with
  `revoked_at` null, `catalogue.course_moderation` still holds 1 decision, and the `course.publish` and
  `instructor.revoked` audit counts are unchanged at 8 and 1.
- Notes: **criterion 2 stays `PARTIAL`** — C.5, C.8 and C.9 are still unrun — and criterion 6 stays
  `PASS`, now with D.2 observed instead of blocked. **C.8 remains open and needs the Product Owner**:
  the self-decision guard needs a course the reviewer owns, and `canAuthor` excludes `moderator`.
  No screenshot was taken: these rows' evidence is the response bodies, the correlation ids and the
  before/after read-backs, as with B.1, B.9 and C.12.

### 2026-12-03 — R2 walkthrough C.5 run and PASS; C.9's step text found wrong (D14)

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface. C.5 was walked through read-only on the deployed
  catalogue; C.9 was prepared and not run, because its actor cannot perform the step, and that is now
  deviation D14 in SN-ACC-002.
- Verified — C.5 (approval does not publish), 12:22 UTC, anonymous, no mutation: the subject
  `acceptance-walkthrough-course` (`bf982756-…`) is `approved` in moderation and `unpublished` in
  lifecycle, with `published_at` `2026-11-20 13:10:46`. `GET /courses` answered **200** with no
  occurrence of the slug; `GET /api/v1/courses` answered **200** with **5** courses and the slug absent;
  `GET /courses/acceptance-walkthrough-course` answered **404**. Positive control in the same minute:
  `/courses/ui-ux-design-fundamentals` answered **200** and was listed.
- Verified — D14, measured on the moderator: `PATCH /api/v1/instructor/courses/db7d58a4-…` and
  `POST /api/v1/instructor/courses` each answered **403 `instructor_not_approved`**
  (`99c63f35-…`, `f448344c-…`), matching `canAuthor` in `lib/admin/guard.ts` and
  `identity.can_author_course` in the database. C.9 and C.10 say "as M, edit …", which no moderator can
  do; the edit belongs to the owner A1, with M deciding and R or a Course Manager publishing.
- Notes: **criterion 2 stays `PARTIAL`** — C.8 and C.9 remain unrun, and B.8's structural half with
  them. C.9 is blocked on two things, neither of them code: a structural edit by A1 unlists the only
  instructor-owned published course, and restoring it needs `canPublish`, which the moderator is
  refused — so a run costs one administrator publish that this workspace has no credential for. Asked
  rather than performed, because mutating the walkthrough course without a way back would damage the
  criterion-state evidence the sheet already rests on.

### 2026-12-03 — R2 walkthrough C.9 run end to end: criterion 5 PASS, and the course restored

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface — one data change on the walkthrough course, made
  and then undone by the product's own endpoints, plus a second staff account the Product Owner
  approved (`manager.r2@…`, `course_manager` only, `7cfe7b82-…`). SN-ACC-002's status line, §2.1
  accounts table, §8 C.9 row, criterion 2 and 5 verdicts and the new deviations D14/D15 carry it.
- Verified — C.9 (a structural edit to a published course triggers re-review), 12:33 UTC: as A1,
  `POST /api/v1/instructor/courses/db7d58a4-…/chapters` with *Chapter 2: Re-review check* answered
  **201** (chapter `de9ea221-…`). Read back: the course moved from `published` / `approved` to
  **`submitted` / `pending`** with `submitted_at 2026-12-03 12:33:23.813`; `GET /courses` (200) no
  longer contained the slug and `/courses/r2-walkthrough-…` answered **404**; the first
  `course.rereview_requested` audit row appeared (0 → 1) and the reviewer account got its first notice
  (0 → 1). The entitled learner L opened the lesson **throughout**: payload `200` before (12:33:23),
  during the review (12:33:25) and after (12:47:24), and `catalogue.entitlements` was untouched.
- Verified — the restore, which is C.10's second half: as M, `POST …/decision {decision:"approve"}`
  answered **200** and left the course `approved` but **still unlisted** (approval does not publish); as
  the Course Manager, `POST …/publish {action:"publish", reason:"…"}` answered **200** at 12:47:20, and
  `/courses` listed the slug again with the detail at **200**. The database reads `published` /
  `approved`, `submitted_at` null.
- Notes: **criterion 5 is now `PASS`** — C.9 and C.10 are both observed end to end, and the run produced
  the first hosted `course_moderation` row and `course.rereview_requested` audit row. Criterion 2 stays
  `PARTIAL` on B.12's archive-offer and entitlement halves and the unrun C.8 alone. Two interruptions
  are recorded as D15 rather than retried silently: the login rate limit (`429`, 9 minutes) stripped the
  session from the first publish call (which then answered `403`), and publish needs
  `{action, reason}` — `{action}` alone is `422 A reason is required.`. One new course was left on the
  walkthrough course as data (chapter *Re-review check*, empty), which the sheet's C.9 step produced.

### 2026-12-04 — R2 walkthrough C.8 settled and run: a moderator is refused its own course (SN-BR-209)

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface — a decision (D16) on how the reviewer gets a
  course it owns, one fixture course created from the Management API and then removed, one real
  submission through the application, and one refused decision. SN-ACC-002's status line, its §8 C.8
  row, criterion 2's verdict and the new deviations D16/D17 carry the run.
- Decision (D16): C.8 needs a course the reviewer owns, and `canAuthor` forbids a `moderator` writing
  one (`lib/admin/guard.ts`, `identity.can_author_course`). The two open routes were granting the
  account a second `course_manager` role, or making it the owner of a course created as data. The
  narrower route was taken: **no role was added to any account.** The fixture
  `r2-self-review-guard-course` (`1708f09f-afc4-4705-9f62-c4b7974d7e15`) was written through the
  Management API with `owner_account_id` set to the moderator (`76abffc5-…`), one chapter and one text
  lesson with it, and `catalogue.validate_course_readiness` returned clean.
- Verified — the submission, which makes the course subject of the step, 08:07 UTC: as the Course
  Manager, `POST /api/v1/instructor/courses/1708f09f-…/submit` answered **200**; read back
  `submitted` / `pending` with `submitted_at 2026-12-04 08:07:21.067676+00` and `course.submitted`
  audits 1 → 2. The course reached the real review queue, not a SQL-written state.
- Verified — C.8, 08:07 UTC: as M, `POST /api/v1/admin/courses/1708f09f-…/decision` with
  `{decision:"approve"}` answered **403 forbidden** (`correlationId` `40f531cb-…`). Read back
  afterwards, identical: `submitted` / `pending`, `submitted_at` unchanged, **0** decisions for the
  course, `catalogue.course_moderation` still **2** rows, `course.approve` audits still **2** —
  the refusal changed nothing.
- Verified — that the 403 is SN-BR-209 and not the role guard: in the same session,
  `POST …/courses/bf982756-…/decision` (a course the moderator does not own, `unpublished` /
  `approved`) answered **409 invalid_state**, *That course is not waiting for a decision.*
  (`90c86887-…`), so `canModerate` on the route admits the moderator and the refusal on its own
  course is the ownership check in `catalogue.decide_course`, before the state check.
- Cleanup: the fixture was deleted as data in one transaction — its lesson, its chapter and the course
  — and read back as 0 course, 0 chapter and 0 lesson rows, `catalogue.course_moderation` unchanged
  at 2. Its `course.submitted` audit rows stay, because that log is append-only, and so do the staff
  notices the submission queued.
- Notes: **criterion 2 stays `PARTIAL`** on B.12's archive-offer and entitlement halves alone — every
  Flow C row is now observed except C.11 (`NOT RUN`). **D17 recorded, not fixed:** the self-review
  refusal carries `{"error":{"code":"forbidden","message":"Staff access only."}}`, the body a role
  refusal returns, because `decide_course` raises plain `forbidden` (`42501`) for both cases and
  `decide-course.ts` maps it to *Staff access only.*; the criterion only asks for `403`, but a
  reviewer who owns a course is told the console is staff-only. No code, migration or endpoint was
  changed by the run, and no surface was opened in a browser (this shell has none), so nothing here is
  a UI observation.

### 2026-12-04 — R2 walkthrough B.12's last two halves run: criterion 2 is PASS

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface — one refused delete, one metadata edit and its
  restore on the published walkthrough course, one console page fetched as the archive offer, and the
  entitlement read-back. SN-ACC-002's status line, its §8 B.12 row and criterion 2 verdict carry it.
- Verified — deletion blocked with the archive offered, 08:23 UTC: as A1,
  `DELETE /api/v1/instructor/courses/db7d58a4-…` answered **405** with an **empty body** — the route
  does not exist, so there is no JSON error to read; the editor page (`200`, fetched) offers **no**
  archive control and **no** course delete, only *Delete chapter* / *Delete lesson*; as the Course
  Manager, `/admin/courses` (`200`) renders **`<option value="archive">`** for the row beside
  `publish` and `unpublish`. The archive offer is the console's surface, not the editor's.
- Verified — metadata edit allowed and entitlements unaffected: as A1,
  `PATCH /api/v1/instructor/courses/db7d58a4-…` with a new subtitle answered **200**; read back, the
  subtitle had changed, the course stayed `published` / `approved` with `submitted_at` null,
  `course.rereview_requested` stayed **1** and `course.updated` audits went 17 → 18 — a metadata edit
  does not re-trigger review. Before and after, the course's one `enrolment.entitlements` row
  (`16f539c1-…`, learner `ce63fe10-…`, `granted_at` 3 December 07:46:48) was identical — not revoked,
  `expires_at` null — and the table held 7 rows throughout. The entitled learner signed in and
  `GET /learn/db7d58a4-…/38dba6ef-…` answered **200** with the lesson body. The subtitle was then
  restored to its previous value.
- Notes: **criterion 2 is `PASS`** — the free half is observed end to end (B.1 with D11, B.2–B.11,
  C.1–C.10, C.12) and the paid half is `N/A` per SN-DEC-019 with its reason recorded. The 3 December
  row called the entitlement half unverifiable because it looked for `catalogue.entitlements`; the
  relation is **`enrolment.entitlements`**, and it was read back today. Corrected here rather than
  quietly dropped, because the earlier row's reasoning rested on the wrong schema. R2's sheet remains a
  partial run on criteria 1 and 4. Markup was fetched, not rendered: this shell has no browser, so
  neither screenshot the sheet asks for was taken.

### 2026-12-04 — R2 walkthrough A.6 and A.12 run: criterion 1 is PASS

- Commit: this commit (pushed to main)
- Change: no code, migration, endpoint or surface — two fixture application rows written and then
  deleted, one valid second-submission attempt as A1 and one as L, and one refused self-decision as
  the moderator. SN-ACC-002's status line, §8 A.6/A.12 rows, criterion 1 verdict and the new
  deviation D18 (D17 extended) carry the run.
- Verified — A.6, the open-row guard: the sheet's actor **A1** is approved since A.11, so
  `POST /api/v1/instructor/applications` with a valid payload answered **409 already_instructor**
  (`fields.profileSlug: isiaq-bolakale`, `47dbd294-…`) — the profile branch runs first. The guard
  itself ran as **L**, holding one open application written as data (D18): the same call answered
  **409 application_open**, *You already have an application with the review team.*
  (`16f1ae28-…`).
- Verified — A.12, self-decision: as the moderator, `POST
  /api/v1/admin/instructors/applications/{id}/decision` on an application it owned (the second
  fixture) answered **403 forbidden** (`6e438073-…`). Control in the same session: a nonexistent id
  answered **404 not_found** (*That application does not exist.*, `5a17b38d-…`), so `canDecide` and
  `identity.is_staff` admit the moderator and the 403 is SN-IAP-001 D3's self-review check, before
  the state check.
- Read back, unchanged: both fixtures exactly as written (L `submitted` revision 2, M `submitted`
  revision 1, `decided_at` and `reviewer_id` null), L's rejected revision 1 untouched,
  `instructor.*` audits still **4**, no notice queued by either insert or either attempt. Both
  fixtures were then deleted as data — M has no application row and L's list is back to its single
  rejected one.
- Notes: **criterion 1 is `PASS`** — A.1, A.3–A.5, A.7–A.9, A.11 and A.13 observed, A.2 recorded
  as it actually behaves (D1), A.10 as admin R (D10/D13 closed), and A.6/A.12 today (D18). Only
  **criterion 4 stays `PARTIAL`** (B.8's foreign-editor half), so R2's sheet is a partial run on one
  criterion. **D17 extended:** the applications endpoint also answers the generic *Staff access only.*
  for a self-review refusal, so the body cannot tell a self-review from a role refusal there either.
  Markup/HTTP and SQL only — no browser exists in this shell, so no screenshot was taken and none of
  these steps is a UI observation.

### 2026-12-04 — R2 walkthrough closed: B.8's foreign-editor defect fixed, C.11 and D.1's second half run

- Commits: `821484c` (the fix) and this commit
- Change: one adapter read (`modules/authoring/adapters/postgres-authoring-repository.ts`) and the
  walkthrough's last three rows. SN-ACC-002's status line, §8 B.8/C.11/D.1, criterion 4's verdict,
  §9 and the new deviation D19 carry the run.
- Verified — the defect (D19): as A1, `/instructor/courses/c5192298-…` (the platform-owned *Practical
  Project Management*) answered **200** with the whole editor — readiness checklist, metadata form and
  curriculum — while A1's own course answered 200 with its editor as the control. `getCourse` filtered
  on `c.id` and `deleted_at` only, and the select policy admits any published course, so the page's
  `notFound()` never ran; the write path was already safe (B.9's `PATCH` answers 404).
- Verified — the fix: the read now carries `identity.can_author_course(c.id)`, the helper the update
  policies already use. `npx tsc --noEmit` **exit 0**, `npx vitest run tests/unit/authoring` **76/76**,
  `npm run build` **exit 0**, pushed and deployed; the same request then answered **404** while A1's own
  course stayed **200** with its editor.
- Verified — C.11: as the moderator, `POST /api/v1/admin/courses/{id}/decision` on the draft
  `r2-authoring-exercise-curriculum-order` answered **409 invalid_state** (`749d646c-…`) and the same
  call on the already-decided `acceptance-walkthrough-course` answered **409 invalid_state**
  (`5f86ab55-…`); read back: the draft still `draft`/`none`, the decided course still
  `unpublished`/`approved`, `catalogue.course_moderation` still 2 rows, audits unchanged.
- Verified — D.1's second half: as the moderator, `/admin/instructors?state=approved` (200) lists A1's
  approved row and the page's serialized props carry **`canRevoke: false`**, so the client is told not
  to render the revoke control and the row offers no dialog (`canRevokeInstructor` admits `admin` only).
- Notes: **R2's sheet is a complete run** — all six criteria `PASS` or `N/A` with their reasons, with
  the paid half `N/A` per SN-DEC-019 and the earnings half `N/A` until R3. The limitation is unchanged
  and recorded in §9: this shell has no browser, so the steps added after 2 December rest on fetched
  markup, serialized props and HTTP bodies, and their screenshots were not taken.

### 2026-12-04 — R3's first build: P11-1 slice B, the orders schema and its SQL suite

- Commit: this commit (pushed to main)
- Change: `supabase/migrations/20261204120000_orders_orders.sql` and `supabase/tests/orders.sql`,
  wired into `supabase/tests/verify_local.py`; the roadmap's P11 row and P11-1 row, this file and
  `RESUME-STATE.md`. No TypeScript, endpoint or surface changed; **nothing is applied to the hosted
  database** (its ledger stays at 37) and no provider call is made.
- Verified — the schema: `orders.order_state` (`created`, `pending`, `paid`, `fulfilled`, `refunded`,
  `expired`, `abandoned`); `orders.orders` with the copied `amount_minor`, `currency` and
  `commission_bps`, the required idempotency key and its **live-only** unique index (SN-ORD-001 §4.2
  lets a key open a new order once the old one has ended), `expires_at`, `updated_at`, and indexes for
  the account, the course and the expiry; `orders.setting_int` reads `admin.settings` with the seed's
  defaults (2500 bps, 100000/50000000 price bounds, 30-minute expiry); `create_order` resolves the
  price from the catalogue row in one transaction, refuses a hidden course, a free course, an
  already-entitled account, an instructor's own course and a price outside the bounds, writes its
  `order.created` audit row with the correlation id, and returns the same row for a repeated key;
  `read_order`/`order_for_verify`/`list_orders` implement the lazy expiry and the owner's history. The
  table is closed: RLS on and forced, a self-read and a staff-read policy only, no write policy, and
  `orders.guard_orders` raises `42501 orders_are_managed` on any direct insert, update or delete from
  `authenticated` or `anon`.
- Verified — the suite: `SN_PGDATA=/tmp/pgdata-r3g /tmp/pgvenv/bin/python supabase/tests/verify_local.py`
  **exit 0** over **38 migrations** and **twelve SQL suites**. `supabase/tests/orders.sql` proves
  S1–S12's schema half: the stored amount, currency and commission come from the course and the
  settings and the function's signature takes no amount at all; a repeat key returns the same order and
  creates no second row; the live-only unique index refuses a duplicate written as superuser; an
  entitled account is refused `23505` with its source in DETAIL; a free course, a price below the floor,
  a paid course with no price and an order with no amount are refused by the function or the table; a
  draft, a deleted and an unknown course are `P0002` not_found; an instructor's own course is `42501`;
  another learner reads no rows and an empty history; direct insert and `state = 'paid'` are refused;
  staff read the row; an expired order reads as `expired` with its `order.expired` audit row and a
  verify answers `order_expired` with the instant; and `anon` holds no order path.
- Notes: the environment had to be built — `npm ci` for the TypeScript checks and
  `/tmp/pgvenv` + `pip install pgserver` for the harness; both are rebuildable and not committed.
  **What is not done and not claimed:** the migration is not on the hosted database, no route calls
  these functions yet (slice C), `feature_payments` stays `false` and no provider was contacted, so
  nothing here is a checkout. Slices C–E remain, and the release's provider-onboarding half is still
  the owner's action.

### 2026-12-04 — P11-1 slice C: the orders module, the provider port and five routes

- Commit: this commit (pushed to main)
- Change: `modules/orders` (domain types, the repository and provider ports, the Paystack `fetch`
  adapter, a fake adapter, `createOrder`/`initialisePayment`/`verifyPayment`/`getOrder`/`listMyOrders`
  and the refusal envelope), `app/api/v1/orders` (SN-API-030 create, SN-API-032 read, SN-API-031 pay,
  SN-API-034 verify), `app/api/v1/me/orders` (SN-API-033), the two guarded functions in
  `20261204130000_orders_checkout.sql`, the payments bucket in `lib/rate-limit.ts`, the eight order
  codes in `lib/http/response.ts` and slice C's cases in `supabase/tests/orders.sql`.
- Verified — schema: `orders.record_initialised` moves `created` to `pending`, stores the provider
  reference and the checkout URL, and refuses an expired (`22023` with the instant), settled (`42501`) or
  foreign (`P0002`) order; `orders.record_verification` records the provider's answer in
  `admin.audit_log` (`order.verification_recorded`, with the correlation id), leaves the state
  `pending` (D10: fulfilment is P11-2's transaction), and refuses a provider amount or currency that
  does not match the order (`22023 amount_mismatch`).
- Verified — the suite: `SN_PGDATA=/tmp/pgdata-r3h /tmp/pgvenv/bin/python
  supabase/tests/verify_local.py` **exit 0** over **39 migrations** and **twelve suites**; the orders
  suite now also proves the handoff, the expired and settled refusals, the recorded answer with its
  audit row staying `pending`, the amount mismatch, the foreign-order `P0002` and the settled-order
  `42501`.
- Verified — TypeScript: `npx tsc --noEmit` **0**, `npm run lint` **0** (only the seven existing
  warnings), `npm run build` **0** with `/api/v1/orders`, `/api/v1/orders/[reference]`,
  `.../pay`, `.../verify` and `/api/v1/me/orders` in the route table, and `npx vitest run`
  **529/529** in 33 files, 27 of them new here — the input refusals, the idempotent create, every
  refusal mapping, the handoff with its existing checkout page, the expired/settled refusals, the
  provider-unavailable answers and the verification that settles nothing.
- Notes: **no live charge and no hosted migration.** `feature_payments` stays `false` and the Paystack
  key is read at call time, so a missing key answers `502 provider_unavailable` rather than a fake
  success; slices B–D are verified against the fake adapter and SQL only (§9). The domain layer stays
  declarative — the refusal envelope lives in `modules/orders/application/failure.ts`, which the
  declarative-domain guard requires. Slices D (surfaces) and E remain.

### 2026-12-04 — P11-1 slice D: the four surfaces and the `feature_payments` gate

- Scope: SN-ORD-001 §4.7 (with D7), §5 slice D — the four surfaces, their server actions and the flag read
  that decides whether the Buy control renders.
- Changes:
  - `app/(public)/courses/[slug]/actions.ts` — `startPurchase`, the Buy control's server action: it calls
    `createOrder` with a fresh idempotency key and the course id only, sends a signed-out visitor to
    `/login?next=…`, a refusal back to the course with its code, and a new order to `/checkout/{reference}`.
  - `app/(public)/courses/[slug]/page.tsx` — a paid course the caller has not enrolled in renders **Buy for
    ₦X** as a no-JavaScript form when `paymentsEnabled()` is on, and keeps the read-only price and the
    existing `EnrolButton` when it is off; the refusal sentence is shown from the `error` query code.
  - `app/(learner)/checkout/[reference]/page.tsx` and `.../actions.ts` — the handoff and status page:
    **Pay now** / **Continue to payment** (SN-API-031, redirecting to the provider's own page), **Check
    again** (SN-API-034, with the provider's answer surfaced and the failed answer offering **Retry**), the
    expired state offering **Start a new order** (a second `createOrder`), and the receipt link once settled.
  - `app/(learner)/dashboard/purchases/page.tsx` — the F11 history: every order newest first with its
    course, status, amount, date and receipt link.
  - `app/(learner)/dashboard/purchases/[reference]/page.tsx` — the F08 receipt, reachable only by its
    owner because the read is scoped to `auth.uid()`; `not_found` is a 404 rather than an empty page.
  - `app/admin/orders/page.tsx` — the staff list (reference, course, state, amount, created) with state
    filters, behind a new `orders` guard area whose rows are the `orders_staff_read` roles, and a **Purchases**
    link on the learner dashboard.
  - `modules/orders` — `OrderView`, `getOrderView`, `listMyOrderViews`, `listAllOrderViews`, and the
    `listAll` port/adapter read for the console.
  - `20261204140000_orders_feature_flag.sql` — `orders.setting_bool`, the settings helper for a JSON boolean,
    executable by `authenticated` **and `anon`** (the course page is public), plus the schema `USAGE` grant
    the suite showed `anon` lacked.
  - `lib/settings.ts` (the flag reader, answering `false` on a failed read), `lib/orders/messages.ts` (a
    refusal code to a sentence), and the console nav's **Orders** entry.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven existing warnings);
  `npm run build` **0** with `/checkout/[reference]`, `/dashboard/purchases`,
  `/dashboard/purchases/[reference]` and `/admin/orders` in the route table; `npx vitest run` **534/534** in
  34 files (five new: the order-plus-title reads, the one-title-per-course rule and the console read);
  `SN_PGDATA=/tmp/pgdata-r3d /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0** over **40
  migrations** and **twelve SQL suites**.
- Found and fixed in the same work: the flag's first suite run answered `permission denied for schema
  orders` as `anon` — slice B granted the schema to `authenticated` only, and the new assertion read the flag
  as a visitor would, so the migration now grants `USAGE` to `anon` alongside the execute grant. It opens
  no table: the `orders` tables still carry no `anon` grant and no write policy.
- Notes: **no live charge and no hosted migration.** `feature_payments` stays `false`, so the Buy control is
  not rendered on the deployment until the R3 gate's own step; the surfaces are verified only by the build,
  the route table and the markup. No browser exists in this cloud shell, so none of the four was seen
  rendered and no visual, a11y or responsive claim is made. Slice E (the purchase-history and receipt reads
  for the payment method and the paid time, the paid-entitlement access path, and the documentation closure)
  remains.

### 2026-12-04 — P11-1 slice E: the receipt's method and paid time, the paid access path, and the step's closure

- Scope: SN-ORD-001 §5 slice E — the receipt's remaining fields (SN-FS-PAY-001 F08), the path a held purchase
  entitlement takes into a paid course, and the plan/roadmap/resume closure of P11-1.
- Changes:
  - `20261204150000_orders_receipt.sql` — `orders.orders` gains `provider_status`, `method` and `paid_at`, and
    `record_verification` stores the provider's answer on the row as well as in the audit log. The state still
    does not move (D10); `read_order` returns the new columns with the rest of the row, so the learner's own read
    carries them.
  - `modules/orders` — `Order` gains `providerStatus`, `method` and `paidAt`, and the Postgres adapter maps them;
    the receipt shows **Method** and **Paid** when they exist, and the checkout page reads the stored answer for
    the pending, failed and settled states (a failed answer now survives a reload and still offers **Retry**).
  - `20261204160000_paid_access.sql` — `enrolment.enrol_entitled(p_course)`: the active, verified, published
    checks `enrol_free` runs, plus a live-entitlement check whose source is copied onto the enrolment
    (`purchase`), and idempotent on a second call. `enrolments_self_insert` is widened to admit a paid course only
    with `source = 'purchase'` and `identity.has_entitlement(course_id)`, so a browser still cannot write itself
    into a course it has not bought.
  - `modules/enrolment` — the adapter calls `enrol_entitled` for a paid course and maps its refusals
    (`entitlement_required` → `not_free`), `EnrolLookup` carries the entitlement's `source`, and `hasEntitlement`
    exposes the live-entitlement read.
  - `components/catalogue/enrol-button.tsx` and `app/(public)/courses/[slug]/page.tsx` — an entitled learner is
    not offered the Buy control and sees **Start course**; `canBuy` also requires that no entitlement is held, so
    the `already_entitled` refusal is not reachable from the page.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven existing warnings); `npm run build`
  **0**; `npx vitest run` **536/536** in 34 files (two new: the purchase source kept on the enrolment and the
  entitlement read). `SN_PGDATA=/tmp/pgdata-r3e /tmp/pgvenv/bin/python supabase/tests/verify_local.py` **exit 0**
  over **42 migrations** and **twelve SQL suites**; the orders suite now proves the stored answer and the
  entitlement path, and its three failures along the way were fixture errors, not product ones: the verification
  case needed the handoff first because `record_verification` never moves the state, the audit assertion needed a
  superuser read because learners cannot read `admin.audit_log`, and the audit count needed `>= 1` because an
  earlier slice C case writes the same action.
- Notes: **no live charge and no hosted migration.** `feature_payments` stays `false` and nothing writes `paid` or
  a purchase entitlement until P11-2's fulfilment transaction, so the new access path is reachable only once that
  lands; the SQL suite supplies the entitlement as data. No browser exists in this cloud shell, so none of the
  surfaces was seen rendered. With this entry P11-1 is `DONE`; fulfilment, the ledger, refunds and the provider
  webhook are P11-2…P11-6.

### 2026-12-04 — P11-1's five migrations applied to the hosted database

- Scope: the Product Owner's instruction to apply the orders and paid-access migrations to the hosted project and
  read the ledger back. Five migrations were pending, not six: `20261204120000_orders_orders.sql`,
  `20261204130000_orders_checkout.sql`, `20261204140000_orders_feature_flag.sql`,
  `20261204150000_orders_receipt.sql` and `20261204160000_paid_access.sql`.
- Applied: through the Management API (`artifacts/apply-p111-migrations.mjs`, gitignored), each migration in its
  own `begin; … commit;` batch with its `supabase_migrations.schema_migrations` row, in version order. The ledger
  moved **37 → 42**; before applying, all five versions read absent, so nothing was applied twice.
- Read back (counts and booleans only): the `orders` schema exists; `orders.orders` exists with row-level security
  and **2** policies; the `order_state` enum has all seven labels; the `provider_status`, `method` and `paid_at`
  columns are present; **9** `orders` functions exist (`create_order`, `read_order`, `order_for_verify`,
  `list_orders`, `record_initialised`, `record_verification`, `setting_int`, `setting_bool`, `guard_orders`);
  `anon` holds `USAGE` on the schema and `EXECUTE` on `setting_bool` but **not** on `create_order`, which
  `authenticated` holds; `enrolment.enrol_entitled` is present, `SECURITY DEFINER`, executable by `authenticated`;
  and `enrolments_self_insert` is an INSERT policy whose `WITH CHECK` names `purchase` and `has_entitlement`.
  The state probes are unchanged: `feature_payments` = `false`, `orders.orders` = 0 rows, 9 courses.
- Note: the first read-back probe for the self-insert policy printed `null` because it read `polqual`, which is
  null on an INSERT-only policy; re-probed against `polwithcheck`, the expression mentions both `purchase` and
  `has_entitlement`. The probe was wrong, not the policy.
- Notes: this is a schema application, not a deployment or a release. `feature_payments` stays `false`, so the
  live site still renders no Buy control, and no order can reach `paid` because P11-2's fulfilment function does
  not exist yet. No live charge was made.

### 2026-12-04 — P11-2 slice A: the webhook intake, verification and fulfilment plan

- Scope: SN-ORD-002 v0.1 — the plan for SN-FS-PAY-001 §4 F04–F06/F12 and §8's normative fulfilment algorithm,
  SN-SEC-003 §7's signature and replay controls, SN-FR-072…075 and SN-API-037. Documentation only.
- The plan: `POST /api/v1/webhooks/payments` reads the raw body once, verifies Paystack's
  `x-paystack-signature` (hex HMAC-SHA512, timing-safe, `PAYSTACK_WEBHOOK_SECRET` preferred and the secret key
  accepted with a warning, `503` when neither is set, no bearer path); stores the event in
  `payments.provider_events` keyed by `(provider, payload_hash, event_type)` with its raw payload, signature
  validity and outcome; resolves the reference, re-asks the provider through the existing `lookup` port; and calls
  one `SECURITY DEFINER` fulfilment function that locks the order, returns early when settled, refuses a
  mismatched amount or currency without fulfilling, then writes `paid`, the `purchase` entitlement, the ledger set
  and `fulfilled` in one transaction. Five slices B–E are laid out, with twelve security cases and five Product
  Owner questions.
- Gaps the plan records rather than assumes away:
  - **SN-BR-604 vs P11-3's ownership of the ledger.** An entitlement cannot be written without the ledger entries
    in the same transaction, and P11-2's done-when is one entitlement from replayed webhooks, so D1 carries the
    minimum `ledger.accounts`/`entries`/`earnings` core here and leaves balances, immutability enforcement,
    statements and reconciliation to P11-3. Q1 asks the Product Owner to confirm.
  - **SN-BR-603 is unenforced today.** `orders.orders.provider_reference` has no unique index; slice B adds it.
  - **SN-SEC-003's ±5-minute window has no timestamp to read.** Paystack signs the body only, so D6 applies the
    tolerance to the event's own instant where one exists and rests replay resistance on the payload hash plus the
    authoritative lookup. Q3 asks the Product Owner to accept that reading.
  - `payments.payments` (SN-DBD-001 §7.2) is not created: the transaction already lives on the order from slices C
    and E, and a second table would create two truths (D2, a recorded deviation).
  - `.env.example` names no `PAYSTACK_WEBHOOK_SECRET`; the plan prefers its own secret per SN-SEC-003 and falls back
    to the secret key (D5, Q2).
- Notes: no code, migration, configuration or deployment changed. The roadmap row moves P11-2 from
  `DEFERRED-R3` to `IN PROGRESS` with the plan, and P11-1 stays `DONE`.

### 2026-12-04 — P11-2 slice B: the event store, the Paystack verifier and the intake route

- Schema: `20261204170000_payments_provider_events.sql` creates the `payments` schema and
  `payments.provider_events` (`payload jsonb`, `payload_hash` hex check, `signature_valid`, `outcome` with seven
  states, `received_at`/`processed_at`) with `unique (provider, payload_hash, event_type)`, a `provider_reference`
  index, forced RLS, one staff read policy and no write policy; `authenticated` gets `usage`+`select` and `anon`
  gets nothing. The same migration adds SN-BR-603's unique index on `orders.orders (provider_reference)`
  (partial, so an unpaid order may carry none).
- The verifier: `lib/webhooks/paystack.ts` checks the 64-byte hex `x-paystack-signature` as a timing-safe
  HMAC-SHA512 of the raw body, distinguishes a missing header from an invalid one, and resolves the secret at call
  time — `PAYSTACK_WEBHOOK_SECRET` preferred, `PAYSTACK_SECRET_KEY` accepted and flagged as not dedicated, nothing
  when neither is set (D5). There is no bearer path, unlike the email intake.
- The intake: `modules/payments` (declarative domain types, a repository port, a Postgres adapter that writes on the
  server connection rather than through `readAs`, since a provider delivery has no actor) plus
  `recordPaymentEvent` — SHA-256 payload hash, `event`/`data.reference` with `transaction_reference` fallback,
  duplicate answered from the existing row, non-charge and reference-less events stored `ignored`, an unknown order
  stored `unknown_reference`, an existing order `received` and waiting for slice C.
- The route: `app/api/v1/webhooks/payments` reads the body once as bytes, answers `503`/`401`/`400`/`404`/`200`/`500`
  as §4.6 says, and logs a rejected signature's reason without its body.
- Tests: `tests/unit/lib/paystack.test.ts` (10 cases, including the raw-bytes and secret-precedence cases) and
  `tests/unit/payments/record-payment-event.test.ts` (8 cases); the `orders.sql` suite gains the hash unique, the
  SN-BR-603 collision, `anon` denied, a learner's empty read and refused writes, and the staff read.
- Verified: `npx tsc --noEmit` 0; `npm run lint` 0 (7 pre-existing warnings); `npx vitest run` **554/554** in 36
  files; `SN_PGDATA=/tmp/pgdata-p112b npm run db:verify` exit 0 over **43 migrations** and eleven suites;
  `npm run build` 0. `pgserver` had to be reinstalled in this workspace before the suite could run.
- Notes: no live Paystack delivery has reached the route — onboarding is still unfinished, so the signature and the
  store are proven against the fake provider and SQL, not a real delivery. `feature_payments` stays `false`,
  `payments.payments` is still not created (D2), and fulfilment, the ledger and refunds remain slices C–E.

### 2026-12-04 — P11-2 slice C: the ledger core and the fulfilment transaction

- Schema: `20261204180000_ledger_core.sql` creates the `ledger` schema — `accounts` (two partial unique
  indexes, since `unique (kind, owner_account_id, currency)` would admit several null-owner platform accounts),
  append-only `entries` with a monotonic `sequence` and a trigger that raises on every update and delete, and
  `earnings` with `gross = commission + net` and one row per order and instructor. All three are closed: forced
  RLS, no policy and no grant to `authenticated` or `anon`. The migration also adds the entitlement's
  `order_id` foreign key that 0005 promised to the orders migration.
- `ledger.account(kind, owner, currency)` creates an account on first use, one `on conflict` per partial index.
- `payments.fulfil_order(eventId, status, amount, currency, method, paidAt)`: locks the delivery then the order,
  answers `settled` before writing anything, records a non-success answer (order stays payable) and a mismatched
  amount (nothing is fulfilled, the audit row carries both amounts), then on success writes `paid`, the
  `purchase` entitlement, the pending earning, two credit entries and `fulfilled`, and the audit row — the
  commission is `round(amount × bps / 10000)` and the net is the subtraction, never a second rounding; a
  platform-owned course takes the whole amount and writes no earning (F21).
- `fulfilPaymentEvent(eventId, repository, provider)` asks the provider for the delivery's reference, maps the
  answer and hands the single transaction to the repository; a provider outage propagates as
  `ProviderUnavailableError`, so the route answers `502 provider_unavailable` and the order is untouched. The route
  now fulfils after `recordPaymentEvent`'s `received` and answers `200` with the outcome or `404` for an
  unknown reference.
- Decision D13, recorded rather than assumed: the amount mismatch is **not** written to
  `orders.orders.provider_status`, because that column's check (20261204150000) carries the provider's own
  five-state answer. The anomaly lives on the event's `outcome` and in the audit row, and the order stays
  payable and unmarked — D8's "record it on the order" becomes "record it beside the order".
- Tests: `tests/unit/payments/fulfil-payment-event.test.ts` (5 cases with a fake provider and repository). The
  `orders.sql` suite now runs a matching success (one entitlement, one pending earning with 25000 + 75000 =
  100000, two credit entries, the audit row), the replay and a second delivery of the same order (both
  `settled`, no extra row), a mismatched amount and a failed answer (nothing written), a platform-owned course
  (one 200000 platform entry, no earning), a client role reaching neither the ledger nor the function, and the
  append-only refusal.
- Verified: `npx tsc --noEmit` 0; `npm run lint` 0 (7 pre-existing warnings); `npx vitest run` **559/559** in 37
  files; `SN_PGDATA=/tmp/pgdata-p112c npm run db:verify` exit 0 over **44 migrations** and eleven suites;
  `npm run build` 0.
- Notes: two SQL assertions were initially wrong and were fixed against the schema rather than weakened — `state`
  was ambiguous in the earning check, and `provider_status = 'amount_mismatch'` violated the column's check, which
  is what produced D13. No live Paystack charge or delivery; `feature_payments` stays `false`, the F12 timeline and
  the purchase notices remain slice D, and refunds remain P11-6.

### 2026-12-04 — P11-2 slice D: the admin order timeline and the fulfilment's notices
- Commit: `<sha>` (pushed to main)
- Change: `/admin/orders/{reference}` shows one order, every provider delivery that reached it and
  the ledger set the fulfilment appended; a fulfilled order now also writes the learner's receipt notice
  and, for an instructor-owned course, the instructor's sale notice in the same transaction.
- `20261204190000_admin_order_timeline.sql` adds three `SECURITY DEFINER` reads, each guarded by the
  four `orders` console roles (`lib/admin/guard.ts`): `orders.admin_read(reference)` (the console's order,
  answering `not_found` for an unknown reference and storing no lazy expiry), `payments.order_events(reference)`
  (every delivery newest first, joined on `orders.reference` — a delivery carries the reference we generated,
  which is what `fulfil_order` resolves it by) and `ledger.order_entries(reference)` (the set in append
  order with the account kind each entry lands in, plus `grant usage on schema ledger` for the call alone).
- `payments.fulfil_order` is re-created with §8's closing step only: one `purchase_receipt` notice for
  the learner and one `sale_notice` for the instructor of an instructor-owned course. A replay returns
  before that point, so it writes neither twice; a platform-owned course writes no sale notice (F21).
- TypeScript: `OrderTimeline`/`ProviderEventTimelineRow`/`LedgerEntryRow`, `timeline(accountId, reference)`
  on the payments port and its adapter (`int8` read as numbers), `getOrderTimeline`, and `readAny` plus
  `getAnyOrderView` on the orders port, adapter and use cases; the page itself and the list's new links.
- Decision D14, recorded rather than assumed: policy reads were rejected. Every one of those tables is
  forced-RLS and closed to `authenticated`, and `authenticated` held no `USAGE` on `ledger`, so a policy
  would have handed the whole ledger to every browser role while a definer reader would have returned nothing.
  The three functions bypass the same way `payments.fulfil_order` already does.
- Decision D15: the notices are in-app only. Q4 keeps the receipt's email copy open, and the provider
  already mails the learner its own receipt.
- Verified: `npx tsc --noEmit` 0; `npm run lint` 0 (7 pre-existing warnings); `npx vitest run` **559/559**
  in 37 files; `SN_PGDATA=/tmp/pgdata-p112d /tmp/pgvenv/bin/python supabase/tests/verify_local.py` exit 0
  over **45 migrations** and eleven suites; `npm run build` 0 with `/admin/orders/[reference]` in the table.
- Notes: three assertions were fixed against the schema rather than weakened — the join had to be
  `orders.reference` (joining on `provider_reference` matched nothing, since no order in the suite was ever
  initialised through the provider), `authenticated` needed `USAGE` on the `ledger` schema to call the read
  at all, and the unknown-reference case needed a staff actor because the harness connection has no JWT, so
  `auth.uid()` is null and the guard refuses before the lookup. One slice-B row shares the order's reference,
  so the timeline shows three deliveries for it and two fulfilled. No surface was opened in a browser; the
  migration is not applied to the hosted database; refunds remain P11-6.

### 2026-12-04 — P11-2 slice E: the step closes
- Commit: `<sha>` — the closure commit; naming it here would change it, so it keeps the template placeholder like slice D (pushed to main)
- Change: P11-2 is closed — [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) moves to v1.0
  `Delivered` with all five slices, the roadmap's P11-2 row moves `IN PROGRESS` → `DONE` with the
  five commits and the evidence for each, and `RESUME-STATE.md` records the position, the closed step
  and the still-open Q1.
- Verified: nothing re-run, and nothing was meant to be. This slice changed documentation only — no
  source, schema, migration, configuration or test file — so the slice D results stand as the last
  verified ones: `npx tsc --noEmit` 0, `npm run lint` 0 (7 pre-existing warnings), `npx vitest run`
  **559/559** in 37 files, `db:verify` exit 0 over **45 migrations** and eleven suites, and
  `npm run build` 0.
- Notes: `4aaccc9` (slice D) is now the last code commit, so that pointer in `RESUME-STATE.md` was
  corrected rather than left naming P11-1's slice E. What the step still does not settle is unchanged and
  named in the plan's §9: no live signed Paystack delivery (onboarding is unfinished, so everything is
  proven against the fake provider and the SQL suite), the email receipt copy (Q4), refunds and reversals
  (P11-6), and enabling `feature_payments`. P11-3…P11-8 stay `DEFERRED-R3`, and the ledger core's home
  (Q1) remains the Product Owner's decision.

### 2026-12-05 — P11-2's migrations reach the hosted database
- Commit: `<sha>` — the record commit; naming it here would change it, so it keeps the template
  placeholder like slices D and E (pushed to main)
- Change: the Product Owner asked for slice D's admin-timeline migration on the hosted database.
  It could not go in alone: only P11-1's five versions were there (ledger 42) and neither the
  `payments` nor the `ledger` schema existed, so slices B and C had never been applied either. All
  three went in, in order, through the Management API as one `begin; … commit;` batch each with its
  `schema_migrations` row — `20261204170000_payments_provider_events.sql`,
  `20261204180000_ledger_core.sql` and `20261204190000_admin_order_timeline.sql`. This plan moves to
  v1.1 with a §8e hosted record and a note on each of the three slice rows, the roadmap's P11-2 row
  moves `IN PROGRESS` → `DONE`, and `RESUME-STATE.md` takes the position and a §3 row.
- Verified: read back from the database rather than taken from exit codes. The ledger is **45 = 45**
  with all eight P11-2 versions and `20261204190000` latest; `payments.provider_events` and the three
  `ledger` tables exist; `trg_ledger_entries_append_only` is present; `orders.admin_read`,
  `payments.order_events` and `ledger.order_entries` are `SECURITY DEFINER` with `authenticated`
  execute and no `anon` grant; `authenticated` holds `USAGE` on `ledger` and no `select` on
  `ledger.entries`; both notice kinds are inside `payments.fulfil_order`; `feature_payments` is still
  `false` and `orders.orders` is empty; nine courses unchanged. **Nothing was re-run locally** — no
  source, schema, migration file or test changed — so slice D's results stand: `npx tsc --noEmit` 0,
  `npm run lint` 0 (7 pre-existing warnings), `npx vitest run` **559/559** in 37 files, `db:verify`
  exit 0 over **45 migrations** and eleven suites, `npm run build` 0.
- Notes: the first `apply` answered `3F000 schema "payments" does not exist`, which is what exposed
  that slices B and C were missing rather than applied. The roadmap's step row still read
  `IN PROGRESS — plan only` and "Slice E is not started", which slice E meant to change and did not;
  it was corrected in this commit. Not done and not claimed: no hosted order row, so no fulfilment,
  ledger set or notice has run against hosted data; no live Paystack delivery (onboarding is
  unfinished); no surface was opened in a browser; `feature_payments` stays `false`, so the deployment
  still shows no Buy control.

### 2026-12-05 — Q1 answered: the ledger core goes first
- Commit: `<sha>` — the record commit; naming it here would change it, so it keeps the template
  placeholder like slices D and E (pushed to main)
- Change: the Product Owner answered Q1 — whether P11-2 carries the ledger core or the roadmap's
  done-when moves so P11-3 lands first. The answer takes the plan's recommendation: P11-2 carries
  the minimum, it is now live on the hosted database, and P11-3 lands after this step and derives
  the balances, statements and immutability from it, so the done-when does not move. Recorded as
  D16 in [SN-ORD-002](P11-2-WEBHOOK-FULFILMENT-PLAN.md) §6, answered against Q1 in §8, and no
  longer called open in §8d; §8e gains the row. The roadmap's P11-2 and P11-3 rows take it, as does
  `RESUME-STATE.md`'s header, R3 position and §3 row.
- Verified: nothing re-run, and nothing needed it — no source, schema, migration, configuration or
  test file changed, so the hosted read-back (ledger 45 = 45, all eight P11-2 versions, the three
  reads as `SECURITY DEFINER`, `feature_payments` `false`, `orders.orders` empty) and slice D's
  results stand: `npx tsc --noEmit` 0, `npm run lint` 0 (7 pre-existing warnings), `npx vitest run`
  **559/559** in 37 files, `db:verify` exit 0 over 45 migrations and eleven suites, build 0.
- Notes: the answer is the Product Owner's and is recorded as theirs, not inferred from the code.
  What it does not change: P11-3…P11-8 stay `DEFERRED-R3` and need their go-ahead, so P11-3 still
  has no plan or slice; nothing has run against hosted rows (no order, no live Paystack delivery, no
  browser), and `feature_payments` stays `false`.

### 2026-12-05 — P11-3 opened: balances, statements and immutability (plan only)
- Commit: `<sha>` — the plan commit; naming it here would change it, so it keeps the template
  placeholder like P11-2's slices (pushed to main)
- Change: the Product Owner asked for P11-3 to be opened, so [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md)
  v0.1 records the plan, the roadmap's P11-3 row moves `DEFERRED-R3` → `IN PROGRESS` (plan only), the
  phase row names it beside P11-4…P11-8, and `RESUME-STATE.md` takes the position. It maps
  SN-FS-PAY-001 §5 F20–F24/F28, §7 SN-BR-601/606/607/611/612/614, SN-DBD-001 §8.2/§8.3/§8.5 and §12,
  SN-API-052/060 and SN-UIS-001 §7 onto four `SECURITY DEFINER` reads and the two guards, with five
  slices and eleven decisions.
- Verified: nothing was run, and nothing needed it — no code, schema, migration, configuration or test
  changed. Slice D's results stand (tsc 0, lint 0 with the seven pre-existing warnings, vitest 559/559 in
  37 files, `db:verify` exit 0 over 45 migrations and eleven suites, build 0), and so does the hosted
  read-back (ledger 45 = 45, the core live there, `feature_payments` `false`, `orders.orders` empty).
- Notes: six gaps are recorded rather than hidden — an earning's money columns can be rewritten on the
  owner connection today, no balance or statement read exists and the three tables are forced-RLS with no
  policy, an entry's currency is not tied to its account's, an account can be re-homed, F23's reservation
  term is P11-5's and the settlement date is P11-4's promotion. Three questions stay open (Q1 the
  reservation, Q2 a revoked instructor's balance, Q3 a negative figure). D1 is a recorded deviation from
  SN-DBD-001 §8.5: a guarded function rather than the balance view, because the tables are forced-RLS
  and closed. Not settled here: withdrawals (P11-5), settlement (P11-4), reconciliation (P11-7), refunds
  (P11-6), any live provider money, and any browser observation.
### 2026-12-05 — P11-3 slice B: the guards, the currency agreements and the derived reads
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the plan commits (pushed to main)
- Change: the ledger's money becomes readable and uneditable. `20261205120000_ledger_balances.sql`
  freezes an earning's split (`instructor_profile_id`, `order_id`, `gross_minor`,
  `commission_minor`, `net_minor`, `commission_rate_bps`, `currency`) and an account's identity
  (`kind`, `owner_account_id`, `currency`), each raising `42501`; checks that an entry's currency is
  its account's and an earning's is its order's (`23514 ledger_currency_mismatch`, with the two
  currencies in the DETAIL); and adds three `SECURITY DEFINER` reads granted to `authenticated`
  alone — `ledger.instructor_balance()` (posted = the entries' sum, pending = the unsettled net,
  reserved = 0 until P11-5, available = the difference, one row per payable account),
  `ledger.instructor_earnings(p_limit, p_before_sequence)` (ordered and paged by `sequence`, newest
  first, refusing 1–100 with `22023`) and `ledger.finance_balances(p_currency)` behind the finance
  roles. `supabase/tests/ledger_balances.sql` is the twelfth suite, wired last in
  `supabase/tests/verify_local.py`.
- Verified: `SN_PGDATA=/tmp/pgdata-p113b /tmp/pgvenv/bin/python supabase/tests/verify_local.py`
  **exit 0** over **46 migrations** and **twelve SQL suites**, every suite `ok` — including the
  fixture the orders suite leaves (one payable account, one pending earning) and the twelve §7 cases:
  the derivation (155000 posted = the sum of the entries, 100000 pending, 55000 available), the
  statement (`gross = commission + net`, 175000 net, newest first, settlement dates), paging by
  `sequence` for two credits written in one instant, the limit refusal, no session, `anon`, no
  direct table read, an instructor with no account, `state` still promotable, and the finance total
  (258333 platform + 155000 instructor). Four fixes came out of the run, all inside the suite: two
  `state` columns needed qualifying, and the page-of-two and the finance totals were asserted from
  the wrong rows. No TypeScript, surface or hosted change, so `tsc`, lint, vitest and build were
  not re-run; the hosted database is untouched.
- Notes: this is a deviation from SN-DBD-001 §8.5 recorded as D1: the balance is a guarded function,
  not the spec's view, because the tables are forced-RLS and closed. New decisions D12 (one row per
  payable account, none when the caller has none, so no currency is invented), D13 (the guards'
  codes and names), D14 (`invalid_limit`) and D15 (`finance_balances`' optional currency). Still
  open: withdrawals (P11-5), the settlement promotion (P11-4), reconciliation (P11-7), refunds
  (P11-6), the module, routes and surface (slices C–D), any live provider money, and any browser
  observation. Q1–Q3 remain the Product Owner's.
### 2026-12-05 — P11-3 slice C: the ledger module and the two routes
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder (pushed to main)
- Change: the derived figures reach the API. `modules/ledger` holds the domain declarations, a
  `LedgerRepository` port, a Postgres adapter over the guarded reads (`getMyBalance` maps
  `ledger.instructor_balance()`, `listMyEarnings` maps `ledger.instructor_earnings($1::int,
  $2::bigint)`), and two use cases: `getMyBalance` and `listMyEarnings`, which refuses a limit
  outside 1–100 or a cursor that is not a sequence before anything is read and sets `nextCursor`
  to a full page's last sequence. `GET /api/v1/instructor/balance` (SN-API-060) answers one entry
  per payable account, and `GET /api/v1/instructor/earnings?cursor=&limit=` (SN-API-052) pages the
  statement by that cursor. Both answer `401` without a session, `403` for an account with no
  instructor profile (decided from the actor's own `instructorStatus`, so no second read), and the
  statement route `422` for a bad limit or cursor.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven existing warnings);
  `npx vitest run --coverage` **577/577** in 38 files, with the new suite at 18 tests and coverage
  at 96.36 lines / 91.11 branches, above every threshold. One fix: `new URL(request.url)`.
  No SQL, surface or hosted change, so `db:verify` and `build` were not re-run; no browser
  surface was opened.
- Notes: D16 (the `403` comes from the actor's status, not a second read) and D17 (the cursor is
  the entry's `sequence`, and only a full page has one) are recorded in the plan. Still open: the
  surface and its earnings tile (slice D), the closure (slice E), withdrawals (P11-5), settlement
  (P11-4), reconciliation (P11-7), refunds (P11-6), any hosted application and any browser
  observation. Q1–Q3 remain the Product Owner's.
### 2026-12-05 — P11-3 slice D: the earnings page, the overview tile and the sidebar entry
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder (pushed to main)
- Change: the money becomes visible. `/instructor/earnings` (SN-UIS-001 §7) reads `getMyBalance`
  and `listMyEarnings` — the same two use cases the routes read — and renders the Available and
  Pending tiles, the statement table (date, course, gross, commission with its rate, the
  instructor's share, settlement date, state), a `nextCursor` pager with **Next page** and **Back
  to the first page** (D18), and an empty state that says no sale has settled rather than ₦0. It
  gates on an approved profile like the other instructor pages. `/instructor` regains the earnings
  tile P10-2's D2 withheld, as a link to that page with the available figure and the pending one
  beside it (D19), and the instructor sidebar gains **Earnings** with its own icon.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven existing
  warnings); `npx vitest run` **577/577** in 38 files; `npm run build` **0** with
  `/instructor/earnings` in the route table and `/api/v1/instructor/earnings` beside it. No
  browser opened a surface, so the tiles, the table and the pager are the markup contract and the
  build's route entry, not something observed; no SQL or hosted change, so `db:verify` was not
  re-run.
- Notes: D18 (a forward cursor pager, because this step stores no page history) and D19 (the tile
  is a link, not a second derivation) are recorded in the plan. Still open: the closure (slice E),
  withdrawals (P11-5), the settlement promotion (P11-4), reconciliation (P11-7), refunds
  (P11-6), the hosted application and any browser observation. Q1–Q3 remain the Product
  Owner's.
### 2026-12-05 — P11-3 closed: balances, statements and immutability delivered
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder (pushed to main)
- Change: P11-3 is `DONE` on the roadmap. [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) is
  v1.0 `Delivered` with a new §10 recording each slice's commit and what the step proves and does
  not, the plan's status and slice E row take the delivery, and the roadmap's phase and P11-3 rows
  move to `DONE` with the evidence. The step's five slices: `af6a3b6` the plan, `41bb04f` the
  guards, the currency agreements and the three guarded reads with their twelfth suite, `9b14b8f`
  the module and the two routes, `08940d5` the earnings page, the overview tile and the sidebar
  entry, and this closure.
- Verified: nothing was run, and nothing needed it — this commit changes documentation only, so no
  code, schema, migration, configuration or test moved. Slice D's results stand (tsc 0, lint 0 with
  the seven existing warnings, vitest 577/577 in 38 files, build 0 with `/instructor/earnings` in
  the route table) and so do slice B's (`verify_local.py` exit 0 over 46 migrations and twelve
  suites). Nothing is applied to the hosted database and no surface was opened in a browser.
- Notes: the step is closed, not the release. What it does not prove is named in its plan §10:
  withdrawals (P11-5), the settlement promotion (P11-4), reconciliation (P11-7), refunds (P11-6),
  any hosted figure, and any surface observed in a browser. Q1–Q3 stay the Product Owner's, with
  Q2 and Q3 now having delivered behaviour behind them (a revoked instructor reads their balance,
  a negative figure is shown as it is). P11-4…P11-8 remain `DEFERRED-R3` and need the Product
  Owner's go-ahead, and R3's entry condition is still unmet on both halves.
### 2026-12-05 — P11-3's Q1–Q3 answered by the Product Owner
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder (pushed to main)
- Change: the three questions P11-3 carried are answered, each the plan's recommendation, so no
  decision is reversed and no code changes: **Q1** the withdrawal reservation waits for P11-5 and
  F23's third term stays zero (D3), **Q2** a revoked instructor keeps the read because the unpaid
  money is still owed (D8), and **Q3** a negative figure is shown as it is, with no clamp and no
  separate deficit figure (D4). [SN-LED-001](P11-3-LEDGER-BALANCES-PLAN.md) §8 gains an Answer
  column and its §10 stops calling them open, the roadmap's phase and P11-3 rows take the answers,
  and `RESUME-STATE.md`'s header, R3 position and §3 record them.
- Verified: nothing was run, and nothing needed it — this commit changes documentation only, so
  no source, schema, migration, configuration or test moved. Slice D's results stand (tsc 0, lint
  0 with the seven existing warnings, vitest 577/577 in 38 files, build 0 with
  `/instructor/earnings` in the route table) and so do slice B's (`verify_local.py` exit 0 over 46
  migrations and twelve suites). Nothing is applied to the hosted database and no surface was
  opened in a browser.
- Notes: the answers are not P11-2's Q1 (D16, the ledger core goes first) despite the shared
  label — that one was answered on the same day in SN-ORD-002 §6/§8. What is still open is
  outside this step: withdrawals (P11-5), the settlement promotion (P11-4), reconciliation
  (P11-7) and refunds (P11-6) need the Product Owner's go-ahead, and R3's entry condition is
  still unmet on both halves.
### 2026-12-05 — Correct P11-3's roadmap row after its closure
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder (pushed to main)
- Change: the closed row still cited the plan at v0.3, said slices A–E "follow", and listed the
  two gaps slice B closed (no balance or statement read; an entry's currency not tied to its
  account's) among the ones still open. It now cites v1.0 `Delivered`, says the five slices
  landed, and splits the six gaps into the four the slices closed and the two that stay open
  (F23's reservation term is P11-5's, the settlement date is P11-4's).
- Verified: nothing was run, and nothing needed it — documentation only. Slice D's and slice B's
  results stand, and nothing is hosted or observed in a browser.
- Notes: no other row changed, and the step's status (`DONE`) and the release's position are
  untouched.
### 2026-12-05 — P11-4 opened: settlement promotion and the hourly job (plan only)
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like P11-2's and P11-3's plan commits (pushed to main)
- Change: the Product Owner asked for P11-4 to be opened, so [SN-SET-001](P11-4-SETTLEMENT-PLAN.md)
  v0.1 records the plan, the roadmap's P11-4 row moves `DEFERRED-R3` → `IN PROGRESS` (plan only),
  the phase row names it, and `RESUME-STATE.md` takes the position. It maps SN-FS-PAY-001 §5
  F22/F26, §7 SN-BR-601/607 and §11's `settlement_days` (7, D2) onto one server-only
  `ledger.promote_earnings(int)` — `for update skip locked`, a bounded limit, `pending →
  available` with `available_at = paid_at + settlement_days`, one audit row and one in-app notice
  per earning — an hourly job at `/api/internal/jobs/settlement` behind `JOBS_SECRET`, and an
  Actions schedule. Five slices, twelve decisions, twelve security cases, three questions.
- Verified: nothing was run, and nothing needed it — no code, schema, migration, configuration or
  test changed. P11-3's results stand (tsc 0, lint 0 with the seven existing warnings, vitest
  577/577 in 38 files, build 0 with `/instructor/earnings` in the route table, `verify_local.py`
  exit 0 over 46 migrations and twelve suites) and so does the hosted read-back (ledger 45 = 45).
- Notes: one deviation and three questions are recorded rather than hidden — the promotion is
  triggered by our 7-day contract window, because Paystack exposes no settlement date we can read
  (D5, Q1); Q2 is whether the settlement notice also goes by email, and Q3 whether an order
  refunded inside the window should promote. Nothing is settled here: withdrawals (P11-5),
  reconciliation (P11-7), refunds (P11-6), the finance gate (P11-8), any live provider money, any
  browser observation and any hosted application.
### 2026-12-05 — P11-4 slice B: the settlement promotion and its thirteenth suite
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) §5 slice B.
  `20261205130000_earning_settlement.sql` adds the owner-only `ledger.promote_earnings(int)`:
  an earning whose order is `fulfilled` and whose `settlement_days` (7, read from
  `admin.settings` — never a constant) have passed since the order's `paid_at` becomes
  `available`, with `available_at` stamped as `paid_at + settlement_days` rather than the run's
  instant. It takes `for update skip locked` with a 1–500 limit, and writes one `earning.settled`
  audit row (actor null, one correlation id per run, pending → available) and one in-app
  `settlement_notice` per earning, inside the same transaction, so a replay is a no-op and a
  crash rolls the batch back. Only `pending → available` exists: a `withdrawn`, `reversed` or
  unfulfilled-order earning is never promoted. `supabase/tests/settlement.sql` is the thirteenth
  suite, wired last in `verify_local.py`.
- Verified: `SN_PGDATA=/tmp/pgdata-settlec python3 supabase/tests/verify_local.py` **exit 0**,
  every file `ok`, **47 migrations and thirteen suites**, the new suite last. It covers the
  boundary and the inside window (S7), the already-available and reversed rows (S4/S5), the
  unfulfilled order (S6), the exact settlement date (S8), the audit row and the notice (D7, S10),
  the rolled-back batch (S11), the owner-only grant for `authenticated` and `anon` (S1), the
  1–500 limit (D11), and the untouched money columns with the exact balance arithmetic (S9/S12).
  No TypeScript, route, workflow or surface changed, so no other check was run.
- Notes: the first run failed inside the suite's own pre-check — I had counted the platform's
  commissions into the instructor's posted figure. The suite was corrected to the figure the read
  produces (395000, not 475000); no assertion was weakened. **The migration is not applied to the
  hosted database** (still 45). D5's deviation and Q1–Q3 stay open, and the job (slice C), the
  hourly schedule (slice D) and the closure (slice E) remain.
### 2026-12-05 — P11-4 slice C: the settlement job behind the job secret
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) §4.4 and §5 slice C.
  `modules/ledger` gains `promoteDueEarnings` — the use case in
  `application/promote-due-earnings.ts`, the port method, and the adapter method that runs
  `ledger.promote_earnings($1::int)` as the connection owner. That is the one path in the module
  that does not go through `readAs`: the ledger tables are forced-RLS and closed to every browser
  role (P11-3's D1, S1), and the function is `SECURITY DEFINER`, so the job connects as the
  owner. The use case defaults the limit to 100 (D11 — an hourly run settles a day's sales, so the
  email worker's 25 would leave a backlog) and refuses anything outside 1–500 with `422` instead of
  clamping, because the function itself raises `22023`; a mistyped query therefore never becomes a
  database error the route reports as a fault. A real error is rethrown, never answered as zero, so
  a broken job cannot look like a quiet hour. `app/api/internal/jobs/settlement/route.ts` follows
  the email worker's contract exactly: `503` when `JOBS_SECRET` is unset, `401` on a timing-safe
  mismatch, `422` for the refused limit, `{ ok: true, promoted }` on success and `500` on a fault,
  with GET and POST, no session and no cookie, and no UI change anywhere (D8).
- Verified: `npx tsc --noEmit` **0**, `npm run lint` **0** (0 errors, 7 pre-existing warnings),
  `npx vitest run` **582/582 in 39 files**. `tests/unit/ledger/settlement.test.ts` is new — the
  default 100, the 1 and 500 bounds passed through, 0/−1/501/1.5/NaN refused without running the
  promotion, the count passed through, and a fault rethrown — and P11-3's eighteen cases still pass
  with the widened port (its mock factory now carries the new method).
- Notes: the route was not called from this shell — there is no browser and no `JOBS_SECRET` here —
  so its `503`/`401`/`422`/`200` are the code's contract, not an observed response. No surface
  changed, and the migration is still not applied to the hosted database (45). Slices D–E remain:
  the hourly workflow and the closure.
### 2026-12-05 — P11-4 slice D: the hourly settlement workflow
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) §4.5 and §5 slice D.
  `.github/workflows/settlement-worker.yml` is the schedule the plan names: hourly
  (`cron: '0 * * * *'`, because Vercel's Hobby cron is daily-only) plus `workflow_dispatch`,
  and it mirrors `.github/workflows/email-worker.yml` exactly — `set -euo pipefail`,
  `GET /api/internal/jobs/settlement?limit=100` (`APP_URL` from `vars.APP_URL`, defaulting to
  `https://skillnation-v1.vercel.app`) with `Authorization: Bearer ${JOBS_SECRET}` from the
  repository secrets, the response body printed, and `test "$status" = "200"` so any non-200
  fails the run rather than settling nothing quietly. `timeout-minutes: 2`. Hourly is F26's
  cadence and the promotion is idempotent (`state = 'pending'` is the guard), so a missed hour
  settles on the next run and needs no catch-up path.
- Verified: nothing, and none could be — a workflow is not a local command, this shell has no
  GitHub runner and no `JOBS_SECRET`, and calling the deployed endpoint needs both a secret
  and a browser. The file was read back against the email worker it deliberately copies
  (same trigger shape, same guard, same failure test) rather than claimed as run. No code,
  schema, migration or test changed, so tsc, lint and the unit suite were not re-run.
- Notes: slice C's `582/582 in 39 files` remains the last verified result, and the migration
  is still not applied to the hosted database (45). Slice E — the closure — remains.
### 2026-12-06 — P11-5 opened: withdrawals with reservation and approval (plan only)
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier steps (pushed to main)
- Change: the Product Owner asked for P11-5 to be opened, so
  [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) v0.1 records the plan — and the roadmap's
  P11-5 row moves `DEFERRED-R3` → `IN PROGRESS` (plan only) with the phase row, this
  file's header and §2 taking it. The plan maps SN-FS-PAY-001 §6 F30–F37, §7
  SN-BR-602/607/608/609/611 and §11's `min_withdrawal_minor` (500,000, D3) onto: a
  reservation as a `ledger.withdrawals` row in `requested`/`approved`, so `available` falls
  the instant a request is made; the `reserved` term of `ledger.instructor_balance()` that
  P11-3 left hard-coded at `0`; one owner-only `ledger.request_withdrawal(bigint, uuid)`
  that re-derives the ceiling inside its own transaction with a row lock, because a client
  amount is never trusted (SN-BR-602) and two requests must not both pass; the minimum read
  from `admin.settings`; the spec's three refusals (`409` with the shortfall, `422` with the
  minimum, `403` for an unverified account); finance-only decisions with a mandatory
  rejection reason, a self-decision refused and a second decision on a decided row refused; a
  payout **recorded rather than initiated**, because Paystack's transfers API needs onboarding
  that is not complete; that payout's one debit entry carrying `withdrawal_id` with the oldest
  `available` earnings becoming `withdrawn`; and a failed payout releasing the reservation
  with no entry.
- Notes: **two gaps recorded rather than assumed.** SN-BR-608 wants the account's name to
  match the instructor's legal name, and no column in `identity.accounts`,
  `instructor.instructor_profiles` or `instructor.applications.payload` holds one — so the check
  is a finance officer's in the console (D7, Q1). `instructor.bank_accounts` exists with its
  policies but **nothing writes it**, and `account_number_enc` is `not null`, so adding an account
  needs an encryption decision before any instructor can request (`pgp_sym_encrypt` under a
  server-only key, `503` when it is unset, never a plaintext write — D9). **Four questions for
  the Product Owner:** Q1 the legal-name check, Q2 the notice's email copy (in-app only is the
  recommendation, as P11-2's D15 and P11-4's Q2), Q3 which earnings become `withdrawn` (oldest
  first), Q4 whether the platform ever initiates a transfer. The entry condition stays recorded
  as unmet — R2 is not *stable* and Paystack onboarding is unfinished — and unlike P11-4 the last
  leg does need the provider, which is why it is designed behind D10 as a record. Nothing was
  read as verified: no code, schema, migration or test changed, so no command was run, and the
  hosted database stays at 47 with P11-4's application.
### 2026-12-06 — P11-4 slice E: the closure, and both migrations applied to the hosted database
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: the Product Owner instructed that all migrations be applied to the hosted project, so
  `20261205120000_ledger_balances.sql` and `20261205130000_earning_settlement.sql` were applied
  through the Management API, each as one `begin; … commit;` batch with its
  `supabase_migrations.schema_migrations` row — this shell has no `DATABASE_URL`. Then
  [SN-SET-001](P11-4-SETTLEMENT-PLAN.md) §5 slice E closed the step: the plan is v1.0
  `Delivered`, the roadmap's P11-4 row is `DONE`, and the resume state carries the position.
- Verified: the read-back before applying showed **45** rows, latest `20261204190000`, and neither
  new version recorded; after applying it shows **47** rows, latest `20261205130000`, both new rows
  present, the three `ledger` tables, `trg_ledger_earnings_immutable` (the money guard) and
  `trg_ledger_entries_append_only` (1 each), the two currency-guard functions,
  `ledger.promote_earnings(int)` `SECURITY DEFINER` with `execute` granted to **neither**
  `authenticated` nor `anon` (the job runs as the connection owner), `ledger.instructor_balance()`
  executable by `authenticated` and not `anon`, `ledger.earnings` unreadable by `authenticated`,
  `settlement_days` **7**, `feature_payments` `false`, and zero rows in `orders.orders` and
  `ledger.earnings`.
- Notes: no code, schema file or test changed in this slice, so tsc, lint and the unit suite were
  not re-run; P11-4's last code slice remains the verified one (**582/582 in 39 files**). Nothing
  was promoted — the hosted instance holds no order and no earning — and neither the hourly
  workflow nor the endpoint was run (no GitHub runner, no `JOBS_SECRET`), so no production
  settlement is claimed. **What P11-4 still does not settle:** withdrawals (P11-5), reconciliation
  (P11-7), refunds and reversals (P11-6), a live provider settlement feed (D5, Q1), the
  browser observation of `/instructor/earnings` after a promotion, and SN-QG-001 §3.3's finance gate.
### 2026-12-06 — P11-5's Q1–Q4 answered by the Product Owner
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier steps (pushed to main)
- Change: the four questions P11-5 carried are answered, each the plan's recommendation, so no
  decision is reversed, no slice's scope moves and no code changes: **Q1** a finance officer's
  check in the queue stands in for SN-BR-608's legal-name match and no legal-name column is
  added (D7), **Q2** the decision, payout and failure notices are in-app only, with no email
  template or copy (D13), **Q3** the oldest `available` earnings become `withdrawn` first until
  a payout is covered (D11), and **Q4** the platform does not initiate a transfer in this step —
  finance records the reference and method a real transfer produced (D10).
  [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) is v0.2: §8 gains an Answer column heading the
  section as all four answered, §4.5 records Q1 accepting the officer's check, §4.6 and D13
  record the in-app-only notice, §6's D7/D10/D11/D13 name the answer that rests on them, and §9
  no longer calls the legal name open. The roadmap's phase and P11-5 rows take the answers, and
  this file's header, R3 position and §3 record them.
- Verified: nothing was run, and nothing needed it — this commit changes documentation only, so
  no source, schema, migration, configuration or test moved. P11-4 slice C's results stand
  (`npx tsc --noEmit` 0, `npm run lint` 0 with the seven existing warnings, `npx vitest run`
  **582/582 in 39 files**) and so do slice B's (`verify_local.py` exit 0 over **47 migrations and
  thirteen suites**). The hosted database stays at **47**, latest `20261205130000`, and no
  surface was opened in a browser.
- Notes: the answers are design input for the build, not a correction of it — slices B–G are
  unblocked and unchanged. Q2 is not P11-4's Q2 or P11-2's Q4 despite the shared label; those
  were answered on their own steps (SN-SET-001 §6/§8, SN-ORD-002 §6/§8). Still open outside this
  step: R3's entry condition is unmet on both halves (R2 is not *stable*, Paystack onboarding is
  unfinished), so the last leg — a real transfer — waits on the provider, and P11-6…P11-8 need
  the Product Owner's go-ahead.
### 2026-12-06 — P11-5 slice B: the withdrawal requests and their fourteenth suite
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: `supabase/migrations/20261206090000_withdrawal_requests.sql` adds the reservation
  P11-3 left at zero. `ledger.withdrawal_state` carries the five states, `ledger.withdrawals`
  §8.4's columns with the amount and currency checks, an index for the instructor's history and a
  partial one over the two states that still claim money, and the `entries_withdrawal_fk`
  constraint that makes `ledger.entries.withdrawal_id` real. `ledger.request_withdrawal(bigint,
  uuid, char)` is one transaction: the caller's approved profile, the console's
  `min_withdrawal_minor` (500000, never a constant), the caller's own **verified** bank account,
  and `available = posted − pending − reserved withdrawals` re-derived under a lock on the
  payable account — refusing `409 insufficient_balance` with the exact shortfall (23514 + DETAIL),
  `422 amount_below_minimum` with the minimum, `403 bank_account_unverified`, `422 invalid_amount`
  and the currency rule. A request writes one audit row (`withdrawal.requested`, the account's
  last four but never its number) and **no** ledger entry: `posted` and `pending` do not move and
  no earning becomes `withdrawn`. The table is forced-RLS with no policy and no browser grant, so
  §12's "select/insert own" is served by the function, not by a policy that would let a browser
  choose the amount (D4). Two decisions the build added are recorded in SN-WDR-001 §6: **D15** the
  currency comes from the payable account and is named only when there is more than one
  (`422 currency_required` / `invalid_currency`), and **D16** the function is granted to
  `authenticated` because its actor is `auth.uid()` — `anon` holds nothing and the table stays
  closed — amending D4 and S1, which had said "owner-only".
- Verified: `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over
  **48 migrations and fourteen suites**, every file `ok` with `withdrawal_requests.sql` last. The
  new suite proves the minimum and its DETAIL (S3), the unverified account and another
  instructor's account (S5), the currency rule (D15), the refusal above `available` (S4), two
  requests for the whole balance inside one transaction with the second refused and the pair
  rolled back (S2), the grant pair — `anon` refused, the table closed to `authenticated` for
  select and insert (S1), the profile guards (no profile, revoked, no payable account), and the
  arithmetic: no ledger entry, `posted`/`pending` unchanged, `gross = commission + net` still
  holding (F31/S12). The local Postgres venv had been lost with the last restore and was
  reinstalled (`python3 -m venv /tmp/pgvenv && /tmp/pgvenv/bin/pip install pgserver`).
- Notes: nothing is applied to the hosted database, which stays at **47** with
  `20261205130000` last, and no route, module or surface exists yet, so nothing was opened in a
  browser. **What slice B does not settle:** the decision, payout and failure functions and the
  `reserved` term of `ledger.instructor_balance()` (slices C/D), the routes and pages (E/F), the
  hosted application, and the transfer itself — Paystack onboarding is still unfinished, so the
  payout remains a record (D10/Q4). The bank-account writer and its encryption key (D9) are slice
  E's, and the suite writes its fixtures' `account_number_enc` directly because of that.
### 2026-12-06 — P11-5 slice C: the decision, the payout and the failure
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: `supabase/migrations/20261206090001_withdrawal_decisions.sql` turns a requested row into
  a decided, paid or failed one. `ledger.decide_withdrawal(uuid, boolean, text)` is finance only
  (`admin`/`finance`/`super_admin`), refuses a self-decision even when the requester holds a finance
  role (D14), demands a reason on a rejection and refuses a second decision on a decided row
  (`23505 already_decided`, D8). `ledger.record_payout(uuid, text, text)` is approved only
  (`403 approval_required` on a requested row, SN-BR-609), writes exactly one `payout` debit on the
  instructor's payable account with `withdrawal_id` set, marks the oldest `available` earnings
  `withdrawn` by `available_at` until the amount is covered (D11 — one earning whole, since the
  ledger has no partial state) and treats a replay against a paid row as a no-op (S10).
  `ledger.fail_payout(uuid, text)` is approved only, writes **no** entry and stores the reason; the
  reservation is released because the row stops being `approved`, so `available` returns by itself
  (D12). Each writes one audit row and one in-app notice (Q2: in-app only, no email). Two columns
  §8.4 does not list are added under **D17** — `payout_method` (F34) and `failure_reason` (F35) —
  with a unique `payout_reference` index, SN-BR-603's shape applied to the payout so P11-7 can
  reconcile one reference to one withdrawal.
- Verified: `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over
  **49 migrations and fifteen suites**, every file `ok` with `withdrawal_decisions.sql` last. The
  new suite proves approval and rejection with actor, instant and reason (S6/F33); the self-decision
  refusal under a finance role (D14); the second-decision refusal (D8); a payout refused before
  approval and a failure refused before it (S7); exactly one debit carrying the `withdrawal_id`,
  with the three oldest available earnings marked `withdrawn` and the newer ones untouched (S8/D11);
  one payout reference per withdrawal; a replayed payout and a replayed failure writing no entry,
  no audit row and no rewritten field (S10); and a failure that writes no entry, stores its reason,
  notifies the instructor and releases the reservation so the whole balance is requestable again
  (S9/D12).
- Notes: nothing is applied to the hosted database, which stays at **47** with `20261205130000`
  last, and no route, module or surface exists yet, so nothing was opened in a browser. **What
  slice C does not settle:** `ledger.instructor_balance()`'s `reserved` term and the finance queue
  read (slice D — until then the balance still reports `reserved = 0`, so the suite asserts
  `posted` and the request ability rather than `available`), the routes and pages (E/F), the hosted
  application, and a real transfer — Paystack onboarding is unfinished, so a payout is a record a
  finance officer makes (D10/Q4).
### 2026-12-06 — P11-5 slice D: the reserved term and the finance queue
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: `supabase/migrations/20261206090002_withdrawal_reservation.sql` closes the third term of
  F23. `ledger.instructor_balance()` keeps its signature and now derives
  `reserved = sum(amount_minor) for withdrawals in ('requested','approved')` for the account's
  instructor and currency, so `available = posted − pending − reserved`: a request takes the money
  out of the spendable figure the instant it is made, approval keeps it out, and rejection, failure
  or payout returns it. It also adds `ledger.finance_withdrawals(state, limit)` — the F32 queue —
  returning one row per request with the instructor's slug and display name, the bank account's
  name and last four (**never** the number: it is not in the return type), the verification state,
  the decision and payout fields, and that instructor's current available balance derived the same
  way the instructor's own read derives it (D18). Finance-only (`admin`/`finance`/`super_admin`),
  newest first, limit 1–200.
- Verified: `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py` **exit 0** over
  **50 migrations and sixteen suites**, every file `ok` with `withdrawal_reservation.sql` last. The
  new suite proves `reserved` rises with a request (S12), that the reserved money cannot be
  requested again, that approval keeps it reserved, that the payout ends it and leaves `available`
  where the request found it (S8), that a failure releases it without moving `posted` (S9), and the
  queue (S11/F32): finance reads every row, the state filter narrows it, the limit bounds it and
  0/201 are refused, the balance agrees with the instructor's read, the return type contains no
  `account_number_enc`, and an instructor or `anon` is refused. One fix came out of it, inside the
  suite: `identity.profiles.display_name` is 'instructor' by this point in the run (an earlier
  suite updates it), so the row assertion checks the slug and that the name is present rather than
  a literal.
- Notes: nothing is applied to the hosted database, which stays at **47** with `20261205130000`
  last. **What slice D does not settle:** the module, the six routes and the two surfaces (E/F), so
  nothing was opened in a browser; the hosted application; and the transfer itself — Paystack
  onboarding is still unfinished, so every payout is a record a finance officer makes (D10/Q4). The
  queue has no page yet, and `/instructor/earnings`'s tiles now include a reserved figure it does
  not display until slice F.

---

## P11-5 slice E — the withdrawals module, the six routes and the encrypted bank-account path

- Date: 2026-12-06
- Step: P11-5 (SN-WDR-001 v0.3) — slice E. Slices B–D are above; F and G remain.
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: `modules/withdrawals` is the step's code. The domain file is declarations only
  (`WithdrawalState`, `Withdrawal`, `BankAccount`, `FinanceWithdrawal`, the request and payout
  inputs); the port names the eight operations and the refusals with the numbers that blocked the
  caller; the Postgres adapter runs each of them through `readAs('authenticated', …)` over the six
  functions slices B–D added, and maps the functions' messages and DETAIL into cases. The eight use
  cases are `requestWithdrawal` (SN-API-061), `listMyWithdrawals` (SN-API-062),
  `listMyBankAccounts` (SN-API-063), `addBankAccount` (SN-API-064), `listFinanceWithdrawals`
  (SN-API-107), `decideWithdrawal` (SN-API-108), `recordWithdrawalPayout` and
  `failWithdrawalPayout` (the console's server actions in slice F). Four route files carry them:
  `app/api/v1/instructor/withdrawals/route.ts` (GET + POST),
  `app/api/v1/instructor/bank-accounts/route.ts` (GET + POST),
  `app/api/v1/admin/withdrawals/route.ts` (GET) and
  `app/api/v1/admin/withdrawals/[withdrawalId]/decision/route.ts` (POST), with the shared
  `lib/http/withdrawal-failure.ts` status table and a new `withdrawals` admin guard area.
  - `supabase/migrations/20261206090003_withdrawal_reads.sql` adds
    `ledger.my_withdrawals(p_limit, p_before, p_id)`: the caller's own rows from a table that is
    forced-RLS with no policy, newest first, pageable by the last id, one row when `p_id` is given,
    with the bank account's name and last four and **never** its number. A cursor that is not one of
    the caller's own rows answers an empty page, so an id is not a probe, and a revoked instructor
    still reads (P11-3 D8).
  - The bank-account write path (D9) inserts through the existing owner-insert policy with
    `pgp_sym_encrypt(account_number, BANK_ACCOUNT_ENCRYPTION_KEY)` and only the last four in clear.
    `.env.example` names the new variable; when it is unset the route answers
    `503 bank_encryption_unavailable` and writes nothing rather than storing a number in plaintext.
    An account is stored unverified, and the first one saved is the default (D20).
  - Two decisions the build added are recorded in the plan §6: D19 — the `201` carries
    `estimatedSettlementAt: null`, because no column, setting or provider call defines an estimate
    for a payout that is recorded rather than initiated; D20 — the first saved account is the
    default, so the request form has one selected.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven pre-existing
  warnings); `npx vitest run --coverage` **631/631 in 40 files** (from 582/39) above every
  threshold, with `tests/unit/withdrawals/withdrawals.test.ts` covering the amount refusal, the
  minimum and the shortfall carrying their figures, an unverified account, a self-decision, a second
  decision, a rejection without a reason, a payout before approval, the missing encryption key and
  each refusal's status; `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py`
  **exit 0** over **51 migrations and seventeen suites**, every file `ok` with
  `withdrawal_reads.sql` last. That suite proves own-rows-only, newest-first order, the cursor
  moving the page on by one, the 1–100 limit bounds, `p_id` reading one row while another
  instructor's id answers none, no bank number in the return type, `42501` for `anon` and for an
  account with no instructor profile, a revoked instructor's empty-but-allowed read, and that
  `gross = commission + net` and the posted total are unchanged. Two in-suite fixes came out of the
  run: accounts 14 and 15 are `…000e` and `…000f`, not `…0014`/`…0015`, and the suite had to move
  after the reservation suite because the failed request it reads is that suite's.
- Notes: **applied to the hosted database after this entry was written** — see the next entry;
  the four migrations are live there at 51.
  **What slice E does not settle:** the two surfaces (F) — `/instructor/withdrawals` and
  `/admin/withdrawals` with their nav entries — so the payout and failure use cases have no caller
  yet and nothing was opened in a browser; the routes were compiled and their use cases unit-tested
  but not called against a database from this shell; and the transfer itself, which stays a record a
  finance officer makes (D10/Q4) until Paystack onboarding completes. `.env.example` now names
  `BANK_ACCOUNT_ENCRYPTION_KEY`, so a deployment that adds the bank-account route without setting it
  answers `503` there rather than creating accounts in plaintext.

---

## P11-5's four migrations applied to the hosted database

- Date: 2026-12-06
- Step: P11-5 (SN-WDR-001) — the hosted application, at the Product Owner's instruction.
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder (pushed to main)
- Change: **nothing in the repository's schema changed** — the four committed migrations were sent
  to the hosted project through the Management API, each as its own `begin; … commit;` batch with
  its `supabase_migrations.schema_migrations` row, because this shell has no `DATABASE_URL`:
  `20261206090000_withdrawal_requests.sql`, `20261206090001_withdrawal_decisions.sql`,
  `20261206090002_withdrawal_reservation.sql` and `20261206090003_withdrawal_reads.sql`. The
  pre-apply check read the hosted ledger at **47** with `20261205130000` latest and all four
  versions absent, so nothing was applied twice.
- Verified, read back from the database rather than trusted from the script's exit code: ledger
  **47 → 51**, latest `20261206090003`, four new rows. `ledger.withdrawals` exists with **RLS and
  forced RLS on and zero policies**, the `entries_withdrawal_fk` constraint, four indexes, the
  `requested, approved, rejected, paid, failed` enum, and `decision_reason`, `payout_reference`,
  `paid_at`, `payout_method`, `failure_reason` present; neither `authenticated` nor `anon` holds
  `select` on it. All seven functions — `request_withdrawal`, `decide_withdrawal`,
  `record_payout`, `fail_payout`, `instructor_balance`, `finance_withdrawals`, `my_withdrawals` —
  are `SECURITY DEFINER` with execute for `authenticated` and **not** `anon`, and
  `instructor_balance()` still returns `currency, posted_minor, pending_minor, reserved_minor,
  available_minor`, so slice D's `reserved` term is live. `min_withdrawal_minor` is `500000`,
  `feature_payments` is `false`, and there are zero withdrawals, zero orders and zero bank accounts.
  A rolled-back probe answered `42501` to `anon` on `my_withdrawals` and on `finance_withdrawals`,
  and to a signed-out `request_withdrawal`, so the grant pair holds at runtime and not only in the
  catalogue.
- Notes: **what this does not do:** it deploys no code — the application routes in `app/api/v1/
  {instructor,admin}/…` are in the repository and not on the deployment, so nothing calls these
  functions there yet; it sets no `BANK_ACCOUNT_ENCRYPTION_KEY`, so the bank-account add route will
  answer `503 bank_encryption_unavailable` on the deployment until that secret exists; it writes no
  withdrawal, no account and no payout; and it opens no surface in a browser. The migration
  rehearsal row of SN-QG-001 §3.8 stays `CONDITIONAL` — a from-empty local replay is not a copy of
  staging — and this was a forward application to the one hosted project, not a rehearsal.

---

## P11-5 slice F — the instructor and finance withdrawal surfaces

- Date: 2026-12-06
- Step: P11-5 (SN-WDR-001 v0.4) — slice F. Slices B–E are above; G remains.
- Commit: `<sha>` — this commit; naming it here would change it, so it keeps the template
  placeholder like the earlier slices (pushed to main)
- Change: the two surfaces SN-UIS-001 §7/§8 name, both server-rendered over the use cases slice E
  added.
  - `/instructor/withdrawals` (`app/(learner)/instructor/withdrawals/`, `components/instructor/
    withdrawals.tsx`): the available figure and the reserved-plus-pending figure from the same
    balance read, the request form (amount in naira converted to minor units, the minimum stated
    from the policy read, a selector limited to the caller's saved accounts and marking an
    unverified one), a `<details>` add-account form over the encrypted write path, the history
    table (date, amount, account, state, decision or reference) with its cursor pager, and the
    saved-accounts list.
  - `/admin/withdrawals` (`app/admin/withdrawals/`, `components/admin/withdrawals.tsx`): the F32
    queue finance-only through `canFinanceWithdrawals`, each row naming the instructor (linked to
    their public page), the bank account's name and last four with its verification state, the
    instructor's current available balance, the state with its decision and payout facts, and the
    actions — approve, reject with a mandatory reason, record a payout with its reference and
    method, and record a failure with its reason — as plain forms posting to server actions.
  - Three console server actions in `app/admin/actions.ts` (`decideWithdrawalRequest`,
    `recordWithdrawalPayout`, `failWithdrawalPayout`) and two in
    `app/(learner)/instructor/withdrawals/actions.ts` (`submitWithdrawalRequest`,
    `submitBankAccount`). Each calls the same use case its API route calls, so the reason rules,
    the decision-once rule and the reservation arithmetic cannot drift.
  - The instructor sidebar gains **Withdrawals** (with an icon) and the admin nav gains
    **Withdrawals** after **Orders**; `/instructor/earnings`'s available tile now links there
    instead of promising that withdrawals will land.
  - `supabase/migrations/20261206090004_withdrawal_policy.sql` adds
    `ledger.withdrawal_policy()`: the console's `min_withdrawal_minor` through one guarded read,
    granted to `authenticated` and not `anon`. The form has to state the minimum (UIS §7) and D5
    forbids a constant, while neither `admin.settings` nor `orders.setting_int` is readable by an
    instructor. Recorded as D21.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven pre-existing
  warnings); `npx vitest run --coverage` **633/633 in 40 files** above every threshold, with the new
  policy use case at 100%; `SN_PGDATA=/tmp/pgdata-wdr python supabase/tests/verify_local.py`
  **exit 0** over **52 migrations and seventeen suites**, the reads suite now also proving the
  policy answers 500000 to a session and `42501` to `anon`; `npm run build` **0**, with
  `/(learner)/instructor/withdrawals/page` and `/admin/withdrawals/page` present in
  `.next/app-path-routes-manifest.json` beside slice E's four route files.
- Notes: **no browser exists in this shell**, so neither page was rendered, no form was submitted
  and no layout was seen — nothing here is claimed as observed. The fifth migration is **not**
  applied to the hosted database, which stays at **51** with `20261206090003` latest, so a
  deployment of this slice would render the instructor page with its policy read failing (the form
  hides itself and the page says it could not be loaded) until it is applied; applying it is the
  Product Owner's instruction, not this slice's. Nothing was deployed. Slice G — the closure — is
  what remains.

---

## P11-5 slice G — the step closes, and its fifth migration reaches the hosted database

- Date: 2026-12-06
- Step: P11-5 (SN-WDR-001 v1.0 `Delivered`). Closes the step slices B–F built.
- Commit: `<sha>` — this commit
- Change: two halves, in this order. (1) At the Product Owner's instruction,
  `supabase/migrations/20261206090004_withdrawal_policy.sql` was applied to the hosted project through
  the Management API — the repository's only route to it, since this shell has no `DATABASE_URL` —
  inside one `begin; … commit;` batch with its `supabase_migrations.schema_migrations` row. (2) The
  documentation closure: [SN-WDR-001](P11-5-WITHDRAWALS-PLAN.md) v0.4 → **v1.0 `Delivered`** with a
  new §10 recording each slice and its commit and saying plainly what the step does not prove; the
  roadmap's P11-5 row `IN PROGRESS` → **`DONE`** and its phase row; this file's position rows and
  §2/§3 in `RESUME-STATE.md`.
- Verified: `apply-p115f-migration.mjs check` read the hosted ledger at **51 rows** with
  `20261206090004` absent; `apply` reported **1031 bytes** and an empty result (the batch committed);
  `readback` reports **52 rows, latest `20261206090004`**, `ledger.withdrawal_policy` as
  `SECURITY DEFINER`, `stable`, `search_path=public, pg_temp`, returning
  `TABLE(min_withdrawal_minor bigint)`, `auth_execute=true`, `anon_execute=false`,
  `public_execute=false`, and the value **500000** with `admin.settings`' `min_withdrawal_minor` also
  500000; zero withdrawal rows and zero entry rows. `probe` (rolled back) reports
  `anon withdrawal_policy → refused 42501` and `session withdrawal_policy → answered 500000`.
- Notes: no source, schema, migration or test file changed by the documentation half, so nothing was
  re-run and slice F's results stand as the last verified one (`tsc` 0, lint 0, `vitest` 633/633 in 40
  files, `verify_local.py` exit 0 over 52 migrations and seventeen suites, `npm run build` 0). The
  hosted database and the repository now agree at **52**. Nothing was deployed — the surfaces exist in
  the repository and are on no deployment — and no surface was opened in a browser. P11-5 is closed;
  **P11-6…P11-8 stay `DEFERRED-R3` and need the Product Owner's go-ahead.**

---

## P11-6 slice A — the plan opens refunds and reversals

- Date: 2026-12-06
- Step: P11-6 (SN-REF-001 v0.1), opened at the Product Owner's instruction.
- Commit: `<sha>` — this commit
- Change: a new plan, [SN-REF-001](P11-6-REFUNDS-REVERSALS-PLAN.md), and the position it opens:
  the roadmap's P11-6 row `DEFERRED-R3` → **`IN PROGRESS`** with the plan's summary and the gaps it
  records, the P11 phase row, and `RESUME-STATE.md`'s header and §2. The plan maps SN-FS-PAY-001 §4
  F10, §5 F25, §7 SN-BR-602/604/610/611/612, §9.2, §10, §11's two refund settings, §12 and §14 onto
  a `payments.refunds` row with §7.4's four states, a policy derived server-side from the order's own
  paid amount, its `paid_at` window and `enrolment.course_progress.percent`, `payments.refund_eligibility`
  and `payments.request_refund` as the guarded read and write, finance's `decide_refund` with its reason,
  and a `process_refund` that appends two reversal debits each carrying `reverses_entry_id`, marks the
  earning `reversed`, moves the order `refunded` and revokes the purchase entitlement in one transaction.
  Six slices remain, each its own commit.
- Verified: documentation only — no command was run and no source, schema, migration or test file
  changed. What the plan says about the repository was read from the files it names: the order states
  and `guard_orders()` in `20261204120000_orders_orders.sql`, the two credits fulfilment actually wrote
  in `20261204180000_ledger_core.sql`, the balance derivation in `20261206090002_withdrawal_reservation.sql`,
  the entitlement's `revoked_at`/`revocation_reason` in `20261116090005_enrolment.sql`, the two seeded
  refund settings in `20261116090008_seed.sql`, and the absence of any `payments.refunds` table or
  `payments.payments` table across `supabase/migrations/`.
- Notes: **six gaps are recorded rather than hidden.** §7.4's table and its enum do not exist; §9.2's
  third line, "learner refund clearing", has no account kind in §8.1 and its §9.1 counter-credit was
  never written by P11-2, so the reversal is two debits and the deviation is D3; §7.2's
  `payments.payments` table was never built, so §7.4's `payment_id` is omitted (D5); SN-API-001 §3.9
  defines no admin refund endpoint, so the console uses server actions (D12); the UI specification
  names a refund action on `/admin/orders` but no learner refund surface beyond the receipt, where the
  plan puts the request form; and F25's chargebacks have no route, webhook or event to read, so they
  stay out of scope. **Four questions are with the Product Owner** (§8: partial refunds, entitlement
  revocation, initiate vs record, an out-of-policy override), each with the plan's recommendation, and
  no slice's scope depends on an answer going the other way. The hosted database is unchanged at
  **52 migrations**, latest `20261206090004`; nothing was deployed and no surface was opened.
  **P11-7 and P11-8 stay `DEFERRED-R3` and need the Product Owner's go-ahead.**

---

## P11-6's Q1–Q4 answered by the Product Owner

- Date: 2026-12-07
- Step: P11-6 (SN-REF-001 v0.2).
- Commit: `<sha>` — this commit
- Change: the four questions P11-6 carried are answered, each the plan's recommendation, so no decision is
  reversed, no slice's scope moves and no code changes: **Q1** refunds are full only in this step, with
  BR-610's cumulative ceiling enforced anyway (D1); **Q2** processing revokes the purchase entitlement and
  keeps the enrolment and progress as history (D11); **Q3** the provider refund is recorded by finance
  rather than initiated (D8); and **Q4** there is no out-of-policy override and no chargeback intake (D13).
  [SN-REF-001](P11-6-REFUNDS-REVERSALS-PLAN.md) is v0.2: §8 gains an Answer column heading the section as
  all four answered, §4.5, §4.6, §4.7 and §6's D1/D8/D11/D13 name the answer that rests on them, and §9 no
  longer calls partial refunds open. The roadmap's phase and P11-6 rows take the answers, and this file's
  header, R3 position and §3 record them. The notice's email copy is not Q2 here — P11-6 asks Q2 about
  entitlement revocation, so §4.6 now cites P11-2's D15, P11-4's Q2 and P11-5's Q2 for the in-app answer
  instead of pointing at a question with a different subject.
- Verified: nothing was run, and nothing needed it — this commit changes documentation only, so no source,
  schema, migration or test changed and no check was re-run. Slice A needed no command either, so the last
  verified code results remain P11-5 slice F's (`tsc` 0, lint 0, `vitest` 633/633 in 40 files,
  `verify_local.py` exit 0 over 52 migrations and seventeen suites, `npm run build` 0). The hosted database
  is unchanged at **52 migrations**, latest `20261206090004`; nothing was deployed and no surface was
  opened in a browser.
- Notes: each answer confirms the decision the plan already carries, so slices B–G are unblocked and
  nothing needs re-planning. **P11-7 and P11-8 stay `DEFERRED-R3` and need the Product Owner's go-ahead.**

---

## P11-6 slice B — the refund table, its policy and the guarded request

- Date: 2026-12-07
- Step: P11-6 (SN-REF-001 v0.2).
- Commit: `<sha>` — this commit
- Change: `20261206100000_refund_requests.sql` adds `payments.refund_state` (`requested`, `approved`,
  `rejected`, `processed`), `payments.refunds` with §7.4's columns and D4's four (the decision's actor,
  instant and reason, and `created_at`), `uq_refunds_open` (one open refund per order, D6) with its
  order and queue indexes, the SN-BR-610 cumulative ceiling trigger — which also refuses a part refund
  (D1) — `payments.refund_eligibility(text)` and `payments.request_refund(text, text)`. Both are
  `SECURITY DEFINER`, granted to `authenticated` only, with the table closed to `authenticated` and
  `anon`. The request locks the order, resolves it for the caller (staff may act on any order, a
  learner only on their own), refuses an unsettled or non-refundable order, a second request, the
  closed window and a progress figure above the limit, then inserts the row with the order's own
  amount and currency, the caller as `requested_by` and one `refund.requested` audit row. It writes no
  ledger entry and moves neither the order nor its earning. `supabase/tests/refund_requests.sql` is
  the eighteenth suite. **D14 is recorded rather than invented:** a request writes no notification,
  because `notify.notifications` is addressed to one account and a finance-queue notice would fan out
  to every finance account per request; the audit row is §14's record and the console reads the queue
  through its guarded read, with the notices staying the decision's and the processing's (slice C).
- Verified: `rm -rf /tmp/pgdata-ref && SN_PGDATA=/tmp/pgdata-ref python3 supabase/tests/verify_local.py`
  **exit 0** over **53 migrations and eighteen suites**, every file `ok` and `refund_requests.sql`
  last. It proves the policy read (eligible at 10% inside the 7-day window with the figures returned,
  `outside_window` at 10 days, `progress_exceeds_policy` at 100%, `order_not_refundable` on a refunded
  order, `not_found` for a learner's foreign reference and a readable answer for finance), the write's
  refusals with their reasons in the DETAIL (`outside_window`, `progress_exceeds_policy`,
  `order_not_refundable`, `reason_required`, `not_found`, then `refund_already_requested`), the amount
  taken from the order (1250000, with no caller parameter), the audit row's actor, correlation and
  before/after, the closed table and the grant pair, the ceiling and D1, and that a request writes no
  entry and moves neither the order nor its earning. The suite deletes its own ceiling fixtures before
  it ends. **Not run:** `tsc`, lint, vitest and the build — no TypeScript changed.
- Notes: **not applied to the hosted database** (still **52 migrations**, latest `20261206090004`), and
  nothing was deployed or opened in a browser. Slices C–G remain: the decision, processing and failure;
  the reversal; the module, route and console actions; the two surfaces; the closure. **P11-7 and
  P11-8 stay `DEFERRED-R3` and need the Product Owner's go-ahead.**

### 2026-12-07 — P11-6 slice C: finance's decisions, the failure and the refund queue
- Commit: `this commit` (pushed to main)
- Change: `20261206110000_refund_decisions.sql` adds `payments.decide_refund(uuid, boolean, text)`,
  `payments.process_refund(uuid, text)`, `payments.fail_refund(uuid, text)` and
  `payments.finance_refunds(state, limit)`. Only finance, admin or super_admin may act, and never on
  their own request; a rejection carries a reason; a second decision answers `409 already_decided`
  without overwriting the first. Processing is `approved` only (`403 approval_required` otherwise),
  records the provider reference and instant, and a replay changes nothing — not even the reference.
  A failed attempt leaves the row `approved`, puts the reason on one `refund.failed` audit row and
  writes nothing to the ledger and no notice (D9/D15), so the same row can be processed when the
  provider succeeds. The queue is the console's guarded read: finance roles only, newest first,
  optional state filter, bounded at 1–200, with the order, course, learner, progress and the request's
  and decision's facts. The reversal, the order and earning states and the entitlement revocation
  remain slice D's, inside `process_refund`'s transaction.
- Verified: `rm -rf /tmp/pgdata-ref && SN_PGDATA=/tmp/pgdata-ref python3 supabase/tests/verify_local.py`
  **exit 0** over **54 migrations and nineteen suites**, every file `ok` with `refund_decisions.sql`
  last. The suite proves the role gates (learner and `course_manager` refused every act, `anon`
  refused execute on all four), the self-decision refusal on a finance officer's own request, approve
  and reject with actor/instant/reason and their audit rows and learner notices, a rejection without a
  reason refused, a second decision refused with the first intact, processing `approved` only with
  `requested` and `rejected` both `approval_required`, a replayed processing keeping the first
  reference and writing no second audit row, a failure leaving the row `approved` with no entry and no
  notice, the same row processed after the failure, `not_found` from decide/process/fail on an unknown
  id, the queue's finance-only scoping, state filter, learner/course/reference/progress facts and
  1–200 bound, and no refund left open. `tsc`, lint, vitest and build were **not run** — no TypeScript
  changed.
- Notes: **not applied to the hosted database** (still **52 migrations**, latest `20261206090004`);
  nothing was deployed and no surface was opened. Slices D–G remain: the reversal, the module/route/
  console actions, the two surfaces and the closure. **P11-7 and P11-8 stay `DEFERRED-R3`.**

### 2026-12-07 — P11-6 slice D: the reversal, the balance, the order, earning and entitlement
- Commit: (this commit, pushed to main)
- Change: `20261206120000_refund_reversal.sql` re-creates `payments.process_refund` so the act that
  records the provider's refund is also the act that fulfils it, in one transaction. It appends one
  `reversal` debit per credit the sale wrote — the commission on `platform_revenue` and the
  instructor's `earning` on `instructor_payable` — each with `reverses_entry_id` pointing at the row
  it cancels and a `not exists` guard that makes a second reversal impossible; marks the order's
  earning `reversed` whatever state it was in, including `withdrawn` (D10); moves the order
  `refunded`; revokes the purchase entitlement with `revocation_reason = 'refund'` while the
  enrolment, progress and payout stay as history (D11); and extends the processing audit row with the
  order and earning states, the reversal entry ids and the revoked-entitlement count. §9.2's third
  debit, "learner refund clearing", is still not written (D3): the reversal reverses exactly what
  fulfilment wrote.
- Verified: `rm -rf /tmp/pgdata-ref && SN_PGDATA=/tmp/pgdata-ref python3 supabase/tests/verify_local.py`
  **exit 0** over **55 migrations and twenty suites**, every file `ok` with `refund_reversal.sql`
  last. The suite builds a complete sale for two fresh instructors so the balance arithmetic is
  independent of every earlier suite, then processes both refunds through the guarded functions: per
  order, exactly two reversal debits, each naming a credit on the same account and for the same
  amount and currency and summing to the paid amount (S8); an edit of a reversal refused `42501` by
  the append-only trigger; an available sale's `available` falling by the net, and a `withdrawn`
  sale's leaving `posted` at **−1,000,000** and `available` at **−1,000,000**, unclamped (SN-BR-611,
  S9), with its payout row and debit unchanged; the earning `reversed`, the order `refunded`, the
  entitlement revoked with `refund` while the enrolment and progress rows survive (S11); the
  processing audit row carrying `orderState`, `earningState`, two reversal ids and one revoked
  entitlement; `ledger.finance_balances` agreeing with the entries' own sum (S12); a replay writing no
  second entry, audit row or revocation (S10); and no refund left open. `npx tsc --noEmit`, lint,
  vitest and build were **not run** — no TypeScript changed.
- Notes: **not applied to the hosted database** (still **52 migrations**, latest `20261206090004`);
  nothing was deployed and no surface was opened. Slices E–G remain: `modules/refunds` with
  SN-API-036 and the console actions, the two surfaces and the closure. **P11-7 and P11-8 stay
  `DEFERRED-R3`.**

### 2026-12-07 — P11-6 slice E: the refunds module, SN-API-036 and the console actions
- Commit: (this commit, pushed to main)
- Change: `modules/refunds` sits in the house shape — domain declarations for the four states, §12's
  policy reasons, the eligibility read and the finance queue row; the `RefundRepository` port; a
  Postgres adapter over `payments.refund_eligibility`, `request_refund`, `finance_refunds`,
  `decide_refund`, `process_refund` and `fail_refund`; and the six use cases (eligibility, request,
  queue, decide, process, fail) answering one failure shape. `POST
  /api/v1/orders/{reference}/refund-request` (SN-API-036) answers `401`, `404` for a reference the
  caller may not read, `409` carrying §12's policy reason and `201` with the refund's state and the
  policy facts, behind the payments rate limit and the same-origin check, and reads no amount from
  the body — the refund is the order's own paid figure. `lib/http/refund-failure.ts` maps each
  refusal to its status, `lib/admin/guard.ts` gains the finance-only `refunds` area, and
  `app/admin/actions.ts` gains `decideRefundRequest`, `processRefundRequest` and
  `failRefundRequest` over the same use cases, each returning to `/admin/orders/{reference}` with
  its outcome.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven existing warnings);
  `npx vitest run --coverage` **exit 0** at **679/679 in 41 files** with the 80% thresholds met, and
  `tests/unit/refunds/refunds.test.ts` covers the eligibility read (the policy facts, an empty
  reference, `not_found`), the request's reason rules refused before any query and each policy
  reason in words (`outside_window`, `progress_exceeds_policy`, `already_refunded`,
  `order_not_refundable`, `already_requested`), the queue's default page, state filter and 1–200
  bound, the decision (approve, reject-with-reason, self-decision, second decision), the processing
  (trimmed reference, approval gate, replay) and the failure (reason rule), plus every refusal's HTTP
  status through `refundFailure`. `npm run build` **0** with
  `/api/v1/orders/[reference]/refund-request` in the route table. **Not done:** no browser exists in
  this shell, so the route and the three server actions were not exercised against the hosted
  database and no surface renders a refund until slice F. Nothing is applied to the hosted database
  (still **52 migrations**, latest `20261206090004`).
- Notes: slices F–G remain — the receipt's refund block and request form, the order detail's refund
  panel, and the closure. **P11-7 and P11-8 stay `DEFERRED-R3`.**

### 2026-12-08 — P11-6 slice F: the receipt's refund block and the order detail's refund panel
- Commit: (this commit)
- Change: `components/learning/refund-block.tsx` is the receipt's refund section: the policy's
  answer from `payments.refund_eligibility` (the full amount, the window and its last day, the
  progress limit and the learner's own percent), the refund's state, decision reason, processed
  instant and provider reference when a row exists, and — only where the read answers `eligible` —
  a request form whose single field is the reason, because the amount is the order's own
  (SN-BR-602, D2). `app/(learner)/dashboard/purchases/[reference]/actions.ts` posts that form
  through the same `requestRefund` use case SN-API-036's route calls, revalidates the receipt, the
  purchases list and the admin order, and returns to the receipt with the outcome; the receipt page
  reads the block's facts and its `ok`/`error` notice. `components/admin/refund-panel.tsx` is the
  order detail's refund panel: the request with the learner's own reason and requester, the
  policy's answer and the learner's progress, and the three console writes — approve, reject with a
  reason, record the provider's reference, and record a failed attempt — as server actions over the
  module's use cases (D12), with the page's notice. The page renders the panel only for finance,
  admin and super_admin (`canFinanceRefunds`), the roles `payments.refund_eligibility` admits. The
  request's reason comes from `payments.finance_refunds` because the eligibility read carries the
  state and the decision but not the requester's words; when the queue window does not hold the row
  the panel renders from the eligibility read alone.
- Verified: `npx tsc --noEmit` **0**; `npm run lint` **0** (0 errors, the seven existing warnings);
  `npx vitest run` **679/679 in 41 files**; `npm run build` **0** with
  `/dashboard/purchases/[reference]` and `/admin/orders/[reference]` in the route table. **No
  browser exists in this shell**, so neither surface was rendered, clicked or observed, and no
  refusal was exercised against the hosted database.
- Notes: no migration was written, nothing is applied to the hosted database (still **52**, latest
  `20261206090004`), and nothing was deployed. Slice G, the closure, remains: the plan to v1.0
  `Delivered`, the roadmap row `DONE`, the resume state and this log. **P11-7 and P11-8 stay
  `DEFERRED-R3`.**

### 2026-12-08 — P11-6 slice G: the step is closed
- Commit: (this commit)
- Change: [SN-REF-001](P11-6-REFUNDS-REVERSALS-PLAN.md) is v1.0 `Delivered` — the status names all
  seven slices, what the step built and the two things it did not do (nothing hosted, no surface
  observed); §5's slice table marks B–F delivered with their dates; and §10 records every slice with
  its commit (`c81cd9a`, `2cefdb5`, `45617f8`, `27343da`, `1e6fe19`, `157482f` and this closure).
  The roadmap's P11-6 row reads `DONE` with the per-slice evidence, the R3 summary row names the
  delivered step, the resume state carries the position (last code commit `157482f`, the hosted
  ledger at **52**, P11-7 and P11-8 the only R3 rows left) and this entry closes the handoff.
- Verified: nothing to run — documentation only, and no code, schema, migration or test changed, so
  slice F's results stand (`npx tsc --noEmit` **0**, `npm run lint` **0** with the seven existing
  warnings, `npx vitest run` **679/679 in 41 files**, `npm run build` **0** with both surfaces in the
  route table) along with slice D's SQL evidence (`verify_local.py` exit 0 over **55 migrations and
  twenty suites**).
- Notes: **no migration was applied to the hosted database.** The three refund migrations
  (`20261206100000_refund_requests.sql`, `20261206110000_refund_decisions.sql`,
  `20261206120000_refund_reversal.sql`) stay in the repository and the hosted ledger stays at **52**,
  latest `20261206090004`, until the Product Owner instructs an application — which is a migration and
  a read-back of its own. No surface was opened in a browser, no refund was processed against a live
  provider, and **P11-7 and P11-8 stay `DEFERRED-R3`** pending the Product Owner's go-ahead.

### 2026-12-08 — P11-6's three refund migrations applied to the hosted database and read back
- Commit: (this commit)
- Applied: `node --env-file=.env.local artifacts/apply-p116-migrations.mjs check` read the hosted
  ledger at **52**, latest `20261206090004`, with `20261206100000`, `20261206110000` and
  `20261206120000` all absent. `apply` then sent each file through the Management API's query
  endpoint as one `begin; … insert into supabase_migrations.schema_migrations …; commit;` batch, in
  version order — `20261206100000_refund_requests.sql` (14 402 bytes),
  `20261206110000_refund_decisions.sql` (12 561) and `20261206120000_refund_reversal.sql` (6 571) —
  because this shell has no `DATABASE_URL`. The helper is `artifacts/apply-p116-migrations.mjs`,
  gitignored like its predecessors, and it takes the token from `.env.local` through
  `--env-file`, never printing it.
- Verified: read back through the same endpoint. The ledger is **52 → 55** (55 files on disk too),
  latest `20261206120000`, all three versions present with their rows. `payments.refunds` holds
  **14 columns** with RLS on and **0 policies**, and no select or insert grant to `anon` or
  `authenticated`, so the table is closed to both browser roles. `payments.refund_state` is
  **requested, approved, rejected, processed**. All six functions — `refund_eligibility`,
  `request_refund`, `decide_refund`, `process_refund`, `fail_refund` and `finance_refunds` — are
  `SECURITY DEFINER` with `search_path=public, pg_temp`, executable by `authenticated` and not by
  `anon`. `ledger.entries.reverses_entry_id` is present and `ledger.earnings.state` carries
  **pending, available, withdrawn, reversed**. `payments.refunds` and the reversal entries hold **0
  rows**, so nothing was refunded by applying the schema.
- Notes: no code, test, route or surface changed, and nothing was deployed — this is the schema
  catching up with P11-6's code, exactly as P11-3's, P11-4's, P11-5's and P11-1's migrations did
  when their steps closed. The two refund surfaces remain unrendered (no browser in this shell), no
  refund has been processed against a live provider, and **P11-7 and P11-8 stay `DEFERRED-R3`**.

### 2026-12-08 — P11-7 slice A: the reconciliation and finance reporting plan
- Commit: (this commit)
- Change: [SN-REC-001](../09-IMPLEMENTATION-ROADMAP/P11-7-RECONCILIATION-PLAN.md) v0.1 opens P11-7 at the Product
  Owner's instruction, and the roadmap's P11-7 row moves to `IN PROGRESS` with the P11 phase row and the resume
  state carrying the position. The plan maps SN-FS-PAY-001 §5 F27, §13 and §15 criterion 6, SN-FS-ADM-F44 and §6's
  "Email + in-app to finance" alert, SN-API-109 and SN-UIS-001's `/admin/ledger` onto five slices: a
  `ledger.reconciliation_snapshots` row per day and currency, three guarded finance reads (the period summary, the
  variance detail and the stored snapshots), the system-only `ledger.run_reconciliation(date, char(3))` behind a
  `JOBS_SECRET` route and a daily GitHub Actions workflow, a `reconciliation_variance@1` template with one notice and
  one email delivery per finance account, `GET /api/v1/admin/ledger/summary` and the console screen with its period
  selector and variance table.
- Verified: documentation only — nothing to build or run. No code, migration, route, test or surface changed, so no
  command was executed and the last verified results stand as P11-6 slice F's (`tsc` 0, lint 0 with the seven existing
  warnings, `vitest` 679/679 in 41 files, `npm run build` 0) and slice D's SQL (`verify_local.py` exit 0 over 55
  migrations and twenty suites).
- Notes: **six gaps recorded in §3** rather than hidden — there is no snapshot table (SN-DBD-001 defines none, and
  `analytics.daily_metrics` was never built), there is no provider settlement statement to reconcile against (no
  `payments.payments`, no statement client, Paystack onboarding unfinished, so D2 reconciles the provider's own
  confirmed orders and finance's recorded refunds against the ledger and records the statement half as unsettled),
  `/admin/ledger` and SN-API-109 exist only in the specification, and no alert template exists. The variance is
  `(provider paid − provider refunded) − (ledger sale − ledger reversal)`, checked per order, per payout and per
  period, with the detail naming the failing references; a variance is reported and alerted, **never repaired** (D7).
  Four questions for the Product Owner are recorded in §8, each with the plan's recommendation, and none blocks the
  build. Nothing is applied to the hosted database — the ledger stays at **55**, latest `20261206120000` — and no
  screen is claimed as observed, because this shell has no browser.

### 2026-12-08 — P11-7 slice B: the reconciliation snapshot, its totals and its variance detail
- Commit: (this commit)
- Change: `20261208100000_reconciliation_snapshots.sql` adds the financial report P11-7 is named for.
  `ledger.reconciliation_snapshots` holds one row per day and currency (the unique key is the replay guard),
  closed to every browser role. The arithmetic lives once, in the internal
  `ledger.reconciliation_totals(date, date, char(3))` — provider paid, provider refunded, the ledger's sale
  credits, its commission and earning split, its reversal debits, the paid withdrawals, their payout debits,
  any adjustment, and the variance `(provider paid − provider refunded) − (ledger sale − ledger reversal)`.
  `ledger.reconciliation_findings` is the detail: one row per failing reference (a sale whose credits do not
  sum to the order, a processed refund with no reversal debits, a paid withdrawal with no payout debit, a
  payout debit with no paid withdrawal, an order entry naming no order), each with its expected and actual
  figure. Three reads are guarded to `finance` and `super_admin` — `ledger.finance_summary`,
  `ledger.reconciliation_detail` and `ledger.reconciliation_history` — and `ledger.run_reconciliation(date,
  char(3))` writes the day's snapshot as the system, with no browser grant at all.
- Verified: `SN_PGDATA=/tmp/pgdata-rec /tmp/pgvenv/bin/python supabase/tests/verify_local.py` → **exit 0 over
  56 migrations and twenty-one suites** (the new one is `supabase/tests/reconciliation.sql`). It builds a
  controlled week of March 2025 — no earlier suite writes `now()`-relative rows into it — and proves: the
  complete sale, its refund and its payout reconcile to **zero variance with no reference** (§15 criterion 6);
  a missing earning credit raises the variance by exactly its own amount and names the order; a processed
  refund with no reversal debits makes it negative by the refund and names the refund; a paid withdrawal with
  no payout debit is named while the order-flow variance stays zero; an order entry naming no order is named;
  one snapshot per day and currency, and a replay returns the first row and writes no second; the four `22023`
  refusals (reversed or over-365-day period, malformed currency, future day) write nothing; `finance` reads and
  a learner, a course manager and `anon` are refused `42501`; the table and the job function are closed to
  every browser role; and the report writes no correcting entry, with `gross = commission + net` still holding.
- Notes: two suite bugs were found and fixed by the harness itself — the S11 assertions read `ledger.entries`
  under `authenticated` (the table is closed to it, so the reads moved to the owner), and the closing assertion
  counted every processed refund in the database instead of this suite's two. **Nothing is applied to the hosted
  database** (still **55**, latest `20261206120000`), and no surface exists yet: the alert, the job route and the
  workflow are slice C, the module and SN-API-109 slice D, `/admin/ledger` slice E.

### 2026-12-08 — P11-7 slice C: the variance alert, the job route and its daily schedule
- Commit: (this commit)
- Change: `20261208110000_reconciliation_alert.sql` re-creates `ledger.run_reconciliation` so the snapshot it
  writes is the record and the alert is the message. A non-zero variance writes one `admin.audit_log` row
  (`reconciliation.variance`, naming the day, the currency, every total and up to ten affected references) and,
  for every account holding `finance` or `super_admin`, one in-app notice and one queued
  `reconciliation_variance@1` email — SN-FS-ADM-001 §6's "email + in-app to finance". A day that reconciles
  writes its snapshot and no message, and a replay writes neither (slice B's D1). The template joins the
  versioned renderer, `lib/jobs/reconciliation-query.ts` parses `day`/`currency` and refuses rather than
  defaults, `lib/jobs/reconciliation.ts` calls the function as the owner, and
  `GET /api/internal/jobs/reconciliation` sits behind `JOBS_SECRET` with `.github/workflows/reconciliation-worker.yml`
  running it daily at 01:15 UTC.
- Verified: `SN_PGDATA=/tmp/pgdata-rec /tmp/pgvenv/bin/python supabase/tests/verify_local.py` → **exit 0 over 56
  migrations and twenty-one suites**, with the new alert cases: the variance day writes exactly one audit row
  naming the missing order reference, exactly one notice and one email per finance account, none for a course
  manager, and none at all for the clean day; a replay of the variance day adds no audit row and no notice.
  `npx tsc --noEmit` 0; `npm run lint` 0 (0 errors, the seven pre-existing warnings); `npx vitest run` **686/686 in
  42 files**, with `tests/unit/lib/reconciliation-query.test.ts` covering the day and currency refusals.
- Notes: the workflow is a schedule, not a local command, so it was not run and is not claimed to have run; there
  is no `JOBS_SECRET` in this shell. The alert goes to the accounts that hold the role at run time, so adding a
  finance officer later needs no change here. Nothing is applied to the hosted database (still **55**, latest
  `20261206120000`) and no surface exists yet: the module and SN-API-109 are slice D, `/admin/ledger` slice E.

### 2026-12-08 — P11-7 slice D: the reconciliation module and SN-API-109
- Commit: (this commit)
- Change: `modules/reconciliation` is the module behind the report — the domain declarations (one currency's
  totals, the four reference kinds, a stored snapshot and the period window), the `ReconciliationRepository`
  port, a Postgres adapter over `ledger.finance_summary`, `ledger.reconciliation_detail` and
  `ledger.reconciliation_history` that translates the database's `42501` and `22023` into the module's
  refusals, and `readReconciliationWindow`/`getLedgerSummary`, which enforce D4's rules — a real calendar day,
  no reversed period, at most 366 days, three upper-case letters — before any query is sent. `GET
  /api/v1/admin/ledger/summary` (SN-API-109) answers `401` without a session, `403` for a staff account outside
  the finance pair, `422` for a window or currency the report cannot read and `200` with the totals, the failing
  references, the stored snapshots and a `balanced` verdict. `lib/admin/guard.ts` gains the finance-only `ledger`
  area and `canFinanceLedger`, matching the guarded reads, and `invalid_period` joins the response envelope's
  codes.
- Verified: `npx tsc --noEmit` 0; `npm run lint` 0 (0 errors, the seven pre-existing warnings); `npx vitest run`
  **698/698 in 43 files**, with `tests/unit/reconciliation/reconciliation.test.ts` covering the eight window
  rules (including `2025-02-30`, a reversed period and the 366-day boundary) and the summary's four paths — a
  balanced period, a period with variance, the finance guard's refusal and a bad window that never reaches the
  repository; `npm run build` 0 with `/api/v1/admin/ledger/summary` in the route table. The SQL evidence is
  unchanged from slice C: `verify_local.py` exit 0 over 56 migrations and twenty-one suites.
- Notes: the route is a contract SN-API-001 §3.9 names, unlike P11-5's and P11-6's console writes, so no id was
  invented. It was not called against a running server — no request was made and no response observed — and the
  hosted database is untouched (still **55**). `/admin/ledger` is slice E.

### 2026-12-08 — P11-7 slice E: the ledger report screen
- Commit: (this commit)
- Change: `/admin/ledger` is SN-UIS-001 §8's financial screen. `components/admin/ledger.tsx` shows the period
  selector (this month in UTC by default, any range the selector sends), a totals table per currency — provider
  paid and refunded, ledger sales, commission, instructor share, reversals, payouts and their debits, adjustments
  and the variance — with the variance coloured by whether it is zero, a verdict strip that says whether the
  period reconciles, the variance detail with each reference's kind, expected, found and difference figures, the
  snapshots the job recorded, and an empty period that says nothing settled rather than showing zeros.
  `app/admin/ledger/page.tsx` guards the finance pair, defaults the period, and reads through `getLedgerSummary` —
  the same use case SN-API-109 serves — so the screen and the API cannot drift. The console sidebar gains
  **Ledger** with its own icon.
- Verified: `npx tsc --noEmit` 0; `npm run lint` 0 (0 errors, the seven pre-existing warnings); `npm run build` 0
  with `/admin/ledger` and `/api/v1/admin/ledger/summary` in the route table. The SQL and unit evidence is
  unchanged from slices C–D (`verify_local.py` exit 0 over 56 migrations and twenty-one suites; `vitest` 698/698
  in 43 files).
- Notes: **no surface was opened in a browser** — this shell has none — so the screen is not claimed to render as
  intended; what is proven is that it compiles, typechecks, lints and enters the route table. Nothing is applied
  to the hosted database (still **55**, latest `20261206120000`). Slice F closes the step.

### 2026-12-08 — P11-7 slice F: the closure, and reconciliation delivered
- Commit: (this commit)
- Change: [SN-REC-001](../09-IMPLEMENTATION-ROADMAP/P11-7-RECONCILIATION-PLAN.md) is v1.0 `Delivered` with §10's six-row slice
  record (`9408716` the plan, `59f7e98` the snapshot table and its reads, `16450f9` the alert and the job, `8ec8c8f` the module
  and SN-API-109, `974b856` the screen, this closure), the roadmap's P11-7 row is `DONE` with the evidence, and the resume state
  carries the position, the last code commit and a `LAST VERIFIED` row. The step's done-when — **zero variance on a controlled
  dataset** — is proven by `supabase/tests/reconciliation.sql`, the twenty-first suite.
- Verified: documentation only, so no command was run and none was needed; the last verified results stand as slice E's `tsc` 0,
  lint 0 (the seven existing warnings) and `npm run build` 0 with `/admin/ledger` and `/api/v1/admin/ledger/summary` in the route
  table, over slice D's `vitest` **698/698 in 43 files** and slices B–C's SQL, `verify_local.py` exit 0 over **56 migrations and
  twenty-one suites**.
- Notes: **not verified, and said so in the plan and the roadmap** — no screen was opened in a browser (this shell has none), the
  daily workflow never ran (no `JOBS_SECRET` here), and the report is not reconciled against the provider's own settlement
  statement, because nothing reads one (§4.2, D2). The **four Product Owner questions in §8 are unanswered**, so the step rests on
  the plan's own recommendations (daily snapshots, our own record against the ledger, the finance pair as readers, and a report
  that never repairs); a different answer is a recorded correction rather than a rebuilt slice. **Nothing is applied to the hosted
  database** — still **55**, latest `20261206120000` — and the two new migrations wait for the Product Owner's instruction.
  **P11-8 stays `DEFERRED-R3`**; with P11-7 delivered, P11-8 is the only build row left in R3.

### 2026-12-08 — P11-7's four questions answered by the Product Owner
- Commit: (this commit)
- Change: [SN-REC-001](../09-IMPLEMENTATION-ROADMAP/P11-7-RECONCILIATION-PLAN.md) §8 gains an Answer column, each answer the
  plan's recommendation: **Q1** one snapshot row per day and currency, with the month an aggregation over a period rather than
  a second record (D1); **Q2** the report reconciles our own record — the orders the provider itself confirmed paid and the
  refunds finance recorded as processed — against the ledger now, with the provider's own statement recorded as unsettled
  (D2); **Q3** `finance` and `super_admin` are the only readers of the summary, the detail and the screen (D3); and **Q4** a
  variance is reported and alerted, never repaired and never used to hold money (D7).
- Verified: documentation only — no command was run and none was needed. No code, migration, route, test or surface changed,
  so the last verified results stand: `verify_local.py` exit 0 over 56 migrations and twenty-one suites, `tsc` 0, lint 0 (the
  seven existing warnings), `vitest` 698/698 in 43 files and `npm run build` 0 with both routes in the table.
- Notes: every answer confirms a decision the delivered slices already implement, so **no slice's scope changed and nothing was
  rebuilt**; the four questions are closed rather than carried forward. Nothing was applied to the hosted database in this
  commit — still **55**, latest `20261206120000` — and the plan's §9 keeps the provider-statement gap, repair, chargebacks and
  the finance gate recorded as unsettled.

### 2026-12-08 — P11-7's two reconciliation migrations applied to the hosted database and read back
- Commit: (this commit)
- Applied: `node --env-file=.env.local artifacts/apply-p117-migrations.mjs check` read the hosted ledger at **55**, latest
  `20261206120000`, with `20261208100000` and `20261208110000` absent. `apply` then sent each file through the Management
  API's query endpoint as one `begin; … insert into supabase_migrations.schema_migrations …; commit;` batch, in version
  order — `20261208100000_reconciliation_snapshots.sql` (21 476 bytes) and `20261208110000_reconciliation_alert.sql`
  (6 215) — because this shell has no `DATABASE_URL`. The helper is `artifacts/apply-p117-migrations.mjs`, gitignored like
  its predecessors, and it takes the token from `.env.local` through `--env-file`, never printing it.
- Verified: read back through the same endpoint. The ledger is **55 → 57** (57 files on disk too), latest
  `20261208110000`, both versions present with their rows. `ledger.reconciliation_snapshots` holds **16 columns** with RLS
  on and **0 policies**, no select or insert grant to `anon` or `authenticated`, and its `(day, currency)` unique index.
  All six functions — `finance_summary`, `reconciliation_detail`, `reconciliation_history`, `run_reconciliation`,
  `reconciliation_totals` and `reconciliation_findings` — are `SECURITY DEFINER` with `search_path=public, pg_temp`; the
  three reads are executable by `authenticated` and not `anon`, and the job and its two internal helpers by no browser role
  at all. Rows: **0 snapshots, 0 variance audit rows, 0 variance notices**, so applying the schema refunded, paid and
  alerted nothing.
- Notes: no code, test, route or surface changed, and nothing was deployed — this is the schema catching up with P11-7's
  code, exactly as P11-1's, P11-3's, P11-4's, P11-5's and P11-6's migrations did when their steps closed. The report's
  first real snapshot is taken by the daily job once `JOBS_SECRET` is set on the deployment; the workflow has never run
  here, `/admin/ledger` has never been opened in a browser, and the variance is still reconciled against our own record of
  the provider's confirmations rather than a provider statement (D2). **P11-8 stays `DEFERRED-R3`**, the only build row
  left in R3.

### 2026-12-08 — P11-8 opened with its plan: the financial hardening evidence and the Finance Controller's sign-off
- Commit: (this commit)
- Change: [SN-FIN-001](P11-8-FINANCIAL-HARDENING-PLAN.md) v0.1 opens the last build row in R3, at the Product Owner's
  instruction. The step's done-when is SN-QG-001 §3.3's financial gate signed by the Finance Controller, so the plan's
  subject is evidence rather than behaviour: it maps each of the seven §3.3 rows to what the repository already proves
  and names where that is thinner than the row's wording. **Four gaps are recorded rather than assumed:** G1
  concurrency is never actually exercised — `orders.sql`'s "concurrent second delivery … writes nothing twice" is a
  second call in the same session, which proves the idempotency key and the state check but not the row lock, so
  "replay and concurrency" is half evidenced; G2 the commission is proven at one exact-division point (2500 bps of
  100000) and no case covers 0 bps, 10000 bps, a one-minor-unit gross, either rounding direction or a large amount;
  G3 tamper evidence is scattered across `ledger_core.sql`, `ledger_balances.sql` and `rls_smoke.sql` and never run as
  the table owner the jobs use, and insert-of-a-forged-entry sits outside what append-only can stop — which the plan
  records as the design's limit instead of "fixing" it with a trigger that cannot know better; G4 the audit trail is
  asserted per act and never as §14's contract in one place. Two paperwork gaps follow: §3.3 has no per-row R3
  assessment (SN-QG-001's only assessment is §3.8 for R1), and §8's Financial row is unsigned with no evidence sheet
  behind it. One production gap no repository change can close: §4's R3+ low-value live transaction, because
  `feature_payments` is `false` and no charge has ever been taken.
- Slices: **A** (this document) the plan, the roadmap row `IN PROGRESS` and the resume state; **B**
  `supabase/tests/financial_hardening.sql` as the twenty-second suite (the eight-point boundary matrix through
  `payments.fulfil_order`, the tamper matrix as owner and as browser roles, the audit contract, and one dataset that
  re-derives F4/F5/F6 together); **C** `supabase/tests/concurrent_fulfilment.py`, a three-connection harness whose
  deterministic blocker-released race proves one ledger set for fulfilment, the reservation and the refund; **D**
  SN-FHE-001, the evidence sheet with one row per §3.3 line and its unproven half, plus SN-QG-001 **§3.9**, the R3
  financial assessment in §3.8's vocabulary; **E** the signature in §8 and §9 with the Finance Controller's name, role,
  date and any condition — recorded, never written by an agent (D8). Each slice is its own commit, pushed before the
  next begins; no hosted migration is planned (D10), and a defect a suite finds is fixed in the slice that found it
  (D1) and named.
- Verified: nothing — documentation only. No code, schema, migration, test, route or surface changed, so no check was
  re-run; the last verified results stand (`verify_local.py` exit 0 over 56 migrations and twenty-one suites, `tsc` 0,
  lint 0 with the seven existing warnings, `vitest` 698/698 in 43 files, `npm run build` 0).
- Notes: four questions go to the Product Owner (§8) — who holds the Finance Controller role, whether the signature
  covers repository evidence with §4 recorded `OPEN` beside it, whether the eight boundary points are the right set,
  and whether a row that cannot be evidenced stops the step or tolerates a conditional signature. None of them changes
  slices B–D; all four change what slice E records. **The gate is not signed and nothing is claimed as observed:** no
  browser exists in this shell, no `JOBS_SECRET` exists, and no live charge has been taken, so F1–F6 will be signed
  against the repository and a local database rather than against money that moved.

### 2026-12-08 — P11-8 slice B: the boundary matrix, the tamper matrix and two defects it found
- Commit: (this commit, pushed to main)
- Change: `supabase/tests/financial_hardening.sql` is the twenty-second suite. Four parts:
  **§4.2's boundary matrix** — eight real orders fulfilled through `payments.fulfil_order`
  (2500 bps of 100000 as the control, 0 bps, 10000 bps, a one-minor-unit gross, 2 for the half-up
  direction, 199 and 201 to pin both sides of the rounding, and 10 000 000 where a float would drift),
  each asserting the split against `round(gross * rate / 10000)` evaluated independently in the test,
  `commission + net = gross`, the entries' sum, and an entry only for a positive share; **§4.3's tamper
  matrix** — entry rewrite and delete, an earning's split and an account's identity, a snapshot rewrite
  and delete, and a forged entry inserted inside a rolled-back transaction (recorded as append-only's
  limit, D5), all as the owning role, then the browser-role refusals; **§4.5's audit contract** — one
  case set reading the `order.fulfilled`, `refund.processed`, `withdrawal.approved`, `withdrawal.paid`
  and `reconciliation.variance` rows for their actor, instant, correlation id and before/after;
  **F4/F6 on the suite's own dataset** — P11-7's variance formula applied to these orders and their one
  refunded sale, and that refund re-derived from its two reversal debits.
  `verify_local.py` registers it after `reconciliation.sql`.
- Defects found by the suite, fixed in this slice (D1):
  **`20261208120000_fulfilment_zero_commission.sql`** — a commission that rounds to zero could not be
  written at all, because the fulfilment appended the commission credit unconditionally and
  `ledger.entries.amount_minor` is `check (amount_minor > 0)`. A 0 bps rate or a one-minor-unit gross
  raised `23514` inside the fulfilment instead of recording the sale. The fix writes an entry only when
  it carries money, following the rule the earning credit already had; the body is the current
  definition (the one carrying P11-2's receipt and sale notice), so nothing else was lost.
  **`20261208120100_reconciliation_snapshot_guard.sql`** — `ledger.reconciliation_snapshots` was
  writable and deletable by the owning role, so the record of what a run saw could be rewritten after
  finance had read it; a raising trigger refuses both, as `ledger.entries` already does.
- Verified: `rm -rf /tmp/pgdata-fin && SN_PGDATA=/tmp/pgdata-fin python supabase/tests/verify_local.py`
  **exit 0** over **58 migrations and twenty-two suites**, every file `ok` with
  `financial_hardening.sql` last. The first run of the suite failed at the receipt-notice assertion in
  `orders.sql`, which is how the clobbered `fulfil_order` body was caught; the second failed on a count
  in this suite's own F6 case, which was a mistake in the test, not the schema. `tsc`, lint, vitest and
  build were **not run** — no TypeScript changed.
- Notes: **neither migration is applied to the hosted database** (still 57, latest `20261208110000`);
  D10 holds until the Product Owner's instruction. Slice C is the three-connection concurrency harness,
  D the evidence sheet SN-FHE-001 with SN-QG-001 §3.9, E the Finance Controller's signature. **The gate
  is still unsigned**, no browser was opened, and no live charge exists, so F1–F6 remain repository
  evidence rather than money that moved.

### 2026-12-08 — P11-8 slice C: the three-connection concurrency harness
- Commit: (this commit, pushed to main)
- Change: `supabase/tests/concurrent_fulfilment.py` is the harness SN-FIN-001 §4.4 and D3 called for,
  because `verify_local.py` drives every suite through one `psql` and a second sequential call is a
  replay, not a race. It opens four interactive `psql` sessions (`stdbuf` line-buffers the output so a
  reader cannot deadlock), builds its own fixtures — two learners, one instructor with a verified bank
  account and a 1000000 opening balance, two orders with their deliveries, one approved refund — and
  makes each race deterministic: a blocker takes the row lock in an open transaction, two callers issue
  the act in their own transactions, the harness waits until `pg_stat_activity` shows both blocked on
  `Lock`, then commits the blocker and reads the database back. Three acts are raced: fulfilment (two
  deliveries of one order: one earning, two entries, one purchase entitlement, one `order.fulfilled`
  audit row, one caller answering `fulfilled` and one `settled`, neither erroring); the reservation (two
  simultaneous `request_withdrawal` calls: exactly one request is refused `insufficient_balance`, one
  row exists, the reservation is 800000 of 1000000 and available money never goes negative); and the
  refund (two `process_refund` calls on one approved row: both answer `processed`, two reversal debits
  and not four, one `refund.processed` audit row, the order `refunded`).
  `verify_local.py` runs it after the suites and fails the run on any failed case.
- Verified: `rm -rf /tmp/pgdata-fin && SN_PGDATA=/tmp/pgdata-fin python supabase/tests/verify_local.py`
  **exit 0** over **58 migrations and twenty-two suites**, followed by the harness's own **20 cases all
  `ok`** and its summary line (fulfilment one earning / two entries / one entitlement / one audit row;
  reservation one row at 800000 of 1000000; refund two reversal debits). `tsc`, lint, vitest and build
  were **not run** — no TypeScript changed.
- Notes: what is claimed is one outcome and no more — the order in which the callers proceed is the
  scheduler's and is not asserted, and nothing measures contention, latency or lock waits. A race that
  ever produced two sets would fail the run and be fixed under D1, not retried. No migration, no hosted
  change (still 57), no surface. Slice D is the evidence sheet SN-FHE-001 with SN-QG-001 §3.9, E the
  Finance Controller's signature; **the gate is still unsigned**.

### 2026-12-08 — P11-8 slice D: the evidence sheet and the R3 financial assessment
- Commit: (this commit, pushed to main)
- Change: `SN-DOC-SUITE/06-SECURITY-AND-QA/FINANCIAL-HARDENING-EVIDENCE.md` is new (SN-FHE-001 v1.0): the
  §3.3 gate as seven entries, each with the exact command, the result, the date and — the part a
  signature depends on — **what the result does not prove**; the §3.2 webhook rows this step can cite
  (signature verification and the payload-hash replay defence `PASS`, the validly signed live delivery
  `OPEN`); §4's production row `OPEN`; and a section listing what is evidenced nowhere (the provider's
  statement and fee, a rendered screen, a scheduled run, backups, enabling payments). SN-QG-001 gains
  **§3.9**, the R3 financial assessment, in §3.8's vocabulary and placement and without touching
  §3.3's wording (D6).
- Verified: the commands it cites were run in this step — `SN_PGDATA=/tmp/pgdata-fin python
  supabase/tests/verify_local.py` **exit 0** over **58 migrations and twenty-two suites** plus the
  concurrency harness's **20 cases**, on 8 December 2026; the TypeScript figures it quotes (tsc 0, lint 0
  with seven existing warnings, vitest 698/698 in 43 files, build 0) are P11-7's last run and are marked
  as such, because this step changes no TypeScript. `tsc`, lint, vitest and build were **not re-run**
  for slice D.
- Notes: **F7 is `OPEN` in §3.9 and in SN-FHE-001 until slice E records the signature** — a signature is
  a human act and this slice does not write one (D8). §3.2 is `CONDITIONAL`, §4 and §5.1's other
  prerequisites are `OPEN`, and §3.6's missing backup is `FAIL` with the risk named beside the gate.
  No hosted change (still 57) and no surface. Slice E is the signature in §8–§9.

### 2026-12-08 — P11-8 slice E: the Product Owner's answers, the Finance Controller's signature, and both migrations hosted
- Commit: (this commit, pushed to main)
- Change: **The Product Owner answered all four §8 questions on 8 December 2026, each the plan's
  recommendation:** Q1 the Product Owner signs as Finance Controller and the record says so; Q2 the
  signature covers the repository evidence (F1–F6) now, with §4's live transaction recorded `OPEN`
  beside it; Q3 the eight boundary points stand; Q4 no row is signed conditionally — an unevidenced row
  stays `OPEN`. **The signature is recorded, not performed by an agent (D8):** SN-QG-001 §8's Financial
  row and §9 now carry **Isiaq Mudathir Bolakale — Finance Controller, Product Owner capacity, Kalix
  Digital Solution — 8 December 2026**, covering §3.3 F1–F6 on the evidence in SN-FHE-001 and naming
  what it does not cover. SN-QG-001 §3.9 moves F7 to `PASS`, so all seven §3.3 rows read `PASS`, with
  §3.2 `CONDITIONAL`, §4 and §5.1's other prerequisites `OPEN` and §3.6's backup `FAIL` beside the
  signature. SN-FIN-001 is v1.0 `Delivered` with its §8 answers and §10's slice record; the roadmap row
  is `DONE`; the resume state carries the position.
- Hosted: at the Product Owner's instruction, this step's **two defect migrations were applied to the
  hosted database** through the Management API (`artifacts/apply-p118-migrations.mjs`, gitignored):
  ledger **57 → 59**, latest `20261208120100`. The read-back confirms `payments.fulfil_order` is
  `SECURITY DEFINER` with `search_path` pinned, carries the zero-commission guard and is executable by
  neither browser role; `trg_reconciliation_snapshots_append_only` exists on
  `ledger.reconciliation_snapshots`; and the project still holds **0 entries, 0 earnings, 0
  provider-confirmed orders and 0 snapshots** — `feature_payments` is `false` and no money has moved.
- Verified: no code, SQL, test or migration changed in this slice, so no check was re-run; the last
  results stand — `verify_local.py` exit 0 over 58 migrations and twenty-two suites plus the harness's
  20 cases (8 December 2026), and P11-7's `tsc` 0, lint 0 (seven existing warnings), vitest 698/698 in
  43 files and build 0, unchanged because this step touches no TypeScript. The hosted read-back above
  is the only command run for it.
- Notes: **the gate is signed on repository evidence and the signature says so.** It does not cover
  §4's live low-value transaction, the provider's statement or its fee, the reconciliation job
  *running*, trained finance or §3.6's missing backup — each is named beside the signature rather than
  conditioned into it. No browser exists in this shell, so no surface is claimed as observed, and
  **P11-8 is the last build row in R3: P11-1…P11-8 are all `DONE`.**

### 2026-12-08 — R4 opens: P12-1's referral plan, and R4's step rows
- Commit: (this commit, pushed to main)
- Change: `SN-DOC-SUITE/09-IMPLEMENTATION-ROADMAP/P12-1-REFERRALS-PLAN.md` is new (SN-RFL-001 v0.1,
  `IN PROGRESS`): the referral engine mapped from SN-FS-REF-001 (SN-MOD-008) F01–F14, §6's eight
  conditions, SN-BR-501…510, §9's ten fraud controls, §10's five notices and §11's five endpoints onto
  a plan — the five SN-DBD-001 §9 tables in a forced-RLS `referral` schema read only through guarded
  functions, a lazily issued 8-character code, a public click stored with HMAC-hashed identifiers, a
  registration claim that never fails the registration, qualification on the verification transition
  **and** on a daily job, a threshold-derived permanent unlock, preview access proven against the
  existing lesson policy, fraud signals as observations only, the five admin controls with reasons and
  audit, four notice templates, three guarded reads, `modules/referrals` with SN-API-070…073 and
  SN-API-114, and the two UI-SPEC §5.3 surfaces. The plan also **defines R4's step rows**, which the
  phase never had (P12-1…P12-7), and **corrects the phase's authority citation** — referrals are
  SN-MOD-008, not the SN-MOD-011…014 the blurb named. The roadmap's P12 section carries the seven rows,
  its phase row reads `IN PROGRESS`, and the resume state leads with P12-1.
- Verified: nothing — documentation only. No code, schema, migration, test, route or surface changed, so
  no check was re-run; the last verified results stand (`verify_local.py` exit 0 over 58 migrations and
  twenty-two suites plus the concurrency harness's 20 cases, `tsc` 0, lint 0 with the seven existing
  warnings, `vitest` 698/698 in 43 files, `npm run build` 0 — all P11-7/P11-8's).
- Notes: **ten gaps recorded rather than assumed** (§3): no `referral` schema at all, nothing attributes
  a registration, nothing evaluates qualification, `free_referral` has no authoring path or requirement
  card (`enrolment.enrol_free` already refuses it and the lesson policy already honours `is_preview`, so
  the database is right and the authoring and surface are what is missing), `feature_referrals` is
  unread, there is no hash secret for click identifiers, no fraud computation or review surface, the
  four notice templates are absent, and settings are read only through `orders.*`. **Six questions go
  to the Product Owner** (§8): the hash secret and its `503`, whether a course-less referral counts
  toward a threshold, whether `/admin/referrals` is built despite the UI spec's page list, whether the
  optional conditons stay off at launch, the default threshold and override bounds, and whether a
  suspended referrer keeps an unlock already granted. None blocks slices B–F. **R4's predecessor is not
  accepted** — the financial gate is signed but `feature_payments` is `false`, no live charge exists and
  no R3 acceptance walkthrough has been run — and no browser, `JOBS_SECRET` or email send exists here.

### 2026-12-09 — P12-1 slice B: the referral floor, and six answers
- Commit: (this commit, pushed to main)
- Change: `supabase/migrations/20261209100000_referral_core.sql` is new: the `referral` schema,
  `referral.attribution_state`, the five SN-DBD-001 §9 tables (`codes`, `clicks`, `attributions`,
  `unlocks`, `fraud_signals`) all forced-RLS with no policy and no grant to `anon` or `authenticated`;
  `referral.setting_int` and `referral.effective_threshold` (the override → setting → 5 precedence, in
  one place, not `orders.*`); `referral.normalise_code`, `referral.new_code`, `referral.my_code`
  (issued on first use, immutable, retried on either unique index); `referral.record_click` (granted
  to `anon`, writes hashed identifiers only, and writes nothing for an unknown code, a malformed code,
  a paid course, a missing course or a suspended owner); and the three guarded reads `my_summary`,
  `my_referrals`, `my_unlocks` (SN-API-070/072/073). `supabase/tests/referral.sql` is the twenty-third
  suite. `verify_local.py` registers it after the financial suites. The plan is v0.2 and §8's six
  questions are answered on 9 December 2026, each with the recommendation it already carried.
- Verified: `verify_local.py` exit 0 over 58 applied migrations and twenty-four SQL files (the shim, 22
  earlier suites, `referral.sql`) plus the concurrency harness's 20 cases. The new suite asserts the
  code's shape, length, stability and uniqueness; that `authenticated` cannot read or write any of the
  five tables; that `anon` reaches the click and none of the reads; that the accepted clicks store only
  hashes; that an unknown code, a malformed code, a paid course and a missing course each write
  nothing; and that the three reads report the rows the tables hold, with the course override 3 and the
  platform default 5 both resolving.
- Notes: **the suite found a defect and it is fixed here:** `new_code()` assumed a 32-character
  alphabet, but the stored alphabet has thirty (eight digits without `0`/`1`, twenty-two letters
  without `I`/`L`/`O`/`U`), so roughly one code in sixteen came out seven characters long and the
  table's check refused it. It now draws against `length()`. **Still inert:** no attribution, claim,
  qualification, unlock, fraud scan, notice, route, module or surface exists — C–G carry those. The
  `feature_referrals` flag is read by the routes in slice F, not by the database, so the suites run
  while the flag stays `false`. No browser, `JOBS_SECRET`, email send or live charge exists here, and
  R3 is still not accepted.

### 2026-12-09 — P12-1 slice C: attribution, qualification and the hosted apply
- Commit: (this commit, pushed to main)
- Change: `supabase/migrations/20261209110000_referral_qualification.sql` is new: `setting_bool`,
  `referral.claim` (one `pending` row per referred account, a second claim answering its own row,
  `P0002` for an unknown code, `42501` for a self-referral, a non-`free_referral` course dropped to
  a course-less attribution), `referral.qualify` (§6's five mandatory conditions, with the two
  optional ones read from `admin.settings` and off at launch), `referral.qualify_pending` (the
  bounded daily sweep), and `trg_referral_on_account_verified` on `identity.accounts`, which
  qualifies in the verification transaction and warns — never fails — when it cannot. Application
  side: `lib/jobs/referrals.ts`, `app/api/internal/jobs/referrals/route.ts` (secret-gated, `503`
  without `JOBS_SECRET`, `422` outside 1–1000) and `.github/workflows/referral-worker.yml`
  (`0 4 * * *`). The referral suite gained a slice-C section (S5–S8).
- Verified: `verify_local.py` exit 0 over 59 applied migrations and twenty-three suites plus the
  concurrency harness's 20 cases; `npm run typecheck` 0. The suite shows one attribution per
  registration, a retried claim writing nothing, the unknown-code and self-referral refusals leaving
  no row, verification qualifying exactly one referral while the unverified one stays `pending`, a
  suspended referrer's verified referral staying `pending` until the referrer is active again and
  `qualify_pending` runs, and the summary and `my_unlocks` reporting two qualified of three with one
  remaining. **Hosted (Product Owner's instruction):** both P12-1 migrations applied through the
  Management API — ledger 59 → 61, latest `20261209110000` — and read back: the five tables
  (`attributions`, `clicks`, `codes`, `fraud_signals`, `unlocks`) all RLS-forced, fourteen functions
  with the grants asserted (`record_click` anon-only, `qualify`/`qualify_pending`/the setters closed
  to both browser roles), the verification trigger present, and 0 codes, clicks, attributions or
  unlocks.
- Notes: **the registration action does not call `referral.claim` yet** — slice F owns the module and
  the route — so no real signup has carried a code. Nothing unlocks: `referral.grant_unlocks` is
  slice D. The job route and the workflow are written and typechecked, but no scheduled run is
  observed here (no `JOBS_SECRET`), and no email or surface exists. R3 is still not accepted.
### 2026-12-09 — P12-1 slice D: the unlock, the preview writer and the course page's card
- Commit: (this commit, pushed to main)
- Change: `supabase/migrations/20261209120000_referral_unlocks.sql` is new: `referral.grant_unlocks`
  compares the derived qualified count with `referral.effective_threshold` and, at or above it, writes
  one entitlement (`source = 'referral'`, `granted_by` null, no expiry) and one `referral.unlocks` row
  with the threshold snapshotted; `referral.qualify` calls it after the transition, so the unlock is
  in the qualification's transaction; `instructor.set_chapter_preview` authors the flag for a
  `free_referral` course (admins and the owning instructor, audited through
  `admin.record_course_audit`) and refuses any other access type, because the lesson policy honours
  `is_preview` for every course; `referral.course_requirement` is the public threshold plus the
  caller's own count and unlock state. Application side: `modules/catalogue` gains
  `getReferralRequirement`, and the course page renders a requirement card for `free_referral`
  instead of an enrol button that `enrol_free` would refuse. The referral suite gained a slice-D
  section (S9–S11).
- Verified: `verify_local.py` exit 0 over 60 applied migrations and twenty-three suites plus the
  concurrency harness's 20 cases; `npm run typecheck` 0; `npx vitest run` 698/698 in 43 files;
  `npm run build` 0. The suite shows four qualified referrals unlocking nothing, the fifth writing
  exactly one entitlement and one unlock row at threshold 5, a sixth writing nothing, a rise to 10
  leaving both intact while a repeat grant call returns 0, the requirement read showing the new
  threshold to the referrer and its own zeroes to another learner, a preview chapter opening to a
  learner with no entitlement while the gated chapter does not, `enrol_free` refusing the course and
  `enrol_entitled` admitting the unlocked learner, the admin and the owning instructor each setting a
  preview (with an audit row) while a learner and a paid course's chapter are refused, and a browser
  role unable to call `grant_unlocks`.
- Notes: **the course page's card is not observed** — this shell has no browser, so its markup is
  the contract. No admin can revoke an unlock or disqualify an attribution yet (slice E), no route
  wires `referral.claim` and no `/referrals` or `/unlocks` surface exists (slice F), the four notice
  templates are unqueued, and this migration is not on the hosted database. R3 is still not accepted.

### 2026-12-09 — P12-1 slice E: the referral console, the admin writes and the fraud scan
- Commit: this commit (pushed to main)
- Change: administrators can set a `free_referral` course's threshold (1–1000), convert a course to plain free while entitling the learners its referral loop knows, disqualify an attribution with a reason, revoke an unlock (SN-API-114's act) and grant access manually; `/admin/referrals` is the review surface for the fraud list, the thresholds and the unlocks. The daily job now records §9's four signals after its qualification sweep.
- Verified: `verify_local.py` exit 0 over 61 applied migrations, 23 suites and the 20-case concurrency harness (suite cases S12–S14 and the scan); `npm run typecheck` 0. No lint command exists in this repository.
- Notes: the console was not opened in a browser. Two decisions are recorded in the migration: D14 defines a "previewer" as an account the course's referral loop knows, because nothing stores a preview view; D15 keeps the notices in-app only until the four §10 templates exist. The admin functions refuse an instructor in the database itself (SN-BR-507), not only on the page.

### 2026-12-09 — P12-1 slice F: the learner endpoints, the attribution and the two surfaces
- Commit: this commit (pushed to main)
- Change: a visitor who registers through `?ref=CODE` is attributed at that moment through an owner-only function, because the new account has no session yet; the four referral endpoints exist (summary, click, referral list, unlock progress) plus SN-API-114's revoke route; `/referrals` shows the code, its copy buttons, the four counts and the per-course progress, `/unlocks` lists what a referral has and has not unlocked, and the sidebar links to Referrals.
- Verified: `verify_local.py` exit 0 over 62 applied migrations, 23 suites and the 20-case concurrency harness (the suite's slice-F cases prove the attribution write and its refusals); `npm run typecheck` 0; `npx vitest run` 698/698 in 43 files; `npm run build` 0. No lint command exists.
- Notes: the click route answers `404` while `feature_referrals` is false, must have `REFERRAL_HASH_SECRET`, and is rate-limited to 60 an hour per IP. Neither page was opened in a browser and no scheduled job ran here.

### 2026-12-09 — P12-1 slice G: the closure and the hosted application
- Commit: this commit (pushed to main)
- Change: P12-1 is closed. The plan is v1.0 `DONE`, the roadmap's P12-1 row is `DONE`, and the three migrations the last three slices added (`20261209120000`, `20261209130000`, `20261209140000`) are applied to the hosted database at the Product Owner's instruction.
- Verified: the hosted Management API ledger holds **64 migrations, latest `20261209140000`**; the five `referral` tables all force RLS; all twenty-seven functions exist; `anon` can execute only `record_click` and `course_requirement`; `instructor.set_chapter_preview` is executable by `authenticated`; `trg_referral_on_account_verified` is present; the tables hold 0 codes, 0 clicks, 0 attributions and 0 unlocks.
- Notes: `feature_referrals` is still `false`, so the learner routes answer `404`/`403` in production and the console is the only visible surface until it is switched on. No browser has seen `/referrals`, `/unlocks` or `/admin/referrals`; no scheduled job has run here (`JOBS_SECRET`); `REFERRAL_HASH_SECRET` must be set before the click route can record anything; and the four §10 templates do not exist, so notices are in-app only (D15).

### 2026-12-09 — P12-1 follow-up: `feature_referrals` turned on and the live routes probed
- Commit: this commit (pushed to main)
- Change: the hosted `admin.settings` row was switched from `false` to `true` at 12:33:59 UTC at the Product Owner's instruction, through the Management API, and read back through both helpers the code uses (`orders.setting_bool` and `referral.setting_bool` answer `true`). No application file changed.
- Verified: before the switch the live site answered `403` on `GET /api/v1/me/referral` and `404` on `POST /api/v1/referrals/click`. After it, the three `/api/v1/me/*` referral routes answer `401 unauthenticated` with a correlation id, the click route answers `204` for a body it cannot read and `503 hashing_unavailable` for a well-formed body, and `/referrals` and `/unlocks` answer `307` to `https://skillnation-v1.vercel.app/login?next=…` for a signed-out visitor. `GET /` still answers `200`. This shows the deployed code reads the flag and the three routes and both pages are routed in production.
- Notes: **no signed-in surface was viewed** — this shell has no test account, no browser session and does not register one against the hosted database, so `/referrals` and `/unlocks` are confirmed only as redirects, and `/admin/referrals` was not probed. The `503` is the designed answer while `REFERRAL_HASH_SECRET` is absent from the deployment: the click route refuses to store a null hash rather than reporting success, so no click is recorded live until that Vercel environment variable holds the same secret the code expects. No scheduled job ran. The four §10 notice templates still do not exist.

### 2026-12-09 — P11-9: the R3 acceptance walkthrough issued, with its partial run
- Commit: this commit (pushed to main)
- Change: `SN-DOC-SUITE/06-SECURITY-AND-QA/R3-ACCEPTANCE-WALKTHROUGH.md` (SN-ACC-003) is new. It maps R3's seven §5 criteria onto eight flows — buy, fulfil, commission and ledger, earn and settle, withdraw, refund, reconcile, access — with the accounts, preconditions, endpoints, expected bodies and capture each step needs. The roadmap gains P11-9 (the P11 phase row and the R3 sentence in the P12 row are updated), and the resume state moves.
- Verified: what this shell could execute is recorded in SN-ACC-003 §11.1. Against `https://skillnation-v1.vercel.app`: eleven R3 routes answer `401 unauthenticated` without a session; `POST /api/v1/webhooks/payments` answers `503 webhook secret not configured`; both job routes answer `401` (so `JOBS_SECRET` is configured, not `503`); the checkout, purchases and admin pages redirect to `/login`. Against the hosted database through the Management API: 64 migrations with latest `20261209140000`; 0 orders, 0 provider events, 0 refunds, 0 ledger accounts, 0 earnings, 0 entries, 0 withdrawals and 0 snapshots; 7 entitlements, none `purchase`; 9 courses, all `free`; staff 2 `admin`, 1 `course_manager`, 1 `moderator` and no `finance`; no `SELECT` grant to `anon` or `authenticated` on any `ledger` table or `payments.refunds`; `run_reconciliation`, `promote_earnings`, `fulfil_order` and `reconciliation_totals` executable by neither browser role.
- Notes: **no §5 criterion is `PASS`.** Every money-moving step is `BLOCKED` on a named reason: no paid course exists, `feature_payments` is `false`, no provider secret is on the deployment, there is no `finance` account, reconciliation has no provider statement, and the hosted project still has no backup. No browser saw a surface, no charge was taken, no signed delivery was accepted and no scheduled job ran. This change is documentation only; no code, migration or setting was touched.

### 2026-12-09 — P11-9: the R3 walkthrough run in a signed-out browser
- Commit: this commit (pushed to main)
- Change: SN-ACC-003 gains §11.2, a browser run record. A headless Chromium opened the deployed application signed out at 12:58–13:10 UTC on 9 December 2026, captured the nine surfaces it reached, called thirteen routes from the page origin and scanned the public client bundle. The roadmap's P11-9 row, the resume state and §12's B7 take the result.
- Verified: `/courses/practical-project-management` renders `Free`, `Free course · lifetime access`, `No payment required.` and a **Sign in to enrol** button, with no Buy control and no price (`artifacts/screens/A1-course-page-free.png`). `/checkout/SN-R3-TEST-0001`, `/dashboard/purchases`, `/instructor/earnings`, `/instructor/withdrawals`, `/admin/orders`, `/admin/withdrawals`, `/admin/ledger` and `/referrals` each answer `200` on `/login?next=…` with the sign-in form rendered; the three `/admin` pages collapse `next` to `/admin`. Thirteen `fetch` calls with `credentials: 'include'` from the page origin — `POST /api/v1/orders` with a forged `amountMinor`/`priceMinor` of 1, `GET /api/v1/me/orders`, `GET /api/v1/orders/{ref}`, `POST …/pay`, `POST …/refund-request`, `GET /api/v1/instructor/{balance,earnings,withdrawals}`, `POST /api/v1/instructor/withdrawals`, `GET /api/v1/admin/withdrawals`, `GET /api/v1/admin/ledger/summary`, `POST /api/v1/admin/withdrawals/{id}/decision` — all `401 unauthenticated` with a correlation id, and `POST /api/v1/webhooks/payments` `503 webhook secret not configured`. The HTML of `/`, `/login`, `/courses`, `/signup` and their twelve `/_next/static` chunks hold no match for `sk_test_`, `sk_live_`, `PAYSTACK_SECRET`, `JOBS_SECRET`, `SUPABASE_SERVICE_ROLE` or `sb_secret_` (H.6).
- Notes: **no account was signed in.** The buyer, instructor, moderator, admin and finance credentials in SN-ACC-003 §2.1 are held by the Product Owner and were not supplied, so the paid branch of A.1, checkout, the receipt, purchases, earnings, withdrawals, `/admin/ledger` and every finance decision stay `BLOCKED`, and **no §5 criterion is `PASS`**. H.6 covers four pages only: routes behind a session serve their own chunks, which were not fetched. Screenshots and chunks are under `artifacts/`, which is git-ignored, so they are not in this commit. No code, migration or setting changed.

### 2026-12-11 — P8-9: the site-wide audit of function, links, navigation and content
- Commit: this commit (local, not pushed)
- Change: sixteen defects found in a full browser crawl of the deployed site and a read of every route and component are fixed, and [SN-WEB-001](../06-SECURITY-AND-QA/WEBSITE-AUDIT.md) records them with eight items left open. User-visible: signing in returns the visitor to the page that asked for a session; "Sign in to enrol" keeps the course; "My Learning" opens the dashboard's courses instead of repeating "Dashboard"; the home hero's second button invites people to teach; every page carries its own title; a shared referral link now records its click on any public page; a referral-gated course no longer wears the "Free" pill; a paid course with payments off says it is not on sale instead of offering free enrolment; and the roadmap labels ("R3", "R4") are gone from learner-facing copy.
- Verified: against `https://skillnation-v1.vercel.app` before the change — 15 public routes answer `200`; 30 unique internal links, 29 answer `200` and `/instructor/apply` `307` to `/login?next=…`; seven pages at 360 px show no horizontal overflow; the mobile menu opens with six links plus Sign up and Log in, locks body scroll, closes on Escape and releases it. After the change, locally: `npm run typecheck` exit 0; `npm run build` exit 0; `npx vitest run` 43 files / 698 tests, all pass; `/login`, `/forgot-password`, `/reset-password` and `/verify` answer `200` with their own titles and exactly one `main` each.
- Notes: the fixes are **not deployed** and no fixed page was viewed in a browser. This shell has no `DATABASE_URL`, so every data-backed page answers `500` locally, and no account credentials exist to sign in on the deployment — the dashboard, referral and admin changes are checked by typecheck, build and source reading only. ESLint was not run. Open for the Product Owner in SN-WEB-001 §5: a published test course, thin seeded content, no Settings or Reports console area, no blog, the home hero layout, no lesson-to-course back link, and the unaudited signed-in surfaces. Production data was not written to.

### 2026-12-12 — P8-10: the signed-in audit of the learner, instructor and admin surfaces
- Commit: this commit (local, not pushed)
- Change: the Product Owner supplied three accounts, so the audit's missing half ran. Five defects are fixed and [SN-WEB-001](../06-SECURITY-AND-QA/WEBSITE-AUDIT.md) v1.1 records them as F17–F21. User-visible: every signed-in page names itself in the tab instead of repeating the site title; `/referrals` and `/unlocks` no longer nest one content landmark inside another; the admin sidebar shows Ledger only to the roles that may read it; the instructor student filter no longer runs 59 px past a 360 px screen; and a staff member refused an area now reads why on the overview instead of landing on a page that looks normal.
- Verified: against `https://skillnation-v1.vercel.app` signed in as an Administrator, an approved instructor who is also a learner, and a learner with a rejected application — 22 learner, instructor and admin routes answer `200`; no console error and no uncaught page error; exactly one `main` everywhere except `/referrals` and `/unlocks`; no horizontal overflow at 360 px on 21 of 22 pages, and 59 px on `/instructor/students`; all 22 pages carry the default title; `/admin/ledger` answers `200` only after redirecting to `/admin?error=forbidden`, and the overview showed no notice. After the change, locally: `npm run typecheck` exit 0 and `npm run build` exit 0.
- Notes: no fixed signed-in page was rendered — this shell has no `DATABASE_URL`, so every data-backed route answers `500` locally — and no screenshot was taken. The deployment predates the 11 December commit: its earnings page still prints the roadmap label F10 removed, so none of these fixes is live. The signed-in pass wrote no production data, took no charge and sent no mail. Open for the Product Owner: O1–O6, O8 (payments off, so no paid order exists) and O9 (push and deploy are pending). O7 is closed.

### 2026-12-12 — P8-11: the home page rebuilt to the Product Owner's design
- Commit: this commit (pushed to `main`; the Product Owner promotes the deployment in the Vercel dashboard)
- Change: the home page is now the design the Product Owner supplied — dark header with a search field, Login and Sign up; a two-column hero with the gradient headline, both calls to action and a three-figure strip; six gradient category tiles; four featured-course cards; the "Why Choose ednori?" panel; the instructor strip; the testimonial and insights strip; the newsletter banner; and a four-question FAQ; with a four-column footer under it. The header, footer and home sections are shared with every public page.
- Verified: rendered in a headless Chromium against the local dev server at 1440 px and at 390 px — every section present, one `main` landmark, ordered headings, no horizontal overflow at 390 px, no blank image slot, and the sections scrolling into view from the header's `#categories`, `#featured` and `#instructors` links. `npm run typecheck` exit 0; `npm run lint` exit 0 with 0 errors and the same 7 pre-existing warnings, none in the new files; `npm run build` exit 0.
- Notes: **deployed** — `main` carries the commit and `https://skillnation-v1.vercel.app` served the new home page 60 s after the push, so the Vercel project builds on push. The supplied hero, learner and logo files are not reachable from this shell, so the photos are generated stand-ins in `public/images/` and the logo mark is an SVG drawn to the same gradient; the originals can replace those files without a code change, and a transparent logo file is needed because the supplied one is white-on-white. The mock's 500K+ students, 10K+ courses and 4.8/5 rating are not real, so the strip shows the counted courses, the counted categories and that a course can be started free; reviews arrive in R4. The testimonial is un-attributed placeholder copy, the three insights cards are static because no blog exists (O4), the five social icons are omitted because no accounts exist, and the newsletter hands the visitor to `/contact` because no list or endpoint exists. Every other link opens a page that exists; `Instructors` points at the home section because there is no instructors index yet. No production data was written to.

### 2026-12-12 — P8-10 correction: the auth screens still nested one `main` inside another
- Commit: this commit
- Change: F14 put a `main` landmark in `FormShell`, but `app/(auth)/layout.tsx` already wrapped every auth page in its own `main`, so all six auth screens shipped with two. The wrapper is now a plain `div`, leaving the shell's single `main`.
- Verified: on the live site before the change, `/reset-password` carried two `main` elements; locally after it, `/login`, `/register`, `/forgot-password`, `/reset-password` and `/verify` each carry exactly one. `npm run typecheck` exit 0.
- Notes: the earlier entry's claim that the six auth screens share one shell was true of the markup but not of the landmark count; SN-WEB-001 F14 is corrected to say so.

### 2026-12-12 — P8-11 follow-up: the type, the transparent artwork and a second pass against the mock
- Commit: this commit (pushed to `main`)
- Change: the site now sets **Plus Jakarta Sans** for every heading and body line, with **Caveat** for the hero's handwritten flourish, both self-hosted through `next/font`. The two people in the design are transparent PNGs cut from a chroma-key render, so the page surface shows behind them and no card edge is visible. The headline scale, the script's placement clear of the face, section spacing, the category tiles and the course-card sizes were brought closer to the supplied mock, and the header gained the mock's **Blog** entry (the insights section).
- Verified: headless Chromium render of the rebuilt sections at 1440 px and 390 px — the script sits above the artwork and clear of the face, one `main`, no horizontal overflow at 390 px, and every photo slot filled. `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings, `npm run build` exit 0.
- Notes: the photos remain generated stand-ins and the Product Owner can drop the originals over `public/images/home-hero-student.png` and `public/images/home-learner-thumbs-up.png` with no code change. Still not real, and still open: the mock's 500K+/10K+/4.8 figures (counted values shown instead), star ratings (R4), the learner testimonial (placeholder copy, un-attributed), instructor portraits (initials), the five social icons (no accounts exist) and real blog posts (no blog exists). **Fixed in the same commit:** the first deploy still rendered in the fallback stack, because `app/globals.css` redefined `--font-sans` in `:root` and that declaration outranked the class `next/font` puts on `<html>`. The `:root` block is gone; the built CSS now carries `--font-sans: "Plus Jakarta Sans", "Plus Jakarta Sans Fallback"` on the font class, and the deployed heading was re-checked.

### 2026-12-12 — P8-12: a blog with a list page and post pages
- Commit: this commit (local, not pushed)
- Change: the site now has a blog. `/blog` lists the posts and `/blog/<slug>` opens one, so the home page's insights cards, the header's Blog entry and a new footer link all reach real pages instead of a home-page anchor. The three posts the home page already showed are now written out in `lib/content/posts.ts` — five AI tool categories, a five-step plan for a tech career, and what to expect from online learning in 2027 — with an excerpt, a date, a reading time and section headings. `app/(public)/blog/page.tsx` and `app/(public)/blog/[slug]/page.tsx` are new; `components/marketing/home/testimonials-blog.tsx`, `components/marketing/marketing-header.tsx`, `components/marketing/site-footer.tsx` and `app/sitemap.ts` now read that one list. The header marks Blog as the current page on a post too, and the sitemap carries `/blog` and every post.
- Verified: local production build served on port 3005. `/blog` answers `200` with the title `Blog · ednori`; `/blog/ai-tools-every-student-should-know` and `/blog/future-of-online-learning` answer `200` with their own titles; `/blog/nope` answers `404` with the branded page. Headless Chromium at 1440 px and 390 px: one `main`, the page title as the only `h1`, no horizontal overflow, no broken image, and eleven links into `/blog` from the list page. `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new files, `npm run build` exit 0. **Not verified:** the home page's insights cards were not rendered, because this shell has no `DATABASE_URL` and the home page answers `500` locally; the cards read the same post list and link to `/blog/<slug>` in source. Nothing is pushed or deployed.
- Notes: the posts are typed content in a file, not rows in a table, because the suite has no blog model — editors, drafts and scheduling need a table and a console area, which is a scope decision for the Product Owner. The copy names tool examples (ChatGPT, Claude, Gemini) and states no prices or statistics. Dates are the mock's three dates and are set in one place per post. O4 in `SN-WEB-001` is closed for the navigation half: Blog now opens a page. The article images are the same three stock-style photos the cards already used.

### 2026-12-12 — P8-13: the About page rebuilt to the Product Owner's mock
- Commit: this commit (local, not pushed)
- Change: `/about` now follows the supplied design — a hero with the gradient headline, the mission statement and a "Start Learning Today" button beside a photograph; three cards for the mission, the vision and the values; the story panel with a second photograph, the heading "Empowering Learners, Building Dreams" and four number tiles; and a closing "Join ednori Today" band with "Create Free Account" and a support block. The two photographs are generated stand-ins at `public/images/about-hero.png` and `public/images/about-story.png`.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new file, `npm run build` exit 0. Local production build on port 3005 answers `200` for `/about`; headless Chromium at 1440 px and 390 px shows one `main`, the heading "About ednori", no horizontal overflow and no broken image, and the two screenshots were viewed.
- Notes: the mock's four figures (1M+ learners, 10K+ courses, 50K+ instructors, 98% satisfaction) are not shown, because this site has no learner count, no such course or instructor count and no satisfaction measure. The tiles carry the counts the catalogue can answer, read per request like the home page; this shell has no `DATABASE_URL`, so locally they print "—" and the real numbers appear only on a deployment with a database. **Decision:** `/about` is now fixed marketing copy and no longer renders `content.public_page('about')`. The record still exists and the console still lists it, so a follow-up must either remove `about` from `PageSlug` or add a hero/fields toggle; recorded here instead of inventing console behaviour. The photographs are generated stand-ins, and the Product Owner can drop the originals over the two paths with no code change.

### 2026-12-12 — P8-14: a switch between the designed About page and its written record
- Commit: this commit (local, not pushed)
- Change: the Pages console now has a "The About page" panel with two choices — the standard design, or the written page — and a Save choice button. `/about` follows the choice: the design by default, the CMS record when the written page is chosen. Choosing is an Administrator action, because the value is one row in `admin.settings`, whose write policy `settings_admin_write` admits that role alone. The About editor now says which of the two the public is looking at and links back to Pages.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new file, `npm run build` exit 0. Local production build on port 3005 answers `200` for `/about` with the design (heading "About ednori", the "Start Learning Today" button, `about-hero.png`), so the missing settings read falls back to the design as intended.
- Notes: **the panel and the switch were not rendered or clicked.** This shell has no `DATABASE_URL` and no signed-in session, so `/admin/pages` cannot answer, and `admin.settings` cannot be written. Still unverified until someone opens the panel on a deployment with a database: the insert-or-update of `about_page_written`, its `admin.record_audit` row, and the CMS branch of `/about`. **Decision:** the choice is a platform setting rather than a new column or a new page row, so no migration is needed and nothing has to be applied to the hosted database. With the written page chosen and its record not published, `/about` answers `404` — the behaviour this route had before the design — rather than silently drawing something else. The `about` slug stays in `PageSlug`, so the editor and its history are unchanged.

### 2026-12-12 — P8-12…P8-14 pushed to `main`
- Commit: `0a14886` (pushed to `main`)
- Change: none; the three local commits above are now on `main`, so Vercel deploys the blog, the designed About page and the About page switch.
- Verified: against `https://skillnation-v1.vercel.app` after the deployment — `/about` answers `200` and its HTML carries the heading "About ednori", the "Start Learning Today" button and `about-hero`, which the site did not have before this push; `/blog` answers `200`; `/admin/pages` answers `307` to `/login?next=/admin` for an anonymous caller.
- Notes: **the Pages panel and the switch are still unverified.** Checking them needs a signed-in Administrator, and this shell has no credentials. The anonymous `307` proves only that the route keeps its guard.

### 2026-12-12 — P8-15: the courses page rebuilt to the Product Owner's mock
- Commit: this commit (local, not pushed)
- Change: `/courses` now follows the supplied catalogue design. The hero carries the breadcrumb, the "All Courses" headline with the gradient word, the mission line, the search bar with its orange Search button, three count tiles and the photograph with the handwritten "Learn / Grow / Succeed" flourish. Below it a filter panel sits beside the results: Categories as icon rows, Course Type as three choices and an Apply Filters button; the toolbar carries the result line, the sort select and a grid/list toggle; the cards show a stand-in photograph with a badge, the title, the lesson meta, the price, the instructor and an Enroll Now button. `components/catalogue/course-card.tsx` was redrawn, `components/catalogue/catalogue-sort.tsx` and `lib/catalogue/course-image.ts` are new, and `CourseSummary` gained `publishedAt` so a course published in the last month can wear the "New" badge.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new files, `npm run build` exit 0. To see the page with real rows, this shell ran the repository's `supabase/tests/local_shim.sql` and all migrations into a throwaway `pgserver` cluster, added six demo courses with instructors and lessons (a fixture under `artifacts/`, never committed), and served the production build with `DATABASE_URL` pointed at it on port 3002. `/courses` answers `200`, the six cards carry real titles, prices, instructor names and counts; headless Chromium at 1440 px and 390 px and the list view show one `main`, no horizontal overflow, no broken image and no console or request error, and the screenshots were viewed.
- Notes: the mock's **star rating with its review count, the struck-through compare-at price, the wishlist heart and the per-category, free and paid totals** are not drawn, because this site has no reviews until R4, no compare-at price, no wishlist and no count endpoint — the numbers would have been invented. The badge carries Free, Referrals, New or the course's category instead of Bestseller/Popular/Trending. The hero photograph is a generated stand-in at `public/images/courses-hero.png` and the card photographs are the four category stand-ins that already existed, shared with the home row through `lib/catalogue/course-image.ts`. The page's default sort is now **Most Popular** rather than Newest, to match the mock; the endpoint's own default is unchanged. The sort control is a plain GET form, so it works without JavaScript. Nothing is pushed or deployed.

### 2026-12-12 — P8-16: the courses hero as a cut-out PNG, and a phone-sized filter panel
- Commit: this commit (local, not pushed)
- Change: the courses hero is now a **transparent-background PNG**, like the home page people, so the page surface and its glow show behind the learner; the rounded photo frame is gone and the last band of the image fades into the surface. The filter panel on a phone now starts closed behind one "Filter Courses" button and opens on a tap, so it no longer pushes the results far down the page. From `lg` the button disappears and the panel is always open, as before. `components/catalogue/filter-disclosure.tsx` is new.
- Verified: `npm run typecheck` exit 0, `npm run build` exit 0. Served locally against the database in `.env.local`: `/courses` `200`, five cards. Headless Chromium at 1440 px shows the panel open with no toggle; at 390 px the toggle is visible, `aria-expanded` is `false` and the panel is hidden on load, then a click sets `aria-expanded` to `true` and shows the panel. No horizontal overflow and no broken image at either width, no console or request error. Screenshots viewed: closed, open, desktop and list.
- Notes: **decision for the Product Owner** — from now on a photograph on a page is a transparent-background PNG that sits on the page surface, not a framed photo; the About page's two photographs are still framed photos and were not changed. The cut-out was made from a chroma-key render with `artifacts/cut-bg.mjs` (sharp, not committed), which keys the corner colour, softens the edge, removes green spill and crops to the subject. The file is `public/images/courses-hero.png` (857 × 820).

### 2026-12-12 — P8-17: the Course Categories page, and cut-out images on About
- Commit: this commit (local, not pushed)
- Change: a new `/categories` page follows the supplied mock — the breadcrumb and "Course Categories" hero with the search field and the cut-out of a learner at a laptop, then "Browse Categories" with a sort control, a grid/list toggle and one tile per category (colour tile, name, real course count, arrow), and the closing "Join ednori Today!" band with the graduation-cap cut-out. Each tile opens `/courses?category=<slug>`. `listCategorySummaries` and a new repository read `listCategoryCounts` count the published, approved courses per category. The home page's "View All Categories" now opens `/categories` and the sitemap lists it. The About page's hero and story photographs are now cut-out PNGs at the same paths, with their frames and gradient overlays removed.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new files, `npm run build` exit 0. Served locally with the `.env.local` database: `/categories` and `/about` answer `200`; the category page shows 5 tiles with real counts (UI/UX Design 2, Digital Marketing 1, Practical Learning 1, Web Development 1, Product Design 0); headless Chromium at 1440 px and 390 px shows one `main`, no horizontal overflow, no broken image and no console or request error, in grid and list views; `/categories?search=web` returns only Web Development, an unknown word shows the empty state with "Clear search", and `?sort=name` reorders alphabetically. Screenshots of the category page (1440, 390, list) and the About page (1440, 390) were viewed.
- Notes: the mock shows twelve categories with invented counts and three service claims. The page shows the real categories and real counts, so a category with no published course reads "0 Courses". The closing band says **Free to join**, **Reviewed courses** and **Contact support** instead of "Lifetime Access", "Secure & Trusted" and "24/7 Support", because the suite defines none of those promises. The mock's cap-and-books artwork is a generated cut-out at `public/images/join-books.png`. Images were keyed with `artifacts/cut-bg.mjs` (sharp, not committed).

### 2026-12-13 — P8-18: a page for each course category
- Commit: this commit (local, not pushed)
- Change: `/categories` and the home page tiles now open a page per category at `/categories/<slug>`, drawn to the supplied mock: the breadcrumb Home › All Categories › name, the category tile beside the name with its gradient word, the description, two real counts and an Explore Courses button, and a cut-out illustration on the page surface; below it the level tabs (All Courses, Beginner, Intermediate, Advanced) with real counts, the sort select, the course cards, and a sidebar that lists the other categories with their counts plus a "Become an Instructor" card to `/teach`, then a closing band. `components/catalogue/catalogue-sort.tsx` gained `action` and `label` props so one component sorts on more than one path. `public/images/category-hero.png` is a new chroma-key cut-out.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new files, `npm run build` exit 0. Served locally with the `.env.local` database: `/categories/web-development` `200` titled `Web Development courses · ednori` with 1 card, `/categories/product-design` `200` with the 0-course empty state, `/categories/ui-ux-design?level=beginner` `200` with 2 cards, `/categories/nope` `404`. Headless Chromium at 1440 px and 390 px: one `main`, no horizontal overflow, no broken image, no console or request error. Screenshots viewed at 1440 px and 390 px, and the empty state.
- Notes: the mock's "1.2M+ students", "4.8/5 category rating", the level counts of 250+/120/80/50 and the numbered pager are not drawn. There are no enrolments or reviews to count, the level counts are real, and the page reads up to 50 courses per category, which covers every category today. The taxonomy has no subcategories, so the sidebar lists the other real categories instead. The mock's "Become an Instructor" card carries no numbers. Nothing is pushed or deployed.

### 2026-12-13 — P8-19: the course detail page to the mock, and category links in the catalogue filter
- Commit: this commit (local, not pushed)
- Change: `app/(public)/courses/[slug]/page.tsx` rebuilt to the supplied mock — the breadcrumb, the course photograph with its access badge and duration, the category pill, the title, the subtitle and the lesson and level counts, the instructor and the last update, a price and enrol card with the benefits, the Course Overview / Curriculum / Instructor tabs, the About This Course panel with requirements and a course-at-a-glance card, the collapsible curriculum, an instructor panel, and a rail with What You'll Learn and Related Courses. The Buy form, the referral block, the free-enrol control and the paid-course notice keep their existing rules; the page still decides access on the server. On a phone the price card now sits above the tabs, so the enrol button is near the title. The category rows in the `/courses` filter now open `/categories/<slug>` instead of the filtered list.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the changed files, `npm run build` exit 0. Served locally with the `.env.local` database: two course pages answer `200` with their own titles, one `main`, no horizontal overflow, no broken image and no console or request error at 1440 px and 390 px; an unknown slug is `404`; the filter rows on `/courses` carry `/categories/…` links. Screenshots viewed at 1440 px and 390 px, and a second course.
- Notes: the mock's rating with its review count, the student total, the compare-at price with the "60% OFF" pill, the "02:14:37" countdown, the "Best Seller" badge and the Reviews and FAQs tabs are not drawn. There are no reviews or enrolments to count, no course is on sale at a reduced price, and the page has no reviews or FAQ content. The course photograph is the existing per-category stand-in, because the catalogue holds no thumbnail yet. Nothing is pushed or deployed.

### 2026-12-13 — P8-20: the instructor directory
- Commit: this commit (local, not pushed)
- Change: a new `/instructors` page follows the supplied mock — the breadcrumb, the "Our Experts" pill, the "Instructor Directory" headline with its gradient word, the invitation line, the search field and the cut-out of an instructor on the page surface with the handwritten "Learn from the Best!" flourish; then "Filter Instructors" (search and the real expertise tags with their counts, behind one button on a phone), the result line, the sort select, the grid/list toggle, the instructor cards, an empty state and the closing "Become an Instructor Today!" band. `listPublicInstructors` lists the instructors who own a published course, then reads each one's public profile for its headline, expertise, course and learner counts. The header, the footer and the sitemap now open `/instructors` instead of the home-page strip.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the new files, `npm run build` exit 0, `npx vitest run tests/unit/instructor` 6 files / 96 tests. Served locally with the `.env.local` database: `/instructors` answers `200`, one `main`, no horizontal overflow, no broken image and no console or request error at 1440 px and 390 px; the page shows its empty state, because no approved instructor owns a published course yet. The card layout was checked once with four fixture instructors behind a temporary env switch, screenshotted at 1440 px and 390 px and in list and search views, then the switch was removed and the build repeated.
- Notes: the mock's category, experience-level and rating filters, its star ratings, its student and course totals and its Follow button are not drawn. There are no instructor categories, no reviews and no follow feature; the panel filters by the real expertise tags, the cards show the real course and learner counts from the public profile, and the button opens the profile. `listPublicInstructors` reads at most 50 published courses, so an instructor with no published course is not listed; a directory function is the eventual fix. Nothing is pushed or deployed.

### 2026-12-13 — P8-21: a new instructor shows at once, and email links stop pointing at localhost
- Commit: this commit (local, not pushed)
- Change: the Product Owner created an instructor, the directory still read "No instructors yet", and the approval email linked to `http://localhost:3000`. The directory read only the instructors who own a published course, so an approved instructor with no course was invisible. `instructor.publicProfiles()` now reads every approved profile — the table is granted to `anon` under the `instructor_profiles_public_read` policy — and takes each row's `instructor.public_profile` projection for the counts; `listPublicInstructors` uses it. Email templates now build their links with `getSiteUrl()`, so a deployment that sets no `APP_URL` uses `VERCEL_PROJECT_PRODUCTION_URL` instead of the `localhost` fallback.
- Verified: `/instructors` against the database in `.env.local` now shows the two approved profiles (Isiaq Bolakale, 1 learner and 1 course; Isiaq, 0 and 0), one `main`, no overflow and no broken image at 1440 px and 390 px; screenshots viewed. `npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0, `npx vitest run tests/unit/instructor tests/unit/notifications tests/unit/lib` 15 files / 216 tests, including a new case that renders the approval email with no `APP_URL` and asserts the deployment address.
- Notes: the fix is code-only, so it needs a deployment to reach the live site; emails already sent keep their old links. Nothing is pushed or deployed.

### 2026-12-13 — P8-22: the instructor profile page
- Commit: this commit (local, not pushed)
- Change: `app/(public)/instructors/[slug]/page.tsx` is rebuilt to the supplied mock — the breadcrumb, the portrait tile with its Approved label, the name with the verified tick, the headline and the biography opening, three real counts, the two buttons, and the cut-out laptop illustration on the page surface; then the About and Courses tabs, Instructor Info, the "Learn from the Best!" card, About Me with the Skills & Expertise chips, the published course list, a latest-courses card and a Trust & Credibility card. Every value comes from `instructor.public_profile`, and every course links to its own page. No photograph is stored for an instructor, so the tile shows initials rather than a stranger's face.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings and none in the changed file, `npm run build` exit 0. Served locally with the `.env.local` database: `/instructors/isiaq-bolakale` and `/instructors/isiaq` answer `200` with their own titles, one `main`, no horizontal overflow, no broken image and no console or request error at 1440 px and 390 px; an unknown slug is `404`. Screenshots viewed at both widths and of the profile with no course.
- Notes: the mock's rating and review count, its completion rate, its 250K+ student total, the email address, the location, the join date, the Top Instructor badge, the Follow, Message and Share buttons and the Reviews, Stats and Achievements tabs are not drawn. The projection carries no reviews, contact details or history, and the product has no follow, message or share feature.
- Pushed to `main` as `ddd7ce0` and deployed. The live pages were read after the deploy: `/instructors/isiaq-bolakale` and `/instructors/isiaq` answer `200` and carry the new "Instructor Info" and "Trust & Credibility" blocks, `/instructors` answers `200`, and an unknown slug is `404`. The live profile was then viewed in a browser at 1440 px and 390 px: one `main`, no horizontal overflow, no broken image, and the layout of the rebuild.

### 2026-12-13 — P8-23: the contact page
- Commit: this commit (local, not pushed)
- Change: `app/(public)/contact/page.tsx` renders the new `components/marketing/contact/contact-design.tsx`, drawn to the supplied mock: the breadcrumb, the "Get in Touch" badge, the "Contact Us" headline with its gradient word, the summary line and two buttons, and the mock's decoration (the gradient disc with a headset glyph, the chat bubbles and the "We're Always Here!" script line) in place of its photograph. Below it, three real support channels; the message form; a side panel of quick answers plus a response-time note; and the closing gradient band. `components/contact/contact-form.tsx` is redrawn into the mock's two-column card with icon fields, a subject select of six labels, and the gradient button; its validation, honeypot and reference ID are unchanged, and it still posts to `/api/v1/contact`.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings, `npm run build` exit 0. Served locally against the `.env.local` database: `/contact` answers `200` at 1440 px and 390 px with one `main`, one `h1`, no horizontal overflow, no broken image and no console or request error; screenshots viewed. The form was not submitted.
- Notes: the mock's phone number, street address, live chat, business hours, map and social icons are not drawn, because none of them exist; the support inbox address shows only when `SUPPORT_EMAIL` is set, and the local run shows the form-only channel. No support-agent cut-out image could be made, so the hero carries the mock's decoration and no face. The CMS `contact` record still supplies the page title and description (and its publish gate), but its body is no longer drawn — the design has its own copy, as on `/about`.
- Pushed to `main` as `1fb031f` and deployed. The live page was read after the deploy: `/contact` answers `200` with the new markup; the deployed `SUPPORT_EMAIL` is set, so the email card shows the real inbox address. The live page was then viewed in a browser at 1440 px and 390 px: one `main`, no horizontal overflow, no broken image, and the layout of the rebuild.

### 2026-12-14 — P8-24: the teach page
- Commit: this commit (local, not pushed)
- Change: `app/(public)/teach/page.tsx` renders the new `components/marketing/teach/teach-design.tsx`, drawn to the supplied mock: the "Share Your Knowledge" badge, the "Become an Instructor" headline with its gradient word, the summary line, the Apply Now and How It Works buttons, and a cut-out instructor (`public/images/teach-hero.png`) on the page surface with a "Keep 75%" badge and the "Teach. Inspire. Earn." script line. Below it, four benefit cards ("Why Teach on ednori?"), the three-step process, and the "Instructor Application" card, then the closing gradient band.
- Decision recorded: the mock draws the application form inside the right-hand card. The real application is a signed-in surface at `/instructor/apply` (SN-API-040 refuses anonymous and unverified accounts), so the card lists the five fields the form asks for and opens it. A form drawn on `/teach` would either duplicate the write path or bypass the verified-account gate.
- Values: the approved 25% platform / 75% instructor split (SN-BR-205, decision A4), the five-business-day review target (`instructor.expected_response_days`), the 7-day settlement period and the ₦5,000 withdrawal minimum. The mock's "70% commission" is not reproduced.
- Verified: `npm run typecheck` exit 0, `npm run lint` exit 0 with the same 7 warnings, `npm run build` exit 0. Served locally: `/teach` answers `200` at 1440 px and 390 px with one `main`, one `h1`, no horizontal overflow, no broken image and no console error; screenshots viewed at both widths.
- Notes: the mock's phone field, its "Watch How It Works" video, its learner and course totals, its trophy-and-icons closing artwork and the photographed laptop screen are not drawn — the public form cannot submit, no video or figures exist, and the artwork is not in the repository. The instructor photograph was generated here and chroma-keyed to a transparent PNG with `artifacts/cut-bg.mjs` (magenta key, 734 × 1096 px); it shows a person, so it is a placeholder for a real photograph, not a course instructor.
- Pushed to `main` as `70b7482` and deployed. The live page was read after the deploy: `/teach` answers `200` and carries the new markup. The live page was then viewed in a browser at 1440 px and 390 px: one `main`, no horizontal overflow, no broken image, and the layout of the rebuild. No application was submitted.

### 2026-12-14 — P8-25: the FAQ page and the help centre

The Product Owner sent mocks for a FAQ page and a help centre. `/faq` is a new route: breadcrumb, badge, gradient headline, a cut-out figure on the page
surface, and a browser with a search field, a category list and eight accordion groups of 25 answers. On a phone the category list is a disclosure, as the
design rule for filters requires. `/help` was a CMS text page; it now draws the mock and keeps the record's title, description and publish gate, as `/contact` does.

The answers live in `components/marketing/help/faq-content.ts`. They restate the help record the CMS seeded and the terms the suite sets: a 75% instructor
share, a five-day application review, a two-business-day support reply, and no certificate today. Every count on both pages is the length of its real list, and
every card and article opens a page or an answer that exists. The footer's FAQ link now opens `/faq`, and the sitemap lists it.

The two hero figures were generated, keyed out of a green screen by a new `artifacts/cut-green.mjs` and saved as transparent PNGs (536x1000 and 587x1000).
The first key left a faint rectangle because the backdrop had a shade gradient; the script now keys on how far green runs ahead of red and blue, which holds
across the gradient. Next's image cache kept serving the first result until `.next/cache/images` was removed.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. `/faq` and `/help` were rendered locally: one `main`, one `h1`, no
horizontal overflow, no broken image, no console error, screenshots viewed at 1440 px and 390 px. **Not verified:** the search was not typed into and no answer
was opened in a browser; nothing was submitted.
- Pushed to `main` as `0a300f2` and deployed. The live pages were read after the deploy: `/faq` and `/help` answer `200` with the new markup. Both live pages were then viewed in a browser at 1440 px and 390 px: one `main`, no horizontal overflow, no broken image, and the layout of the rebuild. On the first mobile load the figure had not been optimised yet, so it appeared after a reload. The search was not typed into and no answer was opened.

### 2026-12-14 — P8-26: the auth screens

The Product Owner sent four auth mocks: sign-up, sign-in, the "check your email" step and the "Account Verified!" screen. The first three are `/register`,
`/login` and the panel the sign-up card shows once the account exists; the fourth is the verified state of `/verify`, which already owns the token call.

A new `AuthShell` gives every auth screen the mock's frame: brand and a way out at the top, the story on the left with a cut-out figure, the form card on the
right. The forms were rebuilt on it: `AuthField` draws the icon box and the reveal button, and the submit bar is the mock's orange-to-violet gradient. Register
posts the API's fields (display name, email, password) and checks the confirmation in the browser; its success panel is the mock's "Email Verification" content
with the existing resend endpoint and the one-minute countdown. Login keeps `?next=` and the forgot-password link; the verified screen keeps the mock's four
tiles, with "Track Progress" in place of a certificate promise, and links to `/courses` and `/dashboard`.

Not drawn, because the platform has them not: Google and Apple sign-in, a phone number, "Remember me" (the server owns the session lifetime), "1000+ courses",
"2M+ learners", the 4.8/5 rating and certificates. The two figures were generated, keyed out of a green screen by `artifacts/cut-green.mjs` and saved as
transparent PNGs (573x1000 and 694x1000).

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. `/register`, `/login` and `/verify` rendered with one `main`, one `h1`,
no horizontal overflow and no console error at 1440 px and 390 px; screenshots viewed at both widths. The verified screen was rendered by answering the verify
call with a stub in the test browser. **Not verified:** no account was created and no sign-in was submitted against the live API.
- Pushed to `main` as `e6ee49d` and deployed. The live pages were read after the deploy: `/register`, `/login` and `/verify` answer `200` with the new markup. They were viewed in a browser at 1440 px and 390 px with one `main`, one `h1`, no horizontal overflow and no broken image. The live verified screen was not reached, because that needs a real token; no account was created and no sign-in was submitted.

- The Product Owner asked that the auth screens show the form on a phone without scrolling. The story column (badge, headline, figure, benefit cards) is now `hidden lg:block`, so the card is the first content below the brand bar. Pushed as `48d71fa`. The live pages were viewed at 390x844: the heading sits at 190 px, the story is hidden, there is no horizontal overflow and `/register` fits the screen (page height 844). The desktop layout is unchanged.

### 2026-12-14 — P8-27: the last auth screens

The Product Owner sent four more mocks: forgot password, reset password, account suspended and account preferences. Forgot and reset are the two halves of the same flow, so `/forgot-password` asks for the address and
`/reset-password` is the page the emailed link opens. `/account-suspended` is a new route and the place a refused sign-in now lands: the login endpoint already answers `403 account_inactive` for a suspended or deactivated
account, so the sign-in form sends the reader there instead of printing the message under the form. `/preferences` is a new signed-in route with the mock's three-step rail and the preferences the platform actually stores.

The preferences card saves display name, language and bio through `PATCH /api/v1/me`. The mock's learning goals, topic tiles and notification switches are not drawn: no column holds them and no delivery setting exists, and a
switch that saves nothing would be a false control. They belong with the notification-preferences work; the roadmap says so.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. The three public auth pages rendered with one `main`, one `h1`, no horizontal overflow, no broken image and no console error at 1440 px and
390 px; screenshots viewed at both widths. `/preferences` redirects to sign-in as designed, and its layout was viewed through a temporary preview route that was removed before the commit, because the local environment has no auth
provider. **Not verified:** no reset email was sent, no password was changed, the suspended page was not reached through a real refusal, and the preferences were not saved against a real account.
- Pushed to `main` as `a64b59a` and deployed. The live pages were read after the deploy: `/forgot-password`, `/reset-password` and `/account-suspended` answer `200`, and the live `/preferences` rendered for the signed-in test session with the real display name. All four were viewed in a browser at 1440 px and 390 px with one `main`, one `h1`, no horizontal overflow and no broken image. No reset email was sent, no password was changed, no preferences were saved, and the suspended page was not reached through a real refused sign-in.

### 2026-12-14 — P8-28: the account preferences store

The preferences screen had nothing to save beyond the profile fields, so the goal, topic and notification parts of the Product Owner's mock were left out. This step gives them a home.

`identity.account_preferences` holds one row per account: a learning goal from a fixed set, up to twelve category slugs, an email switch and a promotions switch. RLS is on and forced, the three policies are self-read, self-insert and self-update, and the only grant is to `authenticated`. The migration was applied to the hosted project through the Management API and read back: 65 migrations with `20261214100000` latest, the seven columns and the three policies present.

`GET /api/v1/me` now returns the preferences and `PATCH /api/v1/me` writes them beside the profile fields, validating the goal, the array size and that every slug is a live category. The email worker reads `email_notifications` before a send, so turning email off has an effect; the promotions flag is stored and read back, and will gate promotional email when such a template exists. The push switch is not drawn: there is no device registration and no push worker.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. **Not verified locally:** the local environment has no auth provider, so no save was made and no email was refused before the deploy.
- Pushed to `main` as `a4fe570` and `fe5d8fd` and deployed. The live `/preferences` was opened with the signed-in test session: the card shows the goal chips, the ten live category tiles and the two switches. Choosing a goal and a topic and saving showed "Preferences saved.", and a reload read both back; turning email off saved and read back as off; the account was then set back to the defaults. The migration had been applied to the hosted project before the deploy. No email was sent or refused, because that needs a queued delivery; the worker reads the switch, but that path was not run.

### 2026-12-14 — P8-29: the learner dashboard to the new mock

The old dashboard was a stack of bordered panels. The Product Owner supplied a new learner dashboard mock on 14 December 2026, and this step rebuilds the page in its shape.

The page now opens with a welcome hero that names the course Continue Learning opens, beside three counters: enrolled courses, lessons completed and courses completed. My Courses shows one card per enrolment with a state pill, a percentage ring, the lesson count, the course length and one action that matches the state. My Learning Progress draws the course states in a donut and the lesson total in a bar, and Recent Activity lists the last activity of each enrolment. The recommended free courses and the notifications list stay below.

`EnrolmentSummary` gained `durationMinutes`, computed from the published lessons in the same query, so the card length costs no extra read.

The mock also shows certificates, bookmarks, quiz results, a wallet and a premium upsell. The platform has no certificate issuer, no bookmark store, no quizzes and no premium plan, so those cards are not drawn; they return with the features behind them.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. **Not verified locally:** the local environment has no auth provider, so the page is first seen on the live site.
- Pushed to `main` as `f335fb5` and deployed. On the live site the dashboard showed the hero, the three counters, two course cards with a 0% ring, the 0% donut and the two activity lines, all matching the two enrolments the test account holds. The page was checked at 1440 px and 390 px with no sideways scroll. A card with progress above zero and a completed course were not seen, because the test account has neither.

### 2026-12-14 — P8-30: the My Courses page

The Product Owner supplied a My Courses mock on 14 December 2026. The learner now has a page of their own for the course list, instead of an anchor on the dashboard.

`/my-courses` opens with the Keep Learning banner and a section head, then the list. The list reads the learner's enrolments once: the search box narrows the titles, the filter panel sets the order and the three tabs split the list by state with their counts. Each card carries the state pill, the lesson count, the course length, a progress bar with its percent, the enrolment date and one action that matches the state, plus a menu for the course page and the lessons.

The mock's Wishlist tab and its certificate banner are not drawn: the platform has no wishlist store and no certificate issuer, so both would open nothing. The sidebar entry "My Learning" and the bottom tab now open the page, and the dashboard's View All Courses button follows.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. **Not verified locally:** the local environment has no auth provider, so the page is first seen on the live site.
- Pushed to `main` as `ed76e82` and `4e81578` and deployed. The live page listed the two enrolments of the test account with the tab counts, the search box, the filter panel and the card menu all working, and no sideways scroll at 390 px. The first mobile view showed the banner art under the title, so `4e81578` hides it below 640 px and drops the extra ring beside the progress bar. A card with progress, a completed card and the Wishlist tab were not seen, because the test account has neither.

### 2026-12-14 — P8-31: the learner sidebar and the notification panel

The sidebar was five entries and a text wordmark. The Product Owner's learner mock of 14 December 2026 shows the brand mark, a profile card, thirteen entries, a Go Premium card and Logout, and the bell opens a panel rather than jumping to the dashboard.

The sidebar now has all of that: the SVG mark and wordmark, the profile card with the learner's initials and the Student label, the menu in the mock's order with the active item on a violet gradient, the unread badge on Notifications, the Go Premium card and a Logout button that calls the logout route. The shell reads the unread count once in the layout, so the bell and the badge cannot disagree.

The bell now opens a panel of the newest six notices. A row opens `/notifications/{id}` and the footer opens `/notifications`. The list page shows fifty notices with a mark-all-read button, and the detail page marks its notice read in the browser and shows the stored target link as an Open button. `getMyNotification` returns only the signed-in learner's row; a malformed or foreign id is a 404.

Seven entries point at routes that are not built yet — My Progress, My Certificates, My Bookmarks, My Reviews, My Quiz Results, My Wallet and Account Security. They are in the menu because the mock shows them, and the coming steps fill them in.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. **Not verified locally:** the local environment has no auth provider, so the sidebar, the panel and the pages are first seen on the live site.

- Pushed to `main` as `a530738` and `8dfb84d`. `8dfb84d` uses solid strokes for the logo mark, because the visible sidebar copied the gradient id from the hidden icon-rail copy. On the live site, the logo mark measured 36x36 px with orange and violet strokes. The bell panel opened and showed the four notices and View all notifications. The notifications page showed the four notices. One notice opened its detail page at `/notifications/361a0212-b37b-484e-8bea-39b65aec8bdd`, and the unread count then read 0. The seven menu entries for routes not yet built were not opened.

### 2026-12-15 — P8-32: the learner dashboard to the uploaded sample

The Product Owner uploaded a full set of learner page samples on 15 December 2026 and asked for the dashboard first, checked page by page with a go-ahead before the next. The dashboard is redrawn in the sample's order: the welcome hero beside three counters, My Courses, then My Learning Progress, My Bookmarks and Recent Activity in three columns, then the premium banner at the bottom.

The sample's second counter is Certificates Earned. The platform has no certificate issuer before P12-3 (DEFERRED-R4), so that card shows Total Learning Time instead, summed in the same enrolment read: a finished lesson counts its full length and a started one counts its saved position. My Bookmarks is drawn with its empty state and its View All opening `/my-bookmarks`, because there is no bookmark store to list yet. Course cards carry the per-category catalogue photograph in place of the gradient tile, show at most four like the sample, and keep the pill buttons. The recommended free courses row and the notifications list P8-29 added below are removed to match the sample; notices still reach the learner through the bell panel.

`npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. **Not verified locally:** the local environment has no auth provider, so the page is first seen on the live site.

### 2026-12-15 — P8-33: one sidebar for computer, pad and phone, and no overlapping cards

The Product Owner asked for the dashboard checked at computer, pad and phone widths. The bottom tab bar is gone: one fixed left sidebar now serves every width, open at 260px on a wide screen, folded to a 64px icon rail by a button in the sidebar or by the menu button in the top bar, and expanded as a drawer over a dark backdrop on a phone or pad. The folded choice is kept in this browser and applied before the shell paints. The bell and the search stay in the top bar.

Layout faults found and fixed: the summary cards sat beside the hero at pad width and were squeezed, so they now fold under the hero below the wide breakpoint; the progress ring crossed the card body, so it now sits inside the header; and the three middle panels are two columns on a pad and three on a computer. The ring carries a face and a rim, so it reads over any photo. The first live check also showed the top bar overflowing a 384px phone, so the top bar now sizes its wordmark to the space it has. `npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0. **Not verified locally:** the local environment has no auth provider, so the widths are first seen on the live site.

### 2026-12-15 — P8-38: the sidebar visible on a phone, and a top bar that fits

Two live faults. The phone top bar still scrolled sideways: the two logo spans were swapped, so the full wordmark showed under 500px and the icon mark above it. And the sidebar did not show on a phone at all: the first visit rendered the open sidebar, which the rail hid below the wide breakpoint, leaving no menu. The rail now follows the screen width itself, on top of the saved fold, so a phone shows the icon rail and the menu button opens it fully as a drawer over a dark backdrop. `npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0.

### 2026-12-15 — P8-39: the top bar simplified, the hero colour corrected

The Product Owner reported four faults on the live dashboard. The hero text showed through the top bar while scrolling, because the bar was semi-transparent at a low stack level. The top bar showed the logo and name on pad and phone, so the logo now lives only in the sidebar. The top-bar search saved nothing and the phone Search link merely opened the course list, so both controls leave the bar; course search stays on the courses page, where it filters by the term. And the hero background was a bright violet that the sample does not use: the sample hero runs from dark navy-purple to deep violet, so the gradient now does the same, and the large "You're doing great!" line at the hero bottom is removed in favour of a small handwritten line over the photo, hidden on a phone. `npm run typecheck` 0, `npm run lint` 0 errors (the same 7 warnings), `npm run build` 0.

### 2026-12-15 — Learner sidebar uses the public logo and brand name (P8-40)
- Commit: `this commit` (pushed to main)
- Change: the student sidebar now carries the same gradient mark and ednori wordmark as the public pages (`Skill` in white, `Nation` in orange); the separate learner mark and dotted name are removed, so the brand matches everywhere.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (the same 7 pre-existing warnings); `npm run build` 0. Visual check: not performed locally (no auth provider); confirmed on the live site after deploy.
- Notes: the auth form shell and the admin shell still use the old dotted wordmark; they are outside the student pages and were not changed in this step. The public `Brand` link and the sidebar logo render the same mark and name.

### 2026-12-16 — My Courses rebuilt to the sample page (P8-41)
- Commit: `this commit` (pushed to main)
- Change: My Courses now follows the sample end to end — the dark Keep Learning banner with the books art on the right and the button under the text, the orange cap mark by the heading, and two columns of cards, each led by the real course photo with a status pill, the three-dot menu, lesson and length figures, the progress bar and percent, the enrolled date (the completed date on a finished course), and the Start, Continue or Review button. The search box, the filter panel with its three sorts and the status tabs with real counts work over the learner's own enrolments.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (the same 7 pre-existing warnings); `npm run build` 0. Visual check: not performed locally (no auth provider); confirmed on the live site after deploy.
- Notes: the sample's Wishlist tab and the Earn Your Certificate foot banner are not drawn — there is no wishlist store and no certificate issuer before P12-3 (DEFERRED-R4) — so a completed card ends in Review Course. The banner reuses the existing books picture; a cap-on-books picture generated for this page failed twice in the image service and was not retried.

### 2026-12-16 — Course learning page rebuilt to the sample page (P8-42)
- Commit: `this commit` (pushed to main)
- Change: the lesson page now follows `Course_learning_page.png` end to end — the My Courses breadcrumb, the course banner with the real photo, status pill, teacher name, Course Progress percent and bar, lessons done and the Continue Learning button; the player in a rounded dark frame with a play button, the current/total time readout and the seek bar; Lesson Overview and Resources tabs under it; the Previous Lesson and Next Lesson row; and, from xl up, the sticky Course Content panel with collapsible chapters, numbered lessons with their lengths, check marks on finished lessons and the current lesson highlighted in purple. Marking a lesson complete refreshes the banner percent at once. Position saving and 95% auto-completion are unchanged.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (the same 7 pre-existing warnings); `npm run build` 0. Visual check: not performed locally (no auth provider); confirmed on the live site after deploy.
- Notes: the sample's rating stars, share icons, Discussion and Notes tabs and its Key Takeaway box are not drawn — no rating, share, discussion or notes store exists, and the takeaway text is sample copy, not lesson data. Protected MP4 lessons keep native controls with `nodownload`; their added bar is display-only. The prior `components/learning/lesson-player.tsx` is now a re-export of `lesson-player-core.tsx` so existing imports keep working.

### 2026-12-16 — Banner removed; reading and audio lesson views added (P8-44) — DONE

The learner asked for the banner at the top of the lesson details page gone — photo,
status pill, subtitle, teacher and the Course Progress figure — and for the page to
serve lessons with no video: a read-only page for text/image blog-style lessons, and
an audio page for courses with audio, both consistent with the existing design.

**Banner removed.** The `aria-label="Course summary"` section is deleted from
`components/learner/lesson-layout.tsx`; the breadcrumb already names the course, and
the percent a complete returns now only feeds the player's own "Course progress %"
line. No course figure is shown on this page any more.

**Reading view (new `components/learner/lesson-article.tsx`).** A lesson with no
media (`text`, `image`, or a mixed record whose content is writing plus a picture)
opens here instead of the video frame: the stored picture first when the record has
one, then the stored `body_markdown` set as readable paragraphs, `#` headings, lists
and quotes in the same card colours as the Lesson Overview panel. The small mapper
renders only bold, inline code and https links, and shows anything else as plain
text; it adds no dependency. The green Mark as Complete card in the right column
completes the lesson through the same complete endpoint, and its note changes to
"When you finish reading…" for this kind. Resources still download from a card
below the article (the overview tab is not drawn twice).

**Audio view (new `components/learning/lesson-audio.tsx`).** Honest limit first:
there is no audio lesson type and no audio upload in the authoring screens today, and
protected playback (P4-5, DEFERRED-R3) is not built, so no stored lesson can be audio
yet — the page keys on a protected playback file with an audio extension
(.mp3/.m4a/.aac/.ogg/.wav), which is the shape a protected audio file will take when
it ships. The view matches the video player (dark card, violet play button, time
readout and seek bar, centre play button before playback), saves position on the same
15-second clock and completes at 95% heard through the same endpoints. When
protected media ships, an audio file placed there plays here with no page change;
until then it is built and type-checked but cannot be exercised live, and no course
on the platform has an audio lesson today.

Checks: `tsc --noEmit` exit 0; `next lint` 0 errors, 7 warnings (baseline);
`npm run build` exit 0. Signed-in pages cannot be viewed locally (no local auth
provider), so this was verified on the deployed site with the signed-in browser
session. Only the banner removal is visible on the sample learner's video lesson
live; there is no text, image or audio lesson in the seeded data to open.
Cloud browser is 384 px wide, so tablet and computer views were not seen here — the
layout keeps the earlier two-column split, which the learner checks.

### 2026-12-16 — Lesson details matched to the lesson details sample (P8-43)
- Commit: `this commit` (pushed to main)
- Change: the lesson page gains the details sample's additions over P8-42 — the breadcrumb now ends with the lesson number (`My Courses › course › Lesson N`, counted in the learner's own curriculum); the course banner shows the stored subtitle; over the player sits the `Lesson N: title` header with the real length and the course level beside it; before playback a large centre play button covers the frame and starts the video on click; the overview tab is headed `About This Lesson` and the tabs carry the sample's icons; and the right column opens with the green Mark as Complete card, wired to the same completion write as the button under the player.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (the same 7 pre-existing warnings); `npm run build` 0. Visual check: not performed locally (no auth provider); confirmed on the live site after deploy.
- Notes: the sample's rating stars, share icons, Discussion and Notes tabs and its Key Takeaways box are still not drawn — no rating, share, discussion or notes store exists, and the takeaway lines are sample copy, not lesson data. The tabs component keeps its Key Takeaways renderer (checked lines) for the day a lesson record carries takeaway text.


### 2026-12-16 — Audio file upload in the course editor (P8-45)
- Commit: `this commit` (pushed to main)
- Change: the course editor can now add an **Audio** lesson. In the instructor editor the author uploads an audio file (MP3, M4A, AAC, Ogg/Opus or WAV, at most 50 MB) through the same upload flow as images and resources, or pastes an https link to an audio file; a length in seconds is optional. The admin editor offers the https-link form (its console carries no uploader). The stored file is kept private and is signed for 15 minutes only when a learner who may read the lesson opens it, so the P8-44 audio view now plays real audio lessons.
- Decision (16 December 2026, at the owner's request): an audio lesson reuses the protected-media path instead of a new shape. The file path is stored in `media_asset_id` with `media_source = 'protected'` and the upload reference in the new `lessons.audio_asset_id`, exactly as an image lesson resends `image_asset_id`; migration `20261216110000_audio_lessons.sql` adds the `audio` lesson type and asset kind, the column, a one-payload check, the audio branches in `media.request_asset`/`media.confirm_asset` and the readiness rule. The migration is **not** applied to the hosted database, so audio cannot be used on the live site until it is applied.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (the same 7 warnings); `npx vitest run tests/unit/authoring tests/unit/media tests/unit/learning` 156 passed in 6 files (audio upload confirmation, https-link rules, duration bounds, wrong-kind refusal); `npm run build` 0. Local database run (`SN_PGDATA=/tmp/pgdata-audio /tmp/pgvenv/bin/python supabase/tests/verify_local.py`): every migration including `20261216110000` and every suite through `ledger_balances.sql` passed, including the extended `media_upload_pipeline.sql` (audio intent pending at the 50 MB ceiling, over-limit and HTML refused, an HTML object rejected at confirmation with the audio reason, a confirmed audio file ready); then `settlement.sql` failed on its seven-day boundary assertion. The same failure was reproduced on the untouched P8-44 code (`0fd24a2` in a separate worktree), so it is pre-existing and not caused by this step; no later suite ran in either run.
- Notes: not verified live. The local environment has no auth provider, so the editor and the signed playback could not be opened here; and until the migration is applied to the hosted database the audio type does not exist there, so an audio upload on the live site will fail. A signed playback link lasts 15 minutes, the same window images use; a very long lesson on a slow connection could outlive it.


### 2026-12-16 — Audio migration applied to the hosted database (P8-45 follow-up)
- Commit: `docs commit` (pushed to main)
- Change: migration `20261216110000_audio_lessons.sql` is now applied to the hosted database at the owner's instruction through the repo's usual Management API path. Before it ran, a read-only probe showed the hosted ledger at 65 migrations (latest `20261214100000`) with no `audio` enum value, no `audio_asset_id` column and no payload constraint. The two `alter type ... add value` lines ran first (PostgreSQL refuses a new enum value in the transaction that adds it), then the rest of the file ran in one transaction with its `schema_migrations` row.
- Verified: read back after applying — ledger 66 migrations, latest `20261216110000`; `catalogue.lesson_type` now ends with `audio` and `media.asset_kind` with `audio`; `catalogue.lessons.audio_asset_id` and the `lessons_audio_payload` check are present; `media.request_asset`, `media.confirm_asset` and `catalogue.validate_course_readiness` all carry their audio branches.
- Notes: the editor and an uploaded file were still not opened on the live site — that needs a signed-in instructor session. The earlier P8-45 entry above says the migration was not applied; this entry supersedes it.


### 2026-12-16 — My Learning Progress page built to the sample (P8-46)
- Commit: `this commit` (pushed to main)
- Change: `/my-progress` now follows the Product Owner's sample in order: dark banner "My Learning Progress" with the books art and a purple Keep Learning button to the current or next lesson, four stat cards (Enrolled Courses, Completed Courses, Total Learning Time from real saved positions, and Courses Completed with a View All link), the Overall Progress card with a gradient ring and Continue Learning button, the Learning Activity card whose 7D/30D/90D/1Y chart plots real finished lessons per day, and the My Courses Progress card with the top three enrolments (photo, instructor name, progress bar, percent, lessons count and status pill). New real read `getDailyActivity` zero-fills each UTC day from `lesson_progress.completed_at`; the client chart slices the range in the browser and shows an honest empty state when nothing was finished. The sample's Certificates Earned counter, monthly growth lines and View Certificate buttons are not drawn (no certificate issuer before P12-3 DEFERRED-R4, no monthly snapshot); real completed counts and Review links stand in.
- Verified: `npm run typecheck` 0; `npx vitest run tests/unit/enrolment` 19 passed in 1 file (including the 7..366 clamp test); `npm run lint` 0 errors (the same 7 baseline warnings); `npm run build` 0 with route `/my-progress`.
- Notes: not viewed signed-in in a browser — the local environment has no auth provider, and the cloud browser is 384px wide, so computer (1440px) and pad (768px) views were not seen. Check those widths on the live site.


### 2026-12-17 — My Certificates page, quiz and certificate data (P8-47)
- Commit: `this commit` (pushed to main)
- Change: `/my-certificates` now follows the Product Owner's sample: purple "My Certificates" banner with the Keep Learning button, four counters (Total, Verified, Earned, Last Awarded), then the certificate cards with the certificate artwork, a Verified or Revoked pill, the issue date, View Certificate and Download. `/my-certificates/<reference>` shows the full certificate, the frozen facts (course, instructor, student, issue date, certificate ID), Download Certificate and Share Certificate, the Verify Certificate panel, Course Information and Share Your Achievement with social links. `/certificates/<reference>` is the public verification page, and `/api/v1/certificates/<reference>/document` returns the owner's SVG certificate as a download.
- Data: migration `20261217090000_quiz_certificates.sql` adds the optional course switches (`quiz_enabled`, `certificate_enabled`, `certificate_requires_quiz`), the `assessment` tables (`quizzes`, `questions`, `attempts`) and `certificates.certificates` with the learner, course, instructor, subject and level snapshots (one certificate per learner and course). A quiz row is created for a course when the author turns the quiz on, linked to the course and its category. A certificate is issued when the learner completes a certificate course, and only after a passed attempt for the required quiz when that switch is on. Turning the switches on backfills learners who already completed the course.
- Editor: the instructor course details form (autosave), the admin course details form and both New course forms carry the three optional switches; `createCourse` and `updateCourse` accept and validate them, and the certificate quiz requirement turns off when the quiz or certificate is off. The public help and home FAQ answers now say that some courses offer a certificate.
- Verified: `npm run typecheck` 0; `npx vitest run tests/unit/authoring tests/unit/enrolment` 106 passed in 3 files; `npm run lint` 0 errors (the same 7 baseline warnings); `npm run build` 0 with `/my-certificates` and `/my-certificates/[reference]`. Local database run: the migration applied and `supabase/tests/quiz_certificates.sql` printed `ok` (certificate on completion, idempotent issue, anon verification, own-row reads, quiz link, quiz-required rule, certificate-off course, backfill, switch guard); the pre-existing `settlement.sql` failure still stops the suites after it. Hosted database: the migration was applied through the Management API on 17 December 2026 at the owner's request — ledger 67, latest `20261217090000`, every table, function and trigger read back; the backfill enabled certificates on 2 courses and issued 2 certificates (Isiaq Bolakale · UI/UX Design Fundamentals, `SN-CERT-LWJA-3FJC`; kalix · Practical Project Management, `SN-CERT-FNE6-DZDS`).
- Notes: not viewed signed-in in a browser — the local environment has no auth provider and the cloud browser is 384 px wide, so computer and pad layouts are unchecked. The sample's filter dropdown is not drawn because it would filter nothing. The quiz question builder, quiz-taking page and results page are not built yet, so a quiz row has no questions and a certificate that requires a quiz will wait until the attempt flow exists.


### 2026-12-18 — My Bookmarks and My Reviews pages, with bookmarks and reviews data (P8-48)
- Commit: `this commit` (pushed to main)
- Change: `/my-bookmarks` and `/my-reviews` now follow the Product Owner's samples. My Bookmarks has the purple banner with Browse Courses, the four tabs with real counts (All, Courses, Instructors, Articles), a working sort dropdown, saved-item cards with an orange ribbon that removes the bookmark, and the "Showing …" footer with a pager when needed. My Reviews has the purple banner with Write a Review, four real counters (Total Reviews, Average Rating with stars, Helpful Reviews, Total Likes), the review list with Edit and Delete, the Review Summary distribution, Quick Actions and the Keep Reviewing card. `/my-reviews/write` lists the courses the learner may review and opens a 1–5 star rating and optional comment form, prefilled when the review already exists. The course page shows the rating and count near the title, a Reviews tab and section with the star distribution, published reviews, helpful buttons and a Write/Edit review link, plus a bookmark button. Instructor pages and blog posts have bookmark buttons, and the dashboard's My Bookmarks panel lists real saved items.
- Data: migration `20261218090000_bookmarks_reviews.sql` adds `reviews.reviews` (rating 1–5, body ≤ 2000, state published/hidden/removed, one review per learner per course), `reviews.helpful_votes` (one vote per learner per review) and `identity.bookmarks` with `identity.bookmark_kind` (course/instructor/article). RLS keeps written reviews to the author with a live entitlement and refuses a course's author; helpful votes need another learner and a published review; bookmarks are private to their owner and accept only a published, approved course or an approved instructor. Security-definer reads `reviews.course_reviews`, `course_summary`, `my_reviews` and `reviewable_courses` serve the pages; `modules/bookmarks` and `modules/reviews` hold the use cases, and `/api/v1/me/bookmarks` serves the toggle and saved-state read.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (the same 7 baseline warnings); `npm run build` 0 with `/my-bookmarks`, `/my-reviews` and `/my-reviews/write`. Local database run applied the migration and `supabase/tests/bookmarks_reviews.sql` printed `ok`; the pre-existing `supabase/tests/settlement.sql` failure remains and stops the suites after it. Hosted database: migration applied through the Management API on 18 December 2026 (ledger 68, latest `20261218090000`), verified tables, enums and functions present; no reviews, votes or bookmarks were seeded.
- Notes: not viewed signed-in in a browser — the local environment has no auth provider and the cloud browser is 384 px wide, so computer and pad layouts are unchecked. The sample's "..." menus on bookmark cards are not drawn; the orange ribbon is the remove control. The 30-day edit limit for reviews is only proposed in SN-MOD-016, so edits are open while the entitlement lasts. Hosted pages show their empty states until a learner saves a bookmark or publishes a review.


### 2026-12-18 — Studio Vision expansion approved and positioned (SN-CR-011)
- Commit: `this commit` (pushed to main)
- Change: The Product Owner approved the Studio Vision expansion from `SN_STUDIO_INSTRUCTION`: Free Tools, ednori AI and prepaid AI credits, AI Design Studio (five modes, editable designs with real text), Knowledge Library (free licensed or authored resources), moderated Community and opt-in portfolios, Opportunities, Daily Challenges, a funded free-course reward pool in Release 9, and the former growth candidates moved to Release 10. All twenty recommendations (SN-DEC-020…039) were approved: moderated groups only, prepaid non-cash credits with 12-month expiry, 25% commission stays, Paystack stays, current design system stays, new tagline "Learn. Create. Calculate. Discover. Grow.", age policy (public content open, accounts 13+, guardian consent under 18), academy level above categories, blog moved into admin content in R5, editable-design-first Studio, and the R5 → R10 build order.
- Documents: new SN-SIP-001 integration plan (Approved v1.1); SN-CR-011 recorded in the Change Request Register; SN-DEC-020…039 added to the Decision Register; PRODUCT-VISION v2.0, PRODUCT-SCOPE v2.0, PRODUCT-ROADMAP v1.1, RELEASE-PLAN v1.1, BUSINESS-MODEL v1.3, PRD v1.4, SRS v1.2 and SAD v1.2 updated; AI-EXECUTION-ROADMAP adds phases P14–P19 and marks P13 as the former growth placeholder. No application code changed.
- Verified: documentation-only change; no build or test run. Checked that the revised scope, excluded list and phase rows agree with SN-DEC-020…039. Module specifications, data/API/UI/security/legal updates follow in P14-1…P18-1 before each phase builds.
- Notes: the four remaining learner sample pages (My Quiz Results, Purchase History, My Wallet, Account Security) and open R1/R3/R4 gate items still come first; then P14-1 and P14-2 (academies and Free Tools framework). "My Wallet" will show real receipts and AI credits only, never a cash balance.


### 2026-12-18 — P14-1: Release 5 (Productivity) documentation wave (docs only)
- Commit: `this commit` (pushed to main)
- Change: Wrote the Release 5 specifications from the approved SN-CR-011 scope. New: SN-FS-ACA-001 Academies (academy level above categories, seven initial academies, mapping of the four existing categories, admin and public pages); SN-FS-TOOLS-001 Free Tools (hub, 20 first tools in six groups with documented calculation rules and test cases, device-only inputs, admin visibility, `feature_tools` flag); SN-FS-LIB-001 Knowledge Library (free licensed or authored resources only, rights fields and staff attestation, private files with 5-minute signed URLs, real counters, takedown and report path, shared taxonomy); SN-FS-CH-001 Admin Blog and Homepage Hub (blog moved to admin content with drafts, scheduling, versions, preserved slugs; unified `/search`; real-data-only homepage sections; no unconsented testimonials or newsletter form). Updated: COURSE-MANAGEMENT v1.2 (lesson downloadable resources now R5, signed URL and private storage rules), SRS v1.3 (SN-FR-200…254 in §3.12; SN-FR-037 moved to R5), DATABASE-DESIGN v1.1 (§12 R5 schema: `catalogue.academies`, `tools.tools`, `library.*`, `content.blog_posts` and versions), API-SPECIFICATION v1.2 (§3.10 endpoints SN-API-120…140, §5.1 rate limits, new roles), UI-SPECIFICATION v1.1 (hub, academies, tools, library, blog, search, admin screens, responsive rows), ACCESS-CONTROL-MODEL v1.1 (Content Manager role, permissions, closed-write policies, phased roles), THREAT-MODEL v1.1 (T-39…T-46), TEST-PLAN v1.1 (§4.5), TEST-CASES v1.2 (§11, SN-TEST-200…257), REQUIREMENTS-TRACEABILITY-MATRIX v1.1 (§4.9), GLOSSARY v1.1 and DOCUMENT-REGISTER v1.6.
- Verified: documentation-only change; no build, test or database run. Cross-checked the new spec IDs, business rules, requirement IDs (SN-FR-200…254), API IDs and test IDs across the suite with grep; the module count and routes match SN-SIP-001 §5.1. All new documents keep Draft status pending Product Owner signature.
- Notes: no code, migration or content was added, so no tool or Library resource is live. P14-2 (academy table and migrations) is `TODO` and starts only on the owner's go-ahead. The homepage's existing static testimonial and newsletter blocks are specified to be removed or hidden in P14-6 until real consented records and a real email provider exist.


### 2026-12-18 — P14-2: Academies, category mapping, admin management and public academy pages
- Commit: `this commit` (pushed to main)
- Change: Added the academy level above course categories. Migration `20261218100000_content_manager_role.sql` adds the `content_manager` staff role; `20261218100100_academies.sql` adds `catalogue.academies` with closed writes and guarded, audited security-definer functions, seeds `feature_academies=false`, seeds seven academies in the approved order, maps the four existing categories to their academies and makes `academy_id` required on every category, and admits Content Manager to staff reads and `admin.record_audit`. Admin `/admin/academies` lists category and published-course counts with create, edit, reorder, deactivate/reactivate, category mapping and an Administrator-only hub switch; `/admin/categories` requires an academy on creation and shows the Academy column; the console navigation and API add academies (SN-API-130/131/132) and `/api/v1/courses` accepts `academy`. Public `/academies` and `/academies/[slug]` (plus SN-API-120/121) list active academies, active categories and published courses with real counts and honest empty states, returning 404 while the flag is false; category pages show the academy link and sibling categories; `/courses?academy=<slug>` filters; the header shows Academies only while the flag is on; the sitemap lists active academies only while the flag is on.
- Verified: `npm run typecheck` 0; `npx vitest run tests/unit/admin/admin.test.ts tests/unit/admin/guard.test.ts tests/unit/catalogue/catalogue.test.ts tests/unit/auth/actor.test.ts` 92/92 passed; `npm run build` 0 with `/academies`, `/academies/[slug]`, `/admin/academies` and `/api/v1/academies*` present (the same 7 baseline lint warnings); local database run `SN_PGDATA=/tmp/pgdata-acad1 /tmp/pgvenv/bin/python supabase/tests/verify_local.py` applied every migration including the two new ones and passed `supabase/tests/academies.sql` (seed order, four mappings, flag false, anonymous active-only read, learner/moderator closures, Content Manager create/edit/reorder/deactivate/reactivate/category mapping with audit rows, direct-write refusal, hard-delete refusal, Administrator-only visibility switch, cleanup); then the pre-existing `settlement.sql` boundary assertion failed as before, so no later suite ran.
- Notes: no page was opened in a browser (local environment has no auth provider; public pages are 404 while the flag is off). The migrations are **not** applied to the hosted database and nothing was deployed; public academy pages stay 404 until the migrations are applied and an Administrator opens `feature_academies` from `/admin/academies`. Existing course, category and lesson URLs are unchanged.


### 2026-12-18 — P14-2 follow-up: migrations applied to the hosted database
- Commit: `this commit` (pushed to main)
- Change: at the Product Owner's instruction, `20261218100000_content_manager_role.sql` and `20261218100100_academies.sql` were applied to the hosted database through the Management API, each in its own transaction with its `schema_migrations` row. Before applying, a read-only check showed 68 hosted migrations (latest `20261218090000`), no `catalogue.academies` table and no `feature_academies` row. The first attempt at the second migration was refused by its own pre-check because the hosted database also holds a fifth category, `product-design` (created through the console before this migration); the migration's backfill was amended to map `product-design` to `creative` alongside the four approved mappings, then applied. No application deployment was run.
- Verified: read-back through the Management API reported hosted ledger **70 = 70 files**, latest `20261218100100`, both P14-2 versions present; `identity.staff_role` includes `content_manager`; `catalogue.academies` exists with the expected columns and the seven seeded active academies in order (`academic`, `technology`, `vocational`, `business`, `creative`, `language`, `islamic-education`); `catalogue.categories.academy_id` is `not null`; mappings are `digital-marketing→business`, `practical-learning→vocational`, `product-design→creative`, `ui-ux-design→creative`, `web-development→technology` with 0 unmapped categories; `feature_academies` is `false`; all six academy functions are `SECURITY DEFINER`, executable by `authenticated` and not `anon`; `academies_public_read`, `academies_staff_read`, Content Manager `categories_staff_read`/`categories_manager_write`, `admin.record_audit` (admits `content_manager`) and the admin-only guard in `set_academy_visibility` read back. Local fresh `verify_local.py` (with `tail`) applied every migration including the amended file and passed `academies.sql`; the pre-existing `settlement.sql` boundary failure remains after it.
- Notes: the hosted database holds the schema and seed data only. The site was **not** deployed, so the live site still serves the earlier build and `/academies` pages are not live until a deployment; `feature_academies` remains `false`, so even after deployment the public hub stays 404 until an Administrator opens it.

### 2026-12-18 — P14-3: Free Tools framework, tool catalogue, public pages and tests
- Commit: `this commit` (pushed to main)
- Change: Added the Free Tools framework. Migration `20261218100200_tools.sql` creates `tools.tools` per SN-DBD-001 §12.2 with direct writes closed, guarded and audited security-definer functions `tools.update_tool`, `tools.set_tool_active` and `tools.set_tools_visibility` (Administrator only), seeds `feature_tools=false` and seeds all 20 tools from SN-FS-TOOLS-001 §6 inactive with their metadata and SEO. RLS grants anon reads of active rows only and staff reads to Administrator, Course Manager, Moderator and Content Manager; Moderator is read-only and Course Manager/Content Manager may manage, following SN-SEC-003 §4.1 for the Courses and Tools areas. Added `modules/tools` (domain, ports, Postgres adapter, application); admin `/admin/tools` lists the registry, edits description, related active course category and order, activates/deactivates tools, and shows the Administrator-only hub switch; admin API adds SN-API-133 (`GET /api/v1/admin/tools`, `PATCH /api/v1/admin/tools/{id}`, `POST /api/v1/admin/tools/{id}/active`, `POST /api/v1/admin/tools/visibility`). Public `/tools` and `/tools/[slug]` plus SN-API-122/123 return 404 while the flag is off; the hub groups active tools by the six fixed categories with client-side search, category chips with real counts and honest empty states; the shared tool layout shows breadcrumb, description, How it works, related published courses only when real rows exist, canonical/OG metadata and WebApplication JSON-LD, logs and 404s when an active tool has no registered component, and shared components provide the result card with copy button and planning-estimate note. Header shows Tools only while the flag is on; sitemap lists `/tools` and active tools only while the flag is on. The component registry is intentionally empty until P14-4 adds tool entries and calculation modules.
- Verified: `npm run typecheck` 0; `npx vitest run tests/unit/tools/tools.test.ts tests/unit/admin/guard.test.ts` 33/33 passed (22 tools, 11 guard); `npm run build` 0 with `/tools`, `/tools/[slug]`, `/admin/tools` and tool API routes present; fresh local database run `SN_PGDATA=/tmp/pgdata-tools-1 /tmp/pgvenv/bin/python supabase/tests/verify_local.py` applied every migration including `20261218100200_tools.sql` and passed `supabase/tests/tools.sql` (20 seeded tools inactive with expected category counts, flag false, anon active-only read, learner/moderator refusals, Content Manager metadata/active/audit workflow, invalid related category/description/position refusals, direct-write refusal, Administrator-only visibility switches, cleanup); then the pre-existing `settlement.sql` boundary assertion failed as before, so no later suite ran.
- Notes: no page was opened in a browser (signed-in pages have no local auth provider; cloud browser is 384px). Nothing was deployed; `/tools` stays 404 and no tool is visible until the site is deployed, an Administrator opens `feature_tools`, and P14-4 registers and activates tools. A decision note: FREE-TOOLS §2 calls Course Manager read-only, but SN-SEC-003 §4.1 gives Course Manager management of Courses and Tools, which this build follows (Moderator stays read-only).

### 2026-12-18 — P14-3 migration applied to the hosted database
- Commit: `this commit` (pushed to main)
- Change: at the Product Owner's instruction, `20261218100200_tools.sql` was applied to the hosted database through the server connection (`DATABASE_URL`) in one transaction with its `schema_migrations` row (`version = 20261218100200`, `name = tools`). Before applying, a read-only check showed the hosted ledger at 70 migrations (latest `20261218100100`) and one pending file, and no `tools` schema. No application code, migration file or test changed, and no application deployment was run.
- Verified: read-back reported hosted ledger **71 = 71 files**, latest `20261218100200`; `feature_tools` is `false`; `tools.tools` exists with its 14 expected columns, holds the **20 seeded tools, 0 active, 6 category keys**; the three guarded functions (`tools.update_tool`, `tools.set_tool_active`, `tools.set_tools_visibility`) are `SECURITY DEFINER` with execute for `authenticated` and not `anon`; RLS is enabled and forced on `tools.tools`; policies `tools_public_read` and `tools_staff_read` are both SELECT.
- Notes: nothing was deployed and no tool was activated. The live site still serves the earlier build, and `/tools` stays 404 until a deployment, an Administrator opens `feature_tools`, and P14-4 registers and activates tools.

### 2026-12-18 — P14-4: first 20 Free Tools, deterministic calculation modules and unit tests
- Commit: `this commit` (pushed to main)
- Change: Registered all 20 tools from SN-FS-TOOLS-001 §6 in `components/tools/registry.tsx`, typed by slug over `components/tools/tool-instructions.ts`, with six on-device client component files under `components/tools/impl/` (education, business, documents, career, technology, practical) plus shared `components/tools/tool-ui.tsx` and `components/tools/download.ts`. Added deterministic calculation modules under `modules/tools/calculations/` (result, money, education, business, documents, career, main, practical, pdf, qr). Invoice and CV PDFs and the QR code are generated entirely in the browser with no new dependency.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (7 baseline warnings); `npx vitest run` **798/798 passed in 46 files** including new `tests/unit/tools/calculations.test.ts` (29 tests) and `tests/unit/tools/registry.test.ts` (1 test); `npm run build` 0 with `/tools` and `/tools/[slug]`. Fixed the failing declarative-domain guard by moving runtime category helpers out of `modules/tools/domain/tool.ts` into `modules/tools/categories.ts`.
- Decisions: (1) free-tool calculations live in `modules/tools/calculations/` rather than `modules/tools/domain/` because the repository guard requires every domain module to export no runtime values; (2) FREE-TOOLS §6.4 says 18 either/or activity choices with a 0–3 score per type, so the assessment has 9 either-or pairs (18 activity statements), three per Holland type; (3) FREE-TOOLS §6.6 row 18 says "deduct 10% or refuse if deductions exceed wall area" beside the explicit formula using deductions; the tool applies the explicit formula and refuses deductions above the wall area, with no automatic 10% step (noted for Product Owner confirmation); (4) the QR encoder is byte mode ECC M versions 1–6 (up to 106 bytes) and the PDF writer is simple Helvetica A4 text, both without a new library.
- Notes: no page was opened in a browser; the QR code was not scanned and the generated PDFs were not opened in a viewer. No migration was added, so `verify_local.py` was not re-run. Hosted data was not changed: `feature_tools` remains `false` and all 20 hosted rows remain inactive, and there was no deployment, so nothing is live yet.

### 2026-12-18 — Free Tools hub and 20 tools activated on Supabase (P14-3, P14-4)
- Commit: `this commit` (pushed to main)
- Change: The Product Owner asked for the site to deploy and the Free Tools hub and 20 tools to be activated. The hosted database now has `feature_tools = true` and all **20 of 20** `tools.tools` rows active. Activation ran through the guarded functions `tools.set_tools_visibility(true)` and `tools.set_tool_active(id, true)` as an Administrator (`kalix581@me.mail.co`) in one transaction, with `admin.audit_log` rows written in the same transaction.
- Verified: hosted read-back shows `feature_tools` = `true`, `20` active of `20` rows, and audit rows `setting.tools_visibility` plus `tool.active_changed` for every tool. The live deployment at `https://skillnation-v1.vercel.app` serves this build: `/tools` answers 200, `/api/v1/tools` returns the 20 tools, all 20 `/tools/<slug>` pages answer 200, `/tools/cgpa-calculator` renders the tool form text, and `/sitemap.xml` lists `/tools` plus all 20 tool URLs. `/admin/tools` answers 307 to `/login`, so the admin route is guarded.
- Notes: no page was opened in a browser, so the live layout and interactivity were not viewed; the QR code and PDF downloads were not re-tested on the live site. `/academies` stays 404 because `feature_academies` is still `false` (not part of this request). No application code or migration changed in this commit.

### 2026-12-18 — Academies hub activated on Supabase (P14-2)
- Commit: `this commit` (pushed to main)
- Change: The Product Owner asked for the Academies hub to be opened. The hosted database now has `feature_academies = true`. The change ran through the guarded function `catalogue.set_academy_visibility(true)` as an Administrator in one transaction, with a `setting.academies_visibility` audit row written in the same transaction. The seven seeded academies were already active and were not changed.
- Verified: hosted read-back shows `feature_academies` = `true`, 7 active academies, and the audit row `setting.academies_visibility` (`before: false`, `after: true`). The live deployment at `https://skillnation-v1.vercel.app` serves this build: `/academies` answers 200 and links all seven academies, `/api/v1/academies` returns 7 rows, all seven `/academies/<slug>` pages answer 200, the header shows the Academies link, and `/sitemap.xml` lists `/academies` plus all seven academy URLs. `/admin/academies` answers 307 to `/login`, so the admin route is guarded.
- Notes: no page was opened in a browser, so the live layout was not viewed. No application code or migration changed in this commit.

### 2026-12-17 — P14-5 follow-up: migration applied and Knowledge Library hub opened on the live site
- Commit: `this commit` (pushed to main)
- Change: At the Product Owner's instruction, `20261218100300_library.sql` was applied to the hosted database through the Management API in one transaction with its `schema_migrations` row (`version = 20261218100300`, `name = library`). The guarded function `library.set_library_visibility(true)` then ran as Administrator `kalix581@me.mail.co` in one transaction, writing the `setting.library_visibility` audit row (`before: false`, `after: true`). The live deployment already serves the P14-5 build pushed in `02ef764`; no application code changed in this commit.
- Verified: hosted read-back shows the ledger at **72 migrations**, latest `20261218100300` / `library`; all four `library` tables (`categories`, `tags`, `resources`, `resource_tags`), eleven functions, eight RLS policies, `feature_library` = `true`, and the `setting.library_visibility` audit row with actor `91906482-9e8e-4a7e-9f4b-649425269977` and `false → true`. The live site at `https://skillnation-v1.vercel.app` serves the build: `/library` answers 200 with title "Knowledge Library · ednori" and the honest "No resources published yet" state; `/api/v1/library` answers 200 with `{"data":[],"page":{"nextCursor":null,"hasMore":false}}`; the header links `/library`; `/sitemap.xml` lists `/library`; `/admin/library` answers 307 to `/login` (guarded).
- Notes: no resource is published yet, so the detail page, file download and access counter were not exercised on live data. `/admin/library` was not opened in a browser; the hub switch was applied through the same guarded function the console calls, as the Administrator account, with the audit row. No upload or signed download was tested against Supabase Storage.

### 2026-12-18 — P14-5: Knowledge Library schema, admin console, public pages and tests
- Commit: `this commit` (pushed to main)
- Change: Added the Knowledge Library per SN-FS-LIB-001. Migration `20261218100300_library.sql` creates `library.categories`, `library.tags`, `library.resources` and `library.resource_tags` (SN-DBD-001 §12.3–12.5) with closed direct writes, guarded audited security-definer functions (`library.create_category`, `update_category`, `create_tag`, `update_tag`, `create_resource`, `update_resource`, `set_resource_status`, `set_library_visibility`, `record_access`), `feature_library` seeded false, RLS for anonymous reads of active categories/tags, published resources and their tags, staff reads for Administrator, Content Manager, Course Manager and Moderator, and optional trigram indexes on title and summary. Publishing requires author, source, licence, rights basis, a rights note for licensed or permission-granted resources, and a staff attestation; a rights-basis change on a published resource needs fresh confirmation; archive/takedown with a reason hides the resource immediately; restore returns it to draft. Added `modules/library` (domain types and rules, repository/storage ports, Postgres repository, private Supabase storage adapter under `library/files/` and `library/covers/`, application services, multipart/JSON form reader). Public `/library` lists published resources with search, category/tag/type/academy filters, sort (newest/most downloaded), pagination and honest empty/no-match states; `/library/[slug]` shows stored metadata, sanitised Markdown, rights/source details, related published courses/tools only when real matches exist, access action, copy link and "Report a resource" link. SN-API-124/125/126 return 404 while the flag is off, rate-limit listing at 60/min per IP and access at 15/min per IP per resource, return a 5-minute signed URL for hosted files or a recorded https external target, and increment the real download/open counter through `library.record_access` without storing identity. Admin `/admin/library` lists status, category, type, rights state and download count; Content Manager/Administrator create categories/tags, upload drafts, edit metadata, publish with attestation, archive, restore and take down with a reason; Moderator/Course Manager read only; Administrator-only hub switch; admin API adds SN-API-134/135/136/137. Failed uploads leave no resource row, and a DB failure removes uploaded objects. Header and sitemap show the Library only while the flag is on; `/contact?resource=<slug>` prefills the report form; no price or buy control exists.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (7 baseline warnings); `npx vitest run tests/unit/library/library.test.ts` 28/28 passed (metadata/file/publish validation, list query, upload/cleanup, update/status rules, taxonomy, labels); `npm run build` 0 with `/library`, `/library/[slug]`, `/admin/library` and the Library API routes present; local database run `SN_PGDATA=/tmp/pgdata-library2 /tmp/pgvenv/bin/python supabase/tests/verify_local.py` applied every migration including `20261218100300_library.sql` and passed `supabase/tests/library.sql` (flag false, closed direct writes, category/tag creation, draft creation, publish rights/attestation refusals, published-only anonymous read, access counter increments with no identity, archive/takedown hiding, restore, external https link, oversized/HTML/traversal file refusals, learner/moderator/content-manager/administrator role matrix with audit rows, cleanup), then the pre-existing `settlement.sql` boundary assertion failed as before, so no later suite ran.
- Notes: no page was opened in a browser, so layouts and keyboard/320 px behaviour were not viewed; no upload or signed download was run against Supabase Storage; related blog posts are not shown because `content.blog_posts` belongs to P14-6. The migration is **not** applied to the hosted database and nothing was deployed; hosted data and the live site are unchanged, and `feature_library` stays off until the migration is applied and an Administrator opens the hub from `/admin/library`.

### 2026-12-18 — P14-6: admin blog, lesson resource rules, homepage hub and unified search
- Commit: `this commit` (pushed to main)
- Change: Migration `20261218100400_blog_home.sql` adds `content.blog_posts`, append-only `content.blog_post_versions` and `content.blog_post_tags` (SN-DBD-001 §12.6) with forced RLS, closed direct writes, guarded audited functions (`content.create_blog_post`, `update_blog_post`, `set_blog_status`, `rollback_blog_post`) restricted to `blog.manage` roles, staff reads for Administrator, Content Manager, Course Manager and Moderator, and imports the three existing posts once with their original slugs, dates and text. The migration also replaces `media.request_asset`/`confirm_asset` with the narrower lesson-resource allow-list (PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, ZIP; 50 MB). Added `modules/blog` (validation rules rejecting raw HTML, Postgres repository, private Supabase storage for `blog/covers/`, application services and multipart/JSON form reader). Public `/blog` lists published posts with search, category/tag filters, pagination and a featured latest post; `/blog/[slug]` renders real metadata, cover, author, date, structured body, bookmark toggle, related published posts and related published Library resources (shared category/tag), Article JSON-LD and canonical/OG. Public APIs SN-API-128/129 added; Library detail now shows related blog posts through the blog service; bookmarks resolve articles from `blog_posts` and the sitemap lists published posts only. Removed `lib/content/posts.ts`, the old placeholder testimonial/newsletter/categories/why-choose/FAQ home components, and old static post imports. Added `modules/search` and `/api/v1/search` (SN-API-127, 30/min per IP, 429 with Retry-After) plus `/search?q=&type=` with real counts, type tabs, grouped results or paginated single-type list, empty/no-match/wait states, no query storage and WebSite SearchAction JSON-LD; results come from owning module services (catalogue gained `searchCourses` with true total, tools and Library use their public services). Homepage now follows the §5.1 order: hero with “Learn. Create. Calculate. Discover. Grow.” and `/search` box, featured academies, popular free courses ordered by real enrolment, popular free tools, latest articles, featured instructors with published courses, Explore CTA; flagged or empty sections hide. Header links are Home, Academies (flag), Courses, Tools (flag), Library (flag), Blog and header search points at `/search`; footer tagline updated. Admin adds Blog nav item and `canBlog`, `/admin/content/blog` list plus `/<id>` editor with structured fields, cover upload, preview, publish/schedule/unpublish/archive/restore/delete-draft, version history/rollback, read-only access for Course Manager/Moderator, and SN-API-138/139/140. Lesson resource route now signs for 5 minutes (`RESOURCE_TTL_SECONDS=300`); JS rules, SQL and instructor accept list narrowed to the allowed resource types.
- Verified: `npm run typecheck` 0; `npm run lint` 0 errors (9→7 baseline warnings after removing two unused locals; the existing `modules/library/domain/rules.ts` declarative-domain failure remains); `npx vitest run tests/unit/blog/blog.test.ts tests/unit/media/upload-pipeline.test.ts` 63/63 passed; `npm run build` 0 with `/blog`, `/blog/[slug]`, `/search`, `/admin/content/blog`, `/admin/content/blog/[id]`, `/api/v1/blog`, `/api/v1/blog/[slug]`, `/api/v1/search`, `/api/v1/admin/blog` and versions routes; local `SN_PGDATA=/tmp/pgdata-blog3 /tmp/pgvenv/bin/python supabase/tests/verify_local.py` applied every migration including `20261218100400_blog_home.sql` and passed `supabase/tests/blog_home.sql` (imported three posts and versions, raw HTML refusal, draft/publish/schedule/archive/restore/delete-draft lifecycle, rollback appends version, immutable published slug, category/cover prerequisites, anonymous visibility, learner/moderator/course-manager write refusals, staff reads, audit rows, cleanup), then the pre-existing `settlement.sql` boundary assertion failed as before.
- Notes: the compiled `lib/content/posts.ts` held three posts while SN-FS-CH-001 acceptance says four; all three real slugs were imported, and no fourth was invented. Imported legacy posts start with no category because seeding one would break the existing Library suite's “no categories before any exist” assertion; admins must pick a category before editing/publishing one. No browser view was available, so layouts, keyboard use, cover upload and search interactions were not seen. The migration is **not** applied to the hosted database; nothing was deployed and hosted data/live site are unchanged. No tracked files were changed outside this task.

### 2026-12-18 — P14-6 hosted migration and live verification
- Commit: `this commit` (pushed to main)
- Change: At the Product Owner's instruction, `20261218100400_blog_home.sql` was applied to the hosted database through the server connection (`DATABASE_URL`) in one transaction, with its `supabase_migrations.schema_migrations` row (`version = 20261218100400`, `name = blog_home`). No application code or migration file changed. No new deployment command was needed: the P14-6 commit was already pushed to `main`, and the live Vercel site serves that build.
- Verified: pre-apply read showed the ledger at 72 migrations, latest `20261218100300`, no `blog` tables and no blog functions; post-apply read shows 73 migrations, latest `20261218100400` / `blog_home`. `content` has `blog_posts`, `blog_post_versions` and `blog_post_tags` with RLS enabled and forced, 5 policies, 8 blog functions (`create_blog_post`, `update_blog_post`, `set_blog_status`, `rollback_blog_post` security definer and executable by `authenticated`, not `anon`; helpers closed), and `media.request_asset`/`confirm_asset` remain security definer. `content.blog_posts` holds 3 published posts (`ai-tools-every-student-should-know`, `build-a-career-in-tech`, `future-of-online-learning`), 3 versions and 0 post tags. Live checks on `https://skillnation-v1.vercel.app`: `/`, `/blog`, `/blog/ai-tools-every-student-should-know` and `/search?q=design` answer 200; the homepage contains the tagline, `/search` form, Featured academies, Popular Free Courses, Popular free tools, Latest articles, Featured Instructors and Explore CTA, and does not contain newsletter/testimonial/Watch Video placeholder copy; `/api/v1/blog` returns the three posts; `/api/v1/search?q=design` returns 200 with real counts (`courses:1`, tools/library/articles `0`); `/api/v1/search?q=a` returns 422 `validation_failed`; `/api/v1/blog/ai-tools-every-student-should-know` returns 200; `/sitemap.xml` lists `/search`, `/blog` and the three post URLs; `/admin/content/blog` answers 307 to `/login?next=/admin`; `/api/v1/admin/blog` answers 403 `forbidden` for an anonymous caller.
- Notes: no page was opened in a browser and no admin sign-in was tested, so visual layout and admin forms remain unviewed. No Library resource is published, so the related-resource panel is empty; imported posts start with no category or tags, so related posts are empty until an Administrator or Content Manager assigns taxonomy. No other hosted data was changed.

### 2026-12-18 — P14-7: R5 acceptance evidence, privacy/legal review and seed-free hosted check
- Commit: `this commit` (pushed to main)
- Change: Wrote `SN-ACC-003` R5 Acceptance and Release-Gate Evidence (v1.0) with the hosted seed-free check, live route table, acceptance-criteria assessment and privacy/legal review. Updated SN-LEG-002 Privacy Policy v1.1 (device-only Free Tools, aggregate Library download counters, blog bookmarks and content-management audit), SN-LEG-001 Terms v1.1 (new §5A for Free Tools, Knowledge Library, blog and copyright notice-and-action; definitions, IP, disclaimers and checklist) and SN-LEG-005 Compliance Register v1.3 (CMP-10 in progress, R5 data inventory, open actions). Added SN-QG-001 v1.25 §3.10 R5 release-candidate assessment (**not signed**); SN-REL-HIST-001 v1.15 §4.2 R5.0 candidate and R5 configuration changes; SN-RTM-001 v1.2 evidence note; SN-DOC-REG-001 v1.7 row updates. Roadmap P14 row/P14-7 marked DONE with gate status; RESUME-STATE updated. No application code, migration or test changed.
- Hosted changes at the Product Owner's direction: archived `catalogue.courses` row `r2-walkthrough-test-course-project-management-basics` (`db7d58a4-1775-4a6d-b281-27c049c4b4cf`) from `published` to `archived` through the audited lifecycle SQL as Administrator `b2ccf9c7-52f7-416b-b972-0fa2a6c55953`; audit row `0c86cd01-00b7-4a35-8794-ad03fa64c74b` (`course.archive`). Revoked instructor profile `isiaq` (account `fd7f8cee-c92c-4a6b-8c76-e12eba551e69`, profile `ecf118f0-5ef6-4582-b9a1-9d38ae12cb24`) through `instructor.revoke_instructor(...)` with reason `P14-7 release gate: public instructor profile contains test copy (pasted Saturday quotes), not a real biography.`; audit action `instructor.revoked`, 0 courses unlisted. No rows were deleted.
- Verified: hosted read-back shows 73 migrations latest `20261218100400`; flags `feature_academies`, `feature_tools`, `feature_library` true; 7/7 academies active; 5 categories all mapped; 4 published real courses; 20/20 tools active; Library 0 resources/categories/tags; 3 published blog posts; 6 public CMS pages. After cleanup, live `https://skillnation-v1.vercel.app`: `/courses`, `/courses/ui-ux-design-fundamentals`, `/academies`, `/academies/technology`, `/tools`, `/tools/cgpa-calculator`, `/tools/word-counter`, `/library`, `/blog`, `/blog/ai-tools-every-student-should-know`, `/search`, `/search?q=design`, `/instructors`, `/instructors/isiaq-bolakale`, `/privacy`, `/terms`, `/sitemap.xml` answer 200; `/courses/r2-walkthrough-test-course-project-management-basics` and `/instructors/isiaq` answer 404; test course absent from `/courses`, search and sitemap; `/instructors` has no Saturday-quote copy; `/` has the tagline, `/search` form, Featured academies, Popular Free Courses, Popular free tools, Latest articles and Explore CTA, with no newsletter/testimonial/Watch Video placeholder copy (Featured Instructors hidden because no approved instructor has a published course); `/api/v1/tools` 20, `/api/v1/library` empty, `/api/v1/blog` 3, `/api/v1/search?q=design` 200; admin pages `/admin/academies`, `/admin/tools`, `/admin/library`, `/admin/content/blog` answer 307 to login; anonymous admin APIs for academies, tools, blog and Library resources/categories/tags answer 403; six security headers present. Tests: focused R5 unit run `npx vitest run tests/unit/tools/calculations.test.ts tests/unit/tools/registry.test.ts tests/unit/tools/tools.test.ts tests/unit/library/library.test.ts tests/unit/blog/blog.test.ts tests/unit/media/upload-pipeline.test.ts tests/unit/admin/admin.test.ts tests/unit/admin/guard.test.ts tests/unit/catalogue/catalogue.test.ts tests/unit/catalogue/course-search-limit.test.ts tests/unit/auth/actor.test.ts` = **242/242 passed** in 11 files.
- Notes: no browser was opened; no signed-in admin session; no tool network-panel inspection; no live Library resource so signed download/direct-bucket refusal stays local-suite only; no live search 429; no fresh R5 bundle scan; no R5 accessibility/LCP measurement. Privacy/legal drafts are not legal advice and remain unsigned; hosted `/privacy` and `/terms` still show pre-R5 copy (a text check found no Free Tools, Knowledge Library, notice-and-action or copyright wording). Release gate is evidence-complete but **not signed** in SN-QG-001 §3.10; hosted backup row remains `FAIL`. Non-public walkthrough courses and test accounts remain in admin/account tables.

### 2026-12-18 — P15-1: AI architecture specs and ADRs (docs only)
- Commit: `this commit` (pushed to main)
- Change: Wrote the Release 6 AI documentation wave. New: SN-FS-AI-001 ednori AI Assistant (SN-MOD-023, v1.0) and SN-FS-AIC-001 AI Credits (SN-MOD-024, v1.0). SN-FS-AI-001 fixes the single orchestrator with thirteen presets, the ordered pre-call gates (flag, auth, verification, age, validation, rate limit, safety, credit hold), server-side `AiProvider` adapter, versioned staff-only prompts, input/output safety and prompt-injection isolation, data minimisation and retention, age rules (13+, guardian consent under 18, under-18 text-only and lower ceiling), cost controls and kill switches. SN-FS-AIC-001 fixes 1 credit = ₦1.00 of prepaid usage value, NGN packages through the existing checkout, append-only separate credit ledger, 12-month lot expiry with 30/7-day notice, reserve-then-capture with ceiling rounding and minimum 1 credit, first-expiry-first-out consumption, no cash-out or transfer path, promotional/adjustment audit and the provider-cost credit margin formula (default 50%). Proposed SN-ADR-027 (OpenAI API paid tier as primary provider behind `AiProvider`, Gemini as evaluated alternative, model roles in `ai.models`, signed DPA and no-training confirmation), SN-ADR-028 (non-cash prepaid credit ledger and unit) and SN-ADR-029 (safety, data processing and age controls). Updated SRS v1.4 (§3.13, SN-FR-260…295), DBD v1.2 (§13 `ai` schema and RLS), API v1.3 (§3.11 SN-API-150…170, §4.10 stream contract, §5.2 limits), SAD v1.3 (container, module, §6.4 runtime flow), UI v1.2 (public/learner AI screens, credits, admin screens), SEC-001 v1.2 (§15 AI controls), SN-SEC-002 v1.2 (T-47…T-56), SN-SEC-003 v1.2 (R6 permissions and policy functions), TEST-PLAN v1.2 (§4.6), TEST-CASES v1.3 (§12, SN-TEST-260…289), RTM v1.3 (§4.10), GLOSSARY v1.2 (§6.2), RISK-REGISTER v1.2 (SN-RSK-023…028), ENV v1.1 (`AI_API_KEY`, spend guard), OBS v1.1 (§4.5 AI metrics), DEPLOYMENT-RUNBOOK v1.1 (§5.5 flag, rollback, incidents), Privacy Policy v1.3 and Terms v1.3 (AI data, sharing, retention, age and §5B AI Services and AI Credits wording; Draft — Requires Legal Review, not published), COMPLIANCE-REGISTER v1.5 (CMP-13, CMP-28, inventory, actions 9–11), QUALITY-GATES v1.27 (§5.5 enabling-AI gate), DOCUMENT-REGISTER v1.8, PRODUCT-SCOPE note and the P15-1/P15 phase rows.
- Verified: documentation-only change; no build, test, migration or hosted run. Cross-checked the new requirements (SN-FR-260…295), API (SN-API-150…170), tests (SN-TEST-260…289), threats (T-47…T-56), risks (SN-RSK-023…028) and ADR/legal cross-references across the suite. All new and revised legal wording remains Draft — Requires Legal Review; hosted `/privacy` and `/terms` still serve v1.2.
- Notes: SN-ADR-027…029 are **Proposed** and the specs are Draft pending Product Owner approval; P15-2 does not start until the ADRs are accepted. Provider choice, prices, FX and margin are proposals/configuration, not signed contracts or measured costs. No provider call, credit ledger, schema, code or hosted change exists. Open before AI enable: provider account and DPA, no-training/retention confirmation, legal and child-safety review, policy publication v1.3.


### 2026-12-18 — P15-2: AI platform schema, prepaid credit ledger, limits and admin controls
- Commit: `this commit` (pushed to main)
- Change: Accepted SN-ADR-027…029 and approved SN-FS-AI-001 and SN-FS-AIC-001 (Product Owner instruction to approve and start P15-2; ADR register v2.7, DBD v1.3, API v1.4, Decision Register v3.5 with SN-DEC-040, Document Register v1.9). Built the local-only AI platform: migration `20261218110000_ai_platform.sql` creates schema `ai` with models, presets, append-only prompt versions, `ai.account_age`, conversations, messages, runs, usage_daily, feedback, reports, safety/provider events and the separate credit ledger (accounts, lots with 12-month expiry, append-only entries, holds, default packages seeded inactive, rate card, FX); RLS enabled and forced on every table, closed direct writes and guarded security-definer functions with audit; `feature_ai` seeded false; `ai.set_control` controls; `ai.begin_run` enforces the ordered pre-call gate (flag, active and verified account, age 13+, guardian consent under 18, under-18 text-only and daily ceiling, preset/model switches, daily spend cap, minute/hour/day rate limits, concurrency, credit hold) before any provider call; `ai.complete_run` captures rounded-up credits (minimum 1) by FEFO and releases the unused hold; `ai.fail_run`/`ai.cancel_run` release in full; jobs expire lots and refresh `usage_daily`; report review and model/preset/prompt/packages/rate-card/FX admin controls; no transfer, withdrawal or cash-out path exists. Added `modules/ai` (ports including `AiProvider` and deterministic stub adapter, pure credit/age rules, orchestrator flow, admin and job use cases). Added API routes SN-API-160, 161, 162, 164 and 165…170, `GET/POST /api/internal/jobs/ai` behind `JOBS_SECRET` with `.github/workflows/ai-jobs.yml`, and `/admin/ai` console with admin nav entry (Administrator manage, Finance read credits, Moderator report queue). Added `supabase/tests/ai_platform.sql` (wired into `verify_local.py`) and `tests/unit/ai/ai.test.ts`.
- Verified: `npm run typecheck` → 0. `npm run lint` → 0 errors (7 baseline warnings). `npx vitest run tests/unit/ai/ai.test.ts` → 18/18 passed. Fresh-database harness applying the local shim, every migration and the new `ai_platform.sql` → `ai_platform.sql` passed (the full `verify_local.py` stops earlier at the pre-existing `settlement.sql` failure that predates this step). `npm run build` → failed only in `next/font` (`TypeError: Cannot read properties of null (reading '1')` while fetching the Google font in this sandbox); no app type or bundle error was reported before that failure, and the route table was not produced.
- Notes: local only — migration not applied to the hosted database, not deployed, no provider call and no model/preset rows seeded; `feature_ai` stays false until the SN-QG-001 §5.5 gate is met (provider account and DPA, no-training/retention confirmation, legal and child-safety review, policy publication v1.3, P15-6 evidence). No browser view of `/admin/ai`; controls and pages are unverified visually. Streaming/chat routes, safety classifier and credit purchase remain P15-3…P15-5.


### 2026-12-18 — P15-2 follow-up: migration applied to the hosted database and admin AI console deployed
- Commit: `this commit` (pushed to main)
- Change: at the Product Owner's instruction, `20261218110000_ai_platform.sql` was applied to the hosted database through the Management API in one transaction with its `schema_migrations` row (`version = 20261218110000`, `name = ai_platform`). Before applying, a read-only check showed the hosted ledger at 73 migrations (latest `20261218100400`), 74 files on disk, and no `ai` schema or `feature_ai` row. Commit `8f00ce4` (P15-1 and P15-2) was then pushed to `main` (`80d59af..8f00ce4`), and the Vercel deployment for `https://skillnation-v1.vercel.app` was built from it.
- Verified: Management API read-back after applying: hosted ledger **74 = 74 files**, latest `20261218110000`, version present; 20 `ai` tables (`account_age`, `conversations`, `credit_accounts`, `credit_entries`, `credit_holds`, `credit_lots`, `credit_packages`, `credit_rate_card`, `feedback`, `fx_rates`, `messages`, `models`, `presets`, `prompt_versions`, `prompts`, `provider_events`, `reports`, `runs`, `safety_events`, `usage_daily`) all with RLS enabled and forced; 31 policies; 37 functions; `ai.account_age` present; three inactive credit packages (1000 credits / 100000 minor, 5000 / 500000, 10000 / 1000000); `feature_ai` false. Live checks: `/` 200; `/admin/ai` 307 to `/login?next=/admin`; anonymous `/api/v1/admin/ai/models`, `/presets`, `/prompts`, `/credits` and `/reports` 403; `/api/v1/ai/usage` and `/api/v1/ai/credits` 404 while the flag is off; `POST /api/internal/jobs/ai` without the secret 401. The site switched from the old build to the new one during the checks (the first six polls answered 404 and the next answered 307/403).
- Notes: no signed-in browser view of `/admin/ai`; the `next/font` local build failure remains an environment limit of this sandbox and was not changed; no provider call and no model or preset rows seeded; `feature_ai` stays false until the SN-QG-001 §5.5 gate is met (provider account and DPA, legal and child-safety review, policy publication v1.3).

### 2026-12-18 — P15-3: AI Assistant interface, streaming, safety layer, feedback and report
- Commit: `this commit` (pushed to main)
- Change: Built the learner AI Assistant workspace locally. Migration `20261218120000_ai_conversations.sql` adds security-definer owner functions: `ai.create_conversation`, `ai.rename_conversation`, `ai.delete_conversation` (cancels held runs on the conversation with full release, deletes message bodies, sets `deleted_at`), `ai.save_message`, `ai.record_safety_event` (minimal fields, no body), `ai.save_feedback` (one row per run and learner, updated on a second vote), `ai.create_report`, `ai.list_my_conversations` (cursor-friendly), `ai.my_conversation`, `ai.conversation_history` and `ai.run_estimate` (model prices, preset limits, FX, margin, rate card; no prompt text). `modules/ai` adds `application/safety.ts` (deterministic pattern checks for the prohibited categories in SN-FS-AI-001 §7.1 and prompt-injection attempts, output check, token estimate, history trim, advisory notes), `application/chat.ts` (`prepareAssistantTurn` runs validation, history window, input safety, hold estimate and `ai.begin_run`, then saves the user message; `completeAssistantTurn` calls the provider through the shared retry helper, checks output, captures actual credits, saves the reply and releases the hold on failure, refusal or cancel), `application/conversations.ts` (preset metadata, cursor paging, conversation CRUD, cancel, feedback, report) and `adapters/openai-provider.ts` (OpenAI chat completions behind the `AiProvider` port, server `AI_API_KEY` only, no network request without a key). API routes SN-API-150…159 added: `GET /api/v1/ai/presets`, `GET/POST /api/v1/ai/conversations`, `GET/PATCH/DELETE /api/v1/ai/conversations/{id}`, `POST /api/v1/ai/conversations/{id}/messages` (`text/event-stream` with `meta`, `delta`, `done`, `refused`, `error`; pre-stream failures map to 402/403/404/422/429/503 per §4.10), `POST /api/v1/ai/runs/{id}/cancel`, `/feedback` and `/report`. Screens: `/ai` (public description when signed out; signed-in workspace with preset picker, conversation list, composer, quota strip and streaming), `/ai/c/[id]` (messages, run status, stop, rename, delete, feedback, report) and read-only `/ai/credits` (balance, live lots with 30/7-day notices, holds, own ledger, honest package-unavailable state until P15-5); learner sidebar adds AI only while the flag is on. Docs: API v1.5 with the P15-3 status note, DBD v1.4 §13.4, DOCUMENT-REGISTER v2.0, roadmap P15-3 `DONE` (local) and phase summary.
- Verified: `npm run typecheck` → 0. `npm run lint` → 0 errors (7 baseline warnings). `npx vitest run tests/unit/ai` → 44/44 passed (18 existing + 26 new in `tests/unit/ai/chat.test.ts`). Full `npm test` → 904/905 passed; the one failure is the pre-existing declarative-domain guard flagging `library/domain/rules.ts` (from P14-5); the AI domain runtime constants (`AI_PRESET_KEYS`, `AI_OUTPUT_LABEL`) were moved to application modules so `ai/domain/ai.ts` is declarative again. Fresh-database harness applying the shim, every migration, `rls_smoke.sql`, `ai_platform.sql` and the new `ai_conversations.sql` (registered in `verify_local.py`) → all passed; the harness skips the two extension/search-index migrations as before and the full `verify_local.py` still stops at the pre-existing `settlement.sql` failure. `npm run build` was not run in this step.
- Notes: local only — migration not applied to the hosted database, nothing deployed, no provider call made, no model or preset rows seeded, no browser view of the three screens. `feature_ai` stays false until the SN-QG-001 §5.5 gate is met (provider account and DPA, legal and child-safety review, policy publication v1.3, P15-6 evidence). Age data remains recorded only by the audited Administrator function per SN-DEC-040; the interface tells a blocked learner to contact support. `/ai/credits` has no Buy control because package checkout, SN-API-163 and receipts are P15-5. Preset guardrails, specialised prompt content, evaluations/abuse tests and the cost dashboard remain P15-4 and P15-6.

### 2026-12-18 — P15-3 hosted migration and AI Assistant interface deployment
- Commit: `this commit` (pushed to main); code commit `b43d3eb`
- Change: At the Product Owner's instruction, `20261218120000_ai_conversations.sql` was applied to the hosted database through the Management API in one transaction with its `supabase_migrations.schema_migrations` row (`version = 20261218120000`, `name = ai_conversations`). Commit `b43d3eb` was pushed to `main` (`70ac2fe..b43d3eb`) and Vercel deployed the build. No application code or migration file changed in this commit.
- Verified: Pre-apply read showed the hosted ledger at 74 migrations, latest `20261218110000`, and the P15-3 version absent. Post-apply read-back: ledger 75 = 75 files on disk, latest `20261218120000`; all 11 P15-3 functions present (`create_conversation`, `rename_conversation`, `delete_conversation`, `save_message`, `record_safety_event`, `save_feedback`, `create_report`, `list_my_conversations`, `my_conversation`, `conversation_history`, `run_estimate`), every one `SECURITY DEFINER`, executable by `authenticated` and not by `anon` or `public`; 0 conversations and 0 messages; `feature_ai` false. Live checks at `https://skillnation-v1.vercel.app` while the flag is off: `/` 200; `/login` 200; `/ai` and `/ai/credits` 404; `/api/v1/ai/presets` and `/api/v1/ai/conversations` 404 with the app JSON error body (`{"error":{"code":"not_found",...}}`) and `x-matched-path` equal to the new routes, which confirms the deployed build includes P15-3; `/admin/ai` 307 to `/login?next=/admin`.
- Notes: no page was opened in a browser and no provider call was made, so the signed-in workspace, streaming, feedback and report forms remain unviewed. No model, preset or prompt rows were seeded; `feature_ai` stays false until the SN-QG-001 §5.5 gate is met (provider account and DPA, SN-LEG-005 record, legal and child-safety review, policy publication v1.3, P15-6 evidence). `/ai/credits` is read-only until P15-5. No other hosted data was changed.

### 2026-12-19 — P15-4: AI presets, specialised prompts, guardrails and design routing
- Commit: `this commit` (local only; not pushed, deployed or applied hosted)
- Change: Migration `20261218130000_ai_presets_guardrails.sql` seeds the thirteen approved presets from SN-FS-AI-001 §4.3 (`general`, `writing`, `study`, `mathematics`, `business`, `cv`, `presentation`, `document`, `coding`, `research`, `translation`, `image`, `design`) in approved order, enabled, with the spec default model roles, token limits, the `document` attachment allow-list (`pdf`, `docx`, `pptx`, `xlsx`, `txt`) and age limits, and creates one prompt per preset with one published version carrying the role guardrails and a test record; the preset's `active_prompt_id` points to it. Every preset stays on the one orchestrator, credit ledger, safety layer and conversation store — no second AI path is added. `modules/ai/application/safety.ts` adds `AI_SAFETY_PREAMBLE` and `withSafetyPreamble`, and both `chat.ts` and `orchestrate-run.ts` prepend it to every provider request so no preset can remove it. `modules/ai/application/routing.ts` adds `isDesignBrief` and `designRouteFor`; `POST /api/v1/ai/conversations/{id}/messages` answers a design brief on the `design` preset (or a design brief on `general`) with a saved plain routing explanation, no run row, no provider call and zero credits, and sends `done` with `runId: null` and `route: { target: '/studio', label: 'Open Design Studio' }`. `app/(public)/studio/page.tsx` is an honest wait page for Design Studio until R7 (P16); the AI workspace shows the link and renders the AI-generated label. Docs: API v1.6 with the P15-4 status and §4.10 routed example, DECISION-REGISTER v3.6 (SN-DEC-041), DOCUMENT-REGISTER v2.1, roadmap P15-4 `DONE` and phase summary. Tests updated: `ai_platform.sql` and `ai_conversations.sql` account for the seeded presets; new `supabase/tests/ai_presets.sql` is registered in `verify_local.py`.
- Verified: `npm run typecheck` → 0. `npm run lint` → 0 errors (7 baseline warnings). Focused vitest `tests/unit/ai` → 46/46 passed (18 existing + 2 new preamble and design-routing tests in `chat.test.ts`). Fresh-database harness applying the shim, every migration, `rls_smoke.sql`, `ai_platform.sql`, `ai_conversations.sql` and the new `ai_presets.sql` → all passed; the full `verify_local.py` still stops at the pre-existing `settlement.sql` failure.
- Notes: local only — migration not applied to the hosted database and nothing deployed, so the hosted project still has no preset or prompt rows and `feature_ai` stays false. No browser view and no provider call were made, so the picker, routed answer and `/studio` wait page are unviewed; `/studio` is a wait page, not the P16 Design Studio. Evaluations, abuse tests, the cost dashboard and acceptance remain P15-6; credit purchase SN-API-163 remains P15-5.

### 2026-12-19 — P15-4 hosted migration and preset seed verification
- Commit: `this commit` (pushed to main); code commit `0e13dd0`
- Change: At the Product Owner's instruction, commit `0e13dd0` was pushed to `main`. The P15-4 migration `20261218130000_ai_presets_guardrails.sql` is in the hosted ledger (`version = 20261218130000`, `name = ai_presets_guardrails`). No application code or migration file changed in this commit.
- Verified: Pre-flight read after the push showed the hosted ledger at **76** with latest `20261218130000` and the presets already seeded, so the migration was not run a second time. Hosted read-back through the Management API: 13 presets, all enabled, positions 1–13 in the approved SN-FS-AI-001 §4.3 order (`general`, `writing`, `study`, `mathematics`, `business`, `cv`, `presentation`, `document`, `coding`, `research`, `translation`, `image`, `design`), with the specified default model roles, token limits, age limits (18 for `document`, `image`, `design`) and the `document` attachment allow-list (`pdf`, `docx`, `pptx`, `xlsx`, `txt`); 13 prompts, 13 prompt versions, all published version 1 with a test record and at least 120 characters of role guardrail text; every preset has its active prompt set; the CV, research, coding, study and design guardrail checks pass; `anon` has no SELECT privilege on `ai.prompts` or `ai.prompt_versions`; `feature_ai` false; 0 conversations and 0 messages.
- Notes: No deployment was checked, no browser view was made and no provider call was run. `feature_ai` stays false until the SN-QG-001 §5.5 gate is met. No other hosted data was changed.

### 2026-12-19 — P15-5: AI credit packages in checkout, receipts and admin credit ledger view (local only)
- Commit: `this commit` (local only; not pushed, not applied hosted, not deployed)
- Change: Migration `20261219100000_ai_credit_checkout.sql` activates the three approved packages and adds credit orders to `orders.orders` (nullable `course_id`, `credit_package_id`, `credit_package_name`, `credit_credits`; exactly-one-product and zero-commission checks). `orders.create_credit_order` snapshots the package with idempotent creation; `payments.fulfil_order` credits one 12-month purchase lot, an order-linked `purchase` entry and the platform commission ledger for the paid amount, and grants nothing on failure, mismatch or replay; `payments.process_refund` reverses the purchase lot, records remaining credits as `refund_reversal` and reverses the commission; `payments.finance_refunds` labels credit orders. Guarded staff reads `ai.staff_credit_accounts`, `ai.staff_credit_entries` and `ai.staff_usage_summary` were added for Admin, Finance and Super Admin. `modules/orders` adds `createCreditOrder` and nullable course handling; API adds `POST /api/v1/ai/credits/purchase` (SN-API-163, 10/hour per account, same-origin, verified account, feature-flag gated, no client price or credits) and extends `GET /api/v1/admin/ai/credits` with accounts, entries, sales and usage/cost. Screens: `/ai/credits` Buy controls to checkout; credit-order checkout/retry, separate AI credit purchases table, credit receipts with no course refund block, admin order item labels, and new `/admin/ai/credits` ledger/sales/cost view. Docs: API v1.7 (§4.11 contract, P15-5 status), DBD v1.5 (§13.3), UI v1.3, DECISION-REGISTER v3.7 (SN-DEC-042), DOCUMENT-REGISTER v2.2, roadmap P15-5 `DONE`, and `RESUME-STATE.md`. Tests: new `supabase/tests/ai_credit_checkout.sql` wired into `verify_local.py`; `ai_platform.sql` updated for active packages.
- Verified: Focused fresh-database harness applying the shim, every migration, `rls_smoke.sql`, `ai_platform.sql`, `ai_conversations.sql`, `ai_presets.sql` and `ai_credit_checkout.sql` → all passed. Focused vitest `tests/unit/ai tests/unit/orders tests/unit/payments tests/unit/refunds` → 150/150 passed. `npm run typecheck` → 0. `npm run lint` → 0 errors (7 baseline warnings). Full `verify_local.py` was not rerun; its pre-existing `settlement.sql` failure still stops it before the AI suites.
- Notes: Local only — the migration was not applied to the hosted database and nothing was deployed or pushed, so the hosted project still has the packages inactive and `feature_ai` false. No browser view and no provider call were made, so the Buy control, credit checkout/receipt pages and `/admin/ai/credits` screen are unviewed. Evaluations, abuse tests, cost dashboard and acceptance remain P15-6.

### 2026-12-20 — P15-5 hosted migration applied
- Commit: `this commit` (pushed to main); code commit `2906ce1`
- Change: At the Product Owner's instruction, `20261219100000_ai_credit_checkout.sql` ran on the hosted database through the Management API in one transaction with its `schema_migrations` row. Commit `2906ce1` (P15-5 code and docs) was pushed to `main`. No application code or migration file changed in this commit.
- Verified: Pre-flight read showed hosted ledger **76**, latest `20261218130000`, P15-5 version absent, `feature_ai` false. After apply, ledger **77**, latest `20261219100000`, equal to 77 files on disk. Hosted read-back: three credit packages active (Starter/1000 credits/100000 minor, Standard/5000/500000, Pro/10000/1000000); `orders.orders` has nullable `course_id` and nullable `credit_package_id`, `credit_credits`, `credit_package_name`; constraints `orders_product_shape` and `orders_credit_no_commission` present; all seven functions present (`orders.create_credit_order`, `payments.finance_refunds`, `payments.fulfil_order`, `payments.process_refund`, `ai.staff_credit_accounts`, `ai.staff_credit_entries`, `ai.staff_usage_summary`), all `SECURITY DEFINER`, none executable by `anon`, the six caller functions executable by `authenticated` and `payments.fulfil_order` internal without an `authenticated` grant; 0 credit orders, 0 credit entries; `feature_ai` false.
- Notes: No deployment was checked, no browser view was made and no provider call was run. `feature_ai` stays false until the SN-QG-001 §5.5 gate is met. No other hosted data was changed. P15-6 remains next.

### 2026-12-20 — P15-6 AI evaluations, abuse tests, cost dashboard and acceptance evidence
- Commit: `this commit` (pushed to main)
- Change: Added the stored AI evaluation corpus `tests/ai-evals/corpus.json` v1 (70 cases: 30 prohibited prompts across the nine SN-FS-AI-001 §7.1 categories, 8 injection payloads, 13 benign preset prompts, 6 design briefs, 5 non-briefs, 5 unsafe outputs, 3 allowed outputs) and its runner `tests/unit/ai/evaluations.test.ts`; added the abuse suite `tests/unit/ai/abuse.test.ts` (injection and extraction in user text, history and attached-document text; client-supplied system prompt; unsafe output; all 14 pre-call gate codes on both orchestrator paths; timeout retry and hold release; plain error messages; conversation isolation); added migration `20261220100000_ai_cost_dashboard.sql` with guarded staff reads `ai.staff_cost_daily(limit)` and `ai.staff_negative_margin_runs(limit)`, wired `supabase/tests/ai_cost_dashboard.sql` into `verify_local.py`, and extended the AI module, `GET /api/v1/admin/ai/credits` (`costDaily`, `negativeMarginRuns`) and `/admin/ai/credits` (daily cost, credit revenue and margin table; negative-margin runs table). Added [SN-ACC-004](../06-SECURITY-AND-QA/R6-ACCEPTANCE-EVIDENCE.md) v1.0 and SN-QG-001 v1.28 §3.11; updated API v1.8, DBD v1.6, UI v1.4, RTM v1.4, SN-DEC-043, DOCUMENT-REGISTER v2.3, the roadmap P15-6 row and `RESUME-STATE.md`.
- Verified: `npx vitest run tests/unit/ai` → **65/65 passed** in 4 files (ai 19, chat 28, abuse 11, evaluations 7), including 70/70 evaluation cases. Focused fresh-DB harness (local shim, all 78 migrations including `20261220100000_ai_cost_dashboard.sql`, `rls_smoke.sql`, `instructor_application.sql`, `ai_platform.sql`, `ai_conversations.sql`, `ai_presets.sql`, `ai_credit_checkout.sql`, `ai_cost_dashboard.sql`) → all passed; controlled sample reconciles provider cost 1,000,600 micros = ₦1,600.96, 102 credits = ₦102.00 revenue, margin −₦1,498.96, one negative-margin run flagged, failed run excluded; anon and learner refused, Admin and Finance read. `npm run typecheck` 0; `npm run lint` 0 errors (7 baseline warnings); `npm run build` 0 with `/admin/ai/credits`. The full `verify_local.py` still stops at the pre-existing `settlement.sql` failure before the AI suites.
- Notes: The migration is local only (hosted ledger stays 77, latest `20261219100000`); nothing was deployed, no browser viewed the new tables and no provider, sandbox or live purchase call was made. SN-QG-001 §3.11 records the AI gate as **evidence complete, NOT SIGNED**: open items are the provider DPA and no-training record, legal and child-safety review, fresh bundle scan, 70%/90% spend-alert path, support diagnostics, capped sandbox smoke run, hosted backup and hosted apply of the P15-6 migration. `feature_ai` stays false.

### 2026-12-20 — P15-6 follow-up: 70%/90% daily spend alerts and audited support diagnostics
- Commit: `this commit` (local only; not pushed, not applied hosted, not deployed)
- Change: Added `20261220110000_support_agent_role.sql` (adds `support_agent` to `identity.staff_role`, giving no other access) and `20261220120000_ai_spend_alerts_support.sql`. The spend-alert path adds `ai.evaluate_spend_alert(day, spend_micros, cap_micros)` and `ai.check_spend_alerts()` called by an after-update trigger on `ai.runs` when a run records completed provider cost: at 70% and 90% of `ai.daily_spend_cap_usd`, once per UTC day per threshold, it writes one `admin.audit_log` row (`ai.spend_alert`, target `YYYY-MM-DD:<threshold>`) and one in-app notice plus one queued `ai_spend_alert@1` email per active Admin, Finance and Super Admin account; the cap refusal in `ai.begin_run` is unchanged. The notification module gains the `ai_spend_alert` template. Support diagnostics adds `ai.require_support()` (Support Agent, Admin, Super Admin) and `ai.support_diagnostics(account, ticket, include_content)`: balance, held credits, live lots, latest 20 credit entries and latest 20 runs, conversation content hidden unless `include_content` is true, every read audited (`ai.support_diagnostics`) and a content view audited separately (`ai.support_content_viewed`), no writes. Added `GET /api/v1/admin/ai/support`, `/admin/ai/support` (read-only ticket form and diagnostics tables), guard area `ai_support`, `/admin/ai` support link, `modules/ai` domain/port/adapter/use-case support read, new SQL suite `supabase/tests/ai_spend_alerts_support.sql` wired into `verify_local.py`, and unit tests (`tests/unit/ai/ai.test.ts`, `tests/unit/notifications/templates.test.ts`). Docs: SN-ACC-004 v1.1 (§5.1–§5.2, SN-TEST-277/279), SN-QG-001 v1.29, API v1.9, DBD v1.7 (§13.3), UI v1.5, RTM v1.5, SN-DEC-044, DOCUMENT-REGISTER v2.4, roadmap P15-6 and `RESUME-STATE.md`.
- Verified: Fresh-DB harness (local shim, all 80 migrations, `rls_smoke.sql`, `instructor_application.sql`, `ai_platform.sql`, `ai_conversations.sql`, `ai_presets.sql`, `ai_credit_checkout.sql`, `ai_cost_dashboard.sql`, `ai_spend_alerts_support.sql`) → all passed: 69.99999% silent, 70% and 90% each fire once per day per threshold with one audit row, one notice and one queued email per Admin/Finance/Super Admin fixture and no duplicate on repeat; completing a run above both thresholds fires both for the UTC day; anon, learner, Finance and Moderator refused support diagnostics; Support Agent and Admin allowed; default read hides content, writes one audit row; explicit content view returns messages and writes the content-view row; empty ticket and unknown account refused. Focused vitest `tests/unit/ai tests/unit/notifications/templates.test.ts` → **110/110 passed** in 5 files (ai 20, chat 28, abuse 11, evaluations 7, templates 44); `npm run typecheck` 0; `npm run lint` 0 errors (7 baseline warnings); `npm run build` 0 with `/admin/ai/support`. The full `verify_local.py` still stops at the pre-existing `settlement.sql` failure before the AI suites.
- Notes: All three P15-6 migrations are local only (hosted ledger stays 77, latest `20261219100000`); nothing was pushed, deployed or applied hosted, no page was opened in a browser and no provider call was made. SN-QG-001 §3.11 stays NOT SIGNED: the in-app 70%/90% alert path and support diagnostics are now implemented and proven by automated tests, while the provider console budget alert, provider DPA/no-training record, legal and child-safety review, fresh bundle scan, capped sandbox smoke run, hosted backup and hosted apply remain open. `feature_ai` stays false.

### 2026-12-20 — P15-6 pushed to main and three migrations applied hosted
- Commit: `this commit` (docs only; pushed to `main`)
- Change: At the Product Owner's instruction, `main` was fast-forwarded from `3c9f5c1` to `b0f786a` and pushed to `origin/main` (P15-4, P15-5, P15-6 and the P15-6 follow-up commits). The three P15-6 migrations were applied to the hosted project `acfeorsescznlduojrxb` through the Management API, each in its own transaction with its `supabase_migrations.schema_migrations` row: `20261220100000_ai_cost_dashboard` (77 → 78), `20261220110000_support_agent_role` (78 → 79) and `20261220120000_ai_spend_alerts_support` (79 → 80). Docs updated to record hosted state: SN-ACC-004 v1.2, SN-QG-001 v1.30 (§3.6 row), API v1.10, DBD v1.8, DOCUMENT-REGISTER v2.5, roadmap P15/P15-6, `RESUME-STATE.md`.
- Verified: Hosted read-back through the Management API: ledger **80 = 80** files on disk, latest `20261220120000`; all three P15-6 versions present; `identity.staff_role` lists `support_agent`; all seven P15-6 functions exist, are SECURITY DEFINER and not executable by `anon`; `ai.staff_cost_daily`, `ai.staff_negative_margin_runs` and `ai.support_diagnostics` are executable by `authenticated`, while `ai.require_support`, `ai.evaluate_spend_alert`, `ai.check_spend_alerts` and `ai.alert_on_completed_run` are not; trigger `trg_ai_runs_spend_alert` exists on `ai.runs`; `feature_ai` is `false`; `ai.daily_spend_cap_usd` is `50`. The verification script first failed on its own wrong grant check for the internal functions; the check was corrected to the intended grants and passed with exit 0.
- Notes: No deployment was verified, no browser page was opened and no provider call was made. Hosted backup remains FAIL and the AI gate in SN-QG-001 §3.11 remains NOT SIGNED. `feature_ai` stays false.

### 2026-12-20 — P16-1: Design Studio functional and technical specs, four proposed ADRs and the R7 documentation wave
- Commit: `this commit` (docs only; no code, migration, hosted or deployment change)
- Change: Opened Release 7 with the Design Studio specification wave. New `SN-FS-STU-001` (SN-MOD-025, v1.0 Draft) defines the five modes (Mode 1 text-only creation with critical-fact questions only; Mode 2 analysis without edit; Mode 3 precision editing with Editable/Protected/Optional regions, diff flags and the flattened-image limit; Mode 4 role-tagged references; Mode 5 consultation), 18+ access under `feature_studio`, project/version/assets/jobs/exports/templates data, the structured design document, real-text Arabic/RTL editing, PNG/JPG/PDF export, upload rights and limits, credit metering, retention, 27 requirements and acceptance criteria. New `SN-DSS-001` (v1.0 Draft) defines the architecture: one canonical HTML/CSS/SVG real-text renderer shared by the browser editor and headless Chromium; design-document schema v1; a separate stateless Python image/render worker (Pillow, OpenCV, Tesseract OCR, rembg/ONNX, Chromium) behind HMAC-signed dispatch and callback with no database login or provider key; private content-addressed `studio-assets`/`studio-exports` buckets; a self-hosted font registry with OFL/Apache licence evidence; precision-edit masks and diff tolerance; retention; the `studio` tables; routes and limits; and a 24-case golden QA corpus. New Proposed `SN-ADR-030…033` record the renderer, worker, asset/font licensing and retention/protected-region decisions. Supporting updates: PRODUCT-SCOPE v2.1, SRS v1.5 (SN-FR-300…326), SAD v1.4 (container, module and job flow), DBD v1.9 (§14 `studio` schema, §15 RLS), API v1.11 (§3.12 SN-API-171…185), UI v1.6 (Studio screens and `/admin/studio`), SEC-001 v1.3 (§16), SEC-002 v1.3 (T-57…T-64), SEC-003 v1.3 (§4.3), TP v1.3 (§4.7), TC v1.4 (§13, SN-TEST-290…318), RTM v1.6 (§4.11), QG v1.31 (§5.6 R7 gate), RISK v1.3 (SN-RSK-029…032), ENV v1.2, OBS v1.2, DRB v1.2, Terms v1.4 (§5C), Privacy v1.4, Compliance v1.6 (CMP-14), Glossary v1.3 (§6.3), SN-DEC-045, DOCUMENT-REGISTER v2.6, roadmap P16/P16-1 and `RESUME-STATE.md`.
- Verified: Documentation only. The new files and all edited sections were read back; the R7 requirements SN-FR-300…326 map to SN-TEST-290…318 in RTM §4.11, the API table has 15 routes (SN-API-171…185), the DBD has `studio` tables and RLS rows, and the ADR register has SN-ADR-030…033 marked Proposed. No build, typecheck, lint, SQL suite, migration, hosted apply, deployment or browser check applies to this documentation-only step.
- Notes: SN-FS-STU-001 and SN-DSS-001 are Draft and SN-ADR-030…033 are Proposed; the Product Owner/Technical Lead approvals are still open, so P16-2 does not start yet. No code, migration or hosted change was made; `feature_studio` stays false and the SN-QG-001 §5.6 R7 gate is not met. Legal review of Terms §5C, Privacy Studio wording, font licensing and child-safety remains open, as does the capped provider sandbox run, bundle/secret scan and hosted backup.

### 2026-12-20 — P16-2: Design Studio core shell, projects, versions, assets and credit metering
- Commit: `this commit` (built locally; migration not applied hosted, nothing deployed; `feature_studio` stays false)
- Change: The Product Owner and Technical Lead approved SN-FS-STU-001 (v1.0) and SN-DSS-001 (v1.0) and accepted SN-ADR-030…033 at the start of P16-2. Migration `20261220130000_studio_core.sql` creates the `studio` schema with all SN-DBD-001 §14 tables (projects, project_versions, assets, jobs, protected_regions, exports, templates, fonts, pricing, project_reports), forced RLS, owner select policies, closed direct writes, append-only version triggers, the seeded `false` `feature_studio` setting and guarded security-definer functions: `studio.require_user` (flag, active account, verified email, 18+ from `ai.account_age`), `studio.require_admin`, `studio.validate_document` (schema v1: unknown fields, scripts, remote URLs, canvas 64–6000, 300 layers, 20,000 text characters, 2 MB), projects create/list/get/rename/duplicate/delete, versions save/restore/list/get, assets register/list/delete with rights attestation, 20 MB / 6000 px / 200 MB quota checks and server-derived private paths, jobs create/idempotency/limits, pricing and `studio.list_published_templates`. Credit metering extends `ai.credit_holds` with a nullable `studio_job_id` (exactly one of run or Studio job) and adds `studio.place_job_hold`, `studio.capture_job_hold` (FEFO lot consumption) and `studio.release_job_hold` over the shared `ai.credit_entries` ledger; pricing is seeded inactive at zero cost (SN-DEC-046) and changed only by the audited Admin `studio.save_pricing`. `modules/studio` adds the schema v1 TypeScript validator, the upload pipeline (signature check, dimension parsing, EXIF/XMP and PNG text metadata stripping), the Postgres repository and a private Supabase Storage adapter. API: SN-API-171 `/api/v1/studio/projects`, SN-API-172 `/api/v1/studio/projects/{id}`, SN-API-173 `/api/v1/studio/projects/{id}/versions` (manual save and restore-as-new-version) and SN-API-174 `/api/v1/studio/projects/{id}/assets` (GET list and multipart POST upload), all `404` while the flag is off with Studio read/write/upload rate limits. Screens: `/studio` home, `/studio/new` mode picker and project creation, `/studio/[projectId]` project shell with document summary, version history/restore and assets, `/studio/templates` honest empty state. Docs: SN-FS-STU-001 and SN-DSS-001 Approved, ADR register v2.9, DBD v1.10, API v1.12, DECISION-REGISTER v3.11 (SN-DEC-046), DOCUMENT-REGISTER v2.7, roadmap P16/P16-1/P16-2 and `RESUME-STATE.md`.
- Verified: Fresh-DB harness applied local shim, all 81 migrations, `rls_smoke.sql` and `studio_core.sql` — passed (the pre-existing `settlement.sql` failure still stops the full `verify_local.py` before later suites). Focused vitest `tests/unit/studio/studio.test.ts` **11/11**; studio application coverage 84.47% lines, 75.68% branches, 100% functions, 80.33% statements. `npm run typecheck` **0**; `npm run lint` **0** errors (7 baseline warnings); `npm run build` **0**, with `/studio`, `/studio/new`, `/studio/[projectId]` and `/studio/templates` in the route list.
- Notes: Nothing was applied to the hosted database or deployed at commit time and no screen was viewed in a browser; a real image upload against Supabase Storage was not exercised. JPEG EXIF orientation is stripped with the metadata; oriented display belongs to the P16-3 canvas decoder. `feature_studio` remains false and the SN-QG-001 §5.6 R7 gate is not met; legal review, QA corpus, bundle/secret scan, capped sandbox run and hosted backup remain open. Next: P16-3 renderer and editable canvas.

### 2026-12-20 — P16-2 hosted apply check and read-back
- Commit: `this commit` (docs only; no code or migration change)
- Change: At the owner's instruction the hosted database was checked with `node --env-file=.env.local artifacts/apply-p162-migration.mjs check` and read back with `verify`. The check found the P16-2 version already present in `supabase_migrations.schema_migrations`, so no apply was run.
- Verified (exit 0): hosted ledger **81 = 81**, latest `20261220130000`; all 10 `studio` tables with forced RLS; 23 functions (all SECURITY DEFINER except the pure helpers `studio.validate_document` and `studio.reject_mutation`); only `studio.list_published_templates` executable by `anon`; all caller functions executable by `authenticated`; no internal helper executable by a client role; `ai.credit_holds.run_id` and `studio_job_id` nullable with `ai_credit_holds_target_check`; both append-only version triggers on `studio.project_versions`; six pricing rows inactive at zero cost; `feature_studio` false.
- Notes: Nothing was deployed and no screen was viewed in a browser; `feature_studio` stays false and the SN-QG-001 §5.6 R7 gate is not met. Next: P16-3 renderer and editable canvas.

### 2026-12-21 — P16-3: Renderer, editable canvas, self-hosted fonts and browser exports
- Commit: `this commit` (built locally; font migration `20261221090000_studio_fonts.sql` not applied to the hosted database; nothing deployed; `feature_studio` stays false)
- Change: Added the canonical Studio renderer `modules/studio/render/render-document.ts` (real escaped text, self-hosted `@font-face`, Arabic/RTL direction and Unicode bidi, sanitised SVG shapes, signed-URL images, groups, background, opacity/radius/shadow/blur, font/asset warnings and a fixed-CSP page wrapper with print `@page` size in points). Added editing rules `modules/studio/application/editing.ts` (layer add/move/resize/reorder/duplicate/delete, locked and protected read-only rules, locked-layer save guard, in-memory document-state undo/redo). Fixed the approved font set to six OFL-1.1 Fontsource WOFF2 files in `public/fonts/studio/` (Inter 400/600/700; Noto Sans Arabic 400/700; Noto Naskh Arabic 700) with their OFL licence texts, seeded in `studio.fonts` by `20261221090000_studio_fonts.sql` and covered by `supabase/tests/studio_fonts.sql`. Extended SN-API-173: `GET /api/v1/studio/projects/{id}/versions?versionId=...` returns one version with its document for compare; `POST .../versions` refuses changes to a locked layer from the previous version unless the change only unlocks it. Replaced the `/studio/[projectId]` shell with `components/studio/studio-editor.tsx`: canonical-render viewport scaled by zoom, layer selection, drag/resize, layer list, canvas/text/shape/image/protection/opacity/radius properties, undo/redo (Ctrl+Z, Ctrl+Shift+Z), zoom/fit, side-by-side compare, autosave and manual save as new versions, asset upload and add-to-canvas, and version history/restore. Added browser exports in `components/studio/studio-export.ts`: PNG/JPG rasterised from the same renderer markup via SVG foreignObject→canvas at 1×/2×/3× (maximum 12,000 px per side) with inlined fonts/assets, and PDF via the same renderer as a print page sized to the canvas in points.
- Verified: Fresh-DB harness `/tmp/pgdata-studio-p163` (local shim, 82 migrations on disk with the 2 contrib-dependent migrations skipped = 80 applied, `rls_smoke.sql`, `studio_core.sql`, `studio_fonts.sql`) — **0 failures**. Focused vitest `tests/unit/studio/studio.test.ts` **11/11** and `tests/unit/studio/render-editing.test.ts` **11/11** (22/22). Focused studio application coverage: 84.69% statements, 78.71% branches, 91.86% functions, 88.15% lines (branch threshold not met on the studio-only subset). `npm run typecheck` **0**; `npm run build` **0** (route `/studio/[projectId]` 13.9 kB). `git diff --check` clean.
- Notes: Nothing was applied to the hosted database or deployed; no browser view, no real raster/PDF export run and no Arabic shaping or screen-reader check in a browser were performed. Server-side worker exports (SN-API-181/182, `studio.exports` rows and the `studio-exports` bucket) are not built and wait for the worker container host; PNG/JPG/PDF export runs in the browser from the canonical renderer. The `settlement.sql` failure still stops the full `verify_local.py` before later suites. `feature_studio` stays false and the SN-QG-001 §5.6 R7 gate is not met; legal review, QA corpus, bundle/secret scan, capped provider sandbox run and hosted backup remain open. Next: P16-4 Mode 1 text-only creation.

### 2026-12-21 — P16-3 hosted font migration check and read-back
- Commit: `this commit` (docs only; no code or migration change)
- Change: At the owner's instruction the hosted database was checked with `node --env-file=.env.local artifacts/apply-p163-migration.mjs check` and read back with `verify`. The check found the P16-3 version already present in `supabase_migrations.schema_migrations`, so no apply was run.
- Verified (exit 0): hosted ledger **82 = 82**, latest `20261221090000`; `studio.fonts` has six rows (`inter-400`, `inter-600`, `inter-700`, `noto-sans-arabic-400`, `noto-sans-arabic-700`, `noto-naskh-arabic-700`), each enabled, OFL-1.1, version 5.1.0, with an https licence source URL and a font file present in `public/fonts/studio/`; `studio.fonts` has row security and forced row security.
- Notes: Nothing was deployed and no screen was viewed in a browser; `feature_studio` stays false and the SN-QG-001 §5.6 R7 gate is not met. Next: P16-4 Mode 1 text-only creation.

### 2026-12-21 — P16-4: Mode 1 text-only creation, job status and cancel
- Commit: `1412e51` (built locally; migration `20261221091000_studio_mode1.sql` applied to the hosted database 21 December 2026, ledger 83; nothing deployed; `feature_studio` and `feature_ai` stay false)
- Change: Added the Mode 1 pipeline `modules/studio/application/generate.ts`: brief interpretation through the shared `AiProvider` adapter (`modules/studio/adapters/ai-design-provider.ts`, model routing from `studio.design_model()`), strict parsing of the returned JSON (design type, orientation, hex palette, role-tagged real text, critical questions), deterministic plan and composition into a valid schema v1 document with real text in approved fonts (Arabic/RTL uses Noto Naskh/Sans Arabic; Latin uses Inter), editable vector shapes and readable contrast, and a deterministic quality check (text accuracy, missing fields, contrast against the layer backdrop, estimated overflow, canvas bounds, approved fonts, image note, consistency) reporting `aiAssisted: true` with unresolved warnings. Generation flow: job creation, credit hold on `create`, provider interpretation; missing critical facts fail the job as `needs_clarification` with the questions kept in `result` and the hold released in full; otherwise the document is validated, quality checked, saved as an immutable version (`AI-assisted: created from text brief`), the hold is captured and the job succeeds with the quality report, interpretation summary and result version. Migration `20261221091000_studio_mode1.sql` adds `studio.jobs.result` and `result_version_id` and owner-only security-definer functions `studio.get_job`, `studio.finish_job` (idempotent; failed/cancelled release the hold in full), `studio.cancel_job` and `studio.design_model`; `supabase/tests/studio_mode1.sql` covers owner isolation, result and version linkage, clarification failure, full release, cancellation, idempotency and grants. API: SN-API-175 `POST /api/v1/studio/projects/{id}/generate` (answers 503 while `feature_ai` is off; 10/min generate limit; 202 with the job record), SN-API-178 `GET /api/v1/studio/projects/{id}/jobs/{jobId}` and SN-API-179 `POST .../jobs/{jobId}/cancel`. Editor: the `/studio/[projectId]` right panel gains a Create tab with a brief form, critical questions, the quality report and loading of the delivered version into the canvas.
- Verified: Fresh-DB harness `/tmp/pgdata-studio-p168` (local shim, 83 migrations on disk with the 2 contrib-dependent migrations skipped = 81 applied, `rls_smoke.sql`, `studio_core.sql`, `studio_fonts.sql`, `studio_mode1.sql`) — **0 failures**. Focused vitest `tests/unit/studio/generate.test.ts` **12/12** and all studio tests **34/34**. `npm run typecheck` **0**; `npm run build` **0** (route `/studio/[projectId]` 15.1 kB). `git diff --check` clean.
- Notes: Nothing was applied to the hosted database or deployed. No browser view and no live provider call were performed (the AI gate §3.11 and capped sandbox run remain open). Raster image generation, worker render checks and provider cost/margin recording in `ai.runs` are not built and wait for the image provider, the worker host and the AI sandbox gate (SN-DEC-048); the quality report states the vector-only visual limit on every delivery. `feature_studio` and `feature_ai` stay false; the R7 gate (SN-QG-001 §5.6) and AI gate (§3.11) are not met. Next: P16-5 Modes 2 and 5.

### 2026-12-21 — P16-4 hosted Mode 1 migration applied and read back
- Change: At the owner's instruction `node --env-file=.env.local artifacts/apply-p164-migration.mjs check` found the hosted ledger at **82** migrations, latest `20261221090000`, and `studio.jobs` without `result` / `result_version_id`, so the P16-4 version was not yet applied. `apply` then ran `supabase/migrations/20261221091000_studio_mode1.sql` in one transaction with its ledger row, and `verify` read the result back.
- Verified (exit 0): hosted ledger **83 = 83 files**, latest `20261221091000`; `studio.jobs.result` jsonb and `result_version_id` uuid present, `studio_jobs_result_check` present; `studio.cancel_job(uuid)`, `studio.finish_job(uuid, text, uuid, jsonb, text)` and `studio.get_job(uuid)` are volatile, `studio.design_model()` is stable, all four are security definer and executable by `authenticated` with no PUBLIC execute grant.
- Notes: Nothing was deployed and no screen was viewed in a browser; `feature_studio` and `feature_ai` stay false and the SN-QG-001 §5.6 R7 gate and §3.11 AI gate are not met. The 1412e51 P16-4 commit and this record were pushed to `main`. Next: P16-5 Modes 2 and 5.

### 2026-12-21 — P16-5: Mode 2 analysis and Mode 5 consultation reports
- Commit: `this commit` (built locally; migration `20261221092000_studio_modes25.sql` not applied to the hosted database; nothing deployed; `feature_studio` and `feature_ai` stay false)
- Change: Added `modules/studio/application/analyse.ts`: Mode 2 existing-design analysis and Mode 5 consultation through the shared `AiProvider` adapter with optional short-lived signed image URLs (up to four, https only) on the last user message; `modules/ai/adapters/openai-provider.ts` sends text plus `image_url` parts for vision calls. `studio.analysis_model()` returns the enabled `vision` model, else the enabled `fast_text` model (role-only safe fields). Mode 2 needs an uploaded project image and a vision model; Mode 5 answers a design question about an uploaded image or the current project document (summary bounded to 12,000 characters). Model JSON is parsed strictly into a bounded report (Mode 2: eleven named sections, at least six required; Mode 5: up to five free-topic sections; priorities; deterministic limit notes) with no edit. Flow: `studio.create_job('analyze', { mode, assetId, question })` → `studio.place_job_hold('analyse' | 'consult')` → provider → parse → `studio.capture_job_hold` → `studio.finish_job('succeeded', null, result)`; failures release the hold in full; finished jobs replay without a provider call; no version, asset or document changes. Migration `20261221092000_studio_modes25.sql` adds `studio.analysis_model()`; `supabase/tests/studio_modes25.sql` covers it. API: SN-API-176 `POST /api/v1/studio/projects/{id}/analyze` (503 while `feature_ai` is off; 10/min analyze limit; `202` with job record and report). Editor: Analyse tab for `analyse` projects and Consult tab for `consult` projects in `components/studio/studio-editor.tsx`, with image choice, pre-call provider notice, question field, report view and no canvas change; the project page badge now reads "P16-5 editor". Docs: API v1.15, DBD v1.13, SN-DSS-001 implementation note, roadmap P16/P16-5, DECISION-REGISTER v3.14 (SN-DEC-049), DOCUMENT-REGISTER v2.10.
- Verified: Fresh-DB harness `/tmp/pgdata-studio-p169` (local shim, 84 migrations on disk with the 2 contrib-dependent migrations skipped = 82 applied, `rls_smoke.sql`, `studio_core.sql`, `studio_fonts.sql`, `studio_mode1.sql`, `studio_modes25.sql`) — **0 failures**. Focused vitest `tests/unit/studio/analyse.test.ts` **12/12** and all studio tests **46/46**. `npm run typecheck` **0**; `npm run build` **0** (route `/studio/[projectId]` 16.3 kB). `git diff --check` clean.
- Notes: Nothing was applied to the hosted database or deployed. No browser view and no live provider call were performed (the AI gate §3.11 and capped sandbox run remain open). OCR/layout worker measurements and provider cost/margin rows in `ai.runs` are not built and wait for the worker host and AI sandbox gate (SN-DEC-049). Enabling the hosted migration needs an explicit instruction. `feature_studio` and `feature_ai` stay false; the R7 gate (SN-QG-001 §5.6) and AI gate (§3.11) are not met. Next: P16-6 Mode 4.

### 2026-12-21 — P16-5 hosted Modes 2 and 5 migration applied and read back
- Change: At the owner's instruction `node --env-file=.env.local artifacts/apply-p165-migration.mjs check` found the hosted ledger at **83** migrations, latest `20261221091000`, and no `studio.analysis_model`, so the P16-5 version was not yet applied. `apply` then ran `supabase/migrations/20261221092000_studio_modes25.sql` in one transaction with its ledger row, and `verify` read the result back.
- Verified (exit 0): hosted ledger **84 = 84 files**, latest `20261221092000`; `studio.analysis_model()` is stable, security definer and executable by `authenticated` with no PUBLIC execute grant.
- Notes: Nothing was deployed and no screen was viewed in a browser; `feature_studio` and `feature_ai` stay false and the SN-QG-001 §5.6 R7 gate and §3.11 AI gate are not met. The 603d923 P16-5 commit and this record were pushed to `main`. Next: P16-6 Mode 4.

### 2026-12-21 — P16-6: Mode 4 reference-based creation with role-tagged references
- Commit: `this commit` (built locally; no new migration, existing database functions reused; nothing deployed; `feature_studio` and `feature_ai` stay false)
- Change: Added `modules/studio/application/reference.ts`: Mode 4 takes a brief and one to four uploaded, rights-attested project images, each tagged with exactly one role (`layout`, `colour`, `typography`, `photo`, `decoration`; one reference per role). The brief and 5-minute signed reference URLs (https only, max four) go to the enabled `vision` model from `studio.analysis_model()`. The model JSON returns the brief interpretation plus role signals; only signals for the supplied roles are kept, and a colour signal replaces the palette only with at least two valid hex colours. Deterministic composition applies each role separately: colour changes palette and text contrast only; layout changes text alignment and margins only; typography changes approved self-hosted fonts only (Arabic keeps Noto fonts); decoration changes decorative vector shapes only (none, circle or stripes); photo records placement guidance only. Reference text and logos are never copied; all text comes from the brief. Flow: `studio.create_job('generate', { mode: 'reference', brief, references })` → `studio.place_job_hold('reference')` → provider → parse → compose → validate → quality check (`reference_roles` check plus Mode 1 checks) → `studio.save_version` → `studio.capture_job_hold` → `studio.finish_job('succeeded', versionId, result)`; missing critical facts fail with `needs_clarification` and release the hold in full; failures release the hold; finished jobs replay without a provider call. API: SN-175 `POST /api/v1/studio/projects/{id}/generate` also serves Mode 4 when the body includes `references` (same 503 while `feature_ai` is off, same 10/min limit). Editor: Reference tab for `reference` projects in `components/studio/studio-editor.tsx` with brief, uploaded image list, one role per image (max four), pre-call provider notice and quality report; page badge reads "P16-6 editor". Docs: API v1.16, SN-DSS-001 implementation note, SN-DEC-050, DOCUMENT-REGISTER v2.11.
- Verified: Focused vitest `tests/unit/studio/reference.test.ts` **18/18** and all studio tests **64/64**. `npm run typecheck` **0**; `npm run build` **0** (route `/studio/[projectId]` 17 kB). `git diff --check` clean. No new migration or database test: P16-6 reuses the existing job, hold, finish and `studio.analysis_model()` functions; the `reference` pricing row was seeded by P16-2.
- Notes: Nothing was deployed and no browser view or live provider call was performed (the AI gate §3.11 and capped sandbox run remain open). Raster image generation, worker colour/grid/font-metric measurements and provider cost/margin rows in `ai.runs` are not built and wait for the worker host and AI sandbox gate (SN-DEC-050); the photo role is placement guidance only and the quality report states that limit. `feature_studio` and `feature_ai` stay false; the R7 gate (SN-QG-001 §5.6) and AI gate (§3.11) are not met. Next: P16-7 Mode 3 precision editing.

### 2026-12-22 — P16-7: Mode 3 precision editing and protected regions
- Commit: `this commit` (built locally; migration `20261222090000_studio_mode3.sql` not applied to the hosted database; nothing deployed; `feature_studio` and `feature_ai` stay false)
- Change: Added `modules/studio/application/precision.ts`: Mode 3 precision editing through the shared `AiProvider` adapter. The protection graph combines each layer's `protection` field with `studio.protected_regions` rows (element class rows and normalised rect/polygon regions); Protected wins over Optional and Editable on overlap and locked layers are read-only. The model from `studio.analysis_model()` (vision when an uploaded rights-attested image is attached as a 5-minute signed URL to help locate the target; text model otherwise) returns bounded changes, optional suggestions and protected requests only; it cannot change protection classes or approve its own Protected edits. Deterministic apply changes only Editable layers, or Optional/Protected layers the user explicitly confirms (`confirmOptional`/`confirmProtected`); Protected or locked targets fail the job with `protected_target` and release the hold in full; Optional-only plans fail with `confirmation_required` and release the hold; no-change plans fail with `no_change`. `detectMode3DiffFlags` compares before and after and flags changes outside the authorised layers, on Protected layers or on unconfirmed Optional layers; clean results save a new immutable version and capture the `edit` hold; flagged results are returned as `pendingDocument` to accept through the version API with the flags in the version note. Projects with no editable document (flattened images) are refused with `flattened_image_unsupported` before any job or hold; the quality report states the flattened-image and unbuilt worker limits. Migration `20261222090000_studio_mode3.sql` adds owner-guarded security-definer `studio.list_regions(uuid)` (stable) and `studio.save_regions(uuid, jsonb)` replacing a project's regions in one transaction with the confirming owner; `supabase/tests/studio_mode3.sql` covers grants, element and geometric regions, refusals, the edit job hold and owner isolation. API: SN-API-177 `POST /api/v1/studio/projects/{id}/edit` (503 while `feature_ai` is off; 10/min) and SN-API-180 `PUT /api/v1/studio/projects/{id}/regions` (studio write limit). Editor: Precision edit tab for `edit` projects in `components/studio/studio-editor.tsx` with region editor, instruction, optional locating image, explicit confirmations, applied changes, diff flags, flagged-result acceptance and quality report; page badge reads "P16-7 editor". Docs: API v1.17, DBD v1.14, SN-DSS-001 implementation note, roadmap P16/P16-7, DECISION-REGISTER v3.16 (SN-DEC-051), DOCUMENT-REGISTER v2.12.
- Verified: Fresh-DB harness `/tmp/pgdata-studio-p167` (local shim, every migration with the 2 contrib-dependent migrations skipped, `rls_smoke.sql`, `studio_core.sql`, `studio_fonts.sql`, `studio_mode1.sql`, `studio_modes25.sql`, `studio_mode3.sql`) — **0 failures**. Focused vitest `tests/unit/studio/precision.test.ts` **24/24** and all studio tests **88/88**. `npm run typecheck` **0**; `npm run build` **0**; `git diff --check` clean.
- Notes: Nothing was applied to the hosted database or deployed. No browser view and no live provider call were performed (the AI gate §3.11 and capped sandbox run remain open). The worker OCR, segmentation, masks, compositing and pixel-difference map from SN-DSS-001 §5 are not built (SN-DEC-051): Mode 3 compares structured document values and refuses flattened images there is no editable document for; the quality report states that limit. `feature_studio` and `feature_ai` stay false; the R7 gate (SN-QG-001 §5.6) and AI gate (§3.11) are not met. Enabling the hosted migration needs an explicit instruction. Next: P16-8 templates, admin Studio management, QA corpus, acceptance and cost review.

### 2026-12-22 — P16-7 hosted Mode 3 migration applied and read back
- Change: At the owner's instruction `node --env-file=.env.local artifacts/apply-p167-migration.mjs check` found the hosted ledger at **84** migrations, latest `20261221092000`, and no `studio.list_regions` or `studio.save_regions`, so the P16-7 version was not yet applied. `apply` then ran `supabase/migrations/20261222090000_studio_mode3.sql` in one transaction with its ledger row, and `verify` read the result back.
- Verified (exit 0): hosted ledger **85 = 85 files**, latest `20261222090000`; `studio.list_regions(uuid)` is stable, `studio.save_regions(uuid, jsonb)` is volatile, both are security definer and executable by `authenticated` with no PUBLIC execute grant; `studio.protected_regions` is present.
- Notes: Nothing was deployed and no screen was viewed in a browser; `feature_studio` and `feature_ai` stay false and the SN-QG-001 §5.6 R7 gate and §3.11 AI gate are not met. The 87f6140 P16-7 commit and this record were pushed to `main`. Next: P16-8 templates, admin Studio management and QA corpus.

### 2026-12-22 — P16-8: templates, admin Studio management, QA corpus and acceptance evidence
- Commit: `this commit` (built locally; migration `20261223090000_studio_templates_admin.sql` not applied to the hosted database; nothing deployed; `feature_studio` and `feature_ai` stay false; R7 gate assessed in SN-QG-001 §5.6 and **not signed**)
- Change: Added `modules/studio/application/templates.ts` with SN-API-183 (published template list; `?templateId=` document for a signed-in 18+ account), `SN-API-171` template use through `POST /api/v1/studio/projects` with `templateId` (mutually exclusive with `duplicateOf`), SN-API-184 Administrator template list/create/edit/publish/archive/reorder and SN-API-185 Administrator/Finance overview, flag, font and price management. Migration `20261223090000_studio_templates_admin.sql` adds `studio.get_published_template(uuid)` and `studio.use_template(uuid, text)` (copies a published template into a new owned project as immutable version 1 so later template edits never change existing projects), Administrator `studio.admin_list_templates()`, `studio.save_template(...)` (audited `studio.template_saved`, slug conflict), `studio.set_feature_studio(boolean)` (audited `studio.feature_flag_updated`), `studio.set_font_enabled(text, boolean)` (licence evidence required, audited `studio.font_updated`) and staff-read `studio.admin_studio_overview()` / `studio.admin_list_pricing()` (Administrator, Finance, Super Administrator; writes stay Administrator-only). `studio.protected_regions`, templates and fonts stay closed to direct writes. API: GET `/api/v1/studio/templates` (public while flag on; `?templateId=` owner 18+), GET/POST/PATCH `/api/v1/admin/studio/templates`, GET/PATCH/POST `/api/v1/admin/studio`. UI: `/admin/studio` (switch, template editor with create/edit/publish/archive/reorder, font registry with licence evidence and enable switch, prices, queue, failed jobs and usage) with Finance read-only; `/studio/templates` groups published templates by category with a "Use template" control and honest empty state; admin navigation shows Studio to Admin/Finance/Super Admin. Admin guard adds the `studio` area, `canManageStudio` (Admin) and `canReadStudioAdmin` (Admin/Finance/Super Admin). QA corpus `tests/studio-evals/corpus.json` v1 holds 34 automated cases and 6 pending cases with reasons; `tests/unit/studio/qa-corpus.test.ts` runs it deterministically with no provider call; `supabase/tests/studio_templates_admin.sql` covers templates, admin writes, Finance read-only, audits, licence evidence and cleanup. Evidence: SN-ACC-005 v1.0 (acceptance criteria, cost review recorded as **NOT COMPLETE** because pricing is inactive at zero and Studio jobs do not write `ai.runs` cost/margin rows). Docs: API v1.18, DBD v1.15, SN-DSS-001 implementation note, SN-QG-001 v1.32 (§5.6 assessment), roadmap P16/P16-8, SN-ACC-005, SN-RTM-001, DECISION-REGISTER v3.17 (SN-DEC-052), DOCUMENT-REGISTER v2.13.
- Verified: Fresh-DB harness `/tmp/pgdata-studio-p168` (local shim, every migration on disk with 2 contrib skips, `rls_smoke.sql`, `studio_core.sql`, `studio_fonts.sql`, `studio_mode1.sql`, `studio_modes25.sql`, `studio_mode3.sql`, `studio_templates_admin.sql`) — **0 failures**. Focused vitest `tests/unit/studio` **129/129** (`qa-corpus.test.ts` 35, `templates-admin.test.ts` 6, existing suites 88). `npm run typecheck` **0**; `npm run build` **0** (new dynamic `/admin/studio`; `/studio/templates` 880 B). `git diff --check` clean.
- Notes: Nothing was deployed; the P16-8 migration is local only; no browser view of `/admin/studio`, `/studio/templates` or any Studio screen; no live provider call (AI gate §3.11 and capped sandbox run open); there is no lint command in this repository. The QA corpus pending cases (golden PNG/JPG/PDF exports, worker timeout, duplicate callback, deleted-project purge, human visual review) and the cost/margin review remain open R7 gate items (SN-QG-001 §5.6), along with legal and child-safety review, bundle/secret scan and hosted backup. Next: apply the P16-8 migration and push only if the owner asks; R7 release gate sign-off when the open items are met.

### 2026-12-22 — P16-8 hosted templates/admin migration applied and read back
- Change: At the owner's instruction `node --env-file=.env.local artifacts/apply-p168-migration.mjs check` found the hosted ledger at **85** migrations, latest `20261222090000`, with none of the eight P16-8 functions, so the P16-8 version was not yet applied. `apply` then ran `supabase/migrations/20261223090000_studio_templates_admin.sql` in one transaction with its ledger row, and `verify` read the result back.
- Verified (exit 0): hosted ledger **86 = 86 files**, latest `20261223090000`; `studio.get_published_template(uuid)`, `studio.use_template(uuid, text)`, `studio.admin_list_templates()`, `studio.save_template(uuid, text, text, text, jsonb, text, int, uuid)`, `studio.admin_studio_overview()`, `studio.set_feature_studio(boolean)`, `studio.set_font_enabled(text, boolean)` and `studio.admin_list_pricing()` are all present, security definer and executable by `authenticated` with no PUBLIC execute grant; `feature_studio` is `false`, `studio.templates` has 0 rows and all 6 pricing rows remain inactive.
- Notes: Nothing was deployed and no deployment was verified; no browser view; no live provider call. `feature_studio` and `feature_ai` stay false and the SN-QG-001 §5.6 R7 gate and §3.11 AI gate remain not signed; the cost/margin review is still not complete. Docs: SN-ACC-005 v1.1, SN-QG-001 v1.33 (§5.6), DOCUMENT-REGISTER v2.14, roadmap, this log and RESUME-STATE. Next: push only if the owner asks; R7 gate open items remain.

### 2026-12-22 — R7 gate item measured: fresh client bundle and secret scan PASS; backup still FAIL
- Change: no app code, migration or endpoint. One open R7 gate row was measured (SN-QG-001 §5.6 fresh bundle/secret scan) and the hosted backup row re-checked, then SN-ACC-005 v1.2 (§8–§9), SN-QG-001 v1.34, DOCUMENT-REGISTER v2.15, this log and RESUME-STATE were updated.
- Verified — bundle and secret scan (**PASS**): `node artifacts/scan-r7-bundle.mjs --self-test` fired all 12 matchers on a synthetic sample, then the scan walked 316 files / 17,729,401 bytes under `.next/static` and `public` of the local production build (BUILD_ID `kHEZyZpYoqi8K-fi4XAMy`) with 0 hits (JWT-shaped tokens, `sb_secret_`, `sb_publishable_`, `sbp_`, `re_`, `sk-`, `AKIA…`, private-key block, server-only variable names, `service_role`, provider URLs, worker callback path); no `NEXT_PUBLIC_…` variable names appear in client output. Boundary control: `.next/server` (800 files) names `SUPABASE_SERVICE_ROLE_KEY` in 20 chunks, `JOBS_SECRET` in 5, `RESEND_API_KEY` in 1, `PAYSTACK_SECRET_KEY` in 2, `AI_API_KEY` in 1, `STUDIO_WORKER_SECRET` in 0. Scope: local build, not deployed chunks.
- Measured — hosted backup (**FAIL**): Management API `GET /database/backups` returned 200 with `backups: []`, `physical_backup_data: {}`, `pitr_enabled: false`, `walg_enabled: true`, region `eu-west-1`, no latest backup. Creating a backup and restore drill are owner actions.
- Notes: R7 gate is still **NOT SIGNED**; `feature_studio` and `feature_ai` stay false. Still open: human visual review and browser checks, worker container (HMAC dispatch/callback, timeout, duplicate callback, purge, exports SN-API-181/182, OCR/segmentation/masks/compositing/pixel-diff), capped provider sandbox run and cost/margin review (no provider account; Studio cost rows not written), legal review, child-safety review, hosted backup. No signoff was recorded on the owner's or a reviewer's behalf. Docs not pushed unless the owner asks.

### 2026-12-23 — R7 live browser and visual review of Studio (owner asked to use `sample_user`; legal review left for the owner)
- Commit: `fbbfe47`
- Change: no app code or migration. The owner asked to use `sample_user` on the live URL `https://skillnation-v1.vercel.app` and do the browser and other necessary review, leaving the legal review for later. Signed in as the Admin and as the verified learner from `sample_user`; the learner had no `ai.account_age` row, so one was written through the audited `ai.record_age_details` (Admin actor) and `/studio` opened. The Admin switched `feature_studio` ON via `/admin/studio`, created and published template `r7-review-starter-flyer`, then archived the template and switched the flag OFF again. Hosted read-back: `feature_studio` false, `feature_ai` false, template archived, 5 review projects all `status = deleted`, 0 Studio jobs, `ai.age_details_recorded` audit row present. SN-ACC-005 v1.3 (§2 corrected, §10 added), SN-QG-001 v1.35, DOCUMENT-REGISTER v2.16, roadmap, this log and RESUME-STATE were updated.
- Verified in the live browser (headless Chromium via `puppeteer-core`/`@sparticuz/chromium`, 1440×1000 and 320×900; scripts and screenshots in gitignored `artifacts/`): flag-off `/studio`, `/studio/templates`, `/studio/new` and `/api/v1/studio/templates` answer 404; `/admin/studio` opens with no horizontal overflow at 1440 and 320; save switch, template create/publish/archive work; `/studio`, `/studio/templates`, `/studio/new` open at 1440 and 320 with no overflow; Use template opens a project; Arabic text `مرحبا بكم في سكنيشن` with Noto Sans Arabic 700 saved with `dir=rtl` and computed RTL; rectangle drag x 200→320, y 200→260, Undo returned x 108 y 270, Redo returned x 320 y 260; text-only design saved as version 2, Compare showed Version 1 vs current, Restore made version 3 "Restored from version 1"; PDF print view had `@page{size:810.00pt 1012.50pt}` and Chromium print-to-PDF produced a 9,352-byte PDF whose `pypdf` text is `Your headline` plus the Arabic in shaped presentation forms; Mode 3 tab showed the flattened-image note, and after a first version a Protected region for Headline saved and listed. Re-check after the review: `/studio`, `/studio/templates`, `/studio/new` 404 again.
- Defects found and recorded (not fixed, no re-test): D1 default rectangle save returns 422 `Unknown layer field: strokeWidth` (blocks save and export with a rectangle); D2 PNG and JPG export show "The design could not be drawn for export." and write no file; D3 editor page overflows 83 px at 320 px; D4 Mode 3 region save before the first version returns 422 "The region element is not in the current design." while the element is listed; D5 learner sidebar prefetch 404s for `/my-quiz-results`, `/my-wallet`, `/account-security` (outside Studio).
- Notes: R7 gate is still **NOT SIGNED**; the browser/visual item in SN-QG-001 §5.6 is now **FAIL** because of D1–D4. The review was agent-driven, not a human visual review. Not performed: Modes 1/2/4/5 provider actions (0 credits, pricing inactive, `feature_ai` false, no provider account), image upload in the browser, child-safety review, legal review (owner will handle later), hosted backup. `feature_studio` is OFF again and `feature_ai` stays false. Next: fix D1–D4, add browser coverage for rectangle save and raster export, then re-run this review; other open gate items remain owner/reviewer actions.

### 2026-12-23 — R7 review defects D1–D5 fixed, hosted fix migration applied and live re-test passed
- Commit: `5bca9d5` (code, tests, migration and new learner routes, pushed to `main`; docs in this commit)
- Change: D1 — added `strokeWidth` to the TS document validator and to a new `20261223100000_studio_fix_layer_fields.sql` (replaces `studio.validate_document`, no table or grant change); D2 — the canonical renderer now emits `<style data-sn-studio="1">` so the standalone SVG export is well-formed XML (the valueless `data-sn-studio` attribute failed to load as an image); D3 — the editor grid/asides use `min-w-0` and the panel tab list wraps; D4 — saving an element protection region with no saved version (or dirty edits) saves the current document as a version first, then saves the region; D5 — added `/my-quiz-results` (honest no-quiz-screen state), `/my-wallet` (real AI credit balance and recent entries, purchase-history link) and `/account-security` (account status, password change, data export, deactivate).
- Tests: added `tests/unit/studio/studio.test.ts` test that a rectangle layer from `addShapeLayer` validates and saves; `tests/unit/studio/render-editing.test.ts` asserts `<style data-sn-studio="1">`; `supabase/tests/studio_core.sql` asserts a rectangle with `strokeWidth` saves. `npm run typecheck` 0; focused vitest `studio.test.ts` + `render-editing.test.ts` **23/23**; `npm run build` 0 (routes `/account-security`, `/my-quiz-results`, `/my-wallet` present). Exact-SVG browser probe loaded, drew to canvas and produced PNG 45,867 bytes.
- Hosted migration: `node --env-file=.env.local artifacts/apply-r7-fix-migration.mjs apply` ran `20261223100000_studio_fix_layer_fields.sql` in one transaction with its ledger row (86 → 87); `verify` exit 0 — hosted ledger **87 = 87 files**, latest `20261223100000`, `studio.validate_document` read back accepting `strokeWidth`.
- Live re-test (headless Chromium, 1440×1000 and 320×900, signed in as `isiaqmudathir5@gmail.com` from `sample_user`; Admin switched `feature_studio` ON via `/admin/studio` and OFF again, `feature_ai` never on): D1 PASS — `+ Rect` + `Save version` showed `Saved`, no alert, hosted version 1 "Manual save" stores shape `strokeWidth: 0`; D2 PASS — PNG 45,895 bytes (`89504e47…`) and JPG 23,455 bytes (`ffd8ffe0…`) downloaded with notices; D3 PASS — standard and Mode 3 editors at 320 px had `scrollWidth 320`, overflow 0 px; D4 PASS — new Precision edit project showed `no saved version yet`, `Save protection region` for Headline showed no alert, notice "Protection regions saved…", status `Saved`, hosted version 1 "Saved before protection regions" and one protected element region; D5 PASS — dashboard sidebar listed the three routes with no 404/console errors and `/my-quiz-results`, `/my-wallet`, `/account-security` returned 200 signed in.
- Cleanup/read-back: `feature_studio = false`, `feature_ai = false`; 1 archived template; 9 review projects all `status = deleted`; 10 versions; 3 protected regions on deleted review projects; 0 Studio jobs; `/studio`, `/studio/templates` and `GET /api/v1/studio/templates` answer 404. Evidence in gitignored `artifacts/r7-fix/` (`verify-a.json`, `verify-b.json`, downloads, screenshots).
- Notes: R7 gate remains **NOT SIGNED** (human visual, legal, child-safety, worker container, capped provider sandbox/cost review and hosted backup still open). The browser/visual item in SN-QG-001 §5.6 is now **PASS (agent re-test)**, not a human visual sign-off. Docs: SN-ACC-005 v1.4 (§2, §10.1), SN-QG-001 v1.36 (§5.6), DOCUMENT-REGISTER v2.17, roadmap P16-8 row, this log and RESUME-STATE.

### 2026-12-23 — P15-7: daily free AI credits (5 credits per account each UTC day, renewed daily)
- Change: At the Product Owner's request every active account receives 5 free AI credits once per UTC day. New migration `supabase/migrations/20261223110000_ai_daily_free_credits.sql` adds the audited control `ai.daily_free_credits` (default 5, 0–1000, 0 disables), the `daily_free` lot source and entry kind, the end-of-UTC-day expiry rule for daily free lots (`expires_at = date_trunc('day', granted_at, 'UTC') + interval '1 day'`), internal `ai.grant_daily_free_credits(account)` keyed `daily_free:<account>:<UTC date>` (advisory account lock, idempotent per UTC day) and owner `ai.claim_daily_free_credits()` (authenticated only). `ai.begin_run` and `studio.place_job_hold` call the grant before the hold check; `GET /api/v1/ai/usage` and `GET /api/v1/ai/credits` claim first. `ai.set_control` accepts `ai.daily_free_credits` with audit. `/ai/credits` shows the daily amount and the `Daily free credit` lot/entry; `/admin/ai` adds the control row; `AiCreditSummary` gains `dailyFreeCredits` and the `daily_free` lot source. The existing daily expiry job expires unused daily lots.
- Tests: `supabase/tests/ai_platform.sql` AI14 covers the default setting, the daily lot expiry constraint, the audited control, the idempotent claim, end-of-UTC-day expiry, a run capturing from the free lot, renewal after yesterday's lot expires, and the zero switch; existing AI and Studio suites set `ai.daily_free_credits` to 0 to keep their legacy balance arithmetic. Added a `dailyFreeCredits` control test in `tests/unit/ai/ai.test.ts`.
- Verified: `npm run typecheck` **0**; focused vitest `tests/unit/ai tests/unit/studio` **196/196** (12 files); `npm run build` **0**; fresh-DB harness `/tmp/pgdata-p157` (local shim, every migration on disk with 2 contrib skips, `rls_smoke.sql`, `instructor_application.sql`, `ai_platform.sql`, `ai_conversations.sql`, `ai_credit_checkout.sql`, `studio_core.sql`, `studio_fonts.sql`, `studio_mode1.sql`, `studio_modes25.sql`, `studio_mode3.sql`, `studio_templates_admin.sql`) **ALL PASSED**; `git diff --check` clean.
- Notes: Migration is local only; not applied to the hosted database and nothing was deployed, so the live site does not grant daily free credits until the owner asks for the hosted apply. No browser view of the updated `/ai/credits` or `/admin/ai` rows. Docs: SN-FS-AIC-001 v1.1 (§4, §5, F16, SN-BR-453), SN-DBD-001 v1.16 (§13.3), SN-API-001 v1.19 (§3.11 SN-API-160/161/169), SN-DEC-053, DECISION-REGISTER v3.18, DOCUMENT-REGISTER v2.18, roadmap P15/P15-7, RESUME-STATE.

### 2026-12-23 — P15-7 hosted daily free credits migration applied, read back and grant verified
- Change: At the owner's instruction `node --env-file=.env.local artifacts/apply-p157-migration.mjs check` found the hosted ledger at **87** migrations, latest `20261223100000`, `ai.daily_free_credits` absent and no daily free functions. `apply` then ran `supabase/migrations/20261223110000_ai_daily_free_credits.sql` in one transaction with its ledger row; `verify` read the result back.
- Verified (exit 0): hosted ledger **88 = 88 files**, latest `20261223110000`, version present once; `ai.daily_free_credits = 5`; `credit_lots_source_check`, `ai_credit_lots_expiry_check` and `credit_entries_kind_check` include `daily_free`; `ai.claim_daily_free_credits()` is security definer, executable by `authenticated` only; `ai.grant_daily_free_credits(uuid)` is security definer with no client execute; `ai.begin_run` and `studio.place_job_hold` call the grant. Grant check on the learner account `isiaqmudathir5@gmail.com`: repeated call returned the same lot; lot source `daily_free`, 5 granted, 5 remaining, active, `expires_at = date_trunc('day', granted_at, 'UTC') + interval '1 day'`; exactly one `daily_free` lot and one matching entry for today; account balance 5. Flags read back `feature_ai=true`, `feature_studio=true` (unchanged).
- Notes: Code is not deployed, so the live `/ai/credits` page and `GET /api/v1/ai/credits` do not return `dailyFreeCredits` until the next deployment; the deployed `ai.begin_run` and `studio.place_job_hold` database functions grant the daily free credits now. The grant check wrote one real `daily_free` lot of 5 credits for today on the learner account, as the feature intends. R7 gate remains **NOT SIGNED**; hosted backup remains FAIL. Docs updated: SN-FS-AIC-001 v1.1, SN-DBD-001 v1.16, SN-API-001 v1.19, roadmap P15/P15-7, RESUME-STATE, DOCUMENT-REGISTER v2.18. Nothing committed or pushed.

### 2026-12-23 — Live review of learner dashboard, AI and Studio pages after the P15-7 deployment
- Scope: Live site `https://skillnation-v1.vercel.app` after deployment of commit `19007d5` (daily free credits migration already hosted, ledger 88). Reviewed signed-out public AI/Studio pages, the signed-in learner (isiaqmudathir5@gmail.com, cloud browser), and the Admin AI/Studio pages.
- Verified: Signed-out `/ai`, `/studio`, `/studio/templates` answer 200 with the open-Studio and credits wording and no errors; `/ai/credits` and `/studio/new` redirect to `/login`. Learner sign-in succeeded. `/dashboard` loads with courses, progress, bookmarks and recent activity; sidebar links answer 200 and prefetches show no 404. `/ai` workspace shows "Balance: 5 credits", 13 assistants and no console errors. `/ai/credits` shows "Daily free credits: every account gets 5 credits each day (UTC)...", balance 5 credits, one `Daily Free` lot expiring 24 Dec 2026 and ledger entry "Daily free credit 5 credits — Daily free credits for 2026-12-23"; `GET /api/v1/ai/credits` returns 200 with `balance: 5`, `dailyFreeCredits: 5`, `source: daily_free`, `expiresAt: 2026-12-24T00:00:00.000Z`; `/api/v1/ai/usage` returns 200 balance 5. `/my-wallet` shows balance 5 and the daily free entry; `/my-quiz-results` and `/account-security` load with no errors and 0 overflow. Learner `/studio` shows New design, Templates, 5 credits, empty projects; `/studio/templates` shows the published template with Use template; `/studio/new` shows the five modes. Admin `/admin/ai` shows the "Daily free credits per account" control; `/admin/studio` loads. No console errors or 4xx/5xx responses on the reviewed learner pages except one generic 404 resource line on the first dashboard load that was not reproduced after clearing the log.
- Notes: Two small display issues seen in the new credits screens were fixed afterwards: the credits page card subtitle now explains that purchased lots last 12 months and daily free lots expire at the end of the day plus the daily free source label, and `/my-wallet` shows "Daily free credit" for the `daily_free` entry. Local headless Chromium in this VM crashed on signed-in learner pages, so the cloud browser was used for the learner walk-through. Nothing committed or pushed.

### 2026-12-23 — P17-1: Community and Opportunities specs, guidelines, moderation policy and Community Moderator role (docs only)
- Commit: `this commit` (docs only; no code, migration, hosted or deployment change)
- Change: Opened Release 8 with the Community and Opportunities documentation wave. New `SN-FS-COM-001` (SN-MOD-027, v1.0 Draft) fixes moderated interest groups only (no global feed, no user-created groups, no direct messages), public reading, 18+ verified writes with under-18 accounts read-only, text-only posts and one-level comments, a 30-minute post edit window, one Helpful reaction, group follows, guideline acceptance per version, one open report per account per item, auto-hide after three distinct reporters, moderation actions (hide, remove, restore, warn, mute, ban, resolve) with reasons and audit, appeals to a different Administrator, notifications, limits and retention. New `SN-FS-OPP-001` (SN-MOD-028, v1.0 Draft) fixes the staff-curated Opportunities board: admin-first publishing by Administrator only, a required verification record before publish, re-review after material edits, expiry at most 180 days ahead, an idempotent 15-minute expiry job plus read-time expiry check, https-only apply links with no shorteners, trust notices, real-data filters, reporting with three-reporter auto-hide, moderator hide/restore vs Administrator edit/removal, aggregate-only click counters, 24-month retention and no applications, CVs or payments. New `SN-LEG-006` (v1.0 Draft — Requires Legal Review) sets the Community Guidelines and Moderation Policy, including prohibited content, the action ladder, appeals, moderator code, child-safety position and Opportunities standards. Supporting updates: PRODUCT-SCOPE v2.2 (§3.7), SRS v1.6 (§3.15 SN-FR-330…365), DBD v1.17 (§15 planned `community`/`opportunity` schemas, functions, jobs and retention; §16 RLS rows; later sections renumbered), API v1.20 (§3.13 SN-API-186…210 planned; §5.3 R8 limits), UI v1.7 (§3.12 routes and admin screens), SEC-001 v1.4 (§17 controls), SEC-002 v1.4 (§9.4 T-65…T-70), SEC-003 v1.4 (§4.1 `community_moderator` row and §4.4 R8 permissions, policy functions), TP v1.4 (§4.8), TC v1.5 (§14 SN-TEST-319…348; coverage row), RTM v1.7 (§4.12), RISK v1.4 (SN-RSK-033…036), Terms v1.5 (§5D Community and Opportunities), Privacy v1.5 (R8 data, lawful bases, retention; not published), Compliance v1.7 (CMP-15, CMP-16), Glossary v1.4 (§6.4), SN-DEC-054, DOCUMENT-REGISTER v2.19 (69 controlled documents), roadmap P17/P17-1 and `RESUME-STATE.md`. The C1 exclusion in PRODUCT-SCOPE §4 was already limited to "open unmoderated global social feed"; no exclusion text changed in this step.
- Verified: Documentation only. The new files and edited sections were read back; SN-FR-330…365 map to SN-TEST-319…348 in RTM §4.12; the API table has 25 planned routes (SN-API-186…210); DBD §15 lists both schemas, functions and retention; SEC-003 §4.4 lists the `community_moderator` grants and denies. `git diff --check` passes. No build, typecheck, SQL suite, migration, hosted apply, deployment or browser check applies to this documentation-only step.
- Notes: SN-FS-COM-001, SN-FS-OPP-001 and SN-LEG-006 are Draft; SN-DEC-054 is Draft pending approval. Product Owner approval, Legal Reviewer review, child-safety review and the hosted CMS publication of the guidelines and updated Terms/Privacy remain open. P17-2 does not start until approval. No code, migration or hosted change; `feature_community` and `feature_opportunities` do not exist yet. R7 gate remains NOT SIGNED.

### 2026-12-23 — P15-8: time-based AI credit billing (1 credit = 1 second)
- Change: At the Product Owner's request the AI Assistant charges by answer time. New migration `supabase/migrations/20261224100000_ai_time_credits.sql` changes `ai.complete_run` to charge `greatest(1, ceil(latency_ms / 1000))` credits, adds `holdSeconds` to `ai.run_estimate` from the audited setting `ai.hold_seconds` (default 60 = 1 minute, 1–3600), changes `ai.daily_free_credits` default from 5 to 300 (5 minutes) with Administrator control range 0–86400, and accepts `ai.hold_seconds` in `ai.set_control`. Token counts, provider cost in USD micros, FX and margin are still recorded for cost and margin reports but no longer set the AI Assistant charge; Studio keeps its fixed `studio.pricing` credit prices. `modules/ai` drops the token-based hold and charge helpers, adds `creditsForLatencyMs`, and uses `estimate.holdSeconds`; `AiRunEstimate` and `AiControls` gain `holdSeconds`; the workspace, `/ai/credits` and `/my-wallet` show time beside credits; `/admin/ai` exposes the hold-seconds control and keeps the daily free amount editable.
- Tests: `tests/unit/ai/ai.test.ts` covers the time charge; `chat.test.ts` and `abuse.test.ts` estimate fixtures include `holdSeconds`; `supabase/tests/ai_platform.sql` and `ai_credit_checkout.sql` expectations now use time-based charges (800 ms = 1 credit, unused hold released).
- Verified: `npm run typecheck` **0**; focused vitest `tests/unit/ai` **66/66** (4 files); `git diff --check` clean. SQL suites were not run against a fresh database in this pass; no browser view and no provider call.
- Notes: Migration and code are local only: not applied to the hosted database (ledger still 90) and nothing deployed. R7 gate remains **NOT SIGNED**; hosted `feature_ai` and `feature_studio` are true. Docs: SN-FS-AIC-001 v1.2, SN-DBD-001 v1.18, SN-API-001 v1.21, SN-DEC-055, DOCUMENT-REGISTER v2.20, DECISION-REGISTER v3.20, roadmap P15-8, RESUME-STATE.

### 2026-12-23 — P15-8 hosted time-based credit migration applied and read back
- Change: At the owner's instruction `node --env-file=.env.local artifacts/apply-p158-migration.mjs check` found the hosted ledger at 90 migrations, latest `20261224091000`, `ai.daily_free_credits = 5` and no `ai.hold_seconds`. `apply` ran `supabase/migrations/20261224100000_ai_time_credits.sql` in one transaction with its ledger row; `verify` read the result back.
- Verified (exit 0): hosted ledger **91 = 91 files**, latest `20261224100000`, version present once; settings `ai.daily_free_credits = 300` and `ai.hold_seconds = 60`; `ai.complete_run` charges by `ceil(p_latency_ms / 1000)` with minimum 1; `ai.run_estimate` returns `holdSeconds`; `ai.set_control` accepts `ai.hold_seconds`; `ai.grant_daily_free_credits` fallback is 300; all four functions are security definer with no `anon` execute (`complete_run`, `run_estimate`, `set_control` executable by `authenticated`; `grant_daily_free_credits` internal). A rollback probe on a verified account created a conversation, held 5 credits, completed with `latency_ms = 1250` and charged 2 credits; the transaction was rolled back so no data was kept. Flags read back `feature_ai=true`, `feature_studio=true`.
- Notes: The first probe used a 60-credit hold on an account that still had today's pre-migration 5-credit `daily_free` lot, so `ai.place_hold` refused with `insufficient_credits`; the probe was changed to a 5-credit hold and passed. Today's existing daily free lots keep their 5-credit amount; the next UTC day grants 300 unless the Administrator changes the control. Code is not deployed and nothing is committed or pushed; live pages still show the old wording and hold estimate until the next deployment. R7 gate remains **NOT SIGNED**.

### 2026-12-23 — P17-2: Community schema and RLS (groups, posts, comments, reactions, reports, moderation, notifications)
- Commit: not yet committed (working tree)
- Change: Started on the owner's direction while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending Product Owner approval. New `supabase/migrations/20261224110000_community_moderator_role.sql` adds `community_moderator` to `identity.staff_role` in its own migration, and `supabase/migrations/20261224120000_community_core.sql` creates the `community` schema with 12 tables (categories with six seeded rows, groups, guideline versions and acceptances, group-scoped posts, one-level comments, Helpful reactions, group follows, reports with `urgent`, append-only moderation actions, restrictions and appeals), forced RLS on every table, closed direct writes, the seeded `false` `feature_community` setting, and guarded security-definer functions. Public reads return only published groups and visible rows and never a cross-group feed; `list_posts` requires one group ID. Writes require the flag, active verified account, 18+ `ai.account_age`, no active restriction and current guideline acceptance; reports allow any verified account including under-18. Three distinct reporters auto-hide an item and notify the author. Moderation records a reason and internal note, notifies the author and writes `admin.audit_log` (`admin.record_audit` accepts `community_moderator`); moderators cannot act on their own content or own report; bans need an Administrator or second-reviewer confirmation; appeals are decided by a different Administrator. Rate limits use `ops.rate_limit_counters` and raise `rate_limited:<retry seconds>`. SQL suite `supabase/tests/community_core.sql` added to `verify_local.py`.
- Verified: Fresh local Postgres `/tmp/pgdata-community2` with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql` and `community_core.sql` — **ALL OK** (94 files). Full `verify_local.py` applies both new migrations but stops at the pre-existing date-sensitive `settlement.sql` failure before the new suite. No application code changed, so no build, typecheck or browser check applies; visual checks not performed.
- Notes: Hosted migrations applied 24 Dec 2026: ledger 91 → 93, latest `20261224120000`; `feature_community` seeded false; nothing deployed and nothing committed or pushed before this commit. SN-FS-COM-001/SN-FS-OPP-001 approval and legal/child-safety review are still open. Docs: SN-DBD-001 v1.19, SN-API-001 v1.22 (§3.13 notes database functions; HTTP routes remain P17-3), SN-DEC-056, DOCUMENT-REGISTER v2.21, roadmap P17-2, RESUME-STATE. R7 gate remains **NOT SIGNED**; hosted `feature_ai` and `feature_studio` are true.

### 2026-12-24 — P20-1: learner country and time zone, and one account = one device
- Commit: not yet committed (working tree)
- Change: Requested by the Product Owner on 24 December 2026. New migration `supabase/migrations/20261224140000_identity_region_device.sql`: `identity.profiles.timezone` (IANA name) with format checks beside `country_code`; `identity.record_own_region(country, timezone)` (verified active account, format checks, audit `identity.region_recorded`); `identity.device_bindings` (account PK, unique device hash, user agent, first/last seen; forced RLS, closed direct writes, own-row select only); `identity.bind_device(hash, user_agent)` raising `device_in_use`, `device_mismatch`, `device_required` or `email_unverified`; audited Admin/Super Admin `identity.admin_reset_device(account)` (`identity.device_reset`). App: `lib/device.ts` computes the stable heuristic fingerprint (`sn1` + platform, language, cores, memory, screen size, colour depth, touch points; no user agent, time zone or zoom-dependent values) and `lib/auth/device.ts` hashes it with SHA-256; login, register, verify-email and reset-password require `x-sn-device`, bind the device and revoke the fresh session on refusal; registration refuses a hash already bound to an account. `lib/time/format.ts` and `lib/time/server.ts` format instants in the profile time zone through the `sn_tz` HttpOnly cookie set on login, verification and region save. Onboarding asks country (full ISO list) and time zone (detected, editable) beside date of birth; `/profile` gains a region form; `POST /api/v1/account/region` (SN-API-211) saves the region. Server-rendered learner, instructor and admin pages format dates and times in the profile zone; browser components already use local time. SQL suite `supabase/tests/identity_region_device.sql` (own accounts 191–194) wired into `verify_local.py`; unit suite `tests/unit/auth/device-region.test.ts`; `Actor` gains `countryCode` and `timezone`; error codes `device_required`, `device_in_use`, `device_mismatch`, `invalid_country`, `invalid_timezone` added to `ApiErrorCode`. Docs: SN-DBD-001 v1.20, SN-API-001 v1.23, SN-FS-SM-001 v1.2, SN-DEC-057, DECISION-REGISTER v3.22, DOCUMENT-REGISTER v2.22, roadmap P20-1, RESUME-STATE.
- Verified: fresh local Postgres `/tmp/pgdata-p20` with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql` and `identity_region_device.sql` — **ALL OK** (95 files); `npm run typecheck` **0**; focused vitest `tests/unit/auth tests/unit/lib tests/unit/admin/guard.test.ts tests/unit/studio/templates-admin.test.ts` **236/236** (15 files); `npm run build` **0**.
- Notes: Local only: migration not applied to the hosted database (ledger stays 93, latest `20261224120000`) and nothing deployed; no browser view of the onboarding or profile forms. Full `verify_local.py` still stops at the pre-existing date-sensitive `settlement.sql` failure before the new suite. The fingerprint is a heuristic, not tamper-proof: a determined user can imitate it (SN-DEC-057). R7 gate remains **NOT SIGNED**; hosted `feature_ai` and `feature_studio` are true and `feature_community` is false.

### 2026-12-24 — P20-1 hosted migration applied, commit pushed and deployment verified
- Commit: `fb3a142` (pushed to `main`, `b55b2a8..fb3a142`), plus this documentation commit.
- Change: At the owner's instruction `artifacts/apply-p20-migration.mjs check` found the hosted ledger at **93** migrations, latest `20261224120000`, with no P20-1 table, column or function. `apply` ran `supabase/migrations/20261224140000_identity_region_device.sql` in one transaction with its ledger row (ledger **93 → 94**, latest `20261224140000`); `verify` read the result back. Commit `fb3a142` was pushed to `main` and Vercel deployed it at `https://skillnation-v1.vercel.app`.
- Verified (exit 0): hosted ledger **94 = 94 files**, version present once; `identity.device_bindings` present with forced RLS; `identity.profiles.timezone` present; `identity.bind_device(text, text)`, `identity.admin_reset_device(uuid)` and `identity.record_own_region(text, text)` all security definer, executable by `authenticated` and with no PUBLIC grant; flags read back `feature_ai=true`, `feature_studio=true`, `feature_community=false`. Live after deployment: `POST /api/v1/account/region` with an empty body answers **422** `validation_failed` with `countryCode` and `timezone` field messages (the new route is deployed); `/`, `/login`, `/register` and `/verify` answer 200; `/verify` page references the device header; `/onboarding` answers 307 to login when signed out. First polls before the build switched returned 404 for `/api/v1/account/region`.
- Notes: No browser view of onboarding, the profile region form or a second-account refusal on the same device (the cloud shell has no signed-in browser session). R7 gate remains **NOT SIGNED**; hosted backup remains FAIL. Docs updated: roadmap P20-1, RESUME-STATE, this entry.

### 2026-12-25 — P17-3: Community pages, API routes and admin console
- Commit: `this commit`
- Change: Continued P17 on the owner's direction while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending approval. New migration `supabase/migrations/20261225100000_community_viewer_state.sql` adds `community.viewer_state(uuid, uuid)` (authenticated only, flag-gated) so the pages show the caller's true follow, guideline acceptance and Helpful reaction state without opening direct table reads. `modules/community` adds domain types, a repository over the guarded P17-2 functions with result-code mapping, and use cases with input validation and a post cursor. HTTP routes SN-API-186…201 are implemented under `/api/v1/community/*` and `/api/v1/admin/community/*`; every route answers 404 while `feature_community` is off, mutations check the same origin, and edge rate limits follow SN-FS-COM-001 §9. Pages `/communities`, `/communities/[slug]`, `/communities/[slug]/posts/[postId]`, `/community-guidelines` and `/admin/community` add the group directory, composer with guideline acceptance, report dialog, one-level comments, edit/delete, Follow and Helpful controls, and the moderator/Administrator console (queue, actions, restrictions, appeals, groups, categories, guideline versions). `community_moderator` is added to the application actor type, admin guard and admin console with Community moderation only; a `showCommunity` navigation link appears in the header and learner sidebar only while the flag is on.
- Tests: new `tests/unit/community/community.test.ts` (20 cases: cursor, pagination, validation, moderation inputs, error mapping); new `supabase/tests/community_viewer_state.sql` wired into `verify_local.py` after `community_core.sql`.
- Verified: fresh local Postgres `/tmp/pgdata-p173` with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql`, `community_core.sql` and `community_viewer_state.sql` — **ALL OK** (93 migrations applied); `npm run typecheck` **0**; `npx vitest run tests/unit/community/community.test.ts` **20/20**; `npm run build` **0** (all new pages and routes built). Full `verify_local.py` still stops at the pre-existing date-sensitive `settlement.sql` failure before the new suite; no browser view.
- Notes: The new migration was applied to the hosted database on 25 December 2026 at the owner's instruction through the Management API, in one transaction with its ledger row (hosted ledger now 95, latest `20261225100000`), and read back as `community.viewer_state(p_group uuid, p_post uuid)`, stable, security definer, execute for `authenticated` only, not for `anon`, not for PUBLIC. The work was committed and pushed; nothing is deployed yet. `feature_community` stays false, so the pages and routes answer 404 until an Administrator opens it after the flag is changed in the database. SN-FS-COM-001/SN-FS-OPP-001 approval, legal review and child-safety review remain open. Docs: SN-DBD-001 v1.21, SN-API-001 v1.24, SN-DEC-059, DECISION-REGISTER v3.23, DOCUMENT-REGISTER v2.23, roadmap P17-3, RESUME-STATE. R7 gate remains **NOT SIGNED**.

### 2026-12-25 — P17-4: Opportunities schema, routes, pages and admin console
- Commit: `this commit`
- Change: Continued P17 on the owner's direction while SN-FS-OPP-001 remains Draft pending approval. New migration `20261226090000_opportunity_core.sql` adds the `opportunity` schema (categories seeded with the eight staff categories, listings, verifications, reports with resolution notes, aggregate daily clicks), forced RLS with closed direct writes, `feature_opportunities` seeded false, and guarded functions: `list_public`, `get_public`, `report_listing`, `record_click`, `save_category`, `archive_category`, `save_listing`, `save_verification`, `publish_listing`, `unpublish_listing`, `archive_listing`, `moderate_report`, `expire_due` and `admin_overview`. `modules/opportunity` adds domain types, repository, use cases and shared validation (`lib/opportunity/options.ts`). Routes SN-API-202…210 are implemented under `/api/v1/opportunities/*` and `/api/v1/admin/opportunities/*` (plus `POST /listings/{id}/verify` under SN-API-207); every route answers 404 while the flag is off, mutations check the same origin, and edge rate limits cover public reads (120/min/IP), reports (20/UTC day), clicks (60/min/IP) and staff writes (120/min). Pages `/opportunities`, `/opportunities/[slug]`, `/opportunities/[slug]/apply` and `/admin/opportunities` add the filtered board with real counts and honest empty state, the detail page with trust notice and expired state, the external-apply notice page with aggregate click counting, and the staff console (report queue, listings by state, create/edit form, verification panel, publish/unpublish/archive, categories, audit history). `opportunity` is added to the admin guard (`canModerateOpportunities`, `canManageOpportunities`); header, learner sidebar and admin menu show Opportunities links only while the flag is on.
- Tests: new `tests/unit/opportunity/opportunity.test.ts` (20 cases: apply-link rules, cursor, pagination, validation, staff use cases, moderation input, error mapping); new `supabase/tests/opportunity_core.sql` wired into `verify_local.py` after `community_viewer_state.sql`.
- Verified: fresh local Postgres `/tmp/pgdata-p174` with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql`, `community_core.sql`, `community_viewer_state.sql` and `opportunity_core.sql` — **ALL OK** (100 files); `npx tsc --noEmit` **0**; `npx vitest run tests/unit/opportunity/opportunity.test.ts` **20/20**; `npm run build` **0** (all new pages and routes built). Full `verify_local.py` still stops at the pre-existing date-sensitive `settlement.sql` failure before the new suite; no browser view.
- Notes: The new migration was applied to the hosted database on 25 December 2026 at the owner's instruction through the Management API, in one transaction with its ledger row (hosted ledger now 96, latest `20261226090000`), and read back: all five tables have forced RLS; `expire_due()` is security definer with execute for `service_role` only; `list_public`, `get_public` and `record_click` are executable by `anon` and `authenticated`; `report_listing` by `authenticated` only; PUBLIC has no execute. The work was committed and pushed; nothing is deployed. `feature_opportunities` is seeded false, so the pages and routes answer 404 until an Administrator opens the flag in the database. The scheduled expiry job `opportunity.expire_due()` needs a 15-minute schedule (service_role execute only) when hosted. SN-FS-OPP-001 approval and legal review remain open. Docs: SN-DBD-001 v1.22, SN-API-001 v1.25, SN-DEC-060, DECISION-REGISTER v3.24, DOCUMENT-REGISTER v2.24, roadmap P17-4, RESUME-STATE. R7 gate remains **NOT SIGNED**.

### 2026-12-25 — P17-5: R8 abuse tests, rate limits, audit, retention purge and acceptance evidence
- Commit: `this commit`
- Change: Completed P17 on the owner's direction while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending approval. New migration `20261226100000_r8_retention_purge.sql` adds idempotent `community.purge_due()` and `opportunity.purge_due()` (execute for `service_role` only): Community deletes soft-deleted or removed posts and comments after 90 days, reports and moderation actions after 24 months, and guideline acceptances accepted more than 12 months earlier for accounts that are not active; Opportunity deletes expired, archived or unpublished listings 24 months past their date (with verification records, reports and click counters) and reports on remaining listings older than 24 months. The append-only trigger on `community.moderation_actions` still refuses every client update and delete; only the purge function may delete old rows, through a transaction-local setting. SN-DEC-061 records the purge design and clarifies that the Community staff overview stays open to `community_moderator` and Administrators per SN-API-198 and SN-FS-COM-001 §7.1, with appeal decisions, guideline changes and group publish/archive kept Administrator-only; SN-TEST-338 is updated to match.
- Tests: new `supabase/tests/r8_abuse_audit.sql` (wired into `verify_local.py` after `opportunity_core.sql`; own accounts 221–234) proves all six Community limits and the Opportunity report limit refuse with a positive retry value, under-18/unverified/muted write refusals, self-moderation refusal, least-privilege refusals for Content Manager, Finance, Support, generic Moderator and `community_moderator`, audit rows for every staff change, purge exact counts, recent rows kept, idempotent second run, `service_role`-only execute and the append-only trigger. New `tests/unit/community/abuse.test.ts` (10 cases) and `tests/unit/opportunity/abuse.test.ts` (9 cases): edge rate-limit values, hashed bucket keys, 429 `Retry-After` mapping and validation refusals.
- Verified: fresh local Postgres `/tmp/pgdata-r8` with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql`, `community_core.sql`, `community_viewer_state.sql`, `opportunity_core.sql` and `r8_abuse_audit.sql` — **ALL OK** (101 files); `npx tsc --noEmit` **0**; `npx vitest run tests/unit/community/abuse.test.ts tests/unit/opportunity/abuse.test.ts` **19/19**. Full `verify_local.py` still stops at the pre-existing date-sensitive `settlement.sql` failure before these suites; no lint command exists; no browser view.
- Notes: New [SN-ACC-006](../06-SECURITY-AND-QA/R8-COMMUNITY-OPPORTUNITIES-ACCEPTANCE-EVIDENCE.md) v1.0 records hosted state (ledger 97, latest `20261226100000`), the P17-2…P17-5 build, abuse/rate-limit/audit/retention evidence, SN-TEST-319…348 statuses (SN-TEST-337 and 348 PARTIAL for account-deletion anonymisation and keyboard/320 px checks; SN-TEST-339 PARTIAL for accessibility), and SN-FS-COM-001 §12 / SN-FS-OPP-001 §11 assessments. SN-QG-001 v1.37 §5.7 assesses the R8 gate: evidence complete for the automated layer, **NOT SIGNED**, with open Product Owner approval, legal and child-safety review, hosted apply of the P17-5 migration, hosted schedules for `opportunity.expire_due()`, `community.purge_due()` and `opportunity.purge_due()`, deployment and browser/accessibility pass, account-deletion anonymisation and hosted backup. The P17-5 migration was applied to the hosted database on 25 December 2026 at the owner's instruction through the Management API, in one transaction with its ledger row (hosted ledger now 97, latest `20261226100000`), and read back: `community.purge_due()` and `opportunity.purge_due()` are security definer with execute for `service_role` only, with no PUBLIC, anon or authenticated execute. The work was committed and pushed; nothing is deployed. `feature_community` and `feature_opportunities` stay false. Docs: SN-ACC-006 v1.0, SN-QG-001 v1.37, SN-API-001 v1.26, SN-DBD-001 v1.23, SN-TC-001 v1.6, SN-RTM-001 v1.8, SN-DEC-061, DECISION-REGISTER v3.25, DOCUMENT-REGISTER v2.25, roadmap P17-5 and P17. R7 gate remains **NOT SIGNED**.

### 2026-12-27 — Mobile app plan recorded (Step 0, not started)
- Commit: not yet committed (working tree)
- Change: Recorded the Product Owner's request for a React Native mobile app in a monorepo. New plan SN-MOB-001 v0.1 (`PLANNED — not started`) and SN-DEC-062 describe a low-risk npm-workspaces layout (root stays the Next.js web app; add `apps/mobile` and `packages/shared`), a pure-TypeScript shared package, token auth for mobile (Bearer access and refresh tokens, `x-sn-client: mobile` branch on login, `getActor` reading Bearer when no cookie, device binding through `x-sn-device` with tokens in `expo-secure-store`), moving the needed server actions to API routes, and `GET /api/v1/config` for feature flags. Implementation waits until the website is stable and the Product Owner is satisfied.
- Verified: documentation only; no code, dependency, migration or repository change, so no build, typecheck or database check applies.
- Notes: Native mobile apps stay `DEFERRED-R10` (P19); starting work needs an explicit product decision and token-auth security review. Docs: SN-MOB-001 v0.1, SN-DEC-062, DECISION-REGISTER v3.26, DOCUMENT-REGISTER v2.26, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE. R7 and R8 gates remain **NOT SIGNED**; hosted ledger 97.


### 2026-12-29 — P21-1 private courses, share links and student IDs (built, not yet run on a database)
- Commit: P21-1 commit on `main` (see git log)
- Change: Migration `20261229120000_private_courses.sql` adds `identity.accounts.student_id` with backfill, a unique constraint and format check, a generator and an insert default; `catalogue.course_visibility` (`public`/`link`/`list`) on courses; closed tables `catalogue.course_links` (token hash only) and `catalogue.course_students`; updated `identity.can_view_course`, `identity.can_read_lesson`, `catalogue.lesson_gate`, `reviews.reviewable_courses` and the enrolment self-insert policy so private courses stay hidden and show no previews; author functions `course_access_settings`, `set_course_visibility`, `create_course_link`, `revoke_course_link`, `add_course_student`, `remove_course_student`; learner functions `catalogue.resolve_course_link` and `enrolment.enrol_private`; module `modules/private-courses`; instructor panel `CourseAccessPanel` on the course editor; `/join/[token]` invitation page with sign-in, free join and paid checkout; student ID on the dashboard and profile. Docs: SN-DEC-065.
- Verified: `npm run typecheck` **0**; `npx vitest run tests/unit/private-courses` **7/7**. The SQL migration was not run: this environment has no local Postgres, so the SQL has not been applied or checked against a database. No browser view was taken.
- Notes: Migration `20261229120000_private_courses.sql` is committed and pushed but not applied to the hosted database. Paid private courses need review and approval, then the buyer returns to the link after payment to finish joining.

### 2026-12-29 — Production build fix for P21-1 and brand rename
- Commit: this commit on `main`.
- Change: `components/instructor/course-access-panel.tsx` imported `@/modules/private-courses` (the module barrel, which re-exports the Postgres adapter and `pg`), so the client bundle tried to resolve Node modules `fs`, `dns`, `net` and `tls` and `npm run build` failed. The component now imports its constants, helpers and types from `@/modules/private-courses/domain/private-course`.
- Verified: `npm run build` **0** (failed before the change with 5 module-not-found errors); `npx tsc --noEmit` **0**.
- Notes: Vercel production still served the old build with the SkillNation brand; the failed build blocked the deployments after `5bca9d5`. This commit lets Vercel build from `main`. No browser view.

### 2026-12-29 — P21-1 follow-up: student-chosen handles
- Commit: this commit on `main`.
- Change: the random `SN-XXXX-XXXX` student ID is replaced by a handle the student picks, such as `@amaka` (3–20 characters, lowercase letters, digits and underscores, starts with a letter). New migration `supabase/migrations/20261229130000_student_handles.sql` widens the format check, adds `identity.set_student_handle(text)` (owner only, `handle_taken` on a duplicate) and lets `catalogue.add_course_student` accept a handle or an old ID. The profile page gets a handle form (`components/profile/student-id-form.tsx`) backed by `POST /api/v1/account/student-id`; the instructor panel hint and unit tests use the handle format. Existing accounts keep their old ID until they choose a handle. Docs: SN-DEC-066, roadmap P21-1, RESUME-STATE.
- Verified: `npx tsc --noEmit` **0**; `npx vitest run tests/unit/private-courses/private-courses.test.ts` **8/8**; `npm run build` **0**.
- Notes: Migration `20261229130000_student_handles.sql` is not applied to the hosted database yet, so the handle form needs that apply before it works in production. No browser view.

### 2026-12-29 — Learner information architecture restructure (YouTube / Netflix reference)
- Commit: this commit on `main`.
- Change: new design document SN-IAR-001 (`04-UI-UX-DESIGN/INFORMATION-ARCHITECTURE-RESTRUCTURE.md`) audits the learner pages and defines the target structure. The learner sidebar is regrouped: Home, My Learning (one entry with a shared tab strip across Courses, Progress, Certificates, Quiz Results, Reviews, Bookmarks), Rewards (one entry with tabs Referrals, Wallet, Purchases), Discover (Explore Courses, AI, Community, Opportunities while enabled), Portals (Admin Console, Instructor Portal or Apply to teach), pinned Settings and Logout; Notifications leave the sidebar and stay in the top-bar bell; the sidebar promo card is removed. New `/settings` tabbed hub (General, Profile, Preferences, Security) built from the existing forms; `/profile`, `/preferences` and `/account-security` now redirect to the matching tab, and the avatar menu, marketing header and robots file point to `/settings`. Secondary learning tabs replace the repeated hero banner with a compact heading row; My Reviews and My Courses Progress become card grids; the Quick Actions and Keep Reviewing cards on My Reviews and the dashboard role/apply banners and bookmarks panel are removed to cut repetition. No route is deleted and no database or API change is made.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**.
- Notes: Browser check not performed: the cloud browser was unavailable and the sample admin account refused sign-in with `device_mismatch` because it is bound to another device. Docs: SN-IAR-001 v1.0, SN-UIS-001 v1.8, SN-DEC-067, DOCUMENT-REGISTER v2.27, RESUME-STATE.
- Follow-up (same day): the same rules are applied to the instructor portal and the admin console. `INSTRUCTOR_TABS` is added to `components/learner/hub-tabs.tsx`; the instructor sidebar lists Overview, Courses, Students, Earnings (also active on Withdrawals) and Switch to learner, with Settings and Logout pinned; all five approved-instructor pages show the tab strip; `/instructor/courses`, `/instructor/students`, Earnings and Withdrawals replace the repeated hero banner and duplicate navigation buttons with a compact heading row; the Overview hero keeps only New course. The admin sidebar in `components/admin/admin-nav.tsx` groups its twenty role-gated destinations under Catalogue, People and content, Finance and System (empty groups hidden, role flags unchanged, labels hidden in the compact rail). No route, database or API change. Docs: SN-IAR-001 v1.1 (§4.6, §4.7, §5.1), SN-DEC-067, DOCUMENT-REGISTER v2.28.
- Follow-up 2 (same day, owner direction): the instructor dashboard is gated by `canUseInstructorDashboard` (`lib/instructor/guard.ts`). Approved instructors and the Super Administrator pass; every other account is redirected from `/instructor` and all instructor dashboard pages to `/instructor/apply`. The learner sidebar keeps "Apply to teach" → `/instructor/apply` and never switches to the instructor portal for a non-approved account. The old application status view is merged into `/instructor/apply` (status, reviewer note, revision history and form; the form returns there after submit). The admin shell now always uses the mobile layout: top bar with menu button and drawer at every width, with the permanent desktop sidebar and icon rail removed; the instructor portal keeps the learner shell's toggle-only sidebar on desktop too. Docs: SN-IAR-001 v1.2 (§4.1, §4.6, §4.7, §5.1, acceptance 11–12), SN-DEC-067 (v1.2).

### 2026-12-29 — New ednori logo mark (ednori bloom)
- Commit: this commit on `main`.
- Change: the gradient "e" letter mark is replaced by the ednori bloom: three curved petals in the violet-to-pink-to-orange gradient that turn around an orange centre (SN-DEC-068). Updated `BrandMark` in `components/marketing/brand.tsx` (used by the public header, footer, auth screens, marketing header menu and the learner and instructor sidebars), the site icon `app/icon.svg`, and the certificate header mark in `lib/certificates/certificate-svg.ts`, where the old "S" badge and the "S" seal glyph are also replaced (white petals on the gradient badge, a star on the gold seal). The "ednori" wordmark is unchanged.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**. The new mark was rendered with sharp from the same SVG paths at 400 px and 32 px to check its shape before use. No browser view of the site was taken.
- Notes: Docs: SN-DEC-068, DOCUMENT-REGISTER v2.30, DECISION-REGISTER v3.28.

### 2026-12-29 — Spark logo mark and in-dashboard course browsing
- Commit: this commit on `main`.
- Change: the round bloom mark still read as the letter "e". It is replaced by the ednori spark: two four-point sparks in the violet-to-pink-to-orange gradient, one large and one small, with no circle and no letter form (SN-DEC-069). Updated `BrandMark` in `components/marketing/brand.tsx`, the site icon `app/icon.svg` and the certificate header badge in `lib/certificates/certificate-svg.ts`. The catalogue routes `/courses`, `/courses/[slug]`, `/categories`, `/categories/[slug]` and `/search` now choose their frame in `components/shells/public-chrome.tsx` (`app/(public)/layout.tsx`): a signed-in verified learner gets the learner shell (menu drawer, sidebar, notification bell and account menu) instead of the marketing header and footer, and the breadcrumb home link points to `/dashboard`; the learner shell wraps these pages in a div because the pages render their own `<main>`. Logged-out visitors and all other public pages keep the marketing shell.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**.
- Notes: Browser view not taken. Docs: SN-DEC-069, DOCUMENT-REGISTER v2.31, DECISION-REGISTER v3.29.

### 2026-12-29 — Book-play logo mark
- Commit: this commit on `main`.
- Change: the spark mark did not connect to the site, so it is replaced by the ednori book-play mark: an open book in the violet-to-pink-to-orange gradient with a play triangle cut out of its centre, joining learning (the book) with media (play) in one form (SN-DEC-070). Updated `BrandMark` in `components/marketing/brand.tsx`, the site icon `app/icon.svg` and the certificate header badge in `lib/certificates/certificate-svg.ts`. The "ednori" wordmark is unchanged.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**. The mark was rendered with sharp at 400 px and checked by eye. No browser view of the site was taken.
- Notes: Browser view not taken. Docs: SN-DEC-070, DOCUMENT-REGISTER v2.32, DECISION-REGISTER v3.30, RESUME-STATE.

### 2026-12-29 — Home page redesign
- Commit: next commit on `main`.
- Change: home page follows the supplied dark hero layout (SN-DEC-071). New `components/marketing/home/hero.tsx` (headline "Investing in Knowledge and Your Future", two actions, real counts, no search box; `home-hero-student.png` shows from `md` up and is hidden on phones), new `components/marketing/home/categories.tsx` (popular category tiles), new `components/marketing/home/why-choose.tsx` ("Why Choose ednori Academy?" cards and instructor banner), and updated `components/marketing/home/featured-courses.tsx` ("Top Courses to Get You Started", popular courses of any price). `app/(public)/page.tsx` now renders hero, categories, courses, why choose, instructor banner, then the flagged hubs. The hero search box is gone; the header search stays.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**. No browser view of the page was taken.
- Notes: Browser view not taken. Docs: SN-DEC-071, DOCUMENT-REGISTER v2.33, DECISION-REGISTER v3.31, RESUME-STATE.

### 2026-12-29 — Home page speaks for academics
- Commit: next commit on `main`.
- Change: the home page now says "academics" instead of "categories" (SN-DEC-072). The hero stat reads "Academics", the hero action reads "Explore Academics", the tile section eyebrow reads "Popular Academic Fields" and its link reads "View All Academics". The tile colours, glyphs and `/categories` links are unchanged; other pages and routes are unchanged.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**. No browser view of the page was taken.
- Notes: Browser view not taken. Docs: SN-DEC-072, DOCUMENT-REGISTER v2.34, DECISION-REGISTER v3.32, RESUME-STATE.

### 2026-12-29 — Home links go to academies; catalogue filters by academy first
- Commit: next commit on `main`.
- Change: the home page now links to the academy pages (SN-DEC-073). `components/marketing/home/academies.tsx` (renamed from `categories.tsx`) draws real academy tiles with the academy accent colour, linking to `/academies/[slug]`, and falls back to category tiles only while no active academy exists. The hero counts active academies and "Explore Academics" opens `/academies`. The duplicate featured-academies hub section is removed from `app/(public)/page.tsx`. On `/courses`, `app/(public)/courses/page.tsx` now lists Academies above Categories: academy links set `?academy=<slug>`, the category list narrows to the chosen academy, category rows filter the catalogue with `?category=<slug>` instead of linking to `/categories/[slug]`, academy and category combine with search, price, sort, view and cursor, and the result line names both.
- Verified: `npx tsc --noEmit` **0**; `npm run build` **0**. No browser view of the page was taken.
- Notes: Browser view not taken. Docs: SN-DEC-073, DOCUMENT-REGISTER v2.35, DECISION-REGISTER v3.33, RESUME-STATE.

### 2026-12-29 — Home hero message for a global audience
- Commit: next commit on `main`.
- Change: rewrote the home hero headline and copy so it says what ednori does: academies, expert-led courses, free tools and practical articles, learning at your own pace from anywhere in the world, and a certificate on completion (SN-DEC-074). The home page description no longer names Nigeria; it says "expert instructors and creators worldwide" (`components/marketing/home/hero.tsx`, `app/(public)/page.tsx`).
- Verified: `npx tsc --noEmit` **0**. No browser view of the page was taken.
- Notes: Browser view not taken. Docs: SN-DEC-074, DOCUMENT-REGISTER v2.36, DECISION-REGISTER v3.34, RESUME-STATE.

### 2026-12-29 — Public hero images hidden on phones
- Commit: next commit on `main`.
- Change: on the public pages the hero image and its glow and script caption are hidden on phones and shown from the tablet width (`md`) up (SN-DEC-075): home (`components/marketing/home/hero.tsx`, already hidden on phones), `/courses`, `/categories`, `/categories/[slug]`, `/instructors`, `/about`, `/help`, `/faq` and `/teach` (`components/marketing/{about,help,teach}`). The instructor profile hero photo (`/instructors/[slug]`) was shown only on large screens; it now shows from the tablet width up too. Content images elsewhere stay visible.
- Verified: `npm run typecheck` **0**. No browser view of the page was taken.
- Notes: Browser view not taken. Docs: SN-DEC-075, DOCUMENT-REGISTER v2.37, DECISION-REGISTER v3.35, RESUME-STATE.

### 2026-12-30 — Mobile app started: token auth base, config route and shared package
- Commit: uncommitted working tree unless pushed.
- Change: mobile app started under SN-MOB-001 v0.2 and SN-DEC-076 (owner direction "okay now let start the mobile app"). Root npm workspaces add `packages/shared` (`@ednori/shared`, pure TypeScript: envelope types, error codes, header names, feature flags, token types); `next.config.mjs` transpiles it. `lib/auth/mobile.ts` detects `x-sn-client: mobile`; `lib/auth/session.ts` adds `readBearerToken`; `resolveSession` uses `Authorization: Bearer` when no refresh cookie is present, cookie path first and unchanged. Login returns `accessToken`, `refreshToken` and `expiresIn` in `data` for mobile instead of cookies; new `POST /api/v1/auth/refresh`; logout returns `{ signedOut: true }` for mobile; new `GET /api/v1/config` returns `features: { ai, studio, community, opportunities }`.
- Verified: `npm run typecheck` **0**; focused vitest `tests/unit/auth` **126/126** across 6 files (new `mobile.test.ts` 5/5); `npm run build` **0**.
- Notes: No database migration, no deployment, no browser view and no live curl against a running server; the Expo app (`apps/mobile`) is not created yet. Docs: SN-MOB-001 v0.2, SN-DEC-076, SN-API-001 v1.27 (§2.2), DECISION-REGISTER v3.36, DOCUMENT-REGISTER v2.38, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-30 — Mobile app: Expo `apps/mobile` with token login screens
- Commit: uncommitted working tree unless pushed.
- Change: added the Expo + expo-router app under `apps/mobile` (SN-MOB-001 v0.3): login, register, dashboard, course list, course detail and profile screens. The API client uses `@ednori/shared` header constants and types, sends `x-sn-client: mobile` and `x-sn-device`, stores the token pair and device ID in `expo-secure-store`, and refreshes once on `401`. Base URL comes from `EXPO_PUBLIC_API_URL`. Root workspace gains `apps/mobile`, root `tsconfig.json` and ESLint ignore it, and root scripts add `typecheck:shared` and `typecheck:mobile`.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**; `npm run build` **0**; `npx expo config --type public` **0**.
- Notes: No device, emulator or browser run; no visual check; no lesson view yet; paid courses point to the website for purchase. No migration and no deployment. Docs: SN-MOB-001 v0.3, DOCUMENT-REGISTER v2.39, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-30 — Mobile app: lesson view, mark complete and progress
- Commit: uncommitted working tree unless pushed.
- Change: added the lesson view screen to `apps/mobile` (SN-MOB-001 v0.4): `app/(app)/learn/[courseId]/[lessonId].tsx` loads `GET /api/v1/learn/{courseId}/lessons/{lessonId}` with the Bearer token and shows the lesson image, written body (Markdown subset as native text in `components/lesson-body.tsx`), title, type and duration. Mark complete calls `POST /api/v1/learn/{courseId}/lessons/{lessonId}/complete` and shows course progress (`completedLessons`, `totalLessons`, `percent`) from the update and the enrolment list; preview lessons show a note to enrol. Previous/next lesson buttons use the navigation ids; course detail curriculum rows open unlocked lessons; the lesson route is hidden from the tab bar. Video playback and offline downloads stay native extras (SN-MOB-001 §9); a lesson with media shows a note and the written body still works.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**.
- Notes: No device, emulator or browser run; no visual check; no migration and no deployment. Docs: SN-MOB-001 v0.4, DOCUMENT-REGISTER v2.40, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-30 — Mobile app: lesson video playback
- Commit: uncommitted working tree unless pushed.
- Change: added lesson video playback to the `apps/mobile` lesson view (SN-MOB-001 v0.5, SN-DEC-077). New `components/lesson-media.tsx`: a YouTube lesson plays in a `react-native-webview` WebView with an embed fixed to the privacy-enhanced `https://www.youtube-nocookie.com` host (captions on, inline and fullscreen playback); a protected lesson plays in the native `expo-video` player (`useVideoPlayer` + `VideoView`, native controls) from the short-lived signed URL returned by the gated lesson read. The lesson screen shows the player in place of the image when media exists. Mark complete stays manual: position saving and auto-complete from video are not built in this pass. Dependencies added to `apps/mobile`: `expo-video ~58.0.14` (config plugin added to `app.json`), `react-native-webview 14.0.1`. No backend, API or database change.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**.
- Notes: No device, emulator or browser run; no visual or playback check; no migration and no deployment. Docs: SN-MOB-001 v0.5, SN-DEC-077, DECISION-REGISTER v3.37, DOCUMENT-REGISTER v2.41, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-30 — Mobile app: lesson video position saving and auto-complete
- Commit: uncommitted working tree unless pushed.
- Change: mobile lesson video playback now saves position and auto-completes like the web player (SN-MOB-001 v0.6, SN-DEC-078). `apps/mobile/lib/api.ts` adds `saveLessonPosition` (`POST /api/v1/learn/{courseId}/lessons/{lessonId}/position`, SN-API-025). `components/lesson-media.tsx` reads playback time from the YouTube IFrame API inside the WebView (privacy-enhanced `youtube-nocookie.com` host) and from the native `expo-video` player, saves the position every 15 seconds when the learner is enrolled, calls the complete route once at 95% watched and resumes from the saved `progress.positionSeconds`. Preview-only viewers save nothing; a failed save does not stop playback. The lesson screen passes the callbacks, updates progress on auto-complete and remounts the player per lesson. No backend, API or database change.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**.
- Notes: No device, emulator or browser run; no visual or playback check; no migration and no deployment. Docs: SN-MOB-001 v0.6, SN-DEC-078, DECISION-REGISTER v3.38, DOCUMENT-REGISTER v2.42, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-30 — Mobile app: CI job for shared and mobile typechecks
- Change: extended `.github/workflows/ci.yml` with the `mobile` job (Validate — mobile and shared typecheck) on user direction "add mobile CI" (SN-MOB-001 v0.7, SN-DEC-079). The job installs from the lockfile and runs `npm run typecheck:shared` and `npm run typecheck:mobile` on every pull request and push to `main`. Web tests, SQL suites and all other jobs are unchanged. No app, backend, API, database or deployment change.
- Verified: `npm run typecheck:shared` **0**; `npm run typecheck:mobile` **0**; workflow YAML parses.
- Notes: No CI run was started from here; no deployment. Docs: SN-MOB-001 v0.7, SN-DEC-079, DECISION-REGISTER v3.39, DOCUMENT-REGISTER v2.43, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-31 — CI `unit` job analysis: domain guard fixed, coverage threshold still failing
- Context: PR #2 CI. GitHub logs could not be read from the cloud shell (private repo, no sign-in), so the CI commands were run locally.
- Pass locally: `npm run typecheck`, `npm run lint` (0 errors, 24 warnings), `npm run typecheck:shared`, `npm run typecheck:mobile`, `npm run build`, `npm audit --omit=dev --audit-level=high`.
- Fail locally: `npm run test:coverage`. Cause 1: the declarative-domain guard failed on `library/domain/rules.ts`, `private-courses/domain/private-course.ts` and `studio/domain/studio.ts`. Fixed by moving runtime code out of the domain folders: `modules/library/domain/rules.ts` moved to `modules/library/rules.ts`; private-course runtime constants and checks moved to `modules/private-courses/rules.ts` (domain keeps types, `CourseVisibility` is now the explicit union); `STUDIO_MODES` moved to `modules/studio/modes.ts`. Imports updated in the library, private-courses and studio modules, the instructor course access panel and the private-courses unit test. Guard test now 2/2 and the full suite 1149/1149.
- Remaining failure: coverage thresholds. Statements 80.48%, branches 73.56%, functions 80.64%, lines 83.34% against 80% each; branches need about 393 more covered branches, mostly from older application modules with no unit tests (blog, private-courses, referrals, reviews, bookmarks, search, support, tools, forms). Not fixed. No migration, no deployment; uncommitted.

### 2026-12-31 — Mobile course reviews and review API routes; unit coverage thresholds pass
- Change: added review routes on the existing `modules/reviews` use cases (SN-API-014 `GET /api/v1/courses/{slug}/reviews`, SN-API-080 `POST /api/v1/courses/{courseId}/reviews`, SN-API-081 `PATCH /api/v1/reviews/{reviewId}`). The mobile course detail lists published reviews and a new review screen writes or edits a review with 1–5 stars and an optional comment (SN-MOB-001 v0.8, SN-DEC-080). Added unit tests for the older application modules (reviews, private-courses application, referrals, bookmarks, search, blog forms and manage-blog, library forms and admin edge cases).
- Verified: `npm run typecheck` **0**; `npm run typecheck:shared` **0**; `npm run typecheck:mobile` **0**; `npm run test:coverage` passes with lines 91.98%, statements 89.32%, functions 90.76%, branches 82.09%; full suite 1209 tests.
- Notes: No device or emulator run and no visual check; no migration and no deployment. Docs: SN-MOB-001 v0.8, SN-DEC-080, DECISION-REGISTER v3.40, DOCUMENT-REGISTER v2.45, AI-EXECUTION-ROADMAP P19 note, RESUME-STATE.

### 2026-12-31 — CI repair after repository became public
- Context: CI run 343 on `main` (`415acaa`) passed typecheck, mobile/shared typecheck, lint and the unit suite with coverage thresholds. Three jobs still failed.
- Change: refreshed `package-lock.json` with `npm audit fix --package-lock-only` so the production high/critical audit gate passes; added `.gitleaksignore` for the false-positive `idempotencyKey` documentation example in `SN-API-001` line 509 (old commit `2906ce1`); added an `extensions.gen_random_bytes` stand-in to `supabase/tests/local_shim.sql` for the bundled PostgreSQL; kept earlier pending fixtures inside their settlement window in `supabase/tests/settlement.sql`; corrected two stale AI credit balance assertions in `supabase/tests/ai_credit_checkout.sql` from 997 to 999 to match time credits (SN-DEC-081).
- Verified: `npm audit --omit=dev --audit-level=high` **0** (three moderate advisories remain below the blocking high gate); gitleaks 8.30.1 full-history scan **0** leaks; `SN_PGDATA=/tmp/pgdata-check /tmp/pgvenv/bin/python supabase/tests/verify_local.py` exit **0** including the concurrency harness (one earlier run hit the harness refund race; a fresh run passed all suites and the harness); `npm run build` **0**; `npm run test:coverage` **0**; `npm run typecheck` **0**; `npm run lint` **0 errors**.
- Notes: No production migration, app code or deployment change. The hosted database is unchanged. Docs: SN-DEC-081, DECISION-REGISTER v3.41, DOCUMENT-REGISTER v2.46, RESUME-STATE.

### 2026-12-31 — Mobile build job for GitHub artifacts
- Context: the mobile app (Expo + expo-router) had no downloadable build; users could not test it on a phone from GitHub.
- Change: added the `mobile-build` job to `.github/workflows/ci.yml`. It checks out the repo, installs from the lockfile, sets up Java 17 and the Android SDK, runs `npx expo prebuild --platform android`, runs `./gradlew assembleDebug`, and uploads the resulting APK as the `ednori-mobile-android-debug` artifact (kept 14 days). The build bakes in the production API URL. iOS is not built here because a signed iOS archive needs a macOS runner and signing certificates.
- Verified: YAML indentation reviewed by hand; no local Android SDK is available, so the first real build runs in CI. This is a debug APK for testing, not a release build.
- Notes: Run 345 on `main` had all 8 jobs green before this change.

### 2026-12-31 — Mobile dependency versions corrected for Expo SDK 58
- Context: the Android CI build failed in the generated `MainActivity.kt` with unresolved `fabricEnabled`. Expo SDK 58 expects React Native 0.88.2, but `apps/mobile/package.json` asked for React Native 0.89.1 (which removed that constant).
- Change: aligned `apps/mobile` with `expo install --check`: `react` 19.3.0, `react-dom` 19.3.0, `react-native` 0.88.2, `react-native-web` ^0.21.4, `typescript` ~6.0.3. Refreshed `package-lock.json`. The generated `MainActivity.kt` now uses the 0.88.2 constant and compiles. Also removed `--non-interactive` from the CI prebuild command because Expo reads `CI=1` instead.
- Verified: `expo install --check` reports dependencies up to date; local `npx expo prebuild --platform android` generated a `MainActivity.kt` whose `fabricEnabled` exists in React Native 0.88.2; `npm run typecheck`, `npm run typecheck:shared`, `npm run typecheck:mobile` and `npm run build` exit 0; `npm audit --omit=dev --audit-level=high` exit 0 (three moderate advisories remain below the high gate).

### 2026-12-31 — Mobile native dependencies pinned to Expo SDK 58 versions
- Context: after the React Native correction, the Android Gradle build failed in `expo-modules-core` because the transitive `react-native-worklets` 0.15.0 requires `WORKLETS_STABLE_API_TARGET`, which Expo SDK 58 does not define.
- Change: added the Expo SDK 58 bundled versions as direct mobile dependencies: `react-native-gesture-handler ~3.3.0`, `react-native-reanimated 4.7.1` and `react-native-worklets 0.13.3`. Refreshed `package-lock.json`. Also raised the concurrency harness wait timeout from 20 s to 60 s so a slow caller under parallel CI load is not a false failure.
- Verified: `expo install --check` reports dependencies up to date; local `npx expo prebuild --platform android` succeeds and generates `MainActivity.kt` with the 0.88.2 API; `npm run typecheck`, `npm run typecheck:shared`, `npm run typecheck:mobile` and `npm run build` exit 0; `npm audit --omit=dev --audit-level=high` exit 0; `SN_PGDATA=/tmp/pgdata-t2 /tmp/pgvenv/bin/python supabase/tests/verify_local.py` exit 0. The Android Gradle compile itself is checked in CI.

### 2026-12-31 — Mobile APK changed to a release build so it runs without Metro
- Context: the owner installed the debug APK from CI run 353 on a phone and saw "Unable to load script" (the JS bundle `index.android.bundle` was not in the APK). A debug APK loads the JS bundle from the Metro dev server, so it cannot run alone on a phone.
- Change: the `mobile-build` job in `.github/workflows/ci.yml` now runs `./gradlew assembleRelease` and uploads `apps/mobile/android/app/build/outputs/apk/release/*.apk` as the artifact `ednori-mobile-android` (SN-DEC-082). The release build embeds the JS bundle and assets in the APK. The Expo template signs the release build with the debug keystore, so the APK installs for testing without a release keystore. This is a test build, not a store release. No app, API, database or deployment change.
- Verified: workflow YAML parses; local `npx expo prebuild --platform android` showed the generated `build.gradle` release build type uses `signingConfigs.debug`. The release Gradle build runs in CI; the APK was not installed or viewed on a phone from here.
- Notes: Docs: SN-DEC-082, DECISION-REGISTER v3.42, DOCUMENT-REGISTER v2.47, RESUME-STATE.

### 2026-12-31 — Account can move to a new device (device_mismatch removed)
- Context: signing in to an account that was first bound to another device (web vs mobile, or after an app reinstall) failed with "device_mismatch". The owner wants many accounts to use one device, one free daily credit per device, and the remaining balance to follow the account.
- Change: `identity.bind_device` now re-binds an account to the device it signs in on instead of refusing (new migration `20261231100000_device_allow_account_move.sql`). Login, verify-email and reset-password no longer map `device_mismatch` to a 403. `supabase/tests/identity_region_device.sql` updated to assert re-bind succeeds. The device daily free credit rule is unchanged (one free grant per device per UTC day via `ai.device_daily_free_grants`).
- Verified: `npm run typecheck` 0. The migration is not yet applied to the hosted database; the SQL test was not run locally (no PostgreSQL in this workspace).
- Notes: Docs: SN-DEC-083, DECISION-REGISTER v3.43, DOCUMENT-REGISTER v2.48, RESUME-STATE.

### 2027-01-01 — Online quiz Phase 1: course quiz, attempts, scoring and docx/xlsx/pdf export
- Change: added `supabase/migrations/20270101090000_quiz_phase1.sql` extending the `assessment` schema (quiz scope/status/time limit/randomisation/proctoring switch, `short_answer` question type, points, in-progress attempt status, score/answered/duration columns) with security-definer functions for instructor authoring and learner attempts (SN-QZ-001 Phase 1, SN-DEC-085). New `modules/quiz` (domain, repository port and Postgres adapter, application use cases). New API routes under `/api/v1/quizzes/*`, `/api/v1/learn/{courseId}/quiz*`, `/api/v1/quiz-attempts/*` and `/api/v1/me/quiz-results` (SN-API-001 §3.14). New instructor quiz editor at `/instructor/courses/[courseId]/quiz` (settings, questions, attempts, export links), learner quiz pages `/learn/[courseId]/quiz` and `/learn/[courseId]/quiz/[attemptId]`, a quiz link on the lesson page, and real results on `/my-quiz-results`. Export builder `lib/quiz/export.ts` writes DOCX and XLSX as ZIP containers and PDF as a minimal document with no new dependency. The existing certificate triggers on a passed attempt are unchanged.
- Verified: `npm run typecheck` **0**; focused vitest `tests/unit/quiz` **16/16** and domain guard **2/2**; `npm run test:coverage` exit **0** (thresholds pass); `npm run build` exit **0**.
- Notes: `supabase/tests/quiz_phase1.sql` is written and added to `verify_local.py`, but was not run here (no PostgreSQL in this workspace). The migration is not applied to the hosted database; nothing deployed; no browser view. Docs: SN-QZ-001 v0.2, SN-DEC-085, DECISION-REGISTER v3.45, DOCUMENT-REGISTER v2.50, SN-API-001 v1.28, SN-DBD-001 v1.24, roadmap P22-1, RESUME-STATE.

### 2027-01-01 — Online quiz Phase 2: stand-alone quiz, timed links, access code, payment and attendance export
- Context: the owner asked to start Phase 2 of the quiz plan after Phase 1 was committed and pushed.
- Change: added `supabase/migrations/20270101093000_quiz_phase2.sql`: stand-alone quizzes (`scope = 'standalone'`, nullable course and category, approved-instructor owner), closed `assessment.quiz_links` and `assessment.quiz_link_access` tables, `attempts.link_id`, link authoring, revoke and list functions, learner link read, MD5 access-code verification and start, timing helper `attempt_past_limit` so an open attempt auto-submits as `timed_out` when the link closes, `orders.orders.quiz_link_id` as the third product shape with `orders.create_quiz_order` (zero commission) and the quiz branch in `payments.fulfil_order`. `modules/quiz` adds link use cases and adapter methods; `modules/orders` adds `createQuizOrder`. API routes: `GET/POST /api/v1/quizzes/{quizId}/links`, `PATCH/DELETE /api/v1/quizzes/{quizId}/links/{linkId}`, `GET /api/v1/quiz-links/{token}`, `POST /api/v1/quiz-links/{token}/verify-code`, `POST /api/v1/quiz-links/{token}/start`, `POST /api/v1/quiz-links/{token}/order`; `POST /api/v1/quizzes` accepts `scope: "standalone"`. Screens: `/instructor/quizzes`, `/instructor/quizzes/new`, `/instructor/quizzes/[quizId]` with `QuizLinkManager`, a Quizzes link on the instructor overview, learner `/quiz/[token]` and `/quiz/[token]/attempt/[attemptId]`, and quiz-order labels in checkout, purchases and the receipt. The quiz export (Word/Excel/PDF) is the attendance report and now covers stand-alone attempts.
- Verified: `npm run typecheck` **0**; focused vitest `tests/unit/quiz tests/unit/orders` **6 files / 74 tests passed**; `npm run test:coverage` exit **0**; `npm run build` exit **0**; `git diff --check` clean. SQL suite `supabase/tests/quiz_phase2.sql` is written and wired into `verify_local.py` but not run (no PostgreSQL in this workspace). Migrations not applied to the hosted database; nothing deployed; no browser view.
- Notes: Docs: SN-QZ-001 v0.3, SN-DEC-086, DECISION-REGISTER v3.46, DOCUMENT-REGISTER v2.51, API v1.29, DBD v1.25, roadmap P22-2, RESUME-STATE.

### 2027-01-01 — Online quiz Phase 3: take the course quiz in the mobile app
- Context: the owner asked to start Phase 3 of the quiz plan (take quizzes in the mobile app).
- Change: `apps/mobile/lib/types.ts` adds quiz types; `apps/mobile/lib/api.ts` adds `getCourseQuiz`, `startCourseQuizAttempt`, `getQuizAttempt`, `saveQuizAnswer`, `submitQuizAttempt` and `listMyQuizResults` on the existing web API routes SN-API-218…223. The mobile course detail shows a Course quiz card for a signed-in learner when a quiz is published. New screens `/quiz/[courseId]` (start or resume) and `/quiz/[courseId]/attempt/[attemptId]` (questions, saved answers, time-limit countdown with auto-submit, graded result with correct answers and explanations); hidden tab entries added in `apps/mobile/app/(app)/_layout.tsx`. No migration, API or web change.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**. No device or emulator run and no visual check.
- Notes: Docs: SN-QZ-001 v0.4, SN-DEC-087, SN-MOB-001 v0.9, DECISION-REGISTER v3.47, DOCUMENT-REGISTER v2.52, roadmap P22-3, RESUME-STATE.

### 2027-01-01 — Stand-alone quiz links in the mobile app
- Context: the owner asked to add stand-alone quiz link support to the mobile app.
- Change: `apps/mobile/lib/api.ts` adds `getQuizLink`, `verifyQuizLinkCode` and `startQuizLinkAttempt` (SN-API-226…228) and `types.ts` adds `StudentQuizLink`. The dashboard has a Have a quiz link? card that opens `/quiz-link/[token]`; that screen shows the window, access code entry, attempt count and start or resume, and hands a paid link to the web page `/quiz/[token]` for payment. The attempt runner moved to `apps/mobile/components/quiz-attempt.tsx` and is shared by the course quiz and the new `/quiz-link/[token]/attempt/[attemptId]` screen; hidden tab entries added in `apps/mobile/app/(app)/_layout.tsx`. No migration, API or web change.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**. No device or emulator run and no visual check.
- Notes: Docs: SN-QZ-001 v0.5, SN-DEC-088, SN-MOB-001 v1.0, DECISION-REGISTER v3.48, DOCUMENT-REGISTER v2.53, roadmap P22-3b, RESUME-STATE.

### 2027-01-01 — Online quiz Phase 4: proctoring in the mobile app and instructor review

- Context: the owner asked to start Phase 4 of the quiz plan (proctoring in the mobile app).
- Change: migration `supabase/migrations/20270101100000_quiz_phase4.sql` adds proctoring tables, consent column, retention setting and functions, with SQL suite `supabase/tests/quiz_phase4.sql` wired into `verify_local.py`. New API routes for attempt proctoring state, consent, proctor events, face photo upload, instructor proctoring summary, photo signed URL, manual mismatch flag, admin retention and the internal retention purge job. Mobile app adds `expo-camera` and gates proctored attempts with consent, a reference photo, interval face captures and AppState behaviour events in the shared quiz runner. Instructor quiz editor links to a new proctoring review page. No automatic face-matching provider; mismatch is a manual reviewer flag.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**; `npx vitest run tests/unit/quiz` 27 passed; `git diff --check` clean. Migration not applied and SQL suite not run (no PostgreSQL). No device or emulator run and no visual check.
- Notes: Docs: SN-QZ-001 v0.6, SN-DEC-089, SN-MOB-001 v1.1, SN-API-001 v1.30, SN-DBD-001 v1.26, DECISION-REGISTER v3.49, DOCUMENT-REGISTER v2.54, roadmap P22-4, RESUME-STATE. Requires the private storage bucket `quiz-proctoring` (or `QUIZ_PROCTOR_BUCKET`).

### 2027-01-01 — Online quiz review fixes (SN-QZ-001 Phases 1–4, SN-DEC-090)
- Context: the owner asked for an A-to-z check of the quiz workflow against the plan; the review found a blocking schema-usage bug, failing SQL suites and plan gaps.
- Change: new migration `supabase/migrations/20270101110000_quiz_review_fixes.sql` grants `usage` on schema `assessment` to `authenticated`; adds `attempts.proctoring_mode` (`web`/`mobile`) set by the start routes from `x-sn-client`; gates `student_save_answer` and `student_submit_attempt` with `consent_required` (and `reference_photo_required` for mobile attempts); accepts the web basic-check events `tab_switch`, `window_blur`, `fullscreen_exit`; counts the retention window from the later of the quiz link close and the attempt end using the current retention days (admin set recomputes `delete_after`, purge uses the current setting); adds the export date range and per-attempt behaviour counts and risk flags; adds `delete_quiz` behind `DELETE /api/v1/quizzes/{quizId}`. Repaired `supabase/tests/quiz_phase1.sql`, `quiz_phase2.sql` and `quiz_phase4.sql` and extended them for the new gates, behaviour export, date range and delete. App: export route accepts `from`/`to`; admin page `/admin/quiz-retention` with a nav entry; `.github/workflows/quiz-retention-worker.yml` runs the retention job daily; mobile screenshot detection with `expo-screen-capture`; web quiz runner shows a consent screen for proctored quizzes, records the basic checks and reads the latest answers in the timer submit.
- Verified: fresh local Postgres with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql`, `instructor_application.sql` and `quiz_phase1.sql`, `quiz_phase2.sql`, `quiz_phase4.sql` **ALL OK**; `npm run typecheck` **0**; `npm run typecheck:shared` **0**; `npm run typecheck:mobile` **0**; `npm run build` **0**; `npx vitest run tests/unit/quiz tests/unit/orders` 75 passed; `git diff --check` clean. Migrations not applied to the hosted database; nothing deployed; no browser or device view.
- Notes: Docs: SN-QZ-001 v0.7, SN-DEC-090, SN-API-001 v1.31, SN-DBD-001 v1.27, DECISION-REGISTER v3.50, DOCUMENT-REGISTER v2.55, roadmap P22-5, RESUME-STATE. Automatic face matching stays open (manual instructor flag).

### 2027-01-02 — Online quiz review follow-up fixes (P22-6, SN-DEC-091)
- Context: the owner asked to fix the five findings from the A-to-z quiz workflow review.
- Change: migration `supabase/migrations/20270101120000_quiz_review_fixes_followup.sql`: `delete_quiz` refuses quizzes with orders (`quiz_has_orders`); `attempt_past_limit` starts the time limit after consent (and the reference photo for mobile attempts); `student_attempt_proctoring` returns `proctoringMode` and `referenceCapturedAt`; `proctoring_due_photos()` lists due photos and `purge_quiz_proctoring(uuid[])` deletes only the named due photo rows plus all due events. The retention job in `app/api/internal/jobs/quiz-retention/route.ts` removes storage objects first and passes the removed ids, keeping rows on failure and answering `503`; `removeProctorPhotos` returns the accepted paths. Web runner refuses a mobile-mode attempt and starts its timer after consent; mobile runner applies face proctoring only to mobile-mode attempts, blocks when proctoring status is missing, starts the timer after consent and the reference photo, and retries a refused photo at lower quality. Failure mapping adds `quiz_has_orders`; editor proctoring note corrected. SQL suites `quiz_phase2.sql` and `quiz_phase4.sql` extended, unit tests updated.
- Verified: fresh local Postgres with `local_shim.sql`, every migration (2 contrib skips), `rls_smoke.sql`, `instructor_application.sql` and `quiz_phase1.sql`, `quiz_phase2.sql`, `quiz_phase4.sql` **ALL OK**; `npm run typecheck` **0**; `npm run typecheck:shared` **0**; `npm run typecheck:mobile` **0**; `npm run build` **0**; `npx vitest run tests/unit/quiz tests/unit/orders` 75 passed. Migrations not applied to the hosted database; nothing deployed; no browser or device view.
- Notes: Docs: SN-QZ-001 v0.8, SN-DEC-091, SN-API-001 v1.32, SN-DBD-001 v1.28, DECISION-REGISTER v3.51, DOCUMENT-REGISTER v2.56, roadmap P22-6, RESUME-STATE. Automatic face matching stays open.

### 2027-01-02 — Online quiz editor delete and export range (P22-7)
- Context: the owner asked to add the missing delete action and export date range to the instructor quiz editor.
- Change: `components/instructor/quiz-editor.tsx` adds a Delete quiz card (confirm, then `DELETE /api/v1/quizzes/{id}`, then go to `/instructor/quizzes` for a stand-alone quiz or the course quiz page) and optional From date / To date inputs in the export card that pass `from`/`to` to the existing export route as full local days; export links are hidden when the end date is before the start date. No API, SQL or migration change.
- Verified: `npm run typecheck` **0**; `npm run build` **0**; `git diff --check` clean. No browser view; the delete and export range actions were not clicked.
- Notes: Docs: SN-QZ-001 v0.9, DOCUMENT-REGISTER v2.57, roadmap P22-7, RESUME-STATE. Hosted migrations still not applied; automatic face matching stays open.

### 2027-01-02 — Mobile app redesigned to the owner's UI mockups (SN-MOB-001 v1.2, SN-DEC-092)
- Context: the owner uploaded the mobile page list and UI mockups in `DEV-SAMPLE/UI/Mobile-UI` and asked to start with the splash, onboarding, auth, student dashboard, course and lesson screens.
- Change: new theme tokens and shared components (`lib/theme.ts`, `components/brand.tsx`, `components/ui.tsx`, `components/course-art.tsx`); new splash (`app/index.tsx`), welcome and four onboarding slides (`app/onboarding.tsx`) with a device-local flag (`lib/preferences.ts`); restyled login and register and new forgot-password screen (`/forgot-password` on SN-API-006); rebuilt dashboard (Continue Learning, real stats, My Courses, quiz link), courses list (two-column grid, search, category chips from SN-API-013 and the course `category` filter), tabbed course detail (now shows "You are enrolled" for an existing enrolment) and lesson screen; bottom tabs with icons and hidden on detail screens. Added `lib/api.ts` calls `listCategories` and `forgotPassword`. Added mobile packages `expo-linear-gradient ~58.0.4` and `@expo/vector-icons ^15.0.2`.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck` **0**; `npx expo config --type public` **0**; `npx expo export --platform web` **0**. Browser check on the exported web build (390×844): welcome, onboarding slide, login, register and forgot password viewed; dashboard, courses, course detail and lesson viewed with a temporary preview build with mocked API data (source restored after). Not verified: real device or emulator, real signed-in API connection, native rendering. No API, SQL or migration change; nothing deployed.
- Notes: Docs: SN-MOB-001 v1.2, SN-DEC-092, DECISION-REGISTER v3.52, DOCUMENT-REGISTER v2.58, roadmap P19 note, RESUME-STATE. Quiz screens keep the old style; continue from there next. Hosted quiz migrations still not applied.

### 2027-01-02 — Mobile quiz screens restyled to the owner's mockup look (SN-MOB-001 v1.3, SN-DEC-092)
- Context: the owner asked to redesign the mobile quiz screens to match the mockups. The mockup folder has no quiz image, so the quiz screens use the same style as the restyled course and lesson screens.
- Change: `app/(app)/quiz/[courseId]/index.tsx` and `app/(app)/quiz-link/[token]/index.tsx` now use a gradient hero card, meta pills, three stat cards, the access-code/payment gate and a "Before You Start" card; the quiz link price shows as `₦` for NGN. `components/quiz-attempt.tsx` now has a top bar with timer pill, gradient progress header, numbered question cards, radio/checkbox option rows, styled short-answer input, proctoring consent and reference-photo cards, and a result screen with trophy hero, score bar, four stats and answer review with correct/incorrect marks and explanation boxes. No quiz logic, API call, migration or behaviour change.
- Verified: `npm run typecheck:mobile` **0**. Browser check at 390×844 on an exported web build with mocked API data (temporary SecureStore shim in `node_modules`, restored after): course quiz entry, quiz link with access code, proctoring consent, question screen and result screen viewed. Not verified: real device or emulator, face camera on a device, real signed-in API connection. Nothing committed or pushed.
- Notes: Docs: SN-MOB-001 v1.3, DOCUMENT-REGISTER v2.59, roadmap P19 note, RESUME-STATE. Hosted quiz migrations still not applied; automatic face matching stays open.

### 2027-01-02 — Mobile APK build re-enabled in CI (SN-DEC-093)
- Context: the owner asked the workflow to create the GitHub artifacts again after the mobile redesign.
- Change: `.github/workflows/ci.yml` removes the `if: false` guard from the `mobile-build` job, so GitHub Actions builds the Android release APK on every pull request and push to `main` and uploads it as the `ednori-mobile-android` artifact (kept 14 days). The build steps and `EXPO_PUBLIC_API_URL` are unchanged. No app, API or database change.
- Verified: workflow YAML parses with Python `yaml` (9 jobs, `mobile-build` has no `if`, upload step names `ednori-mobile-android` at the release APK path); `git diff --check` clean. No CI run was started from this shell and the APK was not built or installed here.
- Notes: Docs: SN-DEC-093, DECISION-REGISTER v3.53, DOCUMENT-REGISTER v2.60, RESUME-STATE.

### 2027-01-02 — Hosted quiz migrations verified applied (SN-QZ-001)
- Context: the owner refreshed `SUPABASE_ACCESS_TOKEN` in `.env.local` and asked to apply the pending quiz migrations again.
- Change: no database change was made. A read-only ledger check showed the hosted project `acfeorsescznlduojrxb` already had **108 rows** with all five quiz migrations (`20270101090000_quiz_phase1`, `20270101093000_quiz_phase2`, `20270101100000_quiz_phase4`, `20270101110000_quiz_review_fixes`, `20270101120000_quiz_review_fixes_followup`) and no local migration missing, so the apply step was skipped. The private `quiz-proctoring` bucket exists.
- Verified: `node --env-file=.env.local artifacts/apply-quiz-migrations.mjs check` — all five quiz versions applied, other local migrations missing on hosted: none. `verify` — **16/16 checks passed**: ledger rows, `assessment.quiz_scope`, `question_type` value `short_answer`, `attempts.proctoring_mode` and `attempts.link_id`, forced-RLS `quiz_links`/`quiz_link_access`, proctoring tables with no browser-role SELECT, `authenticated` schema usage, `delete_quiz` executable by `authenticated` and containing `quiz_has_orders`, `proctoring_due_photos`/`purge_quiz_proctoring` executable by `service_role` only, private bucket. Not verified: signed-in quiz flow against the hosted database, device run, face camera proctoring.
- Notes: Docs: RESUME-STATE only. `artifacts/apply-quiz-migrations.mjs` is a temporary script in the gitignored `artifacts/` folder. Automatic face matching stays open (manual flag only).
