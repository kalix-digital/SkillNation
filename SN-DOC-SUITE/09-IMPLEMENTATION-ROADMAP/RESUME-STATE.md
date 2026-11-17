# Resume State — read this first

| Field | Value |
|---|---|
| Updated | 2026-11-17 |
| Branch | `main` (pushed to `origin`) |
| Last code commit | ``5d02397`` |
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

The dependency audit is clean at every level: `npm audit` reports 0 vulnerabilities, and the CI audit job now fails on
high as well as critical (P8-4). Vitest was moved to 5 to drop the tinypool/glob/mocker advisory chain, and a
`postcss` override keeps Next on a patched PostCSS without upgrading Next.

The unit suite now exists: `npm test` / `npm run test:coverage` run Vitest over `tests/unit` (13 files, 207 tests)
against the use cases and pure helpers with adapter mocks, and `vitest.config.ts` enforces 80% lines, statements,
functions and branches for `modules/*/application` and the pure `lib` helpers. Domain modules are declarations only
(guarded by a test), so their rules are covered where they are enforced: the use cases here and the SQL in
`supabase/tests`. The CI pipeline runs the same command as `Test — unit suite and coverage` (P8-8).

Navigation shells match the R1 specs for the implemented surfaces (learner P2-7, marketing P2-8, admin P6-7). The
notification system records provider bounce/complaint events and suppresses invalid addresses after repeated hard
bounces or a complaint (P7-6); provider/webhook configuration and live delivery verification remain blocked.

The Validate stage now has a real lint check: `npm run lint` runs the ESLint CLI against the shared Next.js rule
sets and the CI pipeline runs it as its own job (P0-4, P8-5). The format check in SN-CICD-001 §2 is deferred as a
recorded decision, because adopting Prettier reformats the whole repository and deserves its own approved change.

Launch is blocked on human configuration, not code: deployment, hosted migrations, auth mail/SMTP, and the email
worker/webhook configuration. See **Blocked on humans** below.

---

## 2. NEXT STEPS

| Order | Step | Why |
|---|---|---|
| 1 | **P8-6** — accessibility, responsive and performance evidence | Blocked: needs a browser session |
| 2 | **P9-x** — launch readiness | Blocked; needs the owner (below) |

**No unblocked roadmap step remains.** Every remaining row needs something this shell cannot supply: a browser
(P8-6) or the repository owner (P9-x). Do not invent work to fill the gap; ask the user which blocked item they
want prepared, or run a check from §3 that has not been re-run. Record the choice in the log either way.

---

## 3. LAST VERIFIED

| Date | Check | Result |
|---|---|---|
| 2026-11-17 | `./node_modules/.bin/tsc --noEmit` | exit 0 |
| 2026-11-17 | `npm run test:coverage` | exit 0, 13 files / 207 tests, 98.10% statements / 94.94% branches / 97.18% functions (thresholds 80) |
| 2026-11-17 | `npm run lint` | exit 0, 0 errors / 5 warnings |
| 2026-11-17 | `npm run build` | exit 0, all routes compile (including `/api/internal/webhooks/email`) |
| 2026-11-17 | `npm audit` / `npm audit --audit-level=high` | exit 0, 0 vulnerabilities |
| 2026-11-17 | `gitleaks git . --redact --no-banner --exit-code 1` | exit 0, no leaks in 50 commits (gate proven to fail in a throwaway repo) |
| 2026-11-17 | `verify_local.py` (migrations + RLS) | not rerun in this turn (local pg harness not present; new migration `20261117140000_email_bounce_handling.sql` added) |
| 2026-11-17 | Visual/keyboard/responsive browser checks | not performed (no browser in cloud shell) |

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
- **Tests:** unit suite in `tests/unit/` (Vitest 5 + `@vitest/coverage-v8` 5, config in `vitest.config.ts`), run with
  `npm test` / `npm run test:coverage`. Database-level integration stays in `supabase/tests/verify_local.py`. The
  unit suite needs no database and no environment variables; adapters are mocked.
