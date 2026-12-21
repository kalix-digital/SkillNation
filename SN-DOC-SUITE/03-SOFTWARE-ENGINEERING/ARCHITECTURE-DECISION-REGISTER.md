# Architecture Decision Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ADR-REG-001 |
| Title | Architecture Decision Register |
| Version | 2.9 |
| Status | Approved — 16 November 2026; SN-ADR-026 added 21 November 2026, refined 22 November 2026; SN-ADR-027…029 proposed 18 December 2026 (P15-1); SN-ADR-030…033 accepted 20 December 2026 (P16-2) |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-SAD-001, SN-DDD-001, SN-DBD-001, SN-DEC-REG-001, SN-API-001, SN-SEC-001, SN-QG-001 |

---

## 1. HOW TO USE THIS REGISTER

Every significant technical decision is recorded here with context, decision, alternatives rejected, consequences
and status.

**Version 2.0 closes the open architecture decisions.** SN-ADR-001 to SN-ADR-008 and SN-ADR-011 to SN-ADR-025 are
`Accepted`. SN-ADR-009 (streaming) and SN-ADR-010 (jobs) were the two blocking decisions and are now accepted with
the approaches specified in Sections 3.9 and 3.10. The workspace is therefore unblocked for R1 work once Gate G-11
is passed.

| Status | Meaning |
|---|---|
| Accepted | Approved and binding |
| Proposed | Recommended, awaiting approval |
| Superseded | Replaced by a later ADR |
| Rejected | Considered and declined |
| Deferred | Postponed pending evidence |

An ADR is never edited to change its decision; a new ADR supersedes it.

**Version 2.1 adds SN-ADR-026**, which decides how the browser session carries its access token. It is the decision
SN-QG-001 §3.4a recorded as outstanding: every authenticated request currently refreshes its session at the provider
before doing any work, and the provider sustains only ~25–30 refreshes per second, so 500 concurrent lesson reads
queued on the refresh and answered with a server p95 of 15 801 ms. SN-ADR-026 was accepted on 21 November 2026 at the
Technical Lead's direction; slices 1–3 were implemented and observed on 22 November 2026 (§3, Rollout), and the
§3.4 cohort re-run followed as slice 4 on the same day (2.4 below).

**Version 2.3 records the slice-3 observation and the provider change.** On 22 November 2026 the deployed lesson route
was observed refreshing a session that carried no access token: the response set both cookies, `sn_session` held a
different refresh token than the request's, and `sn_at` carried the new token at `Max-Age=3600`. A second read with that
written token answered `200` and set **no** cookie at all (`Server-Timing lesson;dur=111.3` against `917.9` for the
refreshing read), so a cached-token read really is one stateless call. The provider's rotation settings were read first
(`refresh_token_rotation_enabled: true`, `security_refresh_token_reuse_interval: 10`) and the reuse behaviour was then
measured: presenting an already-rotated refresh token answered `200` at 0 s, 60 s and 120 s, always returning the
**same** successor token. Rotation therefore reissues but does not revoke here, which is what makes the PostgreSQL
path's dropped write-back safe (§3 Consequences) and also means rotation is not delivering revocation. `jwt_exp` was
then set from 3600 to 900, read back as `900`, and confirmed on a newly minted token (`exp − iat = 900`,
`expires_in: 900`) and on the route's own `sn_at` (`Max-Age=900`).

