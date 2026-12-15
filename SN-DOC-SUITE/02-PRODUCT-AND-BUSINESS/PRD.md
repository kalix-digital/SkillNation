# Product Requirements Document (PRD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-PRD-001 |
| Title | Product Requirements Document |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner (Kalix Digital Solutions) |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-BRD-001, SN-SRS-001, SN-UXDD-001, SN-RDM-001, SN-RTM-001, SN-SIP-001 |

---

## 1. PURPOSE

This PRD defines the product SkillNation will become: personas, capabilities, functional requirements,
non-functional expectations, acceptance criteria and release mapping. It sits between the business needs in the
[BRD](BRD.md) and the technical specification in the
[SRS](../03-SOFTWARE-ENGINEERING/SRS.md).

Requirement status values: **Baseline** (approved for the stated release), **Proposed** (expected, not approved),
**Deferred** (documented, not planned).

---

## 2. PRODUCT SUMMARY

SkillNation is a digital learning ecosystem where learners consume free and premium courses, instructors
publish and sell courses, and administrators operate the marketplace. A single account can act as learner and
instructor; roles, instructor status and permissions are distinct concepts.

Four surfaces make up the product:

| Surface | Audience | Purpose |
|---|---|---|
| Public website | Visitors | Discovery, credibility, catalogue entry, sign-up |
| Learner area | Authenticated learners | Learning, progress, purchases, certificates, referrals |
| Instructor area | Approved instructors | Authoring, publishing, students, earnings |
| Admin console | Staff | Operations, moderation, finance, configuration, content |

---

## 3. PERSONAS

### 3.1 Amara — the learner

| Attribute | Detail |
|---|---|
| Profile | 24, graduate in Lagos, works part-time, wants a digital job |
| Device | Mid-range Android phone, prepaid data |
| Goals | Learn practical skills affordably; show proof of completion to employers |
| Frustrations | Paid programmes cost more than she earns; free videos are disorganised |
| Success | Completes a free course, buys one premium course, earns a certificate |

### 3.2 Tunde — the instructor

| Attribute | Detail |
|---|---|
| Profile | 31, frontend developer, 6 years experience, teaches informally on social media |
| Device | Laptop plus phone |
| Goals | Package knowledge into a course; earn monthly income; build reputation |
| Frustrations | No payment gateway, no hosting, no delivery tooling, fear of content theft |
| Success | Gets approved, publishes a paid course, sees earnings and withdraws to his bank |

### 3.3 Ngozi — the platform administrator

| Attribute | Detail |
|---|---|
| Profile | Operations lead at Kalix; not technical |
| Goals | Keep the catalogue clean, resolve payment issues, approve withdrawals, answer support |
| Frustrations | Manual spreadsheets, unclear status, no audit trail |
| Success | Approves an instructor, unpublishes a bad course, reconciles payouts from one console |

### 3.4 Ifeanyi — the finance controller

| Attribute | Detail |
|---|---|
| Profile | Accountant at Kalix |
| Goals | Know exactly what the platform earned, owes and paid |
| Success | Reconciliation report matches provider settlement to the naira |

---

## 4. CORE USER STORIES (RELEASE 1)

| ID | Story | Acceptance summary |
|---|---|---|
| US-01 | As a visitor I can browse and filter the course catalogue without an account | Catalogue and course detail render for anonymous users; paid content gated |
| US-02 | As a visitor I can register and verify my email | Account created; verification email delivered; unverified users cannot access protected areas |
| US-03 | As a learner I can log in, reset my password and manage my profile | Auth flows work; profile changes persist |
| US-04 | As a learner I can enrol in a free course | Enrolment record and entitlement created; lessons accessible |
| US-05 | As a learner I can play lessons and mark them complete | Progress saved server-side; resumes where left off |
| US-06 | As a learner I can see my progress per course | Dashboard shows completion percentage and next lesson |
| US-07 | As a learner I cannot access a lesson I am not entitled to | Direct URL access returns 403/redirect; media URL is signed |
| US-08 | As an administrator I can create and publish platform-owned courses | Course lifecycle states enforced; published course visible in catalogue |
| US-09 | As an administrator I can manage users and roles | Role changes take effect; audit entry recorded |
| US-10 | As an administrator I can manage categories and site content | Category changes reflected in catalogue filters |
| US-11 | As an administrator I can see operational metrics | Dashboard shows registrations, enrolments, completions, views |
| US-12 | As a learner I receive transactional emails | Verification, reset, enrolment confirmations delivered |

---

## 5. FUNCTIONAL REQUIREMENTS

### 5.1 Public website — SN-MOD-001

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-001 | The system shall provide a public home page with value proposition, category entry points and featured courses | R1 | Baseline |
| SN-FR-002 | The system shall provide a course catalogue with search, category filter, price filter and sorting | R1 | Baseline |
| SN-FR-003 | The system shall provide a course detail page showing curriculum outline, instructor, price and enrolment action | R1 | Baseline |
| SN-FR-004 | The system shall provide static pages for about, contact, help, terms, privacy and refund policy | R1 | Baseline |
| SN-FR-005 | The system shall expose course metadata to search engines for published courses only | R1 | Baseline |
| SN-FR-006 | The system shall provide a public certificate verification page | R4 | Proposed |
| SN-FR-007 | The system shall display advertising only in eligible free-learning placements | R4 | Proposed |

### 5.2 Authentication — SN-MOD-002

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-010 | The system shall allow registration with name, email and password | R1 | Baseline |
| SN-FR-011 | The system shall send an email verification link and require verification before protected access | R1 | Baseline |
| SN-FR-012 | The system shall support login, logout and session persistence | R1 | Baseline |
| SN-FR-013 | The system shall support password reset by email with single-use, time-limited tokens | R1 | Baseline |
| SN-FR-014 | The system shall enforce a minimum password policy and rate-limit authentication attempts | R1 | Baseline |
| SN-FR-015 | The system shall maintain one identity per person with multiple capabilities | R1 | Baseline |
| SN-FR-016 | The system shall allow profile updates including display name, avatar, bio and password | R1 | Baseline |
| SN-FR-017 | The system shall support account statuses: active, suspended, deactivated | R1 | Baseline |

### 5.3 Student management — SN-MOD-003

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-020 | The system shall provide a learner dashboard listing enrolled courses with progress | R1 | Baseline |
| SN-FR-021 | The system shall create an enrolment record on free enrolment | R1 | Baseline |
| SN-FR-022 | The system shall show learning history ordered by last activity | R1 | Baseline |
| SN-FR-023 | The system shall list earned certificates in the learner area | R4 | Proposed |
| SN-FR-024 | The system shall allow a learner to view their purchase history | R3 | Baseline |

### 5.4 Learning management — SN-MOD-004

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-030 | The system shall model courses as course → chapter → lesson | R1 | Baseline |
| SN-FR-031 | The system shall support lesson types: video, text, image, downloadable resource | R1 | Baseline |
| SN-FR-032 | The system shall record lesson completion with a timestamp | R1 | Baseline |
| SN-FR-033 | The system shall compute course progress as completed eligible lessons ÷ total eligible lessons | R1 | Baseline |
| SN-FR-034 | The system shall persist playback position per lesson for resumption | R1 | Baseline |
| SN-FR-035 | The system shall enforce entitlement checks on every lesson resource request | R1 | Baseline |
| SN-FR-036 | The system shall support free-navigation and sequential course structures | R1 | Baseline |
| SN-FR-037 | The system shall support downloadable resources attached to lessons | R2 | Proposed |
| SN-FR-038 | The system shall support quizzes attached to chapters with configurable pass marks | R4 | Proposed |
| SN-FR-039 | The system shall support assignments with submission and grading | R4 | Deferred |

### 5.5 Marketplace and entitlements — SN-MOD-005

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-040 | The system shall list only published, approved courses in the catalogue | R1 | Baseline |
| SN-FR-041 | The system shall distinguish free, referral-restricted and paid courses | R1 | Baseline |
| SN-FR-042 | The system shall create entitlements with an explicit source: free, purchase, referral, admin grant | R1 | Baseline |
| SN-FR-043 | The system shall never grant paid access on the basis of client-supplied data | R1 | Baseline |
| SN-FR-044 | The system shall support preview access to configured chapters of referral-restricted courses | R4 | Proposed |
| SN-FR-045 | The system shall support course search across title, description, category and instructor | R1 | Baseline |

### 5.6 Instructor management — SN-MOD-006

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-050 | The system shall allow any verified user to apply for instructor status | R2 | Baseline |
| SN-FR-051 | The system shall capture application data: expertise, biography, portfolio links, identity details | R2 | Baseline |
| SN-FR-052 | The system shall allow administrators to approve, reject or request changes, with a reason | R2 | Baseline |
| SN-FR-053 | The system shall notify applicants of the outcome | R2 | Baseline |
| SN-FR-054 | The system shall grant the instructor dashboard only to approved instructors | R2 | Baseline |
| SN-FR-055 | The system shall allow approved instructors to maintain a public instructor profile | R2 | Baseline |
| SN-FR-056 | The system shall allow instructors to create both free and paid courses | R2 | Baseline |
| SN-FR-057 | The system shall allow instructors to view their course, student and revenue analytics | R2 | Baseline |
| SN-FR-058 | The system shall allow administrator revocation of instructor status with reason and audit record | R2 | Baseline |

### 5.7 Course authoring and moderation — SN-MOD-007

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-060 | The system shall allow course creation with title, subtitle, description, category, level, language and thumbnail | R2 | Baseline |
| SN-FR-061 | The system shall allow chapter and lesson creation, ordering and reordering | R2 | Baseline |
| SN-FR-062 | The system shall allow media upload with type, size and duration validation | R2 | Baseline |
| SN-FR-063 | The system shall allow pricing configuration within administrator-defined bounds | R2 | Baseline |
| SN-FR-064 | The system shall support course lifecycle: draft, in review, approved, published, unpublished, archived, rejected | R2 | Baseline |
| SN-FR-065 | The system shall allow submission for review only when validation requirements are met | R2 | Baseline |
| SN-FR-066 | The system shall allow moderators to approve, reject or request changes with reasons | R2 | Baseline |
| SN-FR-067 | The system shall allow instructors to update published courses without breaking existing entitlements | R2 | Baseline |
| SN-FR-068 | The system shall prevent deletion of published courses; archive instead | R2 | Baseline |

### 5.8 Payments — SN-MOD-009

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-070 | The system shall create an order for a paid course with a server-computed amount in NGN | R3 | Baseline |
| SN-FR-071 | The system shall initialise payment with the provider and redirect or present a checkout | R3 | Baseline |
| SN-FR-072 | The system shall verify payment server-side using provider webhook and transaction lookup | R3 | Baseline |
| SN-FR-073 | The system shall fulfil an order exactly once, idempotently, keyed on provider reference | R3 | Baseline |
| SN-FR-074 | The system shall grant entitlement only after verified payment | R3 | Baseline |
| SN-FR-075 | The system shall record provider events for audit and reconciliation | R3 | Baseline |
| SN-FR-076 | The system shall display a receipt and purchase record to the learner | R3 | Baseline |
| SN-FR-077 | The system shall support refunds producing ledger reversals and entitlement revocation per policy | R3 | Baseline |
| SN-FR-078 | The system shall notify learner and instructor of successful payment | R3 | Baseline |

### 5.9 Financial ledger and earnings — SN-MOD-010

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-080 | The system shall record append-only ledger entries for sale, commission, instructor earning, refund, reversal and payout | R3 | Baseline |
| SN-FR-081 | The system shall derive balances exclusively from ledger entries | R3 | Baseline |
| SN-FR-082 | The system shall store the commission rate applied to each sale | R3 | Baseline |
| SN-FR-083 | The system shall expose instructor earnings per transaction with commission shown | R3 | Baseline |
| SN-FR-084 | The system shall track earning states: pending, available, withdrawn, reversed | R3 | Baseline |
| SN-FR-085 | The system shall provide reconciliation reports comparing provider settlement and ledger | R3 | Baseline |
| SN-FR-086 | The system shall prohibit editing or deleting ledger entries | R3 | Baseline |

### 5.10 Withdrawals — SN-MOD-011

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-090 | The system shall allow approved instructors to request a withdrawal above the configured minimum | R3 | Baseline |
| SN-FR-091 | The system shall validate that requested amount does not exceed available earnings | R3 | Baseline |
| SN-FR-092 | The system shall require bank account details verified against the instructor's name | R3 | Baseline |
| SN-FR-093 | The system shall require administrative approval before payout | R3 | Baseline |
| SN-FR-094 | The system shall record payout reference and transition the request to paid or failed | R3 | Baseline |
| SN-FR-095 | The system shall notify the instructor at each withdrawal state change | R3 | Baseline |

### 5.11 Referral engine — SN-MOD-008

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-100 | The system shall generate per-user referral links containing a server-issued code | R4 | Baseline |
| SN-FR-101 | The system shall record referral clicks with timestamp, referrer and attribution context | R4 | Baseline |
| SN-FR-102 | The system shall attribute a registration to a referrer when the referral link was used and no prior attribution exists | R4 | Baseline |
| SN-FR-103 | The system shall qualify a referral only when the referred account is new, verified and meets configured conditions | R4 | Baseline |
| SN-FR-104 | The system shall count qualified referrals per referrer per course and unlock entitlement at threshold | R4 | Baseline |
| SN-FR-105 | The system shall prevent self-referral and duplicate attribution | R4 | Baseline |
| SN-FR-106 | The system shall allow administrators to set thresholds and disable referral requirements per course | R4 | Baseline |
| SN-FR-107 | The system shall provide referral fraud signals and manual review capability | R4 | Baseline |
| SN-FR-108 | The system shall make an unlocked entitlement permanent | R4 | Baseline |

### 5.12 Reviews — SN-MOD-016

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-110 | The system shall allow a rating and review only from learners with an entitlement | R4 | Proposed |
| SN-FR-111 | The system shall display aggregate rating and review count on the course page | R4 | Proposed |
| SN-FR-112 | The system shall allow one review per learner per course, editable | R4 | Proposed |
| SN-FR-113 | The system shall allow administrators to remove reviews that violate policy | R4 | Proposed |

### 5.13 Certificates — SN-MOD-014

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-120 | The system shall issue a certificate when course completion conditions are met | R4 | Proposed |
| SN-FR-121 | The system shall assign a unique verifiable certificate reference | R4 | Proposed |
| SN-FR-122 | The system shall render the certificate as a downloadable document | R4 | Proposed |
| SN-FR-123 | The system shall provide public verification by reference | R4 | Proposed |
| SN-FR-124 | The system shall not issue certificates for archived or withdrawn courses retroactively without review | R4 | Proposed |

### 5.14 Notifications — SN-MOD-015

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-130 | The system shall send transactional email for verification, password reset and enrolment | R1 | Baseline |
| SN-FR-131 | The system shall record in-app notifications for learner-relevant events | R1 | Baseline |
| SN-FR-132 | The system shall notify users of payment, withdrawal and moderation outcomes | R3 | Baseline |
| SN-FR-133 | The system shall allow per-category notification preferences where legally permissible | R4 | Proposed |
| SN-FR-134 | The system shall retry failed deliveries with backoff and record delivery status | R1 | Baseline |

### 5.15 Admin console — SN-MOD-017

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-140 | The system shall restrict the admin console to staff roles with granular permissions | R1 | Baseline |
| SN-FR-141 | The system shall allow user search, status change and role assignment | R1 | Baseline |
| SN-FR-142 | The system shall allow course and category management including publish and unpublish | R1 | Baseline |
| SN-FR-143 | The system shall record every administrative action in an immutable audit log | R1 | Baseline |
| SN-FR-144 | The system shall allow configuration of commission, referral thresholds, refund rules and feature flags | R3 | Baseline |
| SN-FR-145 | The system shall allow instructor application review with reasons | R2 | Baseline |
| SN-FR-146 | The system shall allow withdrawal review and payout recording | R3 | Baseline |
| SN-FR-147 | The system shall allow advertisement placement configuration | R4 | Proposed |
| SN-FR-148 | The system shall provide business and learning reports | R1 | Baseline |

### 5.16 CMS, analytics, support — SN-MOD-018/019/020

| ID | Requirement | Release | Status |
|---|---|---|---|
| SN-FR-150 | The system shall allow editing of static page content without deployment | R2 | Proposed |
| SN-FR-151 | The system shall provide dashboards for registrations, enrolments, completions and revenue | R1 | Baseline |
| SN-FR-152 | The system shall provide exportable reports for finance and content performance | R3 | Baseline |
| SN-FR-153 | The system shall provide a support contact channel and ticket record | R4 | Deferred |
| SN-FR-154 | The system shall log errors with correlation identifiers for support diagnostics | R1 | Baseline |

---

## 6. NON-FUNCTIONAL REQUIREMENTS

| ID | Requirement | Target | Verification |
|---|---|---|---|
| SN-NFR-001 | Lesson start time on a 3G-class connection | Under 4 seconds to first frame for adaptive streams | Test |
| SN-NFR-002 | Catalogue page server response | p95 under 800 ms at target load | Test |
| SN-NFR-003 | Availability | 99.5% monthly for public and learner surfaces | Analysis |
| SN-NFR-004 | Concurrent learners supported at launch | 500 concurrent lesson sessions without errors; server p95 ≤ 2 000 ms and client p95 ≤ 3 000 ms at 500 in flight (the ≤ 300 ms payload target applies to a single read) | Test |
| SN-NFR-005 | Data durability | No loss of financial or entitlement records; RPO ≤ 15 minutes | Analysis + drill |
| SN-NFR-006 | Recovery time objective | RTO ≤ 4 hours for a database restore | Drill |
| SN-NFR-007 | Accessibility | WCAG 2.1 AA for core learner flows | Inspection + test |
| SN-NFR-008 | Responsive support | 320 px to 1920 px viewport widths | Demonstration |
| SN-NFR-009 | Browser support | Last two versions of Chrome, Safari, Firefox, Edge; Android Chrome | Test |
| SN-NFR-010 | Security | All user data access authorised server-side; RLS on every user table | Inspection + test |
| SN-NFR-011 | Money precision | Integer minor units with explicit currency; no floating-point arithmetic | Inspection |
| SN-NFR-012 | Audit retention | Audit and financial records retained ≥ 7 years | Analysis |
| SN-NFR-013 | Scalability headroom | Architecture supports 10× launch traffic without redesign | Analysis |
| SN-NFR-014 | Observability | Every server error traceable by request identifier | Demonstration |
| SN-NFR-015 | Email deliverability | Authenticated sending domain; bounce and complaint monitoring | Test |
| SN-NFR-016 | Privacy | Personal data minimised; export and deletion supported per policy | Inspection |
| SN-NFR-017 | SEO | Published course pages indexable and shareable with metadata | Demonstration |
| SN-NFR-018 | Content protection | Commercial video served only via short-lived signed URLs | Test |

---

## 7. ACCEPTANCE CRITERIA BY RELEASE

### 7.1 Release 1 acceptance

1. A new visitor can register, verify email, log in, enrol in a free course, complete lessons and see progress.
2. Anonymous users can browse the catalogue and view course detail pages without accessing lesson content.
3. Direct lesson URL access without entitlement is refused and logged.
4. An administrator can create a course with chapters and lessons, publish it, and unpublish it.
5. Every admin action appears in the audit log.
6. Verification and reset emails are delivered to real inboxes.
7. Core flows pass accessibility and responsive checks defined in the test plan.

### 7.2 Release 2 acceptance

1. A user can apply for instructor status and receive an outcome notification.
2. An approved instructor can create, submit and (once approved) publish a free and a paid course.
   *The paid half was deferred to R3 by SN-DEC-019 (approved 2 December 2026); SN-ICA-001 D2 keeps every instructor
   course free until R3 brings the order path.*
3. A moderator can approve, reject or request changes with a recorded reason.
4. Instructor analytics show enrolments and completions for owned courses only.
5. No instructor can access another instructor's courses, students or data.

### 7.3 Release 3 acceptance

1. A learner can pay for a course by card and by transfer; entitlement is granted only after server-side verification.
2. Replayed or duplicated webhooks do not duplicate entitlements or ledger entries.
3. Commission is recorded per sale and instructor earnings match the configured split exactly.
4. An instructor can request a withdrawal above the minimum; an administrator can approve and record payout.
5. A refund produces a reversal entry and corrects the instructor balance.
6. Monthly settlement reconciliation matches provider payout totals.

### 7.4 Release 4 acceptance

1. A referral link records clicks, attributes a new registration and qualifies after verification.
2. Reaching the threshold unlocks the configured lessons permanently.
3. Self-referral and duplicate attribution are refused.
4. Reviews are possible only with an entitlement and are visible with aggregate rating.
5. Certificates are issued on completion and verify publicly by reference.
6. Adverts appear only in eligible free areas.

---

## 8. OUT OF SCOPE FOR THIS PRD

This PRD's numbered requirements cover Releases 1–4. The Product Owner approved the Studio Vision expansion on
18 December 2026 (SN-CR-011): Releases 5–10 add Free Tools, AI and prepaid AI credits, AI Design Studio, Knowledge
Library, moderated Community and opt-in portfolios, Opportunities, Daily Challenges, a funded free-course reward
pool and growth candidates. The full scope is in [PRODUCT-SCOPE](../01-PROJECT-FOUNDATION/PRODUCT-SCOPE.md) §3.4–3.9
and the integration map in [SN-SIP-001](../09-IMPLEMENTATION-ROADMAP/SN-SIP-001-STUDIO-VISION-INTEGRATION-PLAN.md).
Their module requirements and traceability rows are written in the specifications that open each phase
(P14-1…P18-1); until then they are planned scope and not build authority. The new modules stay out of the R1–R4
build.

Still out of scope for the whole product: native mobile apps before R10, live classes, subscriptions and
multi-currency before R10, corporate accounts before R10, white-labelling, an open unmoderated global social feed,
paid standalone digital-product sales, cash wallet balances and crypto payments. See
[PRODUCT-SCOPE](../01-PROJECT-FOUNDATION/PRODUCT-SCOPE.md).

---

## 9. DECISIONS AFFECTING THIS PRD — ALL APPROVED 15 NOVEMBER 2026

> The following are now **binding values**, not questions: commission **25%**; preview **2 chapters**; referral
> threshold **5**; settlement **7 days**; minimum withdrawal **₦5,000** by bank transfer with finance approval;
> refunds **7 days / ≤ 30% consumption**; **lifetime** access on purchase; support ticketing **deferred**.
> Payment provider: **Paystack**. Streaming: **YouTube for free and preview content, protected provider for paid
> courses**. Source: [Decision Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md) SN-DEC-REG-001
> v3.0.

| Ref | Question | Effect on PRD |
|---|---|---|
| A4 | Default commission | SN-FR-082, SN-FR-144 |
| B1/B3 | Preview chapters and referral threshold | SN-FR-044, SN-FR-106 |
| D2 | Settlement holding period | SN-FR-084 |
| D3 | Minimum withdrawal and methods | SN-FR-090, SN-FR-092 |
| D5 | Refund window and conditions | SN-FR-077 |
| E2 | Lifetime access default | SN-FR-042 |
| G3 | Support ticketing | SN-FR-153 |

---

## 10. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Project Sponsor | | |
| | Technical Lead | | |
