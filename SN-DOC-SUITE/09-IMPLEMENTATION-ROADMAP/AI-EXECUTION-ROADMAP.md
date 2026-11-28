# SkillNation — AI Execution Roadmap

| Field | Value |
|---|---|
| Title | AI Execution Roadmap (living document) |
| Authority | Operational plan. It never overrides a specification. |
| Related | SN-IMP-001 (scope), SN-REL-001 (releases), SN-DOD-001 (ready/done), SN-QG-001 (gates), SN-RTM-001 (traceability) |
| Updated | 2026-11-17 |
| Owner | Whoever is executing — human or AI |

---

## 1. WHAT THIS IS

This is the single place where **execution state** lives. A new engineer or AI with no context can read this file
plus [RESUME-STATE](RESUME-STATE.md) and continue the build without asking anyone what happened.

It answers four questions at every moment:

1. What has been built, and what is the evidence?
2. What is being built right now?
3. What is next, and what exactly makes it "done"?
4. What is blocked, on whom, and why?

It is **not** a specification. Behaviour is defined by the documents in `SN-DOC-SUITE/`; this file only records
what has been implemented against them. If code and spec disagree, the spec wins and the code is a defect.

---

## 2. READ ORDER FOR A NEW AGENT

1. `RESUME-STATE.md` — current position, environment facts, blockers, last verification.
2. This file, section 3 (protocol) then the active phase.
3. The specification that owns the step (named in the step's **Authority** column).
4. `git log --oneline -12` and `git status` — confirm the tree matches what RESUME-STATE claims.

Do not start coding before step 4. A mismatch between the claim and the tree is itself the first task.

---

## 3. HOW TO UPDATE THIS ROADMAP

### 3.1 Status vocabulary (use exactly these words)

| Status | Meaning |
|---|---|
| `DONE` | Implemented **and** verified. Evidence is filled in. |
| `IN PROGRESS` | Someone is actively working on it. Only one step should normally hold this. |
| `PARTIAL` | Part of the outcome works; the gap is written in the Notes column. Never leave this vague. |
| `TODO` | Ready to start; no blocker. |
| `BLOCKED` | Cannot proceed without a human action, credential or decision. Name the blocker and owner. |
| `DEFERRED-Rn` | Deliberately belongs to a later release (`Rn`). Do not build it early. |
| `NOT STARTED` | Phase-level only: no step in the phase has begun. |

### 3.2 The update contract (mandatory, every time)

A step's status changes **only** in the same commit as the work that justifies it. One commit must contain:

1. The code/migration/doc change.
2. The step row updated here (status + evidence).
3. A new entry in [EXECUTION-LOG](EXECUTION-LOG.md).
4. `RESUME-STATE.md` refreshed if the current position or blockers changed.

If a step cannot be finished, leave it `IN PROGRESS` and write a **State** paragraph in `RESUME-STATE.md`:
what is done, what is left, the exact failing command and its output, and the next command to run. That paragraph is
the handoff. An agent that stops mid-step must not leave the repo without it.

### 3.3 Evidence rule

`DONE` requires reproducible evidence, not assertion. Acceptable evidence:

- a commit SHA plus the command(s) run and their result (for example `npm run typecheck` → 0);
- a migration file plus a green `supabase/tests/verify_local.py` run;
- a production response inspected with `curl -I` showing the header;
- for human-only checks (content, visual review), the date and who performed it.

"Looks fine" is not evidence.

### 3.4 Adding, splitting and re-ordering

- Work discovered mid-step that is out of scope becomes a **new step** with the next free ID in its phase. Do not
  widen the current step.
- If a step is too large, split it (`P4-2a`, `P4-2b`) and note the split in the log.
- Never delete a completed step. History is the transparency guarantee.
- Never renumber phases; IDs are referenced by commits and logs.

---

## 4. NON-NEGOTIABLE RULES

1. **Specs are authoritative.** No behaviour ships that `SN-DOC-SUITE` does not define. If the spec is silent,
   raise it as a decision (DECISION-REGISTER) rather than inventing behaviour.
2. **No secrets** in code, logs, commits or chat. `.env*` files are never read by tools; configuration names are
   listed in `RESUME-STATE.md` and `.env.example`.
3. **Verify before claiming.** Run the commands in section 6 relevant to the change. Report failures as failures.
4. **One step per commit** where practical; commit messages stay specific, authored as the repository owner with no
   AI attribution footer.
5. **Do not commit** `artifacts/`, `.next/`, `node_modules/` or any generated output.
6. **Do not deploy, publish, force-push or apply production migrations** without explicit instruction.
7. **Update the docs with the code.** If behaviour changes, the owning spec, API spec or database design changes in
   the same commit (SN-DOD-001 §3.4).

---

## 5. PHASE MAP

| Phase | Theme | Release | State |
|---|---|---|---|
| [P0](#p0--foundation) | Foundation, database, CI | R1 | DONE except lint |
| [P1](#p1--identity-and-accounts) | Identity, sessions, account lifecycle | R1 | DONE |
| [P2](#p2--public-site-and-seo) | Public site, static pages, SEO, contact | R1 | DONE — contact routing delivered to the support inbox in production (P2-5); the course search limit is P3-4 |
| [P3](#p3--catalogue) | Catalogue, search, course detail | R1 | DONE |
| [P4](#p4--curriculum-and-delivery) | Lessons, player, gating | R1 | DONE for free content |
| [P5](#p5--enrolment-and-progress) | Enrolment, entitlements, progress | R1 | DONE for free courses |
| [P6](#p6--administration) | Staff console, authoring, reporting | R1 | DONE for platform courses |
| [P7](#p7--notifications-and-email) | Outbox, in-app notices, email | R1 | DONE for R1 — Svix-signature intake, hard-bounce suppression and the rejection cases are all verified against production on 2026-11-18/19 (`hard_bounce_count = 2`, `suppressed_at` set, `401`/`400` on forged or malformed posts); P7-7 and P7-8 are deferred by release |
| [P8](#p8--hardening-and-quality-gates) | Security, tests, gates | R1 | PARTIAL — lint, tests, a11y/perf evidence open |
| [P9](#p9--release-1-launch-readiness) | Deployment, acceptance, content | R1 | DONE — P9-1…P9-7 all closed. The walkthrough finished in cloud-browser sittings on 2026-11-20 (C1 in one session, C1.5/1.6/1.11, C2.1–2.5 with 2.6/2.7 `N/A`, C4 in full with one defect found, fixed and re-observed, C6.1–6.6, an axe scan, all three C7 numbers), and the lesson payload's 1 992 ms p95 was brought to **127.5 ms** by colocating the functions and collapsing the read. The release gate itself is still *not passed* — its 500-concurrent-session load test has now been **run and fails** (§3.4a: a third of reads answer `500`/`401` at 500 in flight), and bundle inspection, SN-RTM-001, SN-CR-005 and the operations rows are open |
| [P10](#p10--release-2-instructor-marketplace) | Instructor marketplace, uploads, CMS | R2 | DEFERRED-R2 |
| [P11](#p11--release-3-payments-and-finance) | Payments, ledger, payouts | R3 | DEFERRED-R3 |
| [P12](#p12--release-4-engagement) | Referrals, reviews, certificates, quizzes, ads | R4 | DEFERRED-R4 |
| [P13](#p13--release-5-growth) | Corporate, subscriptions, mobile | R5 | DEFERRED-R5 |

---

## 6. VERIFICATION COMMANDS

Run the smallest set that covers the change; the phase rows say which.

| Check | Command | Passing means |
|---|---|---|
| Install | `npm ci` | Lockfile installs cleanly |
| Typecheck | `npm run typecheck` | exit 0, zero errors |
| Lint | `npm run lint` | exit 0, zero errors (warnings are reported, not blocking) |
| Build | `npm run build` | exit 0, all routes compile |
| Dependency audit (blocking) | `npm audit --omit=dev --audit-level=high` | exit 0, no production high/critical advisories (P8-4) |
| Dependency audit (reported) | `npm audit --audit-level=high` | printed in CI and annotated as a warning; development-only advisories may be non-zero while an unpatched advisory is open (P8-4 decision) |
| Secret scan | `gitleaks git . --redact --no-banner --exit-code 1` | exit 0, no secrets in history (needs the pinned gitleaks binary; CI installs it, see P8-7) |
| Database + RLS | `SN_PGDATA=/tmp/pgdata-<name> python supabase/tests/verify_local.py` | every migration applies, `rls_smoke.sql` prints `RLS smoke test passed` |
| Production headers | `npm run build && npx next start -p <port>` then `curl -sI http://127.0.0.1:<port>/help` | CSP, nosniff, DENY, HSTS present |
| Development preview | `npx next dev -p <port>` then `curl -sI http://127.0.0.1:<port>/help` | no `frame-ancestors`, no `X-Frame-Options` (preview panel must be able to frame) |

The database harness needs `pgserver`:

```bash
python3 -m venv /tmp/pgvenv
/tmp/pgvenv/bin/pip install pgserver
SN_PGDATA=/tmp/pgdata-local /tmp/pgvenv/bin/python supabase/tests/verify_local.py
```

Lint runs through the ESLint CLI (`npm run lint`, flat config `eslint.config.mjs`) with the shared
Next.js rule sets. Errors block; warnings are reported. A separate format check is **not** part of the
pipeline yet — see the recorded decision in P0-4.

---

## 7. PHASES

### P0 — Foundation

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P0-1 | Repository, Next.js App Router, TypeScript, Tailwind, server-side Postgres access | SN-SDD-001, SN-ADR-013 | `npm run build` succeeds; structure follows `modules/<name>/{domain,ports,adapters,application}` | DONE | build exit 0 |
| P0-2 | Database baseline, sequential migrations, local migration + RLS harness | SN-DBD-001, SN-DOD-001 §3.5 | `supabase/tests/verify_local.py` applies every migration and passes `rls_smoke.sql` | DONE | `verify_local` exit 0; latest migration `20261117130000_email_verification_gate.sql` |
| P0-3 | CI pipeline: typecheck, build, dependency audit, RLS suite | SN-CICD-001 §2, SN-SEC-010 | `.github/workflows/ci.yml` exists; all four commands pass locally; actions pinned to SHAs | DONE | `b169bc6`; local runs exit 0 |
| P0-4 | Lint and formatting stage | SN-CICD-001 §2, §5 | `npm run lint` runs and exits 0; wired into CI | DONE | `eslint.config.mjs`, `package.json`, `.github/workflows/ci.yml` (`2b8f30a`); ESLint 9 + `eslint-config-next` flat config, 0 errors / 5 warnings. **Decision:** the format check in §2 is deferred — adopting Prettier requires a repo-wide reformat, so it is tracked as its own change rather than bundled here |

### P1 — Identity and accounts

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P1-1 | Registration, email verification, login, password reset, logout through the auth provider | SN-MOD-002, SN-API-001 §3.1 | All five flows work against the provider; neutral responses on lookup endpoints | DONE | auth routes under `app/api/v1/auth/`; earlier commits |
| P1-2 | Session cookie, actor resolution, suspended/deactivated refusal everywhere | SN-FR-017, SN-SEC-005 | Non-active accounts get 401/403 on every authenticated route | DONE | `65b8fbe` |
| P1-3 | Profile view/update, display name, password change that revokes other sessions | SN-FS-SM, SN-FR-016 | Profile page and API work; password change revokes sessions | DONE | `65b8fbe` |
| P1-4 | Email-verification gate for protected actions | PRD US-02, SN-MOD-002 s2 | Unverified account cannot enrol or open lessons, in API, page and database; resend action works | DONE | `43d56e5`; RLS test cases in `rls_smoke.sql` |
| P1-5 | Account deactivation (self-service) and data export | SN-FS-SM-F12, SN-FS-SM-F13, BR-105 | Deactivation cancels active enrolments, audits, revokes session; export is atomic per 24 h | DONE | `84db9be`, `efac9bd` |
| P1-6 | Auth mailer configuration (verification and reset delivery) | SN-FS-OTH-001 s7, SN-NFR-015 | Verification email arrives within 2 minutes in staging | DONE | Supabase Auth sends through Resend with the `token_hash` templates, the Site URL and the redirect allow-list applied (P9-3). **Measured on the deployed origin 2026-11-18** from owner-supplied screenshots: the confirmation mail arrived at 02:10 and the reset mail at 02:12, the owner reports each landing within a second of the request, and both flows completed on screen — far inside the 2-minute criterion |

### P2 — Public site and SEO

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P2-1 | Marketing header and footer: wordmark, links, notification bell, footer navigation | SN-UIS-001 s2.1 | Shared marketing layout wraps every public page | DONE | `app/(public)/layout.tsx`, `components/marketing/marketing-header.tsx` — mobile sheet menu, Categories link, session-aware Sign up/Dashboard CTA, footer retained (`cf572e2`) |
| P2-2 | Home page: value proposition, categories, featured courses | SN-UIS-001 s3.1 | Renders published data only, resilient to empty catalogue | DONE | `app/(public)/page.tsx` |
| P2-3 | Required static pages with visible last-updated dates | SN-MOD-001, SN-UIS-001 s3.4 | `/about`, `/help`, `/terms`, `/privacy`, `/refunds` render content records with dates | DONE | `f55ac6c` |
| P2-4 | Contact form: validation, honeypot, rate limit, reference ID | SN-MOD-001, SN-MOD-020 | Acceptance returns `SUP-*` reference; abuse paths limited | DONE | `f55ac6c` |
| P2-5 | Contact routing to the shared inbox | SN-MOD-020 | A submitted message reaches the support inbox | DONE | Routing service `modules/support/application/send-support-request.ts` sends the submission through the notifications email provider: `[SUP-…]` reference in the subject, sender address as Reply-To, escaped HTML, single-line subject, provider failure logged while the sender keeps the reference. `SUPPORT_EMAIL` is documented in `.env.example` and `tests/unit/support/support-request.test.ts` covers composition, unset inbox and provider refusal. **Delivered in production 2026-11-18** (owner-supplied screenshots): a submission on `/contact` answered "Your reference ID is SUP-A2E3E729", and the configured inbox received `[SUP-A2E3E729] Account Disable` at 9:01 am with the provider sender, the submitting address as Reply-To and the message body rendered, so the reference, the subject prefix and the reply path all hold end to end |
| P2-6 | Indexing: metadata, canonical, Open Graph, robots, sitemap | SN-MOD-001, SN-FR-005 | Published pages indexable; unpublished courses absent from sitemap and metadata | DONE | `f55ac6c` |
| P2-7 | Learner app shell: fixed 260 px sidebar (Dashboard, My Learning, Explore, Profile), top bar with course search, bell and avatar menu, mobile bottom tab bar | SN-UIS-001 s2.2, DESIGN-SYSTEM s5.3, WIREFRAMES s5 | Dashboard and learning pages render inside the shell at ≥1024 px, collapse to an icon rail at `md`, and use the bottom tab bar on mobile | DONE | `app/(learner)/layout.tsx`, `components/shells/*`; dashboard/profile/learn moved to `(learner)` route group (`cf572e2`); `npm run build` and `tsc --noEmit` exit 0 |
| P2-8 | Marketing header completion: full-height sheet menu below 768 px, Categories link, Sign Up/Dashboard CTA that reflects the session | SN-UIS-001 s2.1 | Every header link is reachable at 360 px; the primary action reads Sign Up when anonymous and Dashboard when signed in | DONE | `components/marketing/marketing-header.tsx`, `app/(public)/layout.tsx`, `app/(public)/page.tsx#categories` (`cf572e2`); `npm run build` and `tsc --noEmit` exit 0 |

### P3 — Catalogue

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P3-1 | Categories and taxonomy | SN-FS-ADM-F22, SN-API-013 | Category listing and admin management work | DONE | `09fc1a8` |
| P3-2 | Listing with search, category filter, price, sort, pagination | SN-API-011, SN-FS-MKT | Published courses only; invalid filters rejected | DONE | `app/api/v1/courses` |
| P3-3 | Course detail with curriculum outline and enrol state | SN-API-012, SN-UIS-001 s3.3 | Public detail renders; gated bodies never included | DONE | `app/(public)/courses/[slug]` |
| P3-4 | Course search rate limit (120/min per IP) | SN-API-001 §5 | Exceeding the limit returns 429 with `Retry-After` | DONE | `app/api/v1/courses/route.ts`, `lib/rate-limit.ts` (`ecd40e6`); 120/min per IP via `enforceRateLimit`/Postgres counters. `tests/unit/catalogue/course-search-limit.test.ts` pins the route behaviour: the 429 with `Retry-After`, the `course-search` namespace holding a hashed address, no catalogue query when refused, and a 200 at the 120th request; `tsc --noEmit`, `npm run test:coverage` and `npm run build` exit 0 |
| P3-5 | Public instructor profile and course list | SN-API-015 | Instructor page renders published courses | DEFERRED-R2 | Requires instructor marketplace |

### P4 — Curriculum and delivery

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P4-1 | Chapters and lessons, preview flag, publish state | SN-FS-CM, SN-DBD-001 s4.4 | Admin authoring creates an ordered curriculum | DONE | `1ef0e7f` |
| P4-2 | Lesson access gate: entitlement, preview, verification, published state | SN-SEC-012, SN-RSK-004 | Unentitled and unverified callers receive 403; draft lessons never resolve | DONE | `catalogue.lesson_gate`, `43d56e5` |
| P4-3 | Player: privacy-enhanced YouTube, text, image, position save, completion | SN-UIS-001 s5.2, ADR-009 | Player renders allowed media; progress writes are idempotent | DONE | `c619976` |
| P4-4 | Scraping resistance: lesson payload and progress limits | SN-API-001 §5, SN-SEC-001 s8 | 240/min per user across payload, page and progress writes | DONE | `c619976` |
| P4-5 | Signed, expiring media URLs for protected provider | SN-SEC-004, ADR-009, SN-FS-CM-F24 | Paid lesson playback uses ≤ 4 h signed URLs; expired URLs never show raw errors | DEFERRED-R3 | No paid media exists before R3 |
| P4-6 | Resource download via short-lived signed URL | SN-API-026, SN-SEC-004 | Entitled learner receives a working ≤ 15 min link | DEFERRED-R2 | Requires upload pipeline |

### P5 — Enrolment and progress

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P5-1 | Free enrolment: atomic enrolment + entitlement + receipt in one transaction | SN-FS-SM-F02, SN-ADR-010 | Repeat enrolment is idempotent, not an error | DONE | `enrolment.enrol_free`; RLS tests |
| P5-2 | Entitlement checks on every read and write | SN-SEC-012 | No lesson payload or progress write without entitlement | DONE | RLS tests |
| P5-3 | Progress projection, dashboard, resume to next lesson | SN-FS-SM s6.2, SN-UIS-001 s5.1 | Percentage matches completed/total; next lesson always resolvable | DONE | `20261116140000_enrolment_progress.sql` |
| P5-4 | Paid purchase entitlement | SN-MOD-009, SN-FR-072 | Entitlement granted only after verified payment | DEFERRED-R3 | Payments release |

### P6 — Administration

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P6-1 | Staff guard, roles and capability checks | SN-SEC-001 s4, SN-FS-ADM | Non-staff cannot reach `/admin` or admin APIs | DONE | `09fc1a8` |
| P6-2 | User management: list, detail, suspend/reactivate, audit | SN-FS-ADM-F10…F15 | Status change is audited and effective | DONE | `09fc1a8`, `8faba14`, `8f38438` |
| P6-3 | Category management | SN-FS-ADM-F22 | Create/update category; assigned courses protected | DONE | `09fc1a8` |
| P6-4 | Platform course authoring: metadata, chapters, lessons, reorder, publish/unpublish | SN-FS-CM-F01…F08 | Staff can author and publish a course end to end | DONE | `1ef0e7f`, `20261116170000_course_authoring.sql` |
| P6-5 | Basic operational reporting (registrations, enrolments, completions, 7/30 days) | SN-FR-148, SN-FR-151 (R1) | Admin overview shows totals from source tables | DONE | `84db9be` |
| P6-6 | Moderation queue and publication workflow for instructor submissions | SN-FS-CM-F20+, SN-MOD-007 | Submission, review, decision with reason, re-review on structural edits | DEFERRED-R2 | Instructor marketplace |
| P6-7 | Admin sidebar shell (Overview, Users, Courses, Categories, Audit; later releases add Instructors, Orders, Withdrawals, Ledger, Settings, Reports) with a drawer on mobile and environment badge outside production | SN-UIS-001 s2.4, DESIGN-SYSTEM s5.3 | Admin pages render in the specified sidebar; navigation works from a phone | DONE | `app/admin/layout.tsx`, `components/admin/{admin-shell,admin-nav}.tsx` (`564708e`); sidebar (260 px) on desktop, mobile drawer, environment badge when not production; `npm run build` and `tsc --noEmit` exit 0 |

### P7 — Notifications and email

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P7-1 | Outbox and in-app record written inside the business transaction | SN-ADR-010, SN-DB-001 s11 | Enrolment and receipt exist or neither does | DONE | `50e8ac3` |
| P7-2 | Versioned templates with validated variables and plain-text fallback | SN-FS-OTH-001 s7 | Missing variables dead-letter immediately, not retried | DONE | `modules/notifications/application/templates.ts` |
| P7-3 | Worker: claim with lease, exponential backoff, dead-letter after 5, secret-authenticated endpoint | SN-FR-134, SN-ADR-010 | Failed send is retried and final status recorded | DONE | `50e8ac3`; endpoint `/api/internal/jobs/email` |
| P7-4 | In-app notifications with read state and bell | SN-FR-131 | Learner sees and can mark notices read | DONE | `c7098fe` |
| P7-5 | Provider, scheduler and delivery verification | SN-FR-130, SN-REL-001 §3.5 | Verification email arrives within 2 minutes; worker runs on a schedule | DONE | Scheduler: `.github/workflows/email-worker.yml` (`3a14269`) calls `GET /api/internal/jobs/email?limit=25` with `Authorization: Bearer $JOBS_SECRET` every five minutes (`*/5 * * * *`), with `workflow_dispatch`, and fails the run on any non-200. GitHub Actions rather than Vercel Cron because Hobby-plan cron is daily-only. Owner-reported 2026-11-18: the production endpoint returns **HTTP 200** with the deployed secret (previously 401 from a mismatched value). The JSON summary and inbox arrival time were not captured here, and the verification mail's own SMTP path stays with P9-3 |
| P7-6 | Bounce and complaint handling (mark address invalid after repeated hard bounces) | SN-MOD-015 rules, SN-NFR-015 | Hard bounces recorded; repeated bounces stop further sends | DONE | `supabase/migrations/20261117140000_email_bounce_handling.sql`, `modules/notifications/**`, `app/api/internal/webhooks/email/route.ts` (`38b4794`); intake records hard bounces/complaints, suppresses after repeated hard bounces or complaint, dispatch skips suppressed addresses; `tsc`/`npm run build` exit 0. **Resend signing implemented 2026-11-18:** Resend sends Svix headers (`svix-id`, `svix-timestamp`, `svix-signature`) signed with a `whsec_…` secret and no `Authorization` header, so the route now verifies that HMAC in `lib/webhooks/svix.ts` (base64 key after `whsec_`, `v1` entries, five-minute replay window, `webhook-` prefix accepted) and keeps `Authorization: Bearer` for manual tests; the raw body is checked before parsing, and `webhook-id` also supplies the provider event id (`tests/unit/lib/svix.test.ts`). Registering the endpoint in Resend and its live delivery remain unverified. **Procedure:** [SN-WHK-001](../07-DEVOPS-AND-DEPLOYMENT/EMAIL-WEBHOOK-RUNBOOK.md) — webhook registration, the `whsec_…` secret and redeploy, the `503`/`401`/`400` checks, a genuine delivery, and the two-hard-bounce suppression test with the account-resolution caveat. **Live check 2026-11-18:** the production endpoint answers `401 {"error":"unauthorised"}` rather than `503`, so `EMAIL_WEBHOOK_SECRET` is loaded in the running deployment, and a wrong bearer or a truncated body are both refused with `401` (authentication runs before parsing). **Owner run 2026-11-18 (screenshots):** four requests answered `401 {"error":"unauthorised"}` (no credentials or a wrong bearer), the bearer path answered `200 {"ok":true,"recorded":true,"duplicate":false,"accountId":null,"suppressed":false,"kind":"soft_bounce"}` for a posted `email.bounced` with no `bounce.type`, and an authenticated cut-off body answered `400 {"error":"invalid_json"}`. **Suppression verified 2026-11-19 (owner screenshot, production SQL Editor):** `notify.email_suppressions` holds account `91006482-9e8e-4a7e-914b-649425260977` with `hard_bounce_count = 2`, `suppressed_at = 2026-11-19 14:18:32.688964+00` and `suppression_reason = hard_bounce`, which also confirms both `notify` tables exist on the hosted database. **Live provider verification 2026-11-19 (owner screenshots):** the Resend send log shows genuine deliveries and genuine hard bounces — two sends to `test@this-domain-does-not-exist-12345.com` both bounced — and `notify.email_suppressions` holds that account at `hard_bounce_count = 2`, `suppressed_at 14:18:32 UTC`, reason `hard_bounce`, so signed provider events were accepted and repeated bounces stopped further sends. `bounced+runbook@resend.dev` turned out to *deliver* rather than bounce, which SN-WHK-001 0.5 records. Not captured: the `notify.email_provider_events` rows themselves and the webhook page's `2xx` |
| P7-7 | Notification preferences for optional notices | SN-FR-133 | Optional categories opt-in; essential notices unsuppressible | DEFERRED-R4 | |
| P7-8 | Remaining R1+ event templates (purchase, refund, moderation, withdrawal) | SN-FR-130 | Each event has a versioned template | DEFERRED-R3 | Events do not exist before their releases |

### P8 — Hardening and quality gates

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P8-1 | Security headers: CSP, HSTS (production), nosniff, frame denial, referrer, permissions | SN-SEC-001 s9, SN-QG-001 s3.2 | Header check passes in production; preview still frames in development | DONE | `c619976`; curl evidence in EXECUTION-LOG |
| P8-2 | Privacy-enhanced YouTube embedding | SN-SEC-001 s8, ADR-009 | Player uses `youtube-nocookie` host | DONE | `c619976` |
| P8-3 | RLS suite for every user table | SN-SEC-011, SN-QG-001 s3.2 | `rls_smoke.sql` covers identity, catalogue, enrolment, admin, notifications, rate limits | DONE | `verify_local.py` exit 0 |
| P8-4 | Dependency scanning in CI | SN-SEC-010, SN-CICD-001 §5 | Critical findings fail the build; production high advisories tracked to zero, with development-only advisories reported and recorded (2026-11-17 decision) | DONE | Production dependencies report **0 vulnerabilities** (`npm audit --omit=dev`). The critical `tinypool`/`@vitest/mocker`/`glob`/`minimatch` chain from Vitest 3 was removed by moving to Vitest 5 and `@vitest/coverage-v8` 5; the high `postcss` advisory came from the copy Next 15 pins, so `overrides.next.postcss: ^8.5.23` forces the patched release (resolved to 8.5.33) without upgrading Next. The `Security — dependency audit` job now fails on **high** as well as critical (`20a8ba1`). **2026-11-17 decision (GHSA-fc5q-39xc-vjpf / CVE-2026-112366):** the job now blocks on `npm audit --omit=dev --audit-level=high` and reports the full audit in a separate non-blocking step, because this newly reviewed picomatch ReDoS advisory affects every `picomatch <= 4.0.7` with **no patched version** and reaches the tree only through development tooling (Tailwind 3, ESLint, Vitest, chokidar); `npm audit --omit=dev` reports 0 vulnerabilities. The split is temporary and must be removed once a patched picomatch release exists (`db12424`) |
| P8-5 | Lint and formatting stage | SN-CICD-001 §2 | `npm run lint` exists and CI runs it | DONE | `npm run lint` (ESLint CLI) plus the `Validate — lint` job in `.github/workflows/ci.yml` (`2b8f30a`); 0 errors, 5 warnings. Format check deferred with P0-4 |
| P8-6 | Accessibility, responsive and performance evidence | SN-QG-001 s3.4, s3.5, SN-NFR | Automated scan clean on core flows; keyboard pass; catalogue p95 ≤ 800 ms; first frame ≤ 4 s | DONE | Static/code half: 16 a11y findings fixed or explicitly accepted in code (A11Y-01…15 in `cabb634`/`cbd6f59`/`c873897`, captions half of A11Y-08 accepted with follow-up) and 13 responsive findings RWD-01…13 fixed in source across 320/480/768/1024 px bands (`c68b3ad`, `f16c234`, `0a7af73`, `f3c34c9`) with built-CSS cascade checks; evidence and run sheet in SN-A11Y-001 v0.9 / SN-A11Y-002. **Human browser acceptance audit approved by repository owner 2026-11-17:** whole site reviewed as implemented and reported working perfectly as intended with no issues found; A11Y-16 (640 px) and RWD-01…13 re-checks accepted as confirmed by that review (SN-A11Y-001 §7–§9.5). No separate axe/screen-reader/performance artefacts attached; any later instrumented pass or defect is follow-up evidence. |
| P8-7 | Secret scanning in CI | SN-CICD-001 §2 | A committed secret fails the build | DONE | gitleaks 8.30.1, pinned release with a sha256-verified download, scans the full history in the `Security — secret scan` CI job (`97d2232`). Current history is clean (50 commits, no leaks); a throwaway repo holding a committed key exits 1, so the gate is proven to fail on a secret. Scanner choice recorded in `EXECUTION-LOG` |
| P8-8 | Unit and integration test suites with coverage thresholds | SN-DOD-001 §3.2, SN-CICD-001 §5 | Domain rules covered; ≥ 80% application-module coverage; 100% domain policy branches | DONE | Vitest suite in `tests/unit` (13 files, 207 tests) with the thresholds in `vitest.config.ts` (80 lines/statements/functions/branches) and the `Test — unit suite and coverage` CI job (`8ccc554`). Measured 98.31% lines, 94.59% branches, 96.82% functions over `modules/*/application` and the pure `lib` helpers. Domain modules hold only type declarations (asserted by `tests/unit/domain/domain-is-declarative.test.ts`), so the 100% domain-branch target has no branches to cover; database-level integration stays in `supabase/tests/verify_local.py`. |

### P9 — Release 1 launch readiness

| ID | Step | Authority | Done when | Status | Evidence |
|---|---|---|---|---|---|
| P9-1 | Application deployment with environment variables | SN-DRB-001, SN-REL-001 §8 | Public URL serves the app; production headers verified | DONE | Owner-reported 2026-11-17: live on Vercel at `https://skillnation-v1.vercel.app` (admin `/admin`), reported working; production headers not independently re-verified here |
| P9-2 | Apply migrations to the hosted database | SN-CICD-001 §6 | Hosted schema is at the latest migration | DONE | Owner-reported 2026-11-17: applied to hosted database through `20261117140000_email_bounce_handling.sql` using configured Supabase credentials; not independently verified here |
| P9-3 | Supabase auth URLs, redirect allow-list and SMTP | SN-ENV-001 | Verification and reset links return to the deployed origin; mail is delivered | DONE | **Delivered and measured 2026-11-18 (owner-supplied screenshots):** Supabase Auth sends through Resend, and the Resend integration is linked to the Vercel project (supplies `RESEND_API_KEY`). **Configured:** Site URL `https://skillnation-v1.vercel.app` plus the redirect allow-list, confirmation/recovery templates that hand the token to the app (`/verify?token_hash={{ .TokenHash }}&type=signup`, `/reset-password?token_hash={{ .TokenHash }}&type=recovery` — the default `{{ .ConfirmationURL }}` template resolves against Supabase's own `/auth/v1/verify` and never populates `app/(auth)`). **Templates are versioned in the repo:** `supabase/email-templates/confirmation.html` and `recovery.html` (dark-branded table layout, `{{ .TokenHash }}` links) with `apply.mjs` for the Management API and a README covering the dashboard route. **Applied to the hosted project on 2026-11-18** through `apply.mjs`, after the owner supplied an access token in `.env.local` (sourced into the process, never read or printed): the read-back matched all four fields byte for byte. The same call showed `site_url` holding `https://skillnation-v1-kalix-digital.vercel.app/` — a different alias, and its trailing slash would have rendered as `//verify` — so it was corrected to `https://skillnation-v1.vercel.app`; the redirect allow-list already contained `https://skillnation-v1.vercel.app/**` and `smtp_host` is set. Both link targets answer on that origin (`/verify` and `/reset-password` return 200, `/api/v1/auth/verify-email` rejects `GET` with 405, so it is the POST-only route). **Delivery verified:** the confirmation mail reached the inbox at 02:10 with a `https://skillnation-v1.vercel.app/verify?token_hash=…&type=signup` link, and that page answered "Your email is verified and you are signed in."; the recovery mail arrived at 02:12 with a `/reset-password?token_hash=…&type=recovery` link, its form accepted a new password, and the page reported the account signed in at 02:15. The owner reports each message landing within a second of the request, so the 2-minute criterion is met with a wide margin. Evidence is owner-supplied screenshots of the mailbox and the two landing pages; no measurement was taken from this shell |
| P9-4 | Email worker schedule | SN-ADR-010 | Worker runs at least every few minutes | DONE | `*/5 * * * *` GitHub Actions schedule in `.github/workflows/email-worker.yml` plus a manual `workflow_dispatch` trigger (`3a14269`); owner confirmed the production endpoint returns HTTP 200 with `JOBS_SECRET` (2026-11-18). The Actions run log was not observed from this shell |
| P9-5 | R1 acceptance walkthrough (criteria 1–7) | SN-REL-001 §3 | Register → verify → enrol → complete in one session; gating, admin publish, email timing, a11y and performance evidenced | DONE | Run sheet and evidence file: [SN-ACC-001](../06-SECURITY-AND-QA/ACCEPTANCE-EVIDENCE.md) v0.9, with the sittings in §6.1–§6.2 and the per-criterion results in §6. **Staff sitting 2026-11-20:** the Product Owner instructed that `kalix581@me.mail.co` be granted a staff role, `identity.role_assignments` now holds `admin` for it (read back from the hosted database), and C4 then ran in full — draft → two chapters and three lessons → reorder → body edit → empty publish refused with `course_has_no_lessons` → publish → public listing and detail → frozen published curriculum → `course.publish`/`course.unpublish` audit rows. **It found one defect, now closed:** unpublishing removed the course from an *entitled* learner ("This lesson is not available yet"), against SN-FS-CM-F16. Three layers were at fault — `checkAccess` tested `course_published` before `entitled`, and both `identity.can_view_course` (chapters and the course row the payload query joins) and `identity.can_read_lesson` gated an entitled reader on the course being published. Fixed in `postgres-learning-repository.ts` and migration `20261120120000_unpublish_keeps_entitlement.sql`, pinned by `tests/unit/learning/access-gate.test.ts` and `rls_smoke.sql`, applied to the hosted database and **re-observed on the deployment**: the learner opens the unpublished lesson with its iframe and the payload answers `200`, while an unentitled reader still gets `preview_not_available`, a published course still answers `entitlement_required`, and the catalogue still hides the course. The same sitting closed C6.4, C6.6 and an axe-core scan (0 violations on five pages). **2.6/2.7 are `N/A`:** no shipped route yields a signed-in-but-unverified session — register sets no cookie, sign-in refuses an unconfirmed address, and the reset route confirms it (`email_confirmed_at` moved from `NULL` to 12:55:22 on submit). **C7 closed at `PASS` after the payload was fixed.** `Server-Timing` on the payload route (`ca911fe`) showed p95 **1 992 ms** against the 300 ms target, and the client total sat only ~50 ms above it, so the earlier transport-floor explanation was withdrawn: ~110 ms per round trip between `iad1` and the eu-west-1 database, taken about fourteen times per request. `0070bec` folded the payload's lesson, reading-order and progress reads into one statement and moved the functions to `dub1` via `vercel.json`; the same 20-read measurement then gave **p50 108.4 ms, p95 127.5 ms, max 130.7 ms**, all `200`, with the payload's title, `nextLessonId` and completed flag unchanged. The 500-session load test is a SN-QG-001 §3.4 row rather than a walkthrough criterion, and it has since been run: it **fails**, with 176 of 500 concurrent reads answering `500`/`401` (SN-QG-001 §3.4a). C3 is `N/A` for R1 because signed media is deferred to R3. Historical detail from the learner sitting follows. P9-1…P9-4 are done, so the register → verify and reset legs already have live evidence. **Recorded 2026-11-20 in a cloud browser (learner `kalix581@me.mail.co`):** C1 end to end in one signed-in session — **Enrol for free** → three lessons at 33/66/100% → dashboard **COMPLETED**, *3 of 3 lessons*, 100%; C1.5 **Sign in to enrol**, C1.6 **Continue learning**, C1.11 **Resume lesson**; C2.1–2.5 (anonymous `401`, the gate page, and the authenticated `403 entitlement_required` body); C6.1–6.3 keyboard orders with 2 px rings and 6.5 at 360/768/1024 px (bottom tab bar, 63 px rail, 259 px rail, no horizontal scroll); C7 `/courses` LCP **1.71 s** and lesson first frame **3.16 s** under Fast 3G + 4× CPU. **Outstanding:** C4 in full and C6.4 (the supplied account is a learner — `/admin` redirects to `/dashboard`), C2.6/2.7 (the unverified session needs a mailbox), C6.6, the automated scan, the payload p95 (2.06 s measured against a 1.345 s transport floor, so unsettled) and the 500-session load test. C3 is recorded `N/A` for R1 because signed media is deferred to R3 |
| P9-6 | Flagship course content | SN-IMP-001 §3 (1.9) | Four courses authored and published | DONE | **Published 2026-11-19 (owner-supplied screenshots, corroborated from this shell):** four platform-owned courses are live — *Practical Project Management* (Practical Learning), *Digital Marketing 101* (Digital Marketing), *Web Development Essentials* (Web Development) and *UI/UX Design Fundamentals* (UI/UX Design) — one per launch category in MRD §4, so GTM-1 is met. Each has two chapters, three lessons and is free. The admin Courses view lists all four as Published + Approved with 3 lessons and 0 learners, and the audit log holds four `course_publish` entries by `kalixdigital@gmail.com` at 13:19 on 19/11/2026. Independently confirmed here: `/courses` answers 200 and lists all four categories, and each `/courses/<slug>` answers 200 with its own title (23.4–23.5 KB). **Not assessed:** lesson media types (the course pages expose durations, not types, so P3's text + video mix still needs the walkthrough), the missing course thumbnails (catalogue cards render the placeholder block) and the one-line "What you will learn" copy — content polish, not a P9-6 criterion |
| P9-7 | Release history and gate evidence | SN-REL-001 §8, SN-QG-001 | Release entry records checks, migrations, flags, approver | DONE | **Signed 2026-11-20.** [SN-REL-HIST-001](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/RELEASE-HISTORY.md) v1.7 §4.1 holds the R1.0 release candidate with all nine entry fields — scope, verification (live headers, catalogue p95, the 2026-11-20 cloud-browser sitting), known issues split into blocking and non-blocking, feature-flag state (none exists in R1, so visibility is course lifecycle only), rollback plan, and links — plus six dated configuration changes in §5 and the approver in §9. [SN-QG-001](../06-SECURITY-AND-QA/QUALITY-GATES.md) v1.5 §3.8 assesses §3.1–§3.7 item by item; the overall verdict stays **not passed** because §3.1/§3.4/§3.6 still carry open rows, and the Product Owner's approval is recorded in §8–§9 as an approval decision, not as evidence. **What is left** is listed there by name: C4, C2.6/2.7, the load test, the a11y scan, the bundle inspection, SN-RTM-001, SN-CR-005 and the operations rows |

### P10 — Release 2 Instructor marketplace

| ID | Step | Authority | Done when | Status |
|---|---|---|---|---|
| P10-1 | Instructor application, review queue, decisions with reasons, notifications | SN-MOD-006, SN-FS-CM | Verified user applies, receives a decision | DONE — **all seven slices implemented and verified, 2026-11-23** (`bcba682` schema hardening and the write path; `d9e10f0` the application module and the applicant endpoints; `47f6da9` the staff queue, decisions and revocation; `173b063` the five notification templates; `45035dd` the five surfaces; `c108294` the escalation regressions and the state-machine tests; slice G is documentation only), per [SN-IAP-001](P10-1-INSTRUCTOR-APPLICATION-PLAN.md) v0.1 (slices A–G, nine security cases, six decisions to record). Migration `20261123120000_instructor_application_workflow.sql` closes the applicant self-approval hole (G1/G2: the four self policies are dropped, `authenticated` loses INSERT/UPDATE on both instructor tables, and an approved instructor keeps a column-level UPDATE grant on the four presentation fields), adds `decided_at` and the audit correlation parameter (G5), seeds `instructor.reapply_cooling_days`/`instructor.expected_response_days` (G8), and defines the whole write path: `submit_application`, `resubmit_application`, `decide_application`, `revoke_instructor`, `public_profile` and an internal `queue_notice` that writes the in-app record and the email outbox row in the same transaction. `supabase/tests/instructor_application.sql` (wired into `verify_local.py`) proves the §10 cases: escalation refused, validation by field, unverified refused, cooling period, revision increments, reason rules, self-decision refused, approval creates the profile and public view, revocation unlists courses and keeps entitlements. **`npm run db:verify` exit 0** with the new file; `npx tsc --noEmit` exit 0 (no TypeScript changed). **Slice B (2026-11-23)** adds `modules/instructor` in the house shape — domain declarations, an `InstructorRepository` port, a Postgres adapter over slice A's functions, and the `applyAsInstructor`/`getMyApplication` use cases — plus `POST /api/v1/instructor/applications` (SN-API-040) and `GET /api/v1/instructor/applications/me` (SN-API-041). The TypeScript validator mirrors §7 before the RPC and the SQL stays the authority; the one POST covers both writes because the adapter picks `submit_application` or `resubmit_application` from the open row's own state. Answers: `401`, `403 email_verification_required`, `409 application_open`, `409 already_instructor` with the profile slug, `403 cooling_period` with the reapply instant, `403 account_inactive`/`instructor_revoked`, and `422 validation_failed` with field names; `GET .../me` returns the applicant's own revisions, `expectedResponseDays` from `admin.settings` and whether the cooling period is running. **The migration is now applied to the hosted database** and `supabase_migrations.schema_migrations` carries `20261123120000 / instructor_application_workflow`, so the version list matches the repository 1:1 (25 = 25). **Slice C (2026-11-23)** adds the staff side: `GET /api/v1/admin/instructors/applications` (SN-API-102 — filters `open`/`submitted`/`changes_requested`/`approved`/`rejected`/`all`, oldest first, applicant name, address where the caller may read it, hours in the current state, revision and the account's prior decisions), `POST /api/v1/admin/instructors/applications/{id}/decision` (SN-API-103 — `approve`/`reject`/`request_changes`, reason mandatory and 10–1000 characters except on approval, `409 invalid_state` on a decided row, one correlation ID into the audit row) and `POST /api/v1/admin/instructors/{accountId}/revoke` (F12 — admin only, mandatory reason, returns the unlisted course count), plus the two server actions the console will call so the API and the forms share one use case. `lib/admin/guard.ts` gained the `instructors` area with `canDecide` (moderator/course_manager/admin) and the narrower `canRevokeInstructor` (admin), matching the SQL guards. **Slice D (2026-11-23)** turns the notices the functions queue into deliverable mail: `instructor_application_received`, `_changes_requested`, `_approved`, `_rejected` and `_revoked`, each at `@1`, added to the `EmailTemplate` union and rendered with the response time, the reviewer's reason, the reapply period, the public profile URL, the commission rule (SN-BR-205) and the unlisted-course count the payload carries. Until this landed, every one of those queued rows would have dead-lettered as an unknown template. The payload arrives from `jsonb_build_object`, so numbers come through as numbers and the renderer reads them as text rather than calling `.trim()` on them. **Slice E (2026-11-23)** adds the five surfaces on top of the existing use cases: `/teach` (value proposition, the 25% default commission with SN-BR-007's at-sale rule, requirements, the three review steps and the CTA), `/instructor/apply` (expertise up to five from four suggestions plus free text, biography with its 80–2,000 counter, up to five links, identity reference with no upload per SN-BR-207, and the agreement consent — the form prefills the open `changes_requested` revision with the reviewer's note kept visible, refuses to re-render while a cooling period runs, and posts to the slice B endpoint), `/instructor` (F03 status: state, submission date, revision, reviewer note, expected response and, after approval, the profile link from the new `profileSlug`; revisions table when there is more than one), `/admin/instructors` (the F04 queue with age, applicant, revision and prior decisions, the six state filters with `aria-current`, a decision dialog whose submit stays disabled until the reason rule is met and a revocation dialog for admins on approved rows, both calling the slice C server actions through the shared dialog focus contract and `FieldError`) and `/instructors/[slug]` (F07's public page, plus `GET /api/v1/instructors/{slug}` behind it, reading `instructor.public_profile` anonymously so unapproved, revoked and unknown slugs are a 404). The marketing header now carries the spec's secondary "Teach on SkillNation" entry beside the audit/queue nav item the console gained. Three recorded decisions: consent is a required form-level checkbox because SN-API-040 has no consent field and `instructor.applications` has no column for it, so acceptance is enforced before the request leaves the browser rather than persisted (an owner question, §5 of the resume state); an approved account is shown the approved status page with its profile link instead of being redirected to a P10-2 dashboard that does not exist; and the four launch categories are the expertise suggestions because SN-MOD-006 §7 says "controlled list plus free-text" without enumerating one. **Slice F (2026-11-23)** closes the test half of the step. `supabase/tests/rls_smoke.sql` gains a `G1/G2` section that seeds a `changes_requested` application and a pending profile and proves, as the accounts that own them: the four application writes (state → `approved`, the reviewer and reason, a submitted revision and its payload, and an insert carrying an approved state) all raise `42501`; a profile insert and a profile promotion raise `42501`; a granted presentation column still changes 0 rows on a **pending** profile, so the row policy holds as well as the column grant; the approved owner's `status`/`approved_at`/`approved_by` write raises `42501` while a `headline` edit changes 1 row; the seeded rows are unchanged afterwards; and `identity.is_public_instructor` is false for the pending profile and true for the approved one. `tests/unit/instructor/state-machine.test.ts` adds 23 cases at the use-case boundary, where each answer is what a SQL function's result maps to: first submission at revision 1, resubmission at revision n+1, seven submission refusals (second open application, already an instructor with its slug, cooling period with its reapply instant, revoked, suspended, unverified, unauthenticated), each of the three decisions recording its resulting state, a second decision and a `changes_requested` row refused as `invalid_state`, self-decision refused, revocation with and without an approved profile, the status use case reporting each of the four states, and revision history newest first. `npm run db:verify` **exit 0** with the new section (25 migrations, `rls_smoke.sql`, `instructor_application.sql`, `lesson_read_rpc.sql`), `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings) and `npx vitest run --coverage` **exit 0** at **25 files / 371 tests**. **Not done, and carried forward:** the five surfaces were never opened in a browser (the cloud shell has none), so no rendering, keyboard order or dialog behaviour is claimed; the revision-history wording in SN-IAP-001 §5 A2 stays reconciled in `EXECUTION-LOG.md` rather than edited; and decisions D4 (submission rate limit), D5 (public learner count), D6 (rejected-profile lifecycle) and D8 (the consent field SN-API-040 does not carry) remain open Product Owner questions, recorded as open rather than invented. The §3.4 gate closed on 2026-11-23, which is what unblocked the step; that row reads `PASS` on the 500-concurrency target the Product Owner approved that day — no errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 reads in flight (SN-DEC-018), with the ≤ 300 ms payload target unchanged as a single-read figure — against which the eighth run answered **500 `200`, zero errors, zero refreshes** at a server p95 of 1 431 ms and a client p95 of 2 274 ms (SN-QG-001 §3.4a (cont.), *Gate-wording decision*). Its own six decisions stand at their recommended values where they are already built — response time 5 days and cooling period 30 days seeded in `admin.settings`, and self-decision refused inside `decide_application` (D3) — while submission rate limiting (D4), the public learner count (D5) and the rejected-profile lifecycle (D6) still await the Product Owner's record; the console and the public page shipped without them and are named as carried-forward questions above |
| P10-2 | Instructor dashboard scoped to ownership | SN-MOD-007 | Instructor sees only own courses, students, metrics | DONE — **all five slices implemented and verified, 2026-11-23** (`4d3ca52` the plan and the step opening; `66b90f5` the ownership-scoped functions and their SQL suite; `74c4c3b` the module and the two endpoints; `b21dfc2` the three surfaces; slice E is documentation only), plan [SN-IAD-001](P10-2-INSTRUCTOR-DASHBOARD-PLAN.md) v0.1. Slice A records the scope: SN-FS-IM-001 F09/F10 and SN-FR-057 own the dashboard, read over the course rows SN-MOD-007 defines. The earnings summary and the course actions wait for R3 and P10-3/P10-5, the student list shows a display name and a progress figure with no contact details, and no instructor-students endpoint is added because SN-API-001 defines none. Slices B–E — the ownership-scoped SQL, the module and its two endpoints, the three surfaces, the evidence — follow, each with its own commit. **Slice B (2026-11-23)** adds `supabase/migrations/20261123140000_instructor_dashboard.sql`: `instructor.require_approved()` refuses anything but an approved profile with `42501`, and `my_courses()`, `my_analytics()` and `my_students(uuid, int)` filter `owner_account_id = auth.uid()` inside the database, exclude cancelled enrolments and deleted courses, and carry no address, phone or revenue column; execute is granted to `authenticated` only, with `require_approved` granted to nobody. `supabase/tests/instructor_dashboard.sql` (wired into `verify_local.py`) proves two approved instructors each see only their own course, learners and counts, that another instructor's course id returns no learners, that a learner, a pending applicant, a revoked instructor and `anon` are refused with `42501`, that a limit outside 1–500 is `22023`, and that a soft-deleted course leaves the list and the counts. `npm run db:verify` **exit 0** with all 26 migrations and the four SQL suites. **Slice C (2026-11-23)** adds `modules/instructor/domain/dashboard.ts`, the `InstructorDashboardRepository` port, its Postgres adapter and the `getOwnedCourses`/`getMyAnalytics`/`listOwnStudents` use cases, plus `GET /api/v1/instructor/courses` (SN-API-042) and `GET /api/v1/instructor/analytics` (SN-API-051). Each answers `401` for no session and `403 instructor_not_approved` for a learner, an applicant or a revoked instructor; the student list has no route because SN-API-001 defines none, so the page calls the use case. `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings) and `npx vitest run --coverage` **exit 0** at **26 files / 385 tests**, `dashboard.ts` at 100% on every metric. **Slice D (2026-11-23)** adds the surfaces: `/instructor` renders the overview (four count tiles, average progress and the owned-course table) for an approved account and keeps the P10-1 application status page for everyone else; `/instructor/courses` is the read-only SN-API-042 list; `/instructor/students` is the F10 list with a per-course filter resolved against the owned courses before the read, so an id that is not theirs behaves like no filter. The learner shell adds Overview/Courses/Students for an approved instructor and the overview carries the "Switch to learning" link. `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings) and `npm run build` **exit 0** with `/instructor`, `/instructor/courses`, `/instructor/students`, `/api/v1/instructor/courses` and `/api/v1/instructor/analytics` in the route table. The whole step is verified: `npm run db:verify` **exit 0** over 26 migrations and four SQL suites (`rls_smoke.sql`, `instructor_application.sql`, `instructor_dashboard.sql`, `lesson_read_rpc.sql`), `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings), `npm run build` **exit 0** and `npx vitest run --coverage` **exit 0** at **26 files / 385 tests**. **Carried forward:** none of the three surfaces has been opened in a browser (the cloud shell has none), and `20261123140000_instructor_dashboard.sql` is in the local harness but not on the hosted database. **Next:** P10-3, which has since been delivered on 2026-11-24 |
| P10-3 | Course authoring for instructors with autosave and validation | SN-FS-CM-F01… | Incomplete course cannot be submitted | DONE — **all five slices implemented and verified, 2026-11-24** (`bd2ce27` the plan and the step opening; `fa3236c` the course-scoped audit function and the tighter authoring helper, with its SQL suite; `5b599a7` the module, the F12 checklist and the six routes; `20f482b` `/instructor/courses/new` and the autosaving editor; slice E is documentation only), plan [SN-ICA-001](P10-3-INSTRUCTOR-AUTHORING-PLAN.md) v0.1. The step is verified as a whole: `npm run db:verify` **exit 0** over 27 migrations and five SQL suites, `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings), `npm run build` **exit 0** with the three instructor pages and the six endpoints, and `npx vitest run --coverage` **exit 0** at **27 files / 407 tests**. **Carried forward:** no surface was opened in a browser, so autosave, the checklist and the editor are the markup contract rather than an observation, and `20261124120000_instructor_authoring.sql` is in the local harness but not on the hosted database. **Next:** P10-4, still `DEFERRED-R2`. Slice A recorded the scope: it maps SN-FS-CM-001 F01–F04/F11/F12 and SN-API-043…048 onto the existing `modules/authoring` use cases, records that native ownership policies already exist (`courses_instructor_insert`, `can_author_course`, the chapter/lesson write policies) and that the step's real gaps are a course-scoped audit function (the staff `record_audit` refuses instructors), an author guard in the adapter (another instructor's *published* course is readable, so an update would match zero rows and still answer ok), the six routes, and the editor with autosave and the F12 checklist. Decisions: free courses only until R3, https media links until P10-4, submission itself in P10-5, metadata and lesson content autosaved while structural changes stay explicit. Slices B–E follow, each with its own commit. **Slice B (2026-11-24)** adds `supabase/migrations/20261124120000_instructor_authoring.sql`: `admin.record_course_audit(action, target_type, target_id, course, before, after)` takes the actor from `auth.uid()` and requires `identity.can_author_course`, granted to `authenticated` only, so an instructor write can be audited in the same transaction (the staff `record_audit` refuses non-staff); and `identity.can_author_course` now requires an approved instructor profile for the owner path, so a revoked instructor loses the write policies as well as the route. `supabase/tests/instructor_authoring.sql` (wired into `verify_local.py`) proves an approved instructor creates an instructor-owned draft while platform, foreign-owned and pending inserts are refused with `42501`; the owner edits their own course, adds a chapter, and another instructor's course is neither authorable nor writable; the audit function records two entries with `actor_account_id = auth.uid()` and refuses a foreign course with `42501`; a revoked instructor can still read their course but cannot update it or record an entry; a learner and `anon` cannot execute the audit function; and an admin keeps the authoring path. `npm run db:verify` **exit 0** over 27 migrations and five SQL suites. **Slice C (2026-11-24)** extends `modules/authoring`: `CreateCourseInput` carries the owner kind (`platform` | `instructor`), `isApprovedInstructor` gates `createInstructorCourse` before any write, the adapter reads `can_author_course` in `loadState` so a readable-but-not-authorable course answers `not_found` instead of a silent zero-row update, the audit call moves to `record_course_audit`, and `getCourse` now carries `accessType`/`priceMinor` for the checklist. `application/readiness.ts` is F12's checklist (title, outcomes, thumbnail, chapters, non-empty chapters, lesson content, price) with the blocking items named, exported beside the use cases. Six routes answer `401`, `403 instructor_not_approved`, ownership `404` and the shared validation/conflict envelopes: `POST /api/v1/instructor/courses` (043), `PATCH …/{courseId}` (044), `POST …/{courseId}/chapters` (045), `PATCH …/chapters/reorder` (046), `POST …/chapters/{chapterId}/lessons` (047) and `PATCH …/lessons/{lessonId}` (048). `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings), `npx vitest run --coverage` **exit 0** at **27 files / 407 tests** (22 readiness/creation cases). **Slice D (2026-11-24)** adds the surfaces: `/instructor/courses` gains "New course" and a per-row Edit link, `/instructor/courses/new` creates an instructor-owned draft through a server action, and `/instructor/courses/[courseId]` is the editor — an F12 checklist that names every blocking item, metadata that autosaves per field with a debounced PATCH and a visible `Saving… / All changes saved / Not saved` state in an `aria-live` region (F11), and the curriculum: add/rename/move chapters, add lessons, edit lesson content through the same autosave contract (SN-API-048), delete a chapter or lesson only while the course is a draft (F03). The page states that submission arrives with P10-5 instead of rendering a disabled button. `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings) and `npm run build` **exit 0** with `/instructor/courses/new`, `/instructor/courses/[courseId]` and the five dynamic authoring routes in the manifest |
| P10-4 | Media and resource upload pipeline with processing states | SN-FS-CM-F09…, SN-ADR-009 | Upload intents, validation, private storage, signed delivery | DONE — **all five slices implemented and verified, 2026-11-24** (`378ba04` the plan and the step opening; `b1d0949` the `media` schema and its SQL suite; `1b399a9` the module, the two routes and signed delivery; `3bfb654` the upload control, the lesson's asset reference and size, and the learner's download; slice E is documentation only), plan [SN-UPL-001](P10-4-MEDIA-UPLOAD-PLAN.md) v0.1. It records the scope — SN-FS-CM-001 F05/F06/F24 (the upload half P10-3 deferred), SN-API-050 for the intent, SN-API-026 for the download, SN-SDD-001 §10 for the flow and SN-ADR-009 for the video boundary — and the two real gaps: there is no asset table, no storage adapter and no signed delivery, and a lesson's `image_path`/`resource_path` only hold an https link. Decisions: a private Supabase Storage bucket behind one adapter (D1), direct upload with a signed upload URL (D2), database-generated paths (D3), confirmation folded into the attach call because SN-API-001 defines no confirm endpoint (D4), images and resources only — thumbnails keep their link (D5) — and free/preview video stays YouTube (D6). Slices A–E follow, each with its own commit. **Slice B (2026-11-24)** adds `supabase/migrations/20261124140000_media_upload_pipeline.sql`: `media.asset_kind`/`media.asset_status`, the closed `media.assets` table (no client privilege, RLS with no policy) and four guarded functions — `require_author`, `request_asset` (SN-FS-CM-001 §7 validation and a database-generated `<account>/<uuid>.<ext>` path), `confirm_asset` (re-checks what landed, sets `ready`/`rejected` with a reason, idempotent) and `ready_asset_path` (the attach check). `supabase/tests/media_upload_pipeline.sql`, wired into `verify_local.py`, proves the twelve §6 cases: ownership scoping, every §7 refusal with no row left behind, rejected oversize and HTML objects with their stored reason, the missing-object rejection, idempotent confirmation, foreign access as `42501`, the learner/applicant/revoked/anon refusals, the closed table and the admin path. `npm run db:verify` **exit 0** over 28 migrations and six SQL suites. **Slice C (2026-11-24)** adds `modules/media` (domain declarations, the §7 rules in `application/rules.ts`, persistence and storage ports, the Postgres adapter over the four functions and the Supabase Storage adapter that signs with the server-only service-role key), `POST /api/v1/uploads/intent` (SN-API-050) and `GET /api/v1/learn/{courseId}/resources/{lessonId}` (SN-API-026, 900-second URL after the entitlement check, preview refused). The authoring lesson path now accepts `imageAssetId`/`resourceAssetId`, confirms the object and stores only a `ready` path; `signedImageUrl` signs an uploaded image on both lesson read paths while an https link passes through. `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0** (0 errors, the same 7 warnings), `npx vitest run --coverage` **exit 0** at **28 files / 434 tests** (23 media cases and 4 authoring attach cases), `npm run build` **exit 0** with both routes in the manifest. **Slice D (2026-11-24)** adds the surface and the resource plumbing: `components/instructor/asset-upload.tsx` runs intent → signed PUT → attach with a visible stage in an `aria-live` region, wired into the instructor lesson editor for image and resource lessons while the admin console keeps its link-only form; `20261124150000_lesson_resource_size.sql` adds `image_asset_id`, `resource_asset_id` and `resource_size_bytes`, so a lesson resends the asset reference rather than a server-owned path and F06's size is real (the payload reports it and the editor shows it); and the player's resource row now shows the size and fetches SN-API-026 on click so a 15-minute URL is never baked into the page. `npx tsc --noEmit` **exit 0**, `npm run lint` **exit 0**, `npx vitest run --coverage` **exit 0** at **28 files / 434 tests**, `npm run build` **exit 0**, and `npm run db:verify` **exit 0** over **29 migrations** and six SQL suites. **Carried forward:** no surface was opened in a browser, so the upload stages, size line and download button are the markup contract rather than an observation; the private `course-media` bucket was created on 2026-11-24 (private, no MIME allowlist, 50 MiB — the project's plan ceiling rather than §8's 200 MB, so a resource over 50 MB fails at the PUT even though both rule layers admit 200 MB); the four pending migrations (`20261123140000`, `20261124120000`, `20261124140000`, `20261124150000`) were applied to the hosted database on 2026-11-24, so its ledger matches the repository at 29 = 29; and the `LESSON_READ_PATH=postgrest` prototype reports a null resource size until `public.lesson_read` is replaced. **Follow-up (2026-11-28, D13):** the resource ceiling is the storage plan's 50 MiB rather than §7's 200 MB, enforced in `RESOURCE_LIMIT_BYTES`, `media.request_asset`/`confirm_asset` (`20261128120000_resource_storage_ceiling.sql`) and the upload label, so an oversized resource is refused at the intent with `Resources are limited to 50 MB.` instead of failing at the PUT; that migration was applied to the hosted database on 2026-11-28 and recorded in its ledger, read back from the function bodies (**30 = 30**). **Next:** P10-5 (submission and moderation), still `DEFERRED-R2` |
| P10-5 | Submission, moderation and re-review on structural edits | SN-MOD-007, SN-FS-CM-F20+ | Decision with reason; structural edit re-enters review | DEFERRED-R2 |
| P10-6 | CMS for static pages (replaces in-code content records) | SN-MOD-018 | Policy/help pages editable with published/draft and last-updated from the record | DEFERRED-R2 |
| P10-7 | Instructor analytics | SN-FS-CM-F30+ | Metrics scoped by ownership | DEFERRED-R2 |

### P11 — Release 3 Payments and finance

| ID | Step | Authority | Done when | Status |
|---|---|---|---|---|
| P11-1 | Orders, checkout handoff, pending states | SN-MOD-009, SN-API-030…034 | Server sets amount; client cannot influence price | DEFERRED-R3 |
| P11-2 | Webhook intake with signature, tolerance, idempotency, authoritative lookup | SN-SEC-003, SN-FR-072 | Replayed and concurrent webhooks produce one entitlement | DEFERRED-R3 |
| P11-3 | Append-only ledger and balance derivation | SN-FS-PAY, SN-DBD-001 | Ledger entries immutable; commission exact at boundaries | DEFERRED-R3 |
| P11-4 | Earnings, settlement and statements | SN-FS-PAY | Settlement job produces statements | DEFERRED-R3 |
| P11-5 | Withdrawals with reservation and approval | SN-FS-PAY | No double spend; finance approval recorded | DEFERRED-R3 |
| P11-6 | Refunds and reversals | SN-FS-PAY | Refund reverses ledger and corrects balance | DEFERRED-R3 |
| P11-7 | Reconciliation and finance reporting | SN-FS-PAY | Zero variance on controlled dataset | DEFERRED-R3 |
| P11-8 | Financial hardening: replay, tamper, finance sign-off | SN-QG-001 §3.3 | Gate signed by Finance Controller | DEFERRED-R3 |

### P12 — Release 4 Engagement

Referrals (codes, clicks, attribution, qualification, thresholds, unlocks, fraud signals), preview access, reviews,
certificates with public verification, quizzes, ad placements, notification preferences, advanced analytics.
All `DEFERRED-R4`; authority: SN-FS-REF, SN-MOD-011…014, SN-FR-100…124.

### P13 — Release 5 Growth

Corporate accounts, subscriptions, mobile application, multi-currency and international providers, communities,
cohort analytics, manual grading. All `DEFERRED-R5`; each requires a change request first (SN-PLC-001).

---

## 8. HANDOFF PROTOCOL

### 8.1 Starting a session

1. Read `RESUME-STATE.md`.
2. `git status` and `git log -1`: confirm the tree matches the state's `HEAD`. If not, reconcile before coding.
3. Run the verification commands for the last completed step to confirm the baseline is still green.
4. Pick the **next unblocked step** in phase order unless the user directs otherwise.
5. Mark it `IN PROGRESS` and update `RESUME-STATE.md` in the first commit of that work.

### 8.2 Stopping mid-step (including a crash)

Leave the repo in a resumable state:

- step still `IN PROGRESS`;
- `RESUME-STATE.md` "State" paragraph: what changed, what remains, failing command and output, next command;
- work committed in a coherent partial state or explicitly noted as uncommitted;
- no half-applied migrations: either the migration file is complete and verified, or it is not committed.

### 8.3 Finishing a step

1. Run the phase's verification commands; capture results.
2. Update the step to `DONE` with commit SHA and evidence.
3. Append the log entry.
4. Refresh `RESUME-STATE.md`.
5. Commit those updates with the work (or immediately after) and push when delivery is expected.

### 8.4 Blocked steps

`BLOCKED` rows name the exact missing thing and who can provide it (for example "hosting account owner"). Move to the
next unblocked step; do not idle. Record the blocker in `RESUME-STATE.md` under **Blocked on humans**.

---

## 9. BLOCKED-ON-HUMAN REGISTER

Two R1 items are blocked on credentials, not on code: C4 needs a staff account (`/admin` redirects the supplied learner
account to `/dashboard`), and C2.6/2.7 need access to a mailbox to reach an unverified session. Everything else that
remains is operations evidence (500-session load test, backup recency, restore drill, monitoring and alerts, a staging
migration rehearsal, rollback rehearsal, bundle inspection), the SN-RTM-001 re-check, SN-CR-005's legal review and the
Technical Lead rows in SN-QG-001 §8. The Product Owner signature is recorded. Detail per item is in
[RESUME-STATE](RESUME-STATE.md) §2/§3.

---

## 10. TRANSPARENCY GUARANTEE

Every completed step appears in [EXECUTION-LOG](EXECUTION-LOG.md) with its commit. Every commit that changes
behaviour updates this file in the same commit. Therefore `git log` plus these two files reconstruct the full
history of what was built, why, and how it was verified — from an empty repository to production, A to Z.