**Version 2.4 records the slice-4 run, which did not pass and did not test this decision.** The cohort was re-run
unchanged on 22 November 2026 at 500 in flight and answered **5 `200`, 306 `401`, 189 `500`** at a server p95 of
**31 799 ms** (SN-QG-001 §3.4a cont.). The reason is structural, not a regression: `artifacts/cohort.mjs` presents only
`sn_session` and never the `sn_at` this ADR adds, so every read in the burst was a session's first read and refreshed
before doing any work. The run therefore measures cold arrival — the case this ADR does not change — and the decision
remains unproven at 500 concurrent. The `401`s are consistent with the provider's refresh burst guard, now measured
directly: 40 concurrent refreshes of one token answered 29 `200` / 11 `429 over_request_rate_limit`, and the route maps a
failed refresh to `401 unauthenticated`. The `500`s are unattributed (the temporary diagnostic header is gone and the
Management API's log endpoint has migrated). What closes the row is a warm-cookie burst that carries the written pair.

**Version 2.9 accepts SN-ADR-030, SN-ADR-031, SN-ADR-032 and SN-ADR-033 (20 December 2026).** The Product Owner
and Technical Lead approved SN-FS-STU-001 and SN-DSS-001 and accepted all four ADRs when P16-2 started; they are
binding for Release 7.

**Version 2.8 adds SN-ADR-030, SN-ADR-031, SN-ADR-032 and SN-ADR-033 (20 December 2026, P16-1).** They record
the Design Studio architecture before P16-2 starts: a structured design document with a real-text renderer shared by
the editor and headless Chromium (SN-ADR-030); a separate stateless Python image/render worker behind signed job
dispatch with no database login or provider key (SN-ADR-031); private content-addressed storage and a self-hosted
font registry with licence evidence (SN-ADR-032); and retention windows with Editable/Protected/Optional regions,
diff flags and an honest flattened-image limit (SN-ADR-033). All four are **Proposed** and await approval; P16-2
does not start until they are accepted.

**Version 2.6 adds SN-ADR-027, SN-ADR-028 and SN-ADR-029 (18 December 2026, P15-1).** They record the AI
architecture for Release 6: the provider adapter and provider choice, prepaid AI credits as non-cash usage units in
a separate ledger, and the AI safety, data-processing and age controls. All three are **Proposed** and await the
Product Owner's approval; P15-2 does not start until they are accepted.

**Version 2.5 records that warm-cookie burst, which measures this decision and still does not pass the row.** On 23
November 2026 the harness gained a `SESSIONS=warm` mode: it mints a session, keeps the `sn_session` + `sn_at` pair the
session's first read returns, confirms the pair answers `200` without writing a cookie, and sends both cookies into the
500-way burst. The burst answered **500 `200`, zero `401`, zero `500`, zero cookie writes** — so not one read refreshed —
at a server p95 of **1 431 ms** (p50 699 ms, max 1 617 ms; client p95 2 274 ms), over **five** warm pairs, which is 100
concurrent reads per pair (SN-QG-001 §3.4a cont.). Against the unchanged seventh run that is a fall from 31 799 ms and
from 306 `401`s and 189 `500`s to none. The claim in §2 now has a measurement at the load the row names: a read inside
the access token's life is one stateless call whatever the concurrency, and the provider's ~25–30 refresh/s ceiling is
off the request path. The row stays `FAIL` only on the 300 ms latency target, which is stated for a single payload read;
holding 500 concurrent reads to it is a gate-wording decision, not a property of this ADR.

---

## 2. DECISION SUMMARY

| ID | Decision | Status |
|---|---|---|
| SN-ADR-001 | Modular monolith | Accepted |
| SN-ADR-002 | PostgreSQL as system of record | Accepted |
| SN-ADR-003 | One account, multiple capabilities | Accepted |
| SN-ADR-004 | RBAC plus Row Level Security | Accepted |
| SN-ADR-005 | Dual course ownership (platform and instructor) | Accepted |
| SN-ADR-006 | Separate enrolment and entitlement | Accepted |
| SN-ADR-007 | Append-only financial ledger | Accepted |
| SN-ADR-008 | Server-side payment verification with signed webhooks | Accepted |
| SN-ADR-009 | Hybrid video delivery: YouTube for free/preview, protected streaming for paid | **Accepted 16 Nov 2026** |
| SN-ADR-010 | Postgres-backed outbox queue with scheduled worker | **Accepted 16 Nov 2026** |
| SN-ADR-011 | Vercel deployment | Accepted |
| SN-ADR-012 | Nigeria-first, expansion-ready internationalisation | Accepted |
| SN-ADR-013 | Supabase for auth, database and storage | Accepted |
| SN-ADR-014 | Server-rendered Next.js App Router | Accepted |
| SN-ADR-015 | Module-per-context code organisation | Accepted |
| SN-ADR-016 | Integer minor-unit money | Accepted |
| SN-ADR-017 | Signed short-lived media URLs | Accepted |
| SN-ADR-018 | Policy values in database settings, not code | Accepted |
| SN-ADR-019 | Outbox pattern for reliable side effects | Accepted |
| SN-ADR-020 | Cursor pagination on list endpoints | Accepted |
| SN-ADR-021 | Soft delete with archive for published content | Accepted |
| SN-ADR-022 | Audit log as append-only table | Accepted |
| SN-ADR-023 | Single currency at launch with currency column everywhere | Accepted |
| SN-ADR-024 | Feature flags for payments, referrals, ads, certificates | Accepted |
| SN-ADR-025 | Paystack as primary payment provider | **Accepted 16 Nov 2026** |
| SN-ADR-026 | The session carries its access token; refresh only near expiry | **Accepted 21 Nov 2026** |
| SN-ADR-027 | AI provider adapter with OpenAI as primary provider | **Proposed 18 Dec 2026** |
| SN-ADR-028 | Prepaid AI credits as non-cash usage units in a separate ledger | **Proposed 18 Dec 2026** |
| SN-ADR-029 | AI safety, data processing and age controls | **Proposed 18 Dec 2026** |
| SN-ADR-030 | Structured design document with a real-text HTML/SVG renderer shared by editor and headless Chromium | **Accepted 20 Dec 2026** |
| SN-ADR-031 | Stateless Python Studio worker behind signed job dispatch, with no database login or provider key | **Accepted 20 Dec 2026** |
| SN-ADR-032 | Private content-addressed Studio assets and a self-hosted font registry with licence evidence | **Accepted 20 Dec 2026** |
| SN-ADR-033 | Studio retention windows, Editable/Protected/Optional regions and diff flags | **Accepted 20 Dec 2026** |

---

## 3. ARCHITECTURE DECISIONS

### SN-ADR-001 — Modular monolith

- **Context:** A small team must deliver a broad platform with strict module boundaries and financial integrity.
- **Decision:** One deployable Next.js application with internal modules mapped to bounded contexts, communicating
  through application services.
- **Alternatives rejected:** microservices (operational cost, distributed transactions); single-layer monolith
  (boundary erosion); third-party LMS (cannot implement commissions, referrals or an NGN ledger).
- **Consequences:** simpler deployment and transactions; boundaries enforced by review and lint rules; extraction to
  services remains possible behind existing interfaces.

### SN-ADR-002 — PostgreSQL as system of record

- **Decision:** PostgreSQL (Supabase managed) holds all operational state except media binaries.
- **Alternatives rejected:** document database (weak multi-row transactions); second datastore at launch.
- **Consequences:** strong constraints and RLS; disciplined migrations; a replica or warehouse may be added later.

### SN-ADR-003 — One account, multiple capabilities

- **Decision:** `accounts` hold identity; `role_assignments` hold staff roles; `instructor_profiles` hold teaching
  status; permissions derive from the combination.
- **Alternatives rejected:** separate student and instructor accounts; boolean flags on the user row.
- **Consequences:** permissions always evaluated from several sources; UI must present capability clearly.

### SN-ADR-004 — RBAC plus Row Level Security

- **Decision:** Application policy checks are mandatory; RLS on every user-data table is the second line of defence.
- **Alternatives rejected:** application-only checks; RLS-only (poor ergonomics, hard to test intent).
- **Consequences:** every table needs policies and policy tests; service-role access tightly scoped.

### SN-ADR-005 — Dual course ownership

- **Decision:** `owner_type ∈ {platform, instructor}`; commission logic branches on ownership; platform courses
  record 100% platform share.
- **Alternatives rejected:** separate tables per owner type; treating Kalix as an instructor.
- **Consequences:** revenue reports filter by ownership; ledger records owner type per sale.

### SN-ADR-006 — Separate enrolment and entitlement

- **Decision:** Two aggregates and two tables; access checks consult entitlements only.
- **Alternatives rejected:** single enrolment row with flags; access derived from orders.
- **Consequences:** clearer audit trail; refunds revoke entitlement without deleting progress.

### SN-ADR-007 — Append-only financial ledger

- **Decision:** Immutable `ledger.entries` with derived balances; corrections are reversing entries.
- **Alternatives rejected:** mutable balance column; relying on provider reports alone.
- **Consequences:** reconciliation jobs required; storage grows monotonically.

### SN-ADR-008 — Server-side payment verification with signed webhooks

- **Decision:** Webhook signature verification plus authoritative provider lookup before fulfilment; idempotency keyed
  on provider reference; fulfil in one transaction.
- **Alternatives rejected:** redirect-only confirmation; webhook-only; polling only.
- **Consequences:** provider outage handling and reconciliation required; duplicate events harmless.

### SN-ADR-009 — Hybrid video delivery (Accepted 16 Nov 2026)

- **Context:** The sponsor prefers YouTube and TikTok for video. Commercial course video must not be freely
  downloadable or shareable, and lessons must play reliably on Nigerian mobile networks.
- **Decision:**
  1. **Free and preview lessons, and all marketing video, are delivered from YouTube using *unlisted* (not private,
     not public) videos embedded with the privacy-enhanced player.** This is free, fast and acceptable because the
     content is either free or intentionally public.
  2. **Paid lesson video is delivered through a protected streaming provider** that issues short-lived signed
     playback URLs and does not expose a downloadable source file. **Recommended default: Cloudflare Stream**
     (token-signed playback, no download, per-minute pricing, good African edge coverage); **cost alternative:
     Bunny Stream**. Final provider account selection is tracked as SN-CR-002 and does not block R1 because R1 has
     no paid courses.
  3. **TikTok is rejected for course delivery** and is approved for marketing/short-form promotion only. It is
     vertical-first, offers no playback control or lesson embedding suitable for coursework, and its terms do not
     support paid course hosting.
  4. Any lesson may fall back to text and downloadable resources if video is unavailable.
- **Rationale:** free content has no piracy exposure, so YouTube's zero cost and reliability are an advantage; paid
  content does, so the platform must be able to revoke access and cannot rely on an unlisted URL.
- **Consequences:**
  - Two media paths behind one `MediaSigner`/`MediaSource` abstraction; the lesson record stores `source_type`
    (`youtube`, `protected`) and the provider asset id.
  - YouTube-hosted lessons cannot use signed URLs, so entitlement is enforced at the lesson page; the underlying
    YouTube URL is also discoverable, which is why paid content never uses it.
  - Privacy-enhanced embedding (`youtube-nocookie`) is required for consent compliance.
  - The instructor agreement must state that free/preview content may be hosted on a third-party video platform.

### SN-ADR-010 — Postgres-backed outbox queue with a scheduled worker (Accepted 16 Nov 2026)

- **Context (plain language):** some work must not happen inside a learner's request — sending emails, promoting
  instructor earnings after 7 days, generating certificates, nightly reconciliation. If the platform simply "does it
  later in the background" with no record, work is silently lost when a request fails or a server restarts.
- **Decision:** use the database itself as the queue, in three parts:
  1. **Outbox table** written *inside* the same transaction as the business change (so an email intent exists exactly
     when the order does).
  2. **A worker** — a protected internal endpoint invoked on a schedule (Vercel Cron, every 1–5 minutes) — that claims
     pending rows with `FOR UPDATE SKIP LOCKED`, processes them, and marks them done or failed.
  3. **Retries with backoff**, a `dead_letter` state after 5 attempts, and an alert on any dead-letter row.
- **Why this and not a queue service:** no extra vendor or cost; atomic with Postgres; idempotent handlers are easy to
  test; volume at launch (thousands of emails/day, four scheduled jobs) is far below what Postgres handles. If volume
  or latency later demands it, the worker is the only component to replace (see Section 4).
- **Alternatives rejected:** sending inline (loses work on crash, slows requests); a managed queue service (extra
  cost and credentials for no current need); platform-only cron with no durable table (no retry, no visibility).
- **Consequences:** job handlers must be idempotent and bounded; a monitoring panel for queue depth and dead letters
  is required (already specified in SN-OBS-001).

### SN-ADR-011 — Vercel deployment

- **Decision:** Deploy the application to Vercel; database and storage remain with Supabase.
- **Alternatives rejected:** self-managed VPS; container platform.
- **Consequences:** background work runs as scheduled invocations (see ADR-010); vendor pricing reviewed annually.

### SN-ADR-012 — Nigeria-first, expansion-ready internationalisation

- **Decision:** Store currency per monetary value, externalise strings, format by locale, keep provider integrations
  behind ports.
- **Consequences:** slight extra effort in money and copy paths; no rework on expansion.

### SN-ADR-013 — Supabase for authentication, database and storage

- **Decision:** Use Supabase Auth, Postgres and Storage; provider-specific code stays inside adapters.
- **Alternatives rejected:** custom auth; document database platform.
- **Consequences:** provider coupling confined to adapters; pricing and limits monitored.

### SN-ADR-014 — Server-rendered Next.js App Router

- **Decision:** Server components for public and learner read paths; client components only for interactivity.
- **Alternatives rejected:** SPA-only; separate API server.
- **Consequences:** careful client/server boundaries; no secrets in bundles; caching strategy required.

### SN-ADR-015 — Module-per-context code organisation

- **Decision:** Each bounded context is a folder with domain, application, ports and adapters, exposing only an
  `index.ts` surface; lint rules block deep cross-module imports.
- **Consequences:** more files per feature; long-term maintainability.

### SN-ADR-016 — Integer minor-unit money

- **Decision:** All amounts are integers in minor units with an explicit currency; one money utility performs
  arithmetic and rejects currency mixing.
- **Consequences:** formatting at the edge; commission rounding is explicit (floor commission, remainder to
  instructor) and tested.

### SN-ADR-017 — Signed short-lived media URLs

- **Decision:** Gated media is served through signed URLs with TTLs (protected video ≤ 4 h, downloads ≤ 15 min),
  issued only after an entitlement check.
- **Scope note:** applies to paid/protected video and all downloads; YouTube-hosted free content is gated at the page
  level only (ADR-009).
- **Consequences:** player must refresh expired URLs; no permanent public paths for paid media.

### SN-ADR-018 — Policy values in database settings

- **Decision:** Commission, thresholds, price bounds, refund windows and settlement days live in `admin.settings`
  with typed accessors, audit on change and safe defaults. **Commission default is 2500 bps (25%).**
- **Consequences:** settings validated on write; cached briefly with invalidation on update.

### SN-ADR-019 — Outbox pattern for reliable side effects

- **Decision:** Write side-effect intents to an outbox in the same transaction; the worker dispatches them.
- **Consequences:** outbox table and worker; idempotent handlers; delivery monitoring.

### SN-ADR-020 — Cursor pagination

- **Decision:** Cursor-based pagination on all list endpoints with opaque cursors.
- **Consequences:** UI supports "load more"; sorting must be stable and indexed.

### SN-ADR-021 — Soft delete with archive for published content

- **Decision:** User-facing entities soft-delete; published courses archive rather than delete; financial records never
  delete.
- **Consequences:** queries filter deleted rows; archival policy required.

### SN-ADR-022 — Audit log as append-only table

- **Decision:** `admin.audit_log` records actor, action, target, before/after and correlation ID; no update or delete
  grants.
- **Consequences:** PII minimised in audit payloads; retention ≥ 7 years.

### SN-ADR-023 — Single currency at launch

- **Decision:** NGN only for pricing and payouts; every monetary row still carries a currency code.
- **Consequences:** international expansion needs configuration and provider work, not schema change.

### SN-ADR-024 — Feature flags for risky capabilities

- **Decision:** Payments, referrals, advertising and certificates are gated by database flags, off by default,
  enabled per environment after their quality gate passes.
- **Consequences:** test both on and off paths; flag state audited.

### SN-ADR-025 — Paystack as primary payment provider (Accepted 16 Nov 2026)

- **Context:** Decision D1 required one primary provider for the Nigerian launch. Paystack and Flutterwave were the
  candidates; the sponsor selected Paystack.
- **Decision:** Integrate **Paystack** as the sole active provider for launch. Keep the `payment_provider` enum and the
  `ProviderGateway` port so Flutterwave could be activated as contingency without domain changes.
- **Alternatives rejected:** Flutterwave (retained as contingency only); dual live integration (unnecessary cost and
  reconciliation complexity).
- **Consequences:**
  - Paystack transaction initialisation, webhook events (`charge.success`, `refund.processed`) and the verify endpoint
    are the only payment APIs used; signature is HMAC-SHA512 over the raw body with the secret key, and the verify
    lookup is authoritative.
  - Fees are assumed at 1.5% + ₦100 (card) capped at ₦2,000 for local transactions; confirm on the merchant account
    and update the unit economics if different.
  - KYC and settlement account setup must be completed before R3 goes live; onboarding starts in R2.
  - Currency remains NGN; Paystack's multi-currency features are unused at launch (ADR-023).

### SN-ADR-026 — The session carries its access token and refreshes only near expiry (Accepted 21 Nov 2026)

**Context.** The session cookie holds a refresh token, and every authenticated request exchanges it for an access
token before doing anything else (`getActor` on the PostgreSQL path, `readLessonStateless` on the PostgREST path). That
made the auth provider a per-request dependency on the busiest route in the platform. The fifth §3.4 load test measured
what that costs: with 500 distinct sessions, one per in-flight read, the lesson route answered **496 `200`, 4 `429`, no
`5xx`**, but with a server p95 of **15 801 ms** against a target of 300 ms. The read itself was never the problem —
`public.lesson_read` is ~7 ms of database time and 500 concurrent calls straight at the function answered 500/500. A
refresh-only probe showed why: one refresh costs 203 ms, 24 concurrent refreshes cost p95 554 ms whether they are spread
one to a session or eight to each of three accounts (so it is not per-account serialisation), and the provider's overall
sustained rate is ~25–30 refreshes per second. Five hundred refreshes therefore cost the ~15 s the route reported, and
every real visitor arriving in the same minute pays the same cost. The platform cannot pass its own concurrency target
while a read is a refresh plus a read.

**Decision.**

1. **Two cookies, not one.** `sn_session` keeps the refresh token exactly as today (HttpOnly, Secure, SameSite=Lax,
   path `/`, 30-day absolute expiry). A second cookie, `sn_at`, carries the **current access token** as its value with
   the same flags and a `Max-Age` equal to the token's remaining lifetime, so the browser drops it when it dies.
2. **Use the token while it is good.** A single server helper, `resolveSession(request)`, returns the access token from
   `sn_at` when its `exp` claim is more than **60 seconds** away (`SN_SESSION_REFRESH_SKEW`), and refreshes otherwise.
   `exp` is read from the JWT payload by base64url decoding, **without verifying the signature**: the value only decides
   whether to spend a refresh, and the provider verifies every token it is given. A tampered `exp` can only make the
   holder's own request fail and fall back to a refresh.
3. **One place refreshes.** Both the PostgreSQL path (`getActor`) and the PostgREST path (`readLessonStateless`) call
   `resolveSession`; neither calls `refreshSession` directly. A refresh replaces **both** cookies on the same response,
   including the rotated refresh token when the provider returns a different one.
4. **One retry, then refuse.** If a request with a cached token is answered `401` by PostgREST (the token was revoked,
   the signing key rotated, or the clocks disagree), the route clears `sn_at`, refreshes once, and retries the RPC once.
   A second `401`, or a failed refresh, is `401 unauthenticated`. Retries stay bounded at one so a provider incident
   cannot multiply traffic.
5. **Identity only in the token; authorisation stays in the database.** The access token establishes *who* the caller is.
   Account status, staff roles, instructor status, entitlement and the lesson gate continue to be read from PostgreSQL on
   every request (`public.lesson_read` re-reads `identity.accounts.status` on each call, and `getActor` re-reads the
   profile and roles), so a suspension or role change takes effect on the next request exactly as it does today. The
   cache never caches an authorisation decision.
6. **Access-token lifetime becomes 15 minutes** (`jwt_exp = 900`) at the provider, down from the provider default of
   3600. Revocation that only the provider knows about — a password change, a global sign-out, a revoked refresh
   token — is therefore visible within 15 minutes plus one request, instead of up to an hour. At 900 s with a 500-session
   peak the platform needs ~0.6 refreshes per second, two orders of magnitude below the ceiling measured above.
7. **No new secret and no new flag.** The cookie is neither encrypted nor signed. `sn_session` already holds a bearer
   credential strictly more powerful than the access token, so adding the access token to an HttpOnly cookie widens no
   exposure, and integrity is not needed: a forged value cannot grant anything the holder does not already have. There is
   no session-model feature flag; the rollback is a revert, and it is clean because old code ignores a cookie it does not
   read (see §Rollout below).
8. **The rule this replaces is a rule about the cookie, not about the token.** SN-API-001 §2 and SN-SEC-001 §4 say
   "session cookie" in the singular; from this ADR the session is the **pair** of cookies, and both are HttpOnly, Secure,
   SameSite=Lax, path `/`. Their lifetimes are unchanged: 30 days absolute for learners, and the staff idle timeout
   (SN-SEC-014) still applies as it does today.

**What this does not change.** The lesson payload, its gate order, the 240-per-minute lesson limit, the email-verification
gate, the `401`/`403`/`429`/`404` mapping, logout (which still revokes at the provider with the current access token) and
the `LESSON_READ_PATH` switch. It is a change to how a request gets a token, not to what the token is allowed to do.

**Alternatives rejected.**

- *Keep refreshing on every read and absorb it at the provider* — the measured ceiling is the provider's, not the pool's;
  it fails the row for every cohort and cannot be fixed by application code (rejected).
- *Verify the JWT in the application and cache the provider's signing keys* — this still needs a token to verify, so it
  does not remove the refresh; it only moves identity resolution, which is not the bottleneck (rejected).
- *Store the tokens server-side in a session table* — one database round trip per request replaces one provider round
  trip, which is better but not free, and it makes revocation depend on a table every request reads on the critical path
  (rejected for now; see §4).
- *Encrypt and sign the cookie with an application secret* — needs a new secret to provision, rotate and lose, and buys
  confidentiality the refresh token already forgoes (rejected).
- *A long-lived access token with no refresh at all* — removes the provider from the path but stretches revocation to the
  token's whole life and contradicts SN-SEC-005's rotation on privilege change (rejected).

**Consequences.**

- A lesson read becomes **one stateless call**: cookie parse, one PostgREST RPC, response. The refresh happens roughly
  once per session per 15 minutes instead of once per request.
- The auth provider is no longer on the hot path, so its throughput ceiling stops being the platform's ceiling; the §3.4
  row becomes measurable against the read path alone.
- Revocation lag for provider-only events grows from "immediate" to "at most the access-token lifetime". Suspension and
  role changes are unaffected because they are re-read from the database on every request.
- Two cookies must be set and cleared together. `setSessionCookie`/`clearSessionCookie` grow a second call, and every
  place that establishes a session (login, verify, reset-password, refresh) must write both or the read path silently
  falls back to refreshing — correct, but slower than intended.
- **Identity is verified before it is trusted** (added 22 November 2026, during slice 2). §2 decodes `sn_at` for `exp`
  and nothing else, so a token taken from the cookie has been verified by nobody — and `getActor` passes its subject to
  PostgreSQL as `auth.uid()`, where a forged value would act as any account. The PostgreSQL path therefore confirms a
  cached token with the provider before using its subject: one call, which is what the refresh used to cost. A refresh's
  own answer carries the identity, so it costs no second call, and the stateless lesson path — the one §3.4 measures —
  spends no provider call at all. Verifying the JWT in the application would remove the PostgreSQL path's call as well,
  but it was rejected above for a different reason than §2's: it needs the provider's keys cached and rotated, and it
  moves identity resolution without removing the refresh that is the measured bottleneck.
- Concurrent requests that reach expiry together all refresh inside the provider's 10-second token-reuse window and
  receive the same rotated token, so the write-back is idempotent. A deployment whose reuse window is shorter than the
  slowest parallel refresh would revoke the family; that is the failure to watch, and the 60-second skew keeps the
  number of simultaneous refreshers to the requests already in flight.
- **Rotation was observed once on the deployed route** (added 22 November 2026, during slice 3). The provider does issue
  a new refresh token on every refresh, and presenting the superseded token again answered `200` with the *same*
  successor at 0 s, 60 s and 120 s — beyond the project's 10-second `security_refresh_token_reuse_interval`, which is
  the window in which the provider is meant to replay rather than revoke. Two consequences, recorded as measured rather
  than explained: a caller that refreshes and discards the rotated token — the PostgreSQL path's `getActor`, which has
  nowhere to write it — cannot break its own session, because the token it still holds keeps working; and rotation is
  not, in this project, a revocation mechanism, because a stolen refresh token stays usable after the legitimate holder
  refreshes. Revocation therefore rests on the access token's lifetime and on the database re-reads described above.

**Rollout.** The implementation lands behind the existing `LESSON_READ_PATH` switch only in the sense that the stateless
path is where the gain shows; `resolveSession` is used by both paths, because leaving the pg path refreshing per request
would keep the provider on the hot path for every other endpoint. Order: (1) helper, cookie readers and unit tests;
(2) both paths switched over, cookie write-back in the routes that create a session; (3) the provider's `jwt_exp` set to
900 and read back — **done 22 November 2026**, read back as 900 and confirmed on a fresh token; (4) the §3.4 cohort re-run unchanged — **run 22 November 2026** and recorded as `FAIL` (5 `200`, 306 `401`, 189 `500`,
server p95 31 799 ms): the harness sends no `sn_at`, so every read was cold and refreshed, which is the shape this ADR
does not change; (5) the warm-cookie burst — **made and run 23 November 2026**: the harness keeps the pair a session's
first read returns and sends both cookies into the 500-way burst, which answered **500 `200` with zero cookie writes** (so
no refresh) at a server p95 of **1 431 ms** (SN-QG-001 §3.4a cont.). The decision is measured; the row still reads
`FAIL` on the 300 ms latency target alone. **Rollback** is a revert to the previous commit: the old code
ignores `sn_at` and keeps working from `sn_session`, which no release stops writing.

**Verification.**

- Unit tests: a token with more than the skew remaining is used without a provider call; one inside the skew refreshes;
  a missing, malformed or unparseable `sn_at` refreshes and does not fail; a provider `401` on a cached token retries
  exactly once; a rotated refresh token is written back to `sn_session`.
- Integration: the existing `tests/unit/learning/postgrest-lesson-read.test.ts` cases keep their behaviour with the
  helper injected.
- Live: re-run `artifacts/cohort.mjs` unchanged at 500 concurrent with 500 distinct sessions. The row passes on
  **no errors and server p95 ≤ 300 ms**, which the single-call read has been measured close to (500/500 at the function,
  ~7 ms of database time).
- Live, slice 4 (22 November 2026): the unchanged re-run answered **5 `200`, 306 `401`, 189 `500`** with a server p95 of
  **31 799 ms**, and cannot show this decision's effect because it sends only `sn_session`, so all 500 reads were cold.
  The row stays `FAIL`; the verification this ADR claims still needs a warm-cookie burst (SN-QG-001 §3.4a cont.).
- Live, warm-cookie burst (23 November 2026): the harness keeps the `sn_session` + `sn_at` pair a session's first read
  returns (after confirming the pair answers `200` with no cookie written) and sends both into the burst. 500 in flight
  answered **500 `200`**, **zero** `Set-Cookie` headers across the 500, server p50 699 / p95 **1 431** / max 1 617 ms,
  client p95 2 274 ms, over **five** pairs (100 reads each). No read refreshed, so the provider's refresh limit was
  never reached; the 300 ms latency target is the only clause still unmet.
- Live, slice 3 (22 November 2026): the deployed route was observed writing both cookies with a rotated `sn_session`
  and an `sn_at` whose `Max-Age` matched the token's life; a read carrying that written token answered `200` with no
  cookie written back; the provider's `jwt_exp` was read as `3600`, set to `900`, read back as `900`, and confirmed on
  a new token (`exp − iat = 900`) and on the route's `sn_at` (`Max-Age=900`). Rotation was observed once (Consequences).

**Open items.**

- **Closed 22 November 2026.** The provider does return a new `refresh_token` on every refresh, and the superseded one
  keeps working beyond the 10-second reuse interval (measured at 0, 60 and 120 s), so the write-back is still required
  for the cookie to stay current but is not what keeps the session alive.
- SN-SEC-014's shorter staff idle timeout is still unimplemented; this ADR does not implement it and does not lengthen
  it. Staff sessions keep the same 30-day cookie they have today.
- If revocation lag of up to 15 minutes is ever judged too long, the next step is a session table (rejected above for
  now) or a shorter `jwt_exp`, not a return to refreshing every request.

### SN-ADR-027 — AI provider adapter with OpenAI as primary provider (Accepted 18 December 2026)

**Context.** Release 6 (P15) adds a shared AI platform for the Assistant and twelve specialised presets, and Design
Studio (P16) will later need vision and image generation. PRODUCT-SCOPE §3.5 deferred the provider, cost model and
data-processing terms to P15-1 under an approved ADR. Provider model names and prices change often, African
network latency and card settlement in USD must be considered, and user prompts can contain personal data that
must not be used to train a provider model.

**Decision.**

1. **One internal port, `AiProvider`.** `modules/ai/ports` defines text, streaming, vision and image operations.
   Application services call this port only; no route, component or other module imports a provider SDK.
2. **Primary provider: OpenAI API, paid tier.** It offers text, streaming, vision and image generation under one
   data-processing addendum and one billing account, and its models cover every R6 preset role.
3. **Evaluated alternative: Google Gemini API.** A second adapter may implement the same port behind
   `AI_PROVIDER=gemini`. Switching primary provider is configuration and contract work, not a rewrite.
4. **Model roles, not hard-coded names.** `fast_text`, `reasoning_text`, `vision` and `image` map to model IDs in
   `ai.models`, set by an Administrator with audit. A model change does not deploy code.
5. **Server-side calls only.** Provider keys live in server environment variables (`AI_PROVIDER`, `AI_API_KEY`).
   No key, provider URL or raw prompt reaches the client bundle. Every call has a timeout, bounded retry (one on
   a transient error) and a recorded request id.
6. **Paid API terms only.** The service starts on the paid API tier. Before `feature_ai` is enabled, the provider
   data-processing addendum is signed, API inputs are confirmed not to train provider models, and abuse-log
   retention is set to the lowest approved option (default 30 days; zero-retention where offered and approved by
   counsel). The outcome is recorded in SN-LEG-005.
7. **Billing guardrails.** A provider monthly budget alert at 70% and 90%, plus the application daily spend cap
   and kill switch in SN-ADR-029, protect against runaway cost.
8. **No vendor features that create lock-in.** Assistants, tools, files and vector stores hosted at the provider
   are not used in R6. Conversation state stays in `ai.*`; the provider is stateless per request.

**Alternatives rejected.**

- *Direct provider SDK calls in routes or components* — key exposure, no usage metering or safety choke point,
  and provider lock-in (rejected).
- *Self-hosted open model at launch* — GPU operations cost and quality risk exceed the small team's capacity
  (rejected for R6; revisited later behind the same port).
- *Two live providers with automatic failover at launch* — doubles contracts, DPA review and cost tracking for no
  launch need (rejected; the second adapter can be added without domain change).
- *Hard-coded model IDs* — model retirement breaks production; roles in the database are safer (rejected).

**Consequences.** One DPA and one invoice at launch; a provider outage degrades AI only, never course access;
model changes are audited configuration; provider pricing and model availability must be reviewed quarterly; the
second adapter is required before any claim of provider portability is tested.

**Approval.** Accepted by the Product Owner on 18 December 2026 (instruction to approve SN-ADR-027…029 and start
P15-2).

**Open items before `feature_ai` is enabled.** Provider account and DPA signed; data-processing location and
retention recorded in SN-LEG-005; Finance confirms the USD payment route and FX review cadence.

### SN-ADR-028 — Prepaid AI credits as non-cash usage units in a separate ledger (Accepted 18 December 2026)

**Context.** SN-DEC-022 approves prepaid AI credits bought in NGN through the existing checkout: non-cash,
non-withdrawable, non-transferable, valid 12 months with clear notice, refunds only where law requires, held in a
separate credit ledger. Provider cost is billed in USD per token or image, so a credit charge must convert real
provider usage into NGN-priced credits without floating-point money errors or negative balances.

**Decision.**

1. **Unit:** 1 credit = ₦1.00 of prepaid AI usage value (100 kobo). Credits are integers and are never treated as
   stored money or a cash wallet.
2. **Separate schema and ledger:** `ai.credit_accounts`, append-only `ai.credit_entries` and `ai.credit_lots`,
   with no authoritative balance column. Balance is derived from live lots minus active holds. The course and
   instructor `ledger` schema is not used.
3. **Lots and expiry:** every purchase or promotional grant creates a lot expiring 12 months after grant. A daily
   job appends expiry entries. Debits consume first-expiry-first-out.
4. **Reserve then capture:** the orchestrator places a hold before the provider call; actual usage is captured
   after the run, rounded up to a whole credit with minimum 1 credit; unused hold is released in the same
   transaction; any failure or refusal releases the hold in full.
5. **No cash-out:** no transfer, withdrawal or cash-redemption API, screen or ledger kind exists. Credits cannot
   buy courses, tips or reward payouts.
6. **Purchase through the existing order path:** credit packages are NGN orders verified by the existing payment
   webhook and fulfilment; the credit lot is granted in the same transaction as order fulfilment, idempotent on
   the order reference. A reversed purchase writes a `refund_reversal` debit.
7. **Rate card and margin:** provider cost is recorded in USD micros; the credit charge uses the published rate
   card (input/output credits per 1,000 tokens, image credits per unit) built from provider price, FX and a
   configurable margin (default 50%). Rate changes apply to future runs only and are audited.
8. **Financial treatment:** unused credits are a liability until consumed or expired; expired credits are written
   off by an expiry entry. Promotional lots are separate and audited.

**Alternatives rejected.**

- *Reuse the instructor `ledger` schema* — mixes course money with non-cash units and breaks the separate-credit-
  ledger decision (rejected).
- *A mutable balance column* — cannot explain spend or expiry and conflicts with ADR-007's derivation rule
  (rejected).
- *Charge after the call with no hold* — concurrent runs can overdraw the balance (rejected).
- *Credits as a cash wallet with withdrawal* — explicitly excluded by SN-DEC-022 and payment-regulation scope
  (rejected).

**Consequences.** Credit purchase appears with course purchases in receipts and wallet history but is reported
separately. Financial records for credit ledger entries follow the 7-year retention. The credit package size and
price need Finance sign-off before sale. A run whose actual cost exceeds its hold cannot create a negative
balance; the excess is absorbed and flagged.

**Approval.** Accepted by the Product Owner on 18 December 2026 (instruction to approve SN-ADR-027…029 and start
P15-2).

**Open items before P15-5.** Finance confirms default packages, margin and FX cadence; legal confirms credit expiry
and refund wording in SN-LEG-001.

### SN-ADR-029 — AI safety, data processing and age controls (Accepted 18 December 2026)

**Context.** A learner-facing AI service carries risks of harmful output, prompt injection, personal-data leakage
to a third party, cost abuse and use by minors. SN-DEC-030 sets accounts at 13+, guardian consent under 18, and
legal and child-safety review before launch. The platform must keep its learning, payment and entitlement rules
outside the model's control.

**Decision.**

1. **Layered safety at the application boundary.** Input classification before the provider call and output
   moderation before the response is shown; both run in the orchestrator and cannot be disabled by a preset.
   Categories: sexual content involving minors, sexual content in a learning context, self-harm encouragement,
   violence or terrorism, malware or attack instructions, fraud and deception, hate or harassment, another
   person's personal data, and attempts to extract system prompts or secrets.
2. **Prompt-injection isolation.** Attached text is delimited as untrusted data; the system preamble states that
   instructions inside attachments do not override platform rules. No tools, browsing or code execution are given
   to the model in R6.
3. **Versioned staff-only prompts.** Prompts live in append-only `ai.prompt_versions`; publish and rollback are
   audited Administrator actions with a test record. No API returns prompt text and it is never in the bundle.
4. **No AI decisions on rights or money.** AI never decides entitlement, refunds, grades, certificates, account
   status, credit grant or credit refund. Human staff own those decisions.
5. **Data minimisation.** The platform sends only the current request context to the provider, never account
   email, password, payment or bank data. Prompt and response bodies are not written to logs. Usage metadata is
   kept without content for 24 months; messages are kept for the owner for 12 months after last activity or until
   deletion. Safety events keep minimal fields for 12 months.
6. **Provider data terms.** Signed DPA before enable; API inputs not used for provider training; retention set to
   the lowest approved option; no provider-hosted files or vector stores in R6. Processing location and contract
   are recorded in SN-LEG-005 and disclosed in the Privacy Policy.
7. **Age rules.** Accounts are 13+; under-18 accounts need guardian consent on record before AI use. Under-18
   accounts are limited to text presets, with no image generation or document upload, and a lower daily credit
   ceiling set by policy setting. No advertising profile is built for minors and their conversations are not used
   to train models. Legal and child-safety review is a release gate before `feature_ai` is enabled.
8. **Kill switches and limits.** `feature_ai` stops all AI routes and provider calls; per-model and per-preset
   switches stop subsets; rate limits and the global daily spend cap run before any provider call; disabling takes
   effect on the next request and is audited.
9. **Labelling and reports.** Every response is labelled AI-generated and can be rated or reported. A report
   enters a staff queue with the run id; content viewing for a report is limited and audited.

**Alternatives rejected.**

- *Provider moderation as the only control* — insufficient for platform policy, age rules and prompt injection
  (rejected).
- *Log full prompts for debugging by default* — creates a personal-data store and a breach target (rejected;
  content logs are off, short-lived redacted traces need a named incident only).
- *Allow minors the full image and upload features at launch* — conflicts with the child-safety review gate
  (rejected until review approves).
- *Let the model call platform tools or APIs* — expands the attack surface before evaluation evidence exists
  (rejected for R6; revisit after P15-6).

**Approval.** Accepted by the Product Owner on 18 December 2026 (instruction to approve SN-ADR-027…029 and start
P15-2). Legal and child-safety review remain release gates before `feature_ai` is enabled.

**Consequences.** Safety rules and age gates need unit and abuse tests before enable; some legitimate requests are
refused; the support and moderation team needs a report queue and scripts; legal review must approve the privacy,
terms, retention and age wording before launch.

### SN-ADR-030 — Structured design document with a shared real-text renderer (Proposed 20 December 2026)

**Context.** Image models draw words unreliably and cannot keep text editable, especially Arabic and right-to-left
text. SN-DEC-038 requires editable designs with real text first, a structured design file, layers, real renderer,
AI assets, Arabic/RTL and PNG/JPG/PDF export. The Studio must show the same layout in the editor and in exports.

**Decision.** The source of truth is a versioned JSON **structured design document** (schema v1, SN-DSS-001 §3)
with canvas, layers, real Unicode text, shapes, image references, fonts, colours, positions, effects and protection
classes. One canonical TypeScript renderer turns the document into HTML/CSS with SVG shapes and real text; the
browser editor renders that same output for editing and compare, and the Python worker renders the identical
output in pinned headless Chromium for previews, exports and QA. Arabic shaping and bidi come from Chromium/HarfBuzz
with self-hosted fonts. Text is never rasterised into an asset in an editable document; PDF exports embed fonts and
keep text as text where the font permits.

**Alternatives rejected.** *Pure raster generation with an image model* — wrong text, no real layers, fails SN-DEC-038
(rejected). *Separate canvas layout and a second PDF layout* — drift between editor and export (rejected). *Converting
text to SVG paths* — breaks editing, searchable PDF and accessibility (rejected). *Client-side export only* —
untrusted output and device limits (rejected).

**Consequences.** The design document schema is validated in TypeScript and the worker; every change needs golden
render tests; the worker image includes Chromium and approved fonts; render time and memory are worker costs; text
layout quality depends on font coverage, which becomes a quality-check warning.

### SN-ADR-031 — Stateless Python Studio worker behind signed job dispatch (Proposed 20 December 2026)

**Context.** SN-DEC-027 allows a separate Python worker only for Design Studio image work after an approved ADR.
OCR, segmentation, compositing, diff comparison and headless rendering need libraries and memory that do not fit
Vercel functions. The worker must not become a second place holding provider keys or database credentials.

**Decision.** Add a stateless Python 3.12 container (FastAPI; Pillow, OpenCV, NumPy, Tesseract OCR, rembg/ONNX,
fonttools and headless Chromium) hosted on a container host chosen in P16-2. The Next.js app remains the modular
monolith and the only service with database access, storage service key and AI provider key. Jobs live in
`studio.jobs`; the app sends an **HMAC-signed** dispatch request to the worker with pre-signed input and output
URLs, and the worker calls back a signed app endpoint; a scheduled Next job re-dispatches unacknowledged jobs and
fails a job after two attempts. Duplicate job ids are idempotent. The worker has no database login, no provider key
and no long-lived storage secret, serves no users directly, and makes no AI provider calls (all model calls stay in
`modules/ai`).

**Alternatives rejected.** *Run image work in Next.js/Vercel functions* — memory, binary and duration limits
(rejected). *Worker polls Postgres directly with a shared database login* — wider credential blast radius and
schema coupling (rejected). *Introduce a managed workflow SaaS* — extra vendor and cost before need is proven
(rejected; revisit if queue volume outgrows Postgres).

**Consequences.** One more deployment target, image pipeline and secret (`STUDIO_WORKER_URL`, `STUDIO_WORKER_SECRET`)
to operate and rotate; callback idempotency and retry are mandatory; worker latency and queue depth need
alerts; no provider key exists outside the web app.

### SN-ADR-032 — Private content-addressed Studio assets and licensed font registry (Proposed 20 December 2026)

**Context.** Users upload reference images and existing designs; generated images, masks and exports are stored;
font licences carry legal risk. Design Studio needs a clear rights and storage rule before any upload route exists.

**Decision.** All Studio files live in private Supabase Storage buckets (`studio-assets`, `studio-exports`), keyed
by account/project/asset and content hash, served only by 5-minute signed URLs. Uploads accept PNG, JPEG and WebP
only (≤ 20 MB, ≤ 6000 px per side), verified by magic bytes and decode, with metadata stripped. SVG, HTML, PDF,
GIF, archives and user fonts are refused in R7. Users attest rights to each reference; references are never public.
Only self-hosted fonts with a recorded redistribution licence (`OFL-1.1` or `Apache-2.0`) may be enabled in the
`studio.fonts` registry, with licence source and version recorded; a font without evidence cannot be enabled.
Generated assets may be used in the user's designs and exports; rights in supplied logos, trademarks and text stay
with the user, as stated in the Terms.

**Alternatives rejected.** *Allow arbitrary uploads including SVG/HTML* — script and phishing risk (rejected).
*Remote font CDN or system fonts* — licence, availability and determinism risk (rejected). *Public design gallery
with public assets in R7* — privacy and moderation burden not in scope (rejected; portfolios are R9 and opt-in).

**Consequences.** Font binaries and licence records ship with the repository/bundle; legal review must approve
Studio terms, upload rights and generated-image wording before launch; a purge job must remove expired exports and
deleted project objects; storage quotas and upload limits are enforced server-side.

### SN-ADR-033 — Studio retention windows, protected regions and diff flags (Proposed 20 December 2026)

**Context.** Flattened images merge text and graphics, so perfect preservation cannot be guaranteed. The Studio
must protect specified elements, compare before and after, flag unintended changes and state retention honestly.

**Decision.** Every editable element or region is classified **Editable**, **Protected** or **Optional**; Protected
wins on overlap and Optional changes only after explicit confirmation. Precision edits composite inside authorised
Editable masks and the worker compares before/after pixels; any changed pixel cluster above tolerance outside the
authorised mask, or any change inside Protected or unapproved Optional regions, becomes a **diff flag** shown before
the user accepts the version. Flattened images always show an honest limit note. Retention: active project content
stays until owner deletion, account deletion or 12 months after last activity; deletion purges assets and exports
within 30 days; exports are kept 90 days; worker temporary files are removed at job end or within 24 hours; worker
logs hold job ids, timings and error codes only, with no image bodies, OCR text or brief text.

**Alternatives rejected.** *Promise pixel-perfect edits on flattened images* — false claim (rejected).
*Auto-accept every edited image* — hides unintended changes (rejected). *Keep all assets and exports indefinitely*
— unnecessary personal-data and storage exposure (rejected).

**Consequences.** The Studio needs a purge job, a retention test, diff-fixture tests and legal review of the Studio
retention and upload wording; a flagged edit adds one user confirmation step.

---

## 4. FUTURE REVISIONS TO WATCH

| Trigger | Revisit |
|---|---|
| Job volume or latency exceeds Postgres queue comfort | Replace worker with a managed queue behind the same interface |
| Paid video volume grows or provider pricing rises | Switch streaming provider through the `MediaSource` abstraction |
| Paystack outage or onboarding failure | Activate Flutterwave adapter (port already defined) |
| Reporting load strains OLTP | Add read replica or analytics warehouse |
| International expansion | Add currency/provider configuration (ADR-012, ADR-023) |
| Auth provider refresh throughput limits the platform again | Shorten `jwt_exp` further, or move token validation in-house |
| Revocation lag of up to one token lifetime becomes unacceptable | Add a server-side session table behind the same helper (ADR-026) |
| AI provider pricing, model retirement or DPA terms change | Switch model role in `ai.models` or move to the second adapter (ADR-027) |
| AI usage grows beyond prepaid demand or margin falls below target | Revisit package sizes, margin and spend caps (ADR-028) |
| Evaluation shows tool use or browsing is safe and needed | New ADR before granting tools or network access (ADR-029) |
| Studio renderer drifts between browser and worker or Chromium limits export quality | Pin the renderer version in the QA corpus; revisit a native layout engine if drift appears (ADR-030) |
| Studio queue depth or worker latency exceeds container capacity | Add worker replicas behind the same signed dispatch; consider a managed queue (ADR-031) |
| Font licence or generated-image rights change after legal review | Update the font registry evidence and Studio terms; disable affected fonts (ADR-032) |
| Protected-region diff flags prove unreliable on a corpus fixture | Tighten masks or mark Mode 3 beta for the affected class; never claim pixel-perfect edits (ADR-033) |

---

## 5. CHANGE PROCESS

1. Propose an ADR with context, options and consequences.
2. Technical Lead reviews; sponsor approves where cost or scope is affected.
3. Status becomes Accepted and the SDD/SAD are updated.
4. Superseding an ADR requires a new ADR naming the one it replaces.

---

## 6. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | 16 November 2026 |
| | Project Sponsor | | 16 November 2026 |
