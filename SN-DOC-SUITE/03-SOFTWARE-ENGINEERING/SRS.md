# Software Requirements Specification (SRS) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SRS-001 |
| Title | Software Requirements Specification |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-PRD-001, SN-SAD-001, SN-DBD-001, SN-API-001, SN-RTM-001, SN-SIP-001 |

---

## 1. SCOPE

This SRS specifies the behaviour of the SkillNation platform: a web application serving a public catalogue, a
learner area, an instructor area and an administrative console, backed by PostgreSQL, authentication, object
storage, a payment provider and a video streaming provider.

It refines the [PRD](../02-PRODUCT-AND-BUSINESS/PRD.md) into implementation-level requirements. Functional
requirements keep their PRD identifiers (SN-FR-nnn) to preserve traceability; this document adds system-level
requirements, states, data rules and verification methods.

**Approved expansion (SN-CR-011, 18 December 2026):** Releases 5–10 add new modules (SN-MOD-021…030: academies,
Free Tools, AI platform, AI credits, AI Design Studio, Knowledge Library, Community, Opportunities, Challenges/
portfolios and funded rewards). Their system requirements, states, data rules and verification cases are written in
the phase-opening specs (P14-1…P18-1) before each module is built; this SRS keeps the R1–R4 requirements that
existing tests trace to. Scope summary: [SN-SIP-001](../09-IMPLEMENTATION-ROADMAP/SN-SIP-001-STUDIO-VISION-INTEGRATION-PLAN.md).

**Verification methods:** I = Inspection, A = Analysis, D = Demonstration, T = Test.

---

## 2. SYSTEM CONTEXT

| Actor | Interaction |
|---|---|
| Visitor | Reads public pages, browses catalogue, registers |
| Learner | Authenticates, enrols, consumes lessons, tracks progress, purchases, manages referrals |
| Instructor | Applies, authors courses, manages students, views earnings, requests withdrawals |
| Moderator / Course Manager | Reviews courses and instructor applications |
| Administrator | Operates users, catalogue, money and configuration |
| Finance | Owns commission rules, payout approvals and reconciliation |
| Payment provider | Receives payment requests, sends signed webhooks, provides verification API |
| Streaming provider | Issues signed playback URLs, serves adaptive video |
| Email provider | Delivers transactional mail |
| Object storage | Holds images, downloadable resources, certificate documents |

### 2.1 External interface summary

| Interface | Direction | Protocol | Notes |
|---|---|---|---|
| Web UI | Browser ↔ App | HTTPS | Server-rendered pages plus client components |
| Payment webhook | Provider → App | HTTPS POST | Signature verified; idempotent processing |
| Provider verification API | App → Provider | HTTPS | Server-to-server only |
| Playback URLs | App → Streaming provider | HTTPS | Signed, short-lived |
| Email API | App → Email provider | HTTPS | Template + variables |
| Storage | App ↔ Object storage | HTTPS | Server-mediated signed access |

---

## 3. FUNCTIONAL REQUIREMENTS (SYSTEM VIEW)

Requirements are grouped by module. Each row states the behaviour the software must implement; the PRD holds
the product-level statement and rationale.

### 3.1 Authentication and identity (SN-MOD-002)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-010 | The system shall create an account with name, email and password and store a normalised, unique email address | R1 | T |
| SN-FR-011 | The system shall issue a verification token valid for 24 hours and require verification before any protected action | R1 | T |
| SN-FR-012 | The system shall establish a session on successful login and revoke it on logout | R1 | T |
| SN-FR-013 | The system shall allow password reset with a single-use token valid for 60 minutes | R1 | T |
| SN-FR-014 | The system shall require ≥ 8 characters with letter and number, and rate-limit failed logins per account and per IP | R1 | T |
| SN-FR-015 | The system shall model identity separately from capability: `users` (identity), `user_roles` (staff roles), `instructor_profiles` (instructor status) | R1 | I |
| SN-FR-016 | The system shall allow the user to update display name, avatar, bio and password | R1 | D |
| SN-FR-017 | The system shall support account statuses active, suspended, deactivated and refuse authentication for suspended/deactivated accounts | R1 | T |

### 3.2 Public website (SN-MOD-001)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-001 | The system shall render a home page with featured published courses and category entry points | R1 | D |
| SN-FR-002 | The system shall provide catalogue listing with text search, category filter, price filter and sort by newest, popular, price | R1 | T |
| SN-FR-003 | The system shall render a course detail page with curriculum outline but no lesson body content for unentitled users | R1 | T |
| SN-FR-004 | The system shall serve static content pages from managed content records | R1 | D |
| SN-FR-005 | The system shall restrict indexing metadata to published courses and exclude preview-restricted lesson content | R1 | I |
| SN-FR-006 | The system shall provide a public certificate verification page resolving a reference to certificate facts | R4 | T |
| SN-FR-007 | The system shall render advertisement slots only where the placement is flagged eligible | R4 | T |

### 3.3 Learning management (SN-MOD-004)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-030 | The system shall store ordered chapters per course and ordered lessons per chapter with explicit position values | R1 | I |
| SN-FR-031 | The system shall support lesson types `video`, `text`, `image`, `resource` and validate required fields per type | R1 | T |
| SN-FR-032 | The system shall record lesson completion per learner with timestamp, idempotent on repeat submission | R1 | T |
| SN-FR-033 | The system shall compute progress as completed published lessons ÷ total published lessons, ignoring lessons added after entitlement creation only if flagged as bonus | R1 | T |
| SN-FR-034 | The system shall persist last playback position per lesson and resume on return | R1 | D |
| SN-FR-035 | The system shall refuse lesson content and media requests without an entitlement or preview permission | R1 | T |
| SN-FR-036 | The system shall support `free` and `sequential` navigation modes per course | R1 | T |
| SN-FR-037 | The system shall allow a downloadable resource file per lesson, served through a short-lived signed URL | R2 | T |
| SN-FR-038 | The system shall support chapter quizzes with question bank, attempts limit, pass mark and best-score retention | R4 | T |
| SN-FR-039 | The system shall support assignments with submission, optional manual grading and feedback | R4 | Deferred |

### 3.4 Enrolment and entitlements (SN-MOD-005)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-040 | The system shall list only courses in `published` state whose moderation status is `approved` | R1 | T |
| SN-FR-041 | The system shall classify each course as `free`, `free_referral` or `paid` and derive its access rule from that classification | R1 | T |
| SN-FR-042 | The system shall create entitlements with `source ∈ {free, purchase, referral, admin_grant}` and optional `expires_at` | R1 | T |
| SN-FR-043 | The system shall derive entitlement decisions exclusively from server-side records, never from request payloads | R1 | T |
| SN-FR-044 | The system shall expose the configured preview chapters of a `free_referral` course without an entitlement | R4 | T |
| SN-FR-045 | The system shall search courses across title, subtitle, description, category and instructor display name | R1 | T |
| SN-FR-046 | The system shall create an enrolment when an entitlement is created, and never create duplicate active enrolments for the same learner and course | R1 | T |

### 3.5 Instructor management (SN-MOD-006)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-050 | The system shall allow a verified user to submit one active instructor application at a time | R2 | T |
| SN-FR-051 | The system shall capture expertise areas, biography, portfolio links and identity reference on the application | R2 | T |
| SN-FR-052 | The system shall allow a reviewer to set application status `approved`, `rejected` or `changes_requested` with a mandatory reason | R2 | T |
| SN-FR-053 | The system shall notify the applicant of the decision by email and in-app notification | R2 | T |
| SN-FR-054 | The system shall authorise instructor surfaces only for accounts with an `approved` instructor profile | R2 | T |
| SN-FR-055 | The system shall render a public instructor profile listing published courses | R2 | D |
| SN-FR-056 | The system shall allow an approved instructor to create free and paid courses | R2 | T |
| SN-FR-057 | The system shall scope instructor analytics to courses owned by that instructor | R2 | T |
| SN-FR-058 | The system shall allow an administrator to revoke instructor status, archiving affected courses, with audit record | R2 | T |

### 3.6 Authoring and moderation (SN-MOD-007)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-060 | The system shall store course metadata: title, subtitle, description, category, level, language, thumbnail, promo media, learning outcomes | R2 | T |
| SN-FR-061 | The system shall allow chapter and lesson create, update, reorder and delete in `draft` state | R2 | T |
| SN-FR-062 | The system shall validate media type, size, duration and dimensions on upload initiation and on completion | R2 | T |
| SN-FR-063 | The system shall validate price against configured minimum, maximum and currency | R2 | T |
| SN-FR-064 | The system shall enforce lifecycle transitions and reject invalid transitions | R2 | T |
| SN-FR-065 | The system shall block submission unless the course has ≥ 1 chapter, ≥ 1 lesson per chapter, a thumbnail, a category and a valid price rule | R2 | T |
| SN-FR-066 | The system shall allow moderation decisions `approve`, `reject`, `request_changes` with mandatory reason and reviewer identity | R2 | T |
| SN-FR-067 | The system shall allow edits to published courses without invalidating existing entitlements; structural deletions require moderation | R2 | T |
| SN-FR-068 | The system shall prohibit hard deletion of published or previously sold courses; archive instead | R2 | T |

### 3.7 Payments (SN-MOD-009)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-070 | The system shall create an order with server-computed amount, currency and a unique reference for a paid course | R3 | T |
| SN-FR-071 | The system shall initialise a provider transaction and return only a checkout authorisation to the client | R3 | T |
| SN-FR-072 | The system shall verify payment by signed webhook **and** authoritative provider lookup before fulfilment | R3 | T |
| SN-FR-073 | The system shall make fulfilment idempotent on provider reference; repeated events shall not duplicate entitlements or ledger entries | R3 | T |
| SN-FR-074 | The system shall grant the purchase entitlement only inside the verified fulfilment transaction | R3 | T |
| SN-FR-075 | The system shall persist raw provider events with signature status, payload hash and processing outcome | R3 | I |
| SN-FR-076 | The system shall present a receipt with order reference, amount, currency, method and timestamp | R3 | D |
| SN-FR-077 | The system shall process refunds by creating reversal entries and revoking the entitlement where policy requires | R3 | T |
| SN-FR-078 | The system shall notify learner and instructor after verified fulfilment and after refund completion | R3 | T |

### 3.8 Ledger and earnings (SN-MOD-010)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-080 | The system shall append ledger entries with type, direction, amount, currency, account, reference and correlation to order | R3 | T |
| SN-FR-081 | The system shall compute balances by aggregation of ledger entries; no mutable balance column shall be authoritative | R3 | I |
| SN-FR-082 | The system shall store the commission rate and computed commission on each sale entry | R3 | T |
| SN-FR-083 | The system shall present instructor earnings per transaction with gross, commission, net and state | R3 | T |
| SN-FR-084 | The system shall transition earnings `pending → available` after the configured settlement period, and `→ reversed` on refund or chargeback | R3 | T |
| SN-FR-085 | The system shall provide a reconciliation report comparing provider settlement totals with ledger totals per period | R3 | A |
| SN-FR-086 | The system shall enforce immutability of ledger entries at the database layer | R3 | T |

### 3.9 Withdrawals (SN-MOD-011)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-090 | The system shall allow a withdrawal request when available balance ≥ configured minimum | R3 | T |
| SN-FR-091 | The system shall reserve the requested amount at request time and release it on rejection or failure | R3 | T |
| SN-FR-092 | The system shall require a verified bank account whose account name matches the instructor's verified name | R3 | T |
| SN-FR-093 | The system shall require approval by an authorised finance role before payout | R3 | T |
| SN-FR-094 | The system shall record payout reference, method, timestamp and outcome | R3 | T |
| SN-FR-095 | The system shall notify the instructor on request, approval, rejection, paid and failed states | R3 | T |

### 3.10 Referral (SN-MOD-008)

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-100 | The system shall issue a stable referral code per user and build links server-side | R4 | T |
| SN-FR-101 | The system shall record referral clicks with code, course context, timestamp and privacy-safe attribution data | R4 | T |
| SN-FR-102 | The system shall attribute a new registration to the referring code when no prior attribution exists, writing an immutable attribution record | R4 | T |
| SN-FR-103 | The system shall mark a referral `qualified` only when the referred account is new, email-verified and meets configured conditions | R4 | T |
| SN-FR-104 | The system shall count qualified referrals per referrer per course and create the unlock entitlement at threshold, once | R4 | T |
| SN-FR-105 | The system shall reject self-referral, duplicate attribution and attribution to suspended accounts | R4 | T |
| SN-FR-106 | The system shall allow administrators to set thresholds per course, disable referral gating and grant unlocks manually | R4 | T |
| SN-FR-107 | The system shall surface fraud signals (same network, rapid signup bursts, disposable domains) and support revocation | R4 | A |
| SN-FR-108 | The system shall make unlocked entitlements permanent and unaffected by later threshold changes | R4 | T |

### 3.11 Reviews, certificates, quizzes, ads, notifications, admin

| ID | Requirement | Release | Verify |
|---|---|---|---|
| SN-FR-110 | The system shall accept a review only from a learner holding an active entitlement for that course | R4 | T |
| SN-FR-111 | The system shall compute and display average rating and count from published reviews | R4 | T |
| SN-FR-112 | The system shall allow one review per learner per course, editable within policy | R4 | T |
| SN-FR-113 | The system shall allow removal of reviews violating policy with reason and audit record | R4 | T |
| SN-FR-120 | The system shall issue a certificate when completion conditions are met, exactly once per learner per course | R4 | T |
| SN-FR-121 | The system shall assign a globally unique, opaque certificate reference | R4 | T |
| SN-FR-122 | The system shall generate a certificate document and store it with restricted access | R4 | D |
| SN-FR-123 | The system shall verify a certificate publicly by reference without exposing personal data beyond name, course and date | R4 | T |
| SN-FR-124 | The system shall not retroactively issue certificates for archived courses without administrative action | R4 | T |
| SN-FR-130 | The system shall send transactional email for verification, reset, enrolment, purchase, refund, moderation and withdrawal events | R1–R3 | T |
| SN-FR-131 | The system shall record in-app notifications with read state per user | R1 | T |
| SN-FR-133 | The system shall allow non-essential notification preferences | R4 | D |
| SN-FR-134 | The system shall retry failed email deliveries with exponential backoff and record final status | R1 | I |
| SN-FR-140 | The system shall restrict admin routes by role permission, not by hidden navigation | R1 | T |
| SN-FR-141 | The system shall allow user search, status change and role assignment with audit record | R1 | T |
| SN-FR-142 | The system shall allow course and category management including publish, unpublish and archive | R1 | T |
| SN-FR-143 | The system shall write an immutable audit entry for every privileged action | R1 | T |
| SN-FR-144 | The system shall allow configuration of commission, thresholds, refund rules, price bounds and feature flags | R3 | T |
| SN-FR-145 | The system shall provide the instructor application review queue | R2 | T |
| SN-FR-146 | The system shall provide the withdrawal review queue and payout recording | R3 | T |
| SN-FR-151 | The system shall provide dashboards for registrations, enrolments, completions, revenue and payouts | R1/R3 | D |
| SN-FR-152 | The system shall export reports as CSV with the applied filters recorded | R3 | T |
| SN-FR-154 | The system shall log server errors with a correlation identifier and expose it to support tooling | R1 | I |

---

## 4. STATE MACHINES

### 4.1 Course lifecycle

```
draft ──submit──► in_review ──approve──► approved ──publish──► published
  ▲                   │                                            │
  │                   └──reject──────────► rejected                │
  │                   └──request_changes──► draft                  │
  └──────────────────────edit─────────────────────────────────────┤
                                                                  ├──unpublish──► unpublished
                                                                  └──archive────► archived
```

Rules: only `published` courses are purchasable/enrollable; `unpublished` retains entitlements; `archived`
blocks new enrolments but preserves access for existing learners.

### 4.2 Order lifecycle

```
created ──initialise──► pending ──verified──► paid ──fulfil──► fulfilled
   │                        │                                  │
   │                        └──expire──► expired                └──refund──► refunded
   └──abandon──► abandoned
```

### 4.3 Earning lifecycle

```
pending ──settlement period──► available ──withdrawal──► withdrawn
   │                              │
   └──refund/chargeback──► reversed ◄──refund/chargeback
```

### 4.4 Withdrawal lifecycle

```
requested ──approve──► approved ──payout──► paid
    │                      │
    └──reject──► rejected   └──fail──► failed
```

### 4.5 Instructor application lifecycle

```
submitted ──review──► approved
    │            └──► rejected
    └──changes_requested──► submitted (revised)
```

---

## 5. DATA REQUIREMENTS