- **Lint:** `npm run lint` runs the ESLint CLI (`eslint.config.mjs`, ESLint 9 + `eslint-config-next`).

### Configuration names (values never recorded here)

`DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, `JOBS_SECRET`, `EMAIL_WEBHOOK_SECRET`, `SUPPORT_EMAIL` (read by the
contact route but absent from `.env.example`), `STREAM_API_TOKEN`, `PAYSTACK_SECRET_KEY`, `COMMISSION_BPS`,
`SETTLEMENT_DAYS`, `MIN_WITHDRAWAL_MINOR`.

Never print, read or commit `.env.local` or any secret value.

---

## 5. BLOCKED ON HUMANS

| Blocker | Step | Owner |
|---|---|---|
| Deployment access and production env vars | P9-1 | Repository owner |
| Hosted database migration path | P9-2 | Repository owner |
| Supabase auth URLs, redirect allow-list, SMTP | P1-6, P9-3 | Repository owner |
| `JOBS_SECRET` + scheduler for the email worker | P7-5, P9-4 | Repository owner |
| `EMAIL_WEBHOOK_SECRET` + provider webhook configuration for bounce/complaint intake | P7-5/P7-6 live verification | Repository owner |
| Support inbox address | P2-5 | Repository owner |
| Flagship course content | P9-6 | Product owner |

Known symptom of the deployment gap: previously used URLs answer `404 DEPLOYMENT_NOT_FOUND`, and the hosted
database has not had the latest migrations applied.

---

## 6. KNOWN TRAPS AND LIMITS

1. **No browser in the cloud shell.** Visual, keyboard, accessibility and performance checks must be reported as
   not performed unless the user provides a browser session.
2. **Lint is `eslint .`, not `next lint`.** `next lint` is deprecated in this Next version; the script calls
   the ESLint CLI directly. `next build` also lints `app/`, `components/` and `lib/` and prints warnings,
   but only errors fail it.
3. **Dependency audit is clean and the gate is strict.** `npm audit` reports 0 vulnerabilities and the CI job fails
   on high or critical. Two things keep it clean: Vitest must stay on 5 (v3 and v4 pull a critical `tinypool`), and
   the `"overrides": { "next": { "postcss": "^8.5.23" } }` entry in `package.json` must stay while Next 15 pins
   the vulnerable PostCSS 8.4.31. Removing either re-opens an advisory; upgrading Next to fix it properly is a
   separate major upgrade, not a quiet dependency bump.
4. **Contact submissions** are accepted and logged even when no inbox is configured; they only email support when
   `RESEND_API_KEY` and `SUPPORT_EMAIL` are set.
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
    after repeated hard bounces (threshold 2) or any complaint and skips suppressed addresses at send time. Not
    verified against a live provider/DB in this shell; requires provider webhook config and applied migration.
12. **Coverage scope is deliberate.** `vitest.config.ts` counts `modules/<module>/application` and the pure `lib`
    helpers. The domain directories are excluded because they export only types —
    `tests/unit/domain/domain-is-declarative.test.ts` fails if that stops being true. Add a module's domain
    directory to the coverage `include` list (and tests) the moment it gains runtime code. Adapters, routes and
    React components are covered by the database suite and by review, not by this unit suite.
13. **The secret scan reads git history, and a finding means rotation.** `gitleaks git .` scans committed history, so
    deleting the offending commit does not clear the gate. Rotate the credential first, then record the incident
    (SN-RSK-007). A `gitleaks dir` working-tree scan is not the gate: it matches vendored code in `node_modules` and
    build output.

---

## 7. HANDOFF CHECKLIST

- [ ] `git status` clean apart from known drift (trap 7)
- [ ] `git log -1` matches the HEAD above (or the state was updated deliberately)
- [ ] Verification commands from §3 re-run and green
- [ ] Current step marked appropriately in the roadmap
- [ ] Log entry written when the step closes, with commit and evidence
