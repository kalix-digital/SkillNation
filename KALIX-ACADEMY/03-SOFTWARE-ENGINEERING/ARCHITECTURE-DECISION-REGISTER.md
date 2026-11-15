# Architecture Decision Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ADR-REG-001 |
| Title | Architecture Decision Register |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SAD-001, SN-DDD-001, SN-DBD-001, SN-DEC-REG-001 |

---

## 1. HOW TO USE THIS REGISTER

Every significant technical decision is recorded here as an ADR with: context, decision, alternatives rejected,
consequences and status.

| Status | Meaning |
|---|---|
| Proposed | Recommended, awaiting sponsor or technical approval |
| Accepted | Approved and binding |
| Superseded | Replaced by a later ADR (reference recorded) |
| Rejected | Considered and declined |
| Deferred | Postponed pending evidence |

An ADR is never edited to change its decision; a new ADR supersedes it.

---

## 2. DECISION SUMMARY

| ID | Decision | Status | Release |
|---|---|---|---|
| SN-ADR-001 | Modular monolith | Proposed | R1 |
| SN-ADR-002 | PostgreSQL as system of record | Proposed | R1 |
| SN-ADR-003 | One account, multiple capabilities | Proposed | R1 |
| SN-ADR-004 | RBAC plus Row Level Security | Proposed | R1 |
| SN-ADR-005 | Dual course ownership (platform and instructor) | Proposed | R1 |
| SN-ADR-006 | Separate enrolment and entitlement | Proposed | R1 |
| SN-ADR-007 | Append-only financial ledger | Proposed | R3 |
| SN-ADR-008 | Server-side payment verification with signed webhooks | Proposed | R3 |
| SN-ADR-009 | Dedicated video streaming provider | Pending | R1 |
| SN-ADR-010 | Asynchronous job processing | Pending | R1 |
| SN-ADR-011 | Vercel deployment | Proposed | R1 |
| SN-ADR-012 | Nigeria-first, expansion-ready internationalisation | Proposed | R1 |
| SN-ADR-013 | Supabase for auth, database and storage | Proposed | R1 |
| SN-ADR-014 | Server-rendered Next.js App Router | Proposed | R1 |
| SN-ADR-015 | Module-per-context code organisation | Proposed | R1 |
| SN-ADR-016 | Integer minor-unit money | Proposed | R1 |
| SN-ADR-017 | Signed short-lived media URLs | Proposed | R1 |
| SN-ADR-018 | Policy values in database settings, not code | Proposed | R1 |
| SN-ADR-019 | Outbox pattern for reliable side effects | Proposed | R1 |
| SN-ADR-020 | Cursor pagination on list endpoints | Proposed | R1 |
| SN-ADR-021 | Soft delete with archive for published content | Proposed | R1 |
| SN-ADR-022 | Audit log as append-only table | Proposed | R1 |
| SN-ADR-023 | Single currency at launch with currency column everywhere | Proposed | R1 |
| SN-ADR-024 | Feature flags for payments, referrals, ads, certificates | Proposed | R1 |

---

## 3. ARCHITECTURE DECISIONS

### SN-ADR-001 — Modular monolith

- **Context:** A small team must deliver a broad platform with strict module boundaries and financial integrity.
- **Decision:** Build one deployable Next.js application with internal modules mapped to bounded contexts,
  communicating through application services.
- **Alternatives rejected:** microservices (operational cost, distributed transactions); single-layer monolith
  (boundary erosion); third-party LMS (cannot implement commissions, referrals, NGN ledger).
- **Consequences:** simpler deployment and transactions; boundaries must be enforced by review and lint rules;
  extraction to services remains possible behind existing interfaces.

### SN-ADR-002 — PostgreSQL as system of record

- **Context:** Relational data with transactional financial requirements, reporting and row-level security.
- **Decision:** PostgreSQL (Supabase managed) holds all operational state except media binaries.
- **Alternatives rejected:** document database (weak multi-row transactions, poor constraint enforcement);
  adding a second datastore at launch (unnecessary complexity).
- **Consequences:** strong constraints and RLS; schema migrations must be disciplined; analytics may later need a
  replica or warehouse.

### SN-ADR-003 — One account, multiple capabilities

- **Context:** Discovery requires one identity that can learn and teach.
- **Decision:** `accounts` hold identity; `role_assignments` hold staff roles; `instructor_profiles` hold teaching
  status; permissions derive from the combination.
- **Alternatives rejected:** separate student and instructor accounts (fragmented identity, duplicate purchases);
  boolean flags on the user row (cannot express staff permissions).
- **Consequences:** permissions must always be evaluated from several sources; the UI must present capability
  clearly (for example "Become an instructor" for learners).

### SN-ADR-004 — RBAC plus Row Level Security

- **Context:** Authorisation must hold even if an application-layer check is forgotten.
- **Decision:** Application policy checks are mandatory; RLS on every user-data table is the second line of
  defence.
- **Alternatives rejected:** application-only checks (single point of failure); RLS-only (poor developer
  ergonomics for complex rules, hard to test business intent).
- **Consequences:** every table needs policies and policy tests; service-role access must be tightly scoped.

### SN-ADR-005 — Dual course ownership

- **Context:** Kalix publishes its own courses and also hosts instructor courses with different economics.
- **Decision:** `owner_type ∈ {platform, instructor}` with an optional owner account; commission logic branches on
  ownership; platform courses record 100% platform share.
- **Alternatives rejected:** separate tables per owner type (duplicated curriculum logic); treating Kalix as an
  instructor (distorts reporting and payouts).
- **Consequences:** every revenue report must filter by ownership; the ledger must know owner type per sale.

### SN-ADR-006 — Separate enrolment and entitlement

- **Context:** Learners participate in courses (enrolment) but access is a distinct right that can be granted,
  revoked or time-limited (entitlement). Referral previews require participation without full access.
- **Decision:** Two aggregates and two tables. Access checks consult entitlements only.
- **Alternatives rejected:** single enrolment row with flags (ambiguous semantics, hard to audit); access derived
  from orders (breaks free and referral access).
- **Consequences:** more records to create; clearer audit trail; refunds revoke entitlement without deleting
  enrolment or progress.

### SN-ADR-007 — Append-only financial ledger

- **Context:** Instructor balances must be provably correct and disputable.
- **Decision:** Immutable `ledger.entries` with derived balances; every movement is a new entry; corrections are
  reversing entries.
- **Alternatives rejected:** mutable balance column (unauditable, prone to drift); relying on provider reports
  (no commission logic, no settlement states).
- **Consequences:** need reconciliation jobs and reporting queries; storage grows monotonically (acceptable).

### SN-ADR-008 — Server-side payment verification with signed webhooks

- **Context:** Client-side confirmation is trivially spoofable; webhooks alone can be replayed or missed.
- **Decision:** Webhook signature verification plus an authoritative provider lookup before fulfilment;
  idempotency keyed on provider reference; fulfil in one transaction.
- **Alternatives rejected:** redirect-only confirmation (spoofable); webhook-only (delivery gaps); polling only
  (slow, wasteful).
- **Consequences:** provider outage handling needed; reconciliation required; duplicate events must be harmless.

### SN-ADR-009 — Dedicated video streaming provider (Pending)

- **Context:** Commercial course video must not be downloadable via a plain file URL; bandwidth is a major cost.
- **Options under evaluation:** managed streaming platform (signed URLs, adaptive bitrate); object storage plus
  on-the-fly transcoding; self-hosted HLS packaging.
- **Decision:** Pending evaluation; criteria are signed playback URLs, adaptive bitrate, Nigerian CDN presence,
  per-minute pricing, watermarking option and API quality.
- **Consequences until decided:** R1 content load is blocked; the `MediaSigner` port allows a swap without
  touching domain code.

### SN-ADR-010 — Asynchronous job processing (Pending)

- **Context:** Email, settlement promotion, reconciliation, certificate generation and referral scans cannot run
  inside user requests.
- **Options under evaluation:** platform cron plus a queue table; managed queue service; external worker.
- **Decision:** Pending; must support idempotent handlers, retries, dead-letter inspection and scheduling.
- **Consequences until decided:** notification reliability in R1 depends on a safe default (queue table plus
  cron worker).

### SN-ADR-011 — Vercel deployment

- **Context:** Small team, preview deployments per branch, Next.js native.
- **Decision:** Deploy the application to Vercel; database and storage remain with Supabase.
- **Alternatives rejected:** self-managed VPS (operational burden); container platform (more setup for no
  benefit at this scale).
- **Consequences:** background work must fit platform limits or move to a scheduler; vendor pricing reviewed
  annually.

### SN-ADR-012 — Nigeria-first, expansion-ready internationalisation

- **Context:** Launch is Nigeria-only but expansion is expected.
- **Decision:** Store currency per monetary value, externalise strings, format dates and money by locale, keep
  provider integrations behind ports.
- **Alternatives rejected:** hard-coded NGN and English throughout (cheap now, expensive to unwind).
- **Consequences:** slight extra effort in every money and copy path; no rework when expanding.

### SN-ADR-013 — Supabase for authentication, database and storage

- **Context:** Managed identity, Postgres and object storage with RLS integration.
- **Decision:** Use Supabase Auth, Postgres and Storage; keep provider-specific code inside adapters.
- **Alternatives rejected:** custom auth (security burden); Firebase (document model, weaker relational integrity).
- **Consequences:** provider coupling in identity and storage adapters; pricing and limits monitored.

### SN-ADR-014 — Server-rendered Next.js App Router

- **Context:** Performance on mobile networks, SEO for course pages, and API routes in one runtime.
- **Decision:** Server components for public and learner read paths; client components only for interactivity.
- **Alternatives rejected:** SPA-only (slow first paint, SEO loss); separate API server (extra deployment unit).
- **Consequences:** careful boundary design; no secrets in client bundles; caching strategy required.

### SN-ADR-015 — Module-per-context code organisation

