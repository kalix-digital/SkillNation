# Test Plan — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-TP-001 |
| Title | Test Plan |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | QA Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-TDD-001, SN-TC-001, SN-QG-001, SN-SRS-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-ACA-001, SN-FS-CH-001, SN-FS-AI-001, SN-FS-AIC-001 |

---

## 1. SCOPE

This plan defines how each SkillNation release is verified: what is tested, at which level, on which
environment, by whom, with which entry and exit criteria, and how results are reported.

It covers functional, security, performance, accessibility, data-integrity and regression testing. It does not
cover legal review or financial audit (separate processes).

---

## 2. TEST OBJECTIVES

| Objective | Measure |
|---|---|
| Every baseline requirement is verified | 100% of SN-FR and SN-SEC items have passing tests |
| Money is correct | Ledger math, commission splits, reversals, payouts verified exactly |
| Access is correct | Entitlement matrix green across all roles and course types |
| Core journeys complete | Learner, instructor and admin journeys pass end-to-end |
| No regressions | Full suite green before production |
| Performance acceptable | Catalogue and lesson targets met on throttled connections |
| Accessible | WCAG 2.1 AA on core flows |

---

## 3. TEST LEVELS AND OWNERSHIP

| Level | Purpose | Owner | Environment | Runs |
|---|---|---|---|---|
| L1 Unit | Domain rules and utilities | Dev | Local | Every commit |
| L2 Integration | Use cases with real DB and transactions | Dev | Local/CI | Every commit |
| L3 API contract | Routes, validation, auth, status codes | Dev | CI | Every commit |
| L4 Component | Critical UI behaviour | Dev | CI | Every commit |
| L5 E2E | End-to-end journeys | QA | Staging | Per release |
| L6 Security | Access matrix, RLS, signed URLs, webhooks | QA + Dev | Staging | Per release, mandatory for R3 |
| L7 Performance | Latency, throughput, stream start | QA | Staging/perf | Per release |
| L8 Accessibility | Automated scan plus manual keyboard | QA | Staging | Per release |
| L9 Provider contracts | Payment, streaming, email adapters | Dev | Sandbox | Per release and on provider changes |

---

## 4. SCOPE BY RELEASE

### 4.1 Release 1

| Area | Coverage |
|---|---|
| Registration, verification, login, reset, profile | L1–L5 |
| Catalogue browse, search, filters, sort | L1–L5, L7 |
| Course detail and curriculum gating | L2–L6 |
| Enrolment and entitlement creation | L2–L6 |
| Lesson delivery, progress, resumption | L2–L5 |
| Admin: users, courses, categories, publish | L3–L6 |
| Notifications (verification, reset, enrolment) | L2, L5, L9 |
| Accessibility of learner flows | L8 |
| Security headers, RLS, rate limits | L6 |

### 4.2 Release 2

Instructor application and decisions; authoring and autosave; media upload; submission validation; moderation;
instructor analytics scoping; CMS; instructor notifications; cross-instructor isolation (mandatory L6).

### 4.3 Release 3

Order creation and checkout; webhook verification, replay and tamper; fulfilment idempotency; ledger entries and
balances; settlement job; withdrawal request/approval/payout; refunds and reversals; reconciliation variance;
provider failure handling; finance role restrictions (mandatory L6).

### 4.4 Release 4

Referral click/attribution/qualification; threshold unlock; fraud controls; preview access; reviews eligibility;
certificates issuance and public verification; quizzes and completion policy; ad placement exclusions.

### 4.5 Release 5 — Productivity (P14)

Academies: active/ inactive visibility, category mapping, real counts, admin permissions and audit, existing course
URLs unchanged. Free Tools: signed-out use, feature flag, inactive 404, deterministic calculation rules for all 20
tools with boundary and invalid inputs, device-only inputs (network inspection), no personal data stored, keyboard
and 320 px layout. Knowledge Library: rights fields blocking publish, private storage and 5-minute signed URLs,
direct bucket denial, real download counters without identity, upload type/size validation, archive/takedown
visibility and audit, Content Manager RBAC/RLS. Admin blog: draft/preview/publish/schedule, append-only versions
and rollback, preserved slugs and bookmarks, structured-text XSS safety, shared Library taxonomy and related
resources. Homepage hub and search: empty/flag-off sections hidden, no unconsented testimonials or newsletter
form, live-only navigation, real counts, unified search excludes non-public content, search rate limit, SEO and
sitemap. Detailed cases are in SN-TC-001 §11 (SN-TEST-200…257). The tool calculation rules are also reviewed by a
second person before each tool is switched on.

### 4.6 Release 6 — SkillNation AI (P15)

Shared AI platform: single orchestrator and presets; provider adapter with a stub in automated tests and one capped
sandbox smoke run; pre-call gate order (flag, auth, verification, age, input validation, rate limit, input safety,
credit hold); conversation isolation and RLS; prompt versioning and non-exposure; input and output safety across
all prohibited categories; prompt injection and system-prompt extraction; streaming, stop, retry and error states;
usage metering with provider cost in USD micros; kill switches and spend cap. AI credits: unit and package
prices, checkout fulfilment, idempotent grant, 12-month lot expiry and notice, append-only ledger, hold/capture/
release, ceiling rounding and minimum 1 credit, FEFO, concurrency with no overdraw, no cash-out or transfer route,
promotional and adjustment audit, cost-versus-credit reconciliation. Age controls: under-18 text-only and lower
ceiling enforced server-side. Detailed cases are in SN-TC-001 §12 (SN-TEST-260…289). No live provider call runs in
the automated suite; the sandbox run must stay within a capped budget and is recorded in the P15-6 gate evidence.

### 4.7 Release 7 — AI Design Studio (P16)

Structured design document schema validation; real-text renderer with Arabic/RTL shaping; editable canvas operations,
undo/redo, zoom and compare; PNG/JPG/PDF export accuracy and PDF text extraction; Mode 1 text-only creation with
clarifying questions only for critical facts; Mode 2 analysis and Mode 5 consultation with no edit; Mode 4 role-tagged
references each affecting only its role; Mode 3 OCR, masks, compositing, Editable/Protected/Optional classes,
before/after diff flags and the honest flattened-image limit; upload type/size/decompression checks and private
storage; font registry licence checks; credit hold/capture/release and concurrent-job limit; worker HMAC dispatch,
callback replay, timeout and idempotency; owner RLS on every `studio.*` table; retention purge job; accessibility and
320 px. Automated tests use the golden corpus in `tests/studio-evals/corpus.json` with no provider call; a capped
provider sandbox run and human visual review are gate items. Detailed cases are in SN-TC-001 §13 (SN-TEST-290…318).

### 4.8 R8 Community and Opportunities (SN-MOD-027, SN-MOD-028)

| Area | What is tested | Level |
|---|---|---|
| Flags and access | 404 on every route/API while `feature_community` or `feature_opportunities` is off; public read; sign-in required for writes; under-18 read-only refusal; moderator and admin role boundaries | L1, L6 |
| Community content | Post create/edit window/soft delete and length limits; Markdown-lite escaping; no HTML or uploads; one-level comments; Helpful toggle; group follow; no cross-group feed query exists | L1, L2, L6 |
| Guidelines and reports | Acceptance record per version; one open report per account per item; three-reporter auto-hide; reporter identity hidden; outcome notice only | L1, L2 |
| Moderation and appeals | Queue ordering and urgent flags; every action with reason; append-only audit; no self-moderation; appeal to a different Administrator; mute/ban enforcement | L1, L2, L6 |
| Opportunities | Admin-first publish only; verification record required; material edit returns to review; `https`-only links and shortener refusal; expiry limits; expiry job idempotency and read-time expiry; trust notice; three-reporter auto-hide; moderator hide/restore vs admin edit | L1, L2, L6 |
| Abuse and limits | Per-account rate limits and duplicate checks return 429 with `Retry-After`; muted/banned/under-18 refusals; report flooding | L2, L6 |
| RLS and retention | Forced RLS, closed direct writes, owner isolation; purge job timings; account-deletion anonymisation; aggregate-only click counters | L2, L5 |
| Accessibility and responsive | Keyboard-only report, reaction, composer and filter flows; labels; 320 px no horizontal scroll | L8 |

Test data must include accounts aged 17 and 18, an unverified account, a muted account, a banned account, a
`community_moderator` and a second Administrator for appeals. No real personal data or real scam links are used.


---

## 5. ENVIRONMENTS

| Environment | Purpose | Data | Providers |
|---|---|---|---|
| Local | Development and L1–L4 | Seeded | Sandboxes or stubs |
| Preview | Per-branch review | Preview DB | Sandboxes |
| Staging | L5–L8 execution | Anonymised seed + generated users | Sandboxes |
| Production | Post-deploy smoke and monitoring | Live | Live |

Rules: no production personal data in staging; provider sandboxes must be used for all financial tests; test
accounts use reserved email domains.

---

## 6. ENTRY AND EXIT CRITERIA

### 6.1 Entry

1. Build deployed to staging from the release branch.
2. Migrations applied; seed data loaded.
3. Feature flags set to the release configuration.
4. Test cases for the release approved and traceable to requirements.
5. Sandbox provider credentials valid.

### 6.2 Exit

1. 100% of release-scope test cases executed; no unexplained failures.
2. No open S1 or S2 defects.
3. Security matrix and RLS tests green.
4. Performance targets met.
5. Accessibility checks passed on core flows.
6. Quality gates in [QUALITY-GATES](QUALITY-GATES.md) satisfied.
7. Release notes and known issues documented.

---

## 7. TEST APPROACH BY RISK AREA

| Risk | Approach |
|---|---|
| Entitlement failure | Exhaustive matrix across actor types × course types × states; negative tests first |
| Payment integrity | Replay, tamper, mismatch, concurrency and rollback tests; reconciliation verification |
| Ledger correctness | Property-style tests on commission splits; reversal chains; balance derivation |
| Referral fraud | Qualification boundary tests; cluster detection demonstration; revocation flow |
| Media leakage | Direct path attempts; expired URL attempts; URL reuse across accounts |
| Provider outage | Simulated timeouts and error responses; verify graceful states; for AI, verify the credit hold is released and no charge is written |
| AI safety and cost abuse | Stored adversarial prompt set, prohibited categories, injection payloads, rate-limit and spend-cap tests, kill switch test, minor-account gate tests |
| AI credit integrity | Ledger append-only suite, concurrent spend test, hold-before-call test, expiry job test, reconciliation of runs to provider cost and captures |
| Data loss | Restore drill from backup with integrity checks |

---

## 8. TEST DATA STRATEGY

1. Factories generate valid aggregates with overridable fields.
2. Dedicated fixtures: platform course (free), platform course (paid), instructor course (free-referral),
   instructor course (paid), archived course, unpublished course.
3. Users: anonymous, unverified, verified, entitled (each source), suspended, deactivated, instructor (approved),
   instructor (pending), instructor (revoked), moderator, admin, finance.
4. Deterministic clocks for settlement and refunds.
5. No real payment cards; provider sandbox instruments only.

---

## 9. DEFECT MANAGEMENT

| Severity | Definition | SLA |
|---|---|---|
| S1 | Data loss, financial error, security breach, outage | Immediate; release blocked |
| S2 | Core flow broken, no workaround | Same release; release blocked |
| S3 | Non-critical defect with workaround | Next release if approved |
| S4 | Cosmetic | Backlog |

Every S1–S3 fix requires a regression test. Defect records state the requirement ID and test case ID affected.

---

## 10. REPORTING

Each release produces a test summary containing: scope, executed/passed/failed counts, defect list by severity,
coverage against requirements, performance results, accessibility results, security matrix results, and a
recommendation (ship / ship with conditions / do not ship).

The summary is attached to the [Release History](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/RELEASE-HISTORY.md) entry.

---

## 11. ROLES AND RESPONSIBILITIES

| Role | Responsibility |
|---|---|
| QA Lead | Plan maintenance, execution tracking, sign-off |
| Developers | L1–L4 tests, defect fixes, regression tests |
| Technical Lead | Security and performance review, gate evidence |
| Product Owner | Acceptance of release scope |
| Finance Controller | Verification of financial reports and reconciliation |

---

## 12. TOOLS AND AUTOMATION

Automation is mandatory for L1–L4, required for L6 matrices, and targeted for L5. Manual testing focuses on
usability, exploratory checks and provider integrations in sandbox. Tool selection is confirmed at implementation
start and recorded if it constrains architecture.

---

## 13. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | QA Lead | | |
| | Technical Lead | | |
