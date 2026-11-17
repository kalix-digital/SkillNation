# Resume State — read this first

| Field | Value |
|---|---|
| Updated | 2026-11-17 |
| Branch | `main` (pushed to `origin`) |
| Last code commit | `cf572e2` |
| Release in progress | R1 — Core Learning Platform |
| Roadmap | [AI-EXECUTION-ROADMAP](AI-EXECUTION-ROADMAP.md) |
| History | [EXECUTION-LOG](EXECUTION-LOG.md) |

Documentation-only commits (including the one that added this file) do not move the “Last code commit” pointer; a
new agent should still run `git log -1` to see the real HEAD.

---

## 1. WHERE THE PROJECT IS

R1 flows are implemented end to end for free courses: identity and account lifecycle, public site and SEO,
catalogue, course detail, free enrolment, gated lessons, player with progress, staff console with authoring and
basic reporting, notification outbox and in-app notices, security headers, lesson rate limits, the
email-verification gate, and the CI pipeline.

The authenticated learner app shell (P2-7) and marketing header completion (P2-8) are now implemented: dashboard,
profile and learning pages render in a learner shell with sidebar (260 px at ≥1024 px, icon rail at `md`) and mobile
bottom tabs, with a top bar providing course search, notifications and an avatar menu; the marketing header has a
Categories link, a session-aware Sign up/Dashboard action and a full-height mobile sheet menu. The admin area still
uses a top bar instead of the specified sidebar (P6-7).

Launch is blocked on human configuration, not code: deployment, hosted migrations, auth mail/SMTP, and the email
worker schedule. See **Blocked on humans** below.

---

## 2. NEXT STEPS

| Order | Step | Why |
|---|---|---|
| 1 | **P3-4** — course search rate limit, 120/min per IP | R1 catalogue gap |
| 2 | **P6-7** — admin sidebar shell | Specified admin layout is missing |
| 3 | **P7-6** — bounce/complaint handling | R1 requirement (SN-MOD-015, SN-NFR-015) |
| 4 | **P0-4 / P8-5** — lint stage | CI stage missing; needs an ESLint decision |
| 5 | **P8-8** — unit/integration tests with coverage | QA gate evidence |
| 6 | **P9-x** — launch readiness | Blocked; needs the owner (below) |

If the user asks for "the next R1 increment", take the first row unless they name another. Record the choice in the
log either way.

---

## 3. LAST VERIFIED

| Date | Check | Result |
|---|---|---|
| 2026-11-17 | `./node_modules/.bin/tsc --noEmit` | exit 0 (after `npm run build` regenerated `.next` types) |
| 2026-11-17 | `npm run build` | exit 0, all routes compile (incl. `(learner)` shell routes) |
| 2026-11-17 | `npm audit --audit-level=critical` | not rerun in this turn (previously exit 0 with 1 high, 1 moderate) |
| 2026-11-17 | `verify_local.py` (migrations + RLS) | not rerun in this turn (no DB changes; previously exit 0) |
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
- **Migrations:** `supabase/migrations/`, applied in filename order. Latest:
  `20261117130000_email_verification_gate.sql`.
- **Tests:** database-level only (`supabase/tests/`). There is no unit test framework and no lint command.

### Configuration names (values never recorded here)

`DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, `JOBS_SECRET`, `SUPPORT_EMAIL` (read by the contact route but absent from
`.env.example`), `STREAM_API_TOKEN`, `PAYSTACK_SECRET_KEY`, `COMMISSION_BPS`, `SETTLEMENT_DAYS`,
`MIN_WITHDRAWAL_MINOR`.

Never print, read or commit `.env.local` or any secret value.

---

## 5. BLOCKED ON HUMANS

| Blocker | Step | Owner |
|---|---|---|
| Deployment access and production env vars | P9-1 | Repository owner |
| Hosted database migration path | P9-2 | Repository owner |
| Supabase auth URLs, redirect allow-list, SMTP | P1-6, P9-3 | Repository owner |
| `JOBS_SECRET` + scheduler for the email worker | P7-5, P9-4 | Repository owner |
| Support inbox address | P2-5 | Repository owner |
| Flagship course content | P9-6 | Product owner |

Known symptom of the deployment gap: previously used URLs answer `404 DEPLOYMENT_NOT_FOUND`, and the hosted
database has not had the verification-gate migration applied.

---

## 6. KNOWN TRAPS AND LIMITS

1. **No browser in the cloud shell.** Visual, keyboard, accessibility and performance checks must be reported as
   not performed unless the user provides a browser session.
2. **`next lint` is unusable.** Do not report lint as passing.
3. **Dependency audit has one high and one moderate advisory.** The gate fails only on critical (SN-SEC-010);
   SN-CICD-001 §5's stricter target is tracked in P8-4.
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
9. **Admin navigation is incomplete.** The admin area uses a top nav instead of the specified sidebar (P6-7).

---

## 7. HANDOFF CHECKLIST

- [ ] `git status` clean apart from known drift (trap 7)
- [ ] `git log -1` matches the HEAD above (or the state was updated deliberately)
- [ ] Verification commands from §3 re-run and green
- [ ] Current step marked appropriately in the roadmap
- [ ] Log entry written when the step closes, with commit and evidence