- **Context:** Boundaries must survive team growth.
- **Decision:** Each bounded context is a folder with domain, application, ports and adapters, exposing only an
  `index.ts` surface; lint rules block deep cross-module imports.
- **Alternatives rejected:** layer-first structure (encourages cross-domain queries); flat service directory.
- **Consequences:** more files per feature; long-term maintainability.

### SN-ADR-016 — Integer minor-unit money

- **Context:** Floating-point money errors are unacceptable in a commission and payout system.
- **Decision:** All amounts are integers in minor units with an explicit currency code; a single money utility
  performs arithmetic and rejects currency mixing.
- **Alternatives rejected:** floats/decimals in JS (precision and equality issues); storing formatted strings.
- **Consequences:** formatting at the edge; commission rounding rule must be explicit and tested.

### SN-ADR-017 — Signed short-lived media URLs

- **Context:** Paid video and resources must not be permanently linkable.
- **Decision:** All gated media is served through signed URLs with TTLs (video ≤ 4 h, downloads ≤ 15 min), issued
  only after an entitlement check.
- **Alternatives rejected:** public buckets with obscure paths (discoverable); proxying all video through the app
  (bandwidth and cost).
- **Consequences:** video URLs must be refreshed for long sessions; player must handle expiry.

### SN-ADR-018 — Policy values in database settings

- **Context:** Commission, thresholds, price bounds, refund windows and settlement days will change.
- **Decision:** Store them in `admin.settings` with typed accessors, audit on change and safe defaults.
- **Alternatives rejected:** hard-coded constants (requires deploy per change); environment variables only
  (cannot be changed by administrators).
- **Consequences:** settings must be validated on write; cached briefly with invalidation on update.

### SN-ADR-019 — Outbox pattern for reliable side effects

- **Context:** Emails and notifications must not be lost if the process dies after a transaction commits.
- **Decision:** Write side-effect intents to an outbox in the same transaction; a worker dispatches them.
- **Alternatives rejected:** inline sends (transaction coupling, loss on crash); fire-and-forget promises.
- **Consequences:** outbox table and worker; idempotent handlers; delivery monitoring.

### SN-ADR-020 — Cursor pagination

- **Context:** Offset pagination degrades and duplicates rows under concurrent writes.
- **Decision:** Cursor-based pagination on all list endpoints, with opaque cursors.
- **Alternatives rejected:** offset/limit for large lists; full-result responses.
- **Consequences:** UI must support "load more"; sorting must be stable and indexed.

### SN-ADR-021 — Soft delete with archive for published content

- **Context:** Learners hold entitlements to purchased content; deletion would break contracts.
- **Decision:** User-facing entities soft-delete; published courses archive rather than delete; financial records
  never delete.
- **Alternatives rejected:** hard deletes with cascade (destroys learner access and audit).
- **Consequences:** queries must filter deleted rows; storage grows; archival policy needed.

### SN-ADR-022 — Audit log as append-only table

- **Context:** Privileged actions must be attributable and tamper-evident.
- **Decision:** `admin.audit_log` records actor, action, target, before/after and correlation ID; no update or
  delete grants.
- **Alternatives rejected:** application logs only (not queryable by target, mutable rotation).
- **Consequences:** PII in audit payloads must be minimised; retention policy required (≥ 7 years).

### SN-ADR-023 — Single currency at launch

- **Context:** Multi-currency adds pricing, tax and provider complexity with no launch benefit.
- **Decision:** NGN only for pricing and payouts; every monetary row still carries a currency code.
- **Alternatives rejected:** launching with USD alongside NGN (pricing confusion, provider complexity).
- **Consequences:** international expansion requires configuration and provider work, not schema change.

### SN-ADR-024 — Feature flags for risky capabilities

- **Context:** Payments, referrals, advertising and certificates carry financial or reputational risk.
- **Decision:** Each is gated by a database feature flag, off by default, enabled per environment after its
  quality gate passes.
- **Alternatives rejected:** enabling by deployment only (cannot be disabled quickly at runtime).
- **Consequences:** code paths must be tested both on and off; flag state is audited.

---

## 4. DECISIONS AWAITING EVIDENCE

| Decision | Blocker | Owner | Target |
|---|---|---|---|
| SN-ADR-009 streaming provider | Provider evaluation and pricing | Technical Lead | Before R1 content load |
| SN-ADR-010 job mechanism | Platform limits review | Technical Lead | Before R1 email delivery |
| Payment provider (Paystack vs Flutterwave) | Group D1 evaluation | Finance + Technical Lead | During R2 |
| Analytics provider selection | Privacy review and cost | Product Owner | Before R1 launch |

---

## 5. CHANGE PROCESS

1. Propose an ADR with context, options and consequences.
2. Technical Lead reviews; sponsor approves where cost or scope is affected.
3. Status moves to Accepted and the decision is referenced in the SDD/SAD.
4. Superseding an ADR requires a new ADR that names the one it replaces.

---

## 6. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Project Sponsor | | |
