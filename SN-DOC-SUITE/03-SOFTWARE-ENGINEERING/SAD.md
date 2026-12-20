# Software Architecture Document (SAD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SAD-001 |
| Title | Software Architecture Document |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-SRS-001, SN-SDD-001, SN-DDD-001, SN-ADR-REG-001, SN-ENV-001, SN-SIP-001 |

---

## 1. ARCHITECTURAL DRIVERS

| Driver | Source | Architectural consequence |
|---|---|---|
| Small team, long product life | Charter CON-02 | Modular monolith, one deployable, strict internal boundaries |
| Money must be provably correct | BRD BR-OBJ-05 | Append-only ledger, idempotent fulfilment, reconciliation |
| One identity, many capabilities | SN-BR-001 | Separate identity, roles, instructor status |
| Paid content must not leak | SN-BR-014 | Signed media URLs, server-side entitlement checks |
| Nigeria-first performance | SN-NFR-001 | Server rendering, caching, adaptive streaming |
| Regulatory obligations | Compliance register | Auditable records, data minimisation, deletion/export |
| Extension without rebuild | BR-OBJ-07 | Bounded contexts, service layer, database-per-domain schemas |

---

## 2. ARCHITECTURAL STYLE

**Modular monolith** (SN-ADR-001): a single Next.js application with server-side modules, one PostgreSQL
database with domain schemas, and external managed services for authentication, storage, payments, video and
email.

Rejected alternatives:

| Option | Why rejected |
|---|---|
| Microservices at launch | Operational overhead with no scaling need; distributed transactions harm financial correctness |
| Monolith with shared tables | Boundary erosion; financial and access bugs become likely |
| Serverless-only functions per endpoint | Cold starts and duplicated data access logic; harder transaction handling |
| Third-party LMS purchase | Cannot support referral mechanics, NGN commission ledger or custom marketplace rules |

### 2.1 Layer model

```
┌──────────────────────────────────────────────────────────────┐
│ Presentation: routes, server components, client components   │
├──────────────────────────────────────────────────────────────┤
│ Application services: use cases, transactions, authorisation │
├──────────────────────────────────────────────────────────────┤
│ Domain: entities, rules, invariants, domain events           │
├──────────────────────────────────────────────────────────────┤
│ Infrastructure: repositories, provider adapters, jobs        │
└──────────────────────────────────────────────────────────────┘
```

Dependency rule: presentation → application → domain; infrastructure implements ports defined by domain. Domain
never imports infrastructure.

---

## 3. SYSTEM CONTEXT DIAGRAM

```mermaid
flowchart LR
  U[Visitor / Learner / Instructor / Staff] -->|HTTPS| APP[SkillNation Next.js App]
  APP -->|SQL| DB[(PostgreSQL)]
  APP -->|verify token| AUTH[Supabase Auth]
  APP -->|read/write| OBJ[(Object Storage)]
  APP -->|create payment| PAY[Payment Provider]
  PAY -->|signed webhook| APP
  APP -->|signed playback URL| VID[Streaming Provider]
  U -->|stream| VID
  APP -->|send email| MAIL[Email Provider]
  APP -->|events| MON[Monitoring / Analytics]
```

---

## 4. CONTAINER VIEW

| Container | Responsibility | Technology | Scaling |
|---|---|---|---|
| Web application | Rendering, API routes, application services | Next.js (App Router), TypeScript | Horizontal via platform |
| Database | System of record | PostgreSQL (Supabase) | Vertical + indexing + read replicas later |
| Auth service | Identity, sessions, password handling | Supabase Auth | Managed |
| Object storage | Images, resources, certificates | Supabase Storage | Managed |
| Payment provider | Collection and settlement | Paystack or Flutterwave | Managed |
| Video delivery | Free/preview via YouTube (unlisted embed); paid via protected provider with signed tokens (ADR-009) | Managed |
| Email provider | Transactional delivery | Managed SMTP/API | Managed |
| Job runner | Outbox table + scheduled worker invocation (ADR-010) | Postgres + platform cron | Managed |
| Observability | Errors, logs, metrics | Error tracking + uptime monitoring | Managed |
| AI provider | Text, streaming, vision and image generation for SkillNation AI (ADR-027) | OpenAI API primary; Gemini adapter alternative | Managed, server-to-server only |
| Studio worker (R7, proposed) | Deterministic image processing, OCR, masks, compositing, diff comparison and headless Chromium rendering/export for Design Studio (ADR-031) | Python 3.12 container: OpenCV, Pillow, Tesseract, rembg, Chromium | One job per slot; stateless replicas; no DB or provider key |

---

## 5. COMPONENT VIEW (MODULE DECOMPOSITION)