| ID | Requirement |
|---|---|
| SN-DB-001 | All monetary values stored as integer minor units with an ISO currency code |
| SN-DB-002 | Every table carrying user data has an owner column and RLS policy |
| SN-DB-003 | Ledger and audit tables are append-only, enforced by triggers or restricted grants |
| SN-DB-004 | Soft deletion is used for user-facing entities; hard deletion only for transient records |
| SN-DB-005 | Uniqueness enforced for: email, order reference, provider reference, certificate reference, referral attribution per referred user |
| SN-DB-006 | Foreign keys enforced with explicit delete behaviour per relationship |
| SN-DB-007 | Timestamps stored in UTC with `timestamptz` |
| SN-DB-008 | Every table has `created_at`; mutable tables have `updated_at` maintained by trigger |
| SN-DB-009 | Progress and completion records are unique per (learner, lesson) |

Full schema: [DATABASE-DESIGN](DATABASE-DESIGN.md).

---

## 6. NON-FUNCTIONAL REQUIREMENTS

| ID | Requirement | Target | Verify |
|---|---|---|---|
| SN-NFR-001 | Interaction responsiveness on 3G-class networks | First meaningful paint ≤ 4 s; lesson first frame ≤ 4 s | T |
| SN-NFR-002 | Server response for catalogue and course pages | p95 ≤ 800 ms server time | T |
| SN-NFR-003 | Public availability | 99.5% monthly | A |
| SN-NFR-004 | Launch concurrency | 500 concurrent lesson sessions without errors; server p95 ≤ 2 000 ms, client p95 ≤ 3 000 ms at 500 in flight | T |
| SN-NFR-005 | Financial/entitlement durability | RPO ≤ 15 min | T |
| SN-NFR-006 | Recovery | RTO ≤ 4 h | D |
| SN-NFR-007 | Accessibility | WCAG 2.1 AA on core flows | I/T |
| SN-NFR-008 | Responsive range | 320–1920 px | D |
| SN-NFR-009 | Browser support | Last two versions of major browsers; Android Chrome | T |
| SN-NFR-010 | Authorisation | Server-side on every request; RLS on user tables | T |
| SN-NFR-011 | Money arithmetic | Integer minor units; no floats in financial paths | I |
| SN-NFR-012 | Retention | Financial and audit records ≥ 7 years | A |
| SN-NFR-013 | Scaling headroom | 10× launch load without redesign | A |
| SN-NFR-014 | Observability | All server errors carry correlation ID | D |
| SN-NFR-015 | Email deliverability | SPF, DKIM, DMARC enforced; bounce monitoring | T |
| SN-NFR-016 | Privacy | Data minimisation; export and deletion flows per policy | I |
| SN-NFR-017 | SEO | Published courses indexable with metadata | D |
| SN-NFR-018 | Content protection | Commercial video only via short-lived signed URLs | T |
| SN-NFR-019 | Idempotency | Financial and fulfilment endpoints idempotent | T |
| SN-NFR-020 | Localisation readiness | All UI strings externalised; dates and money formatted by locale | I |

---

## 7. SECURITY REQUIREMENTS (SUMMARY)

| ID | Requirement |
|---|---|
| SN-SEC-001 | All privileged access requires an authenticated session with an explicit permission check |
| SN-SEC-002 | Service-role credentials exist only in server runtime environment variables |
| SN-SEC-003 | Payment webhooks verify signature, timestamp tolerance and idempotency key |
| SN-SEC-004 | Media and resources are served only through signed, expiring URLs |
| SN-SEC-005 | Authentication attempts are rate-limited; sessions rotate on privilege change |
| SN-SEC-006 | Administrative actions are audited with actor, action, target, before/after and correlation ID |
| SN-SEC-007 | Personal data is encrypted in transit and at rest via provider guarantees |
| SN-SEC-008 | Input is validated server-side against a schema; outputs are escaped |
| SN-SEC-009 | Errors returned to clients never disclose internal identifiers or stack traces |
| SN-SEC-010 | Dependencies are scanned for known vulnerabilities in CI |

Full set: [SECURITY-ARCHITECTURE](../06-SECURITY-AND-QA/SECURITY-ARCHITECTURE.md).

---

## 8. TRACEABILITY AND CHANGE

Every requirement maps:

- **Up** to a business need (BRD) or objective.
- **Down** to at least one test case in [TEST-CASES](../06-SECURITY-AND-QA/TEST-CASES.md).
- **Across** to a module specification in `05-FUNCTIONAL-SPECIFICATIONS/`.

The matrix is maintained in
[REQUIREMENTS-TRACEABILITY-MATRIX](../09-IMPLEMENTATION-ROADMAP/REQUIREMENTS-TRACEABILITY-MATRIX.md).

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |
