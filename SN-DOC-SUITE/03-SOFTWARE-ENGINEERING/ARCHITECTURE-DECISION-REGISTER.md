# Architecture Decision Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ADR-REG-001 |
| Title | Architecture Decision Register |
| Version | 2.0 |
| Status | Approved — 16 November 2026 |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 16 November 2026 |
| Related | SN-SAD-001, SN-DDD-001, SN-DBD-001, SN-DEC-REG-001 |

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

---

## 4. FUTURE REVISIONS TO WATCH

| Trigger | Revisit |
|---|---|
| Job volume or latency exceeds Postgres queue comfort | Replace worker with a managed queue behind the same interface |
| Paid video volume grows or provider pricing rises | Switch streaming provider through the `MediaSource` abstraction |
| Paystack outage or onboarding failure | Activate Flutterwave adapter (port already defined) |
| Reporting load strains OLTP | Add read replica or analytics warehouse |
| International expansion | Add currency/provider configuration (ADR-012, ADR-023) |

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