| Module | Responsibility | Owns data |
|---|---|---|
| `identity` | Registration, verification, sessions, profile, roles | users, profiles, roles, sessions |
| `catalogue` | Courses, chapters, lessons, categories, search projections | courses, chapters, lessons, categories |
| `enrolment` | Enrolments, entitlements, progress, completion | enrolments, entitlements, progress |
| `instructor` | Applications, approval, profiles, analytics scope | instructor_applications, instructor_profiles |
| `payments` | Orders, provider integration, verification, refunds | orders, payments, provider_events |
| `ledger` | Append-only entries, balances, settlement, payouts | ledger_entries, withdrawals |
| `referral` | Codes, clicks, attribution, qualification, unlocks | referral_codes, referral_clicks, referral_attributions |
| `assessment` | Quizzes, questions, attempts | quizzes, questions, attempts |
| `certificates` | Issue, render, verify | certificates |
| `reviews` | Ratings and moderation | reviews |
| `notifications` | Templates, dispatch, in-app records | notifications, email_deliveries |
| `advertising` | Placements and configuration | ad_placements |
| `admin` | Console services, moderation queues, settings, audit | settings, audit_log |
| `analytics` | Reporting queries and exports | read models |
| `ai` (R6) | Shared AI orchestrator: presets, prompts, conversations, safety, usage metering, cost and prepaid credit ledger | `ai.*` (SN-DBD-001 §13) |
| `studio` (R7, planned) | Design Studio projects, immutable design-document versions, private assets, jobs, protected regions, exports, templates, fonts and pricing; orchestration of Studio AI calls through `ai` and deterministic work through the Studio worker | `studio.*` (SN-DBD-001 §14) |

**Approved expansion (SN-CR-011, 18 December 2026).** Releases 5–10 add the planned modules SN-MOD-021…030:
Academies (extends `catalogue`), Free Tools, AI Platform, AI Credits, AI Design Studio, Knowledge Library,
Community, Opportunities and Engagement (challenges, badges, portfolios, rewards). The architecture stays a modular
monolith: the new modules keep the same schema-per-context and service-interface rules. One AI platform serves all
assistant presets, AI credits use a separate non-cash credit ledger, and a separately deployed image worker for the
Design Studio is added only after an approved ADR in P16-1. Detailed architecture, data and API changes are written
in P14-1…P18-1. P16-1 drafts that Design Studio design in SN-DSS-001 and SN-ADR-030…033: a structured design
document with a shared real-text HTML/SVG renderer in the browser editor and headless Chromium (ADR-030), and a
separate stateless Python image/render worker behind HMAC-signed job dispatch with no database login or provider key
(ADR-031).

Each module exposes an **application service interface**; other modules call that interface and never query its
tables directly. Shared read models may be projected explicitly (for example catalogue cards for search).

---

## 6. RUNTIME VIEW — CRITICAL FLOWS

### 6.1 Lesson access

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as App
  participant D as DB
  participant V as Streaming
  B->>A: GET /learn/{course}/lesson/{id}
  A->>D: load lesson, course state, entitlement
  D-->>A: entitlement? (or preview allowed)
  alt entitled
    A->>V: request signed playback URL (short TTL)
    V-->>A: signed URL
    A-->>B: render lesson + signed URL
  else not entitled
    A-->>B: 403 / paywall screen
  end
```

### 6.2 Payment fulfilment

```mermaid
sequenceDiagram
  participant L as Learner
  participant A as App
  participant P as Provider
  participant D as DB
  participant J as Job runner
  L->>A: POST /api/orders
  A->>D: create order (pending)
  A->>P: initialise transaction
  P-->>L: checkout
  P->>A: webhook (signed)
  A->>A: verify signature + timestamp
  A->>P: GET transaction by reference
  P-->>A: verified status
  A->>D: tx: mark paid, fulfil order, create entitlement, append ledger entries
  A->>J: enqueue receipt email + instructor notice
  A-->>P: 200 OK (idempotent)
```

### 6.3 Referral qualification

```mermaid
sequenceDiagram
  participant V as Visitor
  participant A as App
  participant D as DB
  V->>A: register with ?ref=CODE
  A->>D: create user, write attribution (pending)
  A->>V: verification email
  V->>A: verify email
  A->>D: mark verified; evaluate qualification rules
  alt qualified
    A->>D: increment qualified count; create unlock entitlement if threshold met
  end
```

### 6.4 AI assistant request (R6)

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as App (ai module)
  participant D as DB (ai.*)
  participant P as AI Provider
  B->>A: POST /api/v1/ai/conversations/{id}/messages
  A->>D: check flag, account, age, limits, input safety
  A->>D: reserve credits (hold) and call provider via AiProvider
  A->>P: server-side request (system prompt + history + user text)
  P-->>A: stream tokens
  A-->>B: server-sent events (delta)
  A->>D: output safety, capture actual credits, rest of hold released, save message and run
  A-->>B: done event with credits charged and new balance
```

Failures at any check stop before the provider call. A provider error, timeout or safety refusal releases the hold in
full and records a failed or refused run.

### 6.5 Design Studio job (R7, proposed)

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as App (studio + ai modules)
  participant D as DB (studio.* and ai.*)
  participant W as Studio worker
  participant S as Private storage
  B->>A: POST /api/v1/studio/projects/{id}/edit
  A->>D: check flag, 18+, ownership, limits; validate document/regions; hold credits
  A->>D: insert studio.jobs queued
  A->>W: HMAC-signed dispatch with job payload and pre-signed input/output URLs
  W->>S: read input asset (signed URL)
  W->>W: OCR, mask, composite, render/diff (no provider call)
  W->>S: upload output asset (signed URL)
  W->>A: signed callback (job id, status, output asset, diff flags)
  A->>D: save version, capture or release credits, update job
  A-->>B: job status, version, diff flags and quality report
```

The worker has no database login and no AI provider key. All model calls in create, analyse, edit, reference and
consult modes run in the app through `modules/ai` before or alongside the worker step.

---

## 7. DEPLOYMENT VIEW

| Environment | Purpose | Data | Access |
|---|---|---|---|
| Local | Development | Seeded local database, provider sandboxes | Developer |
| Preview | Per-branch review | Preview database, sandbox providers | Team |
| Staging | Release rehearsal | Anonymised subset, sandbox providers | Team + QA |
| Production | Live | Live data, live providers | Restricted |

Deployment topology: static and server assets on the hosting platform; database in a managed region close to
users; media through provider CDN. Details in
[ENVIRONMENT-STRATEGY](../07-DEVOPS-AND-DEPLOYMENT/ENVIRONMENT-STRATEGY.md).

---

## 8. CROSS-CUTTING CONCERNS

| Concern | Approach |
|---|---|
| Authorisation | Central policy functions per use case; RLS as second line of defence |
| Validation | Schema validation at the application boundary for every input |
| Transactions | One transaction per use case; financial use cases run in a single serialisable transaction |
| Idempotency | Unique provider reference and request idempotency keys on financial mutations |
| Errors | Typed error results; no internal detail to clients; correlation ID logged |
| Logging | Structured JSON logs with correlation ID, module, actor ID (hashed where personal) |
| Configuration | Environment variables; policy values in `settings` table where changeable without deploy |
| Feature flags | `settings` driven flags for referral, payments, ads, certificates |
| Caching | Static content revalidated; catalogue queries cached briefly; no cache of authorisation decisions |
| Jobs | Queue with retries and dead-letter handling for email, media processing, settlement, reconciliation |
| Media | Signed short-lived URLs; no permanent public paths for paid media |
| Money | Integer minor units; single currency service; formatting only at presentation |
| AI provider calls | Server-side only through the `AiProvider` port; keys server-only; timeout and one retry; no prompt/response body in logs |
| AI credits | Separate append-only ledger in `ai`; reserve before provider call, capture after; no cash-out path |

---

## 9. NON-FUNCTIONAL ARCHITECTURE RESPONSES

| NFR | Architectural mechanism |
|---|---|
| SN-NFR-001/002 | Server rendering, image optimisation, streaming adaptive bitrate, minimal client JS |
| SN-NFR-003 | Managed platform, health checks, uptime monitoring, graceful degradation |
| SN-NFR-004 | Stateless app instances; database connection pooling; indexed hot queries |
| SN-NFR-005/006 | Managed backups, PITR, tested restore procedure |
| SN-NFR-010 | Policy checks + RLS + tests |
| SN-NFR-013 | Stateless app, read replicas and caching available when needed |
| SN-NFR-019 | Idempotency keys and unique constraints |

---

## 10. ARCHITECTURAL CONSTRAINTS AND PROHIBITIONS

1. No direct cross-module table access; services only.
2. No privileged database key in any client bundle.
3. No floating-point arithmetic in financial paths.
4. No mutable balance as source of truth.
5. No permanent public URL for paid media.
6. No client-trusted price, commission or entitlement.
7. No deletion of financial, audit or certificate records.
8. No synchronous call to a payment provider inside a user-facing request without timeout and error handling.
9. No AI provider key, raw provider URL or system prompt in any client bundle or public response.
10. No provider call before flag, age, safety, rate-limit and credit-hold checks pass.
11. No AI decision on entitlement, refunds, grades, certificates, account status or credits.

---

## 11. EVOLUTION PATH

| Trigger | Evolution |
|---|---|
| Video egress dominates cost | Move to a provider with better regional pricing; consider HLS packaging in-house |
| Reporting load affects OLTP | Introduce a read replica or analytics warehouse |
| Notification volume grows | Extract notification module to a worker service |
| Teams split by domain | Promote bounded contexts to services behind the existing interfaces |
| International payments | Add provider adapters behind a payment port; currency service already supports multiple codes |
| Mobile apps | Expose stable public API contract from application services |
| AI provider pricing, model retirement or data terms change | Change model role in `ai.models` or switch to the second `AiProvider` adapter behind the port (ADR-027) |
| AI usage includes tools or browsing after evaluation | New ADR before granting the model any tool or network access (ADR-029) |

Each evolution step is recorded as an ADR before it is implemented.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |
