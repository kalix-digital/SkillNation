# Product Scope — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-PSC-001 |
| Title | Product Scope |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PVS-001, SN-PRD-001, SN-RDM-001, SN-REL-001, SN-CR-REG-001 |

---

## 1. PURPOSE AND SCOPE RULE

This document fixes the boundary of the SkillNation product. Anything not listed as in scope is out of scope
and requires a change request to enter.

Scope is expressed in three rings:

1. **Release 1 scope** — the first shippable platform.
2. **Committed later scope** — documented and planned for Releases 2–5.
3. **Excluded scope** — deliberately not built, with the reason recorded.

---

## 2. IN SCOPE — RELEASE 1: CORE LEARNING PLATFORM

### 2.1 Public website (SN-MOD-001)

- Home page with brand hero, value proposition, category entry points and featured courses.
- Course catalogue listing with search, category filter and price filter (free / paid).
- Course detail page: description, curriculum outline, instructor summary, price, enrolment call to action,
  ratings placeholder behaviour per [Review System](../05-FUNCTIONAL-SPECIFICATIONS/OTHER-MODULES.md) deferral.
- Static content pages: about, contact, help/FAQ, terms, privacy.
- Responsive design for mobile, tablet and desktop; dark-mode-first theme per
  [DESIGN-SYSTEM](../04-UI-UX-DESIGN/DESIGN-SYSTEM.md).

### 2.2 Authentication and identity (SN-MOD-002)

- Registration with name, email and password; email verification.
- Login, logout, password reset.
- One account with multiple capabilities (learner + prospective instructor).
- Session handling and protected route access.
- Profile management: display name, avatar, bio, password change.

### 2.3 Student management (SN-MOD-003)

- Student dashboard: enrolled courses, continue learning, progress summary.
- Enrolment records and their relationship to entitlements.
- Learning history and certificate visibility once certificates exist.

### 2.4 Learning management (SN-MOD-004)

- Course structure: course → chapter → lesson.
- Lesson content types: video (streamed), text/rich text, image, downloadable resource (file reference).
- Lesson completion marking and automatic progress persistence.
- Sequential or free navigation per course setting (default: free navigation with recommended order).
- Access enforcement at lesson level, based on entitlements.

### 2.5 Course marketplace (SN-MOD-005)

- Browse, search, filter and sort courses.
- Free enrolment flow and paid purchase entry point (paid flow completes in R3; R1 supports platform-owned
  free courses and a payment-pending state that is switched on in R3).
- Category taxonomy managed by administrators.
- Course visibility states: draft, in review, approved, published, unpublished, archived.

### 2.6 Entitlements and access control (foundation of SN-MOD-004/005)

- Enrolment record ≠ access entitlement. Entitlements are separate, explicit records with a source
  (free, purchase, referral unlock, manual grant) and a validity rule.
- Server-side verification for every gated resource.

### 2.7 Administration (initial SN-MOD-017)

- Administrator authentication and role assignment.
- User list with search, status and role management.
- Course list with publish/unpublish and moderation actions.
- Category management.
- Platform settings: site metadata, commission default (stored, not yet used for payouts), feature flags.
- Audit log for administrative actions.

### 2.8 Notification (initial SN-MOD-015)

- Transactional email for verification, password reset, enrolment confirmation and administrative notices.
- In-app notification records for the events above.

### 2.9 Analytics (initial SN-MOD-019)

- Basic operational reporting: registrations, enrolments, lesson completions, course views.

---

## 3. IN SCOPE — LATER RELEASES (COMMITTED)

### 3.1 Release 2 — Instructor marketplace (SN-MOD-006, SN-MOD-007)

- Instructor application with profile, expertise and identity information.
- Administrative review, approval and rejection with reasons.
- Instructor dashboard: courses, students, performance, earnings placeholder.
- Course authoring: create course, chapters, lessons, upload media and resources, set price and settings.
- Submission for review; moderation with approve / reject / request changes.
- Instructor-owned free and paid courses.
- Instructor analytics: enrolments, completions, revenue once R3 lands.

### 3.2 Release 3 — Payments and financial management (SN-MOD-009, SN-MOD-010, SN-MOD-011)

- Payment provider integration (primary provider decided in Group D).
- Server-side verification: provider webhook plus server-side transaction lookup.
- Order and transaction records; idempotent fulfilment.
- Append-only financial ledger: sale, platform commission, instructor earning, refund reversal, payout.
- Instructor earnings view with settlement state.
- Withdrawal requests with minimum amount, review and payout processing.
- Refund handling with ledger reversals.
- Administrative financial controls and reconciliation reports.

### 3.3 Release 4 — Engagement and monetisation (SN-MOD-008, SN-MOD-012, SN-MOD-013, SN-MOD-014, SN-MOD-016)

- Referral engine: referral links, click tracking, attributed registrations, qualified referrals, unlock
  threshold, fraud controls, permanent unlock.
- Advertisement system for eligible free-learning areas, configurable and excluded from premium experiences.
- Reviews and ratings, restricted to enrolled or purchasing learners.
- Certificates: generation on completion conditions, unique verification reference, public verification page.
- Quizzes and assignments: question types, attempts, pass marks, grading (auto; manual grading optional).
- Notification expansion: in-app centre, email templates, event-driven delivery.
- Advanced analytics: funnel, cohort, revenue and content performance reporting.

### 3.4 Release 5 — Growth and expansion (candidates, not committed features)

- Corporate training accounts and seats.
- Course subscriptions and membership plans.
- Native mobile applications.
- Multi-currency pricing and international payment providers.
- Learning communities and discussion.
- Advanced instructor tools and promotional services.

Release 5 items are **candidates**. Each requires a change request, a documented specification update and a gate
before it enters delivery.

---

## 4. EXCLUDED FROM ALL PLANNED RELEASES

| Excluded item | Reason |
|---|---|
| Live classes, webinars, scheduled video sessions | Different operational and infrastructure model |
| White-label / multi-tenant platform sales | Changes the product into infrastructure for third parties |
| Standalone digital product store (templates, e-books) | Not a course; different tax and delivery model |
| Crypto payments or platform-held wallet balances | Regulatory and financial risk; provider settlement is used instead |
| Native desktop applications | No validated demand |
| Native mobile apps before R5 | Web-first constraint |
| Social feed / public posting | Not required for learning outcomes; moderation burden |
| In-platform voice/video calling with instructors | Support and safety burden; ticketing covers the need |
| Automated content piracy DRM beyond signed streaming URLs | Cost disproportionate at launch; see risk SN-RSK-005 |
| Multi-language interface at launch | English only for R1–R3 |

---

## 5. DEFERRED WITHIN IN-SCOPE AREAS

These are in the product's direction but are not committed to a specific release:

| Item | Status | Note |
|---|---|---|
| Subscription pricing | Deferred | Approved A5: subscriptions deferred to R5 |
| Discount codes and coupons | Deferred | Approved A2/A5: not in R1–R3 |
| Manual assignment grading | Deferred | Approved E4: assignments deferred beyond R4 |
| Course discussion threads | Deferred | Approved G5: deferred beyond R4 |
| Instructor-to-student messaging | Deferred | Approved G5: deferred beyond R4 |
| Administrator impersonation | Deferred | Approved: not available at launch; high-risk feature requiring explicit approval |
| Support ticketing system | Deferred | Approved G3: contact form at launch, ticketing revisited after R3 |

---

## 6. SCOPE BOUNDARIES BY DATA OWNERSHIP

To prevent scope creep inside the codebase, module data ownership is fixed:

| Data | Owning module | Other modules may |
|---|---|---|
| Users, credentials, sessions | Authentication | Read identity references only |
| Learner profile, enrolments | Student Management | Read via service |
| Courses, chapters, lessons, media references | Course Management | Read published projections |
| Entitlements | Course Management / Access | Read via access service |
| Orders, transactions, provider events | Payment Engine | Read via service |
| Ledger entries | Financial Ledger | Append only through ledger service |
| Referral attribution and qualification | Referral Engine | Read qualification status |
| Certificates | Certificate System | Read via service |
| Audit records | Admin/Platform | Append only |

Cross-module direct table writes are prohibited and are checked in the
[Architecture Decision Register](../03-SOFTWARE-ENGINEERING/ARCHITECTURE-DECISION-REGISTER.md).

---

## 7. SCOPE CONTROL PROCEDURE

1. Any request adding, removing or changing scope is raised as SN-CR-nnn in the
   [Change Request Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/CHANGE-REQUEST-REGISTER.md).
2. The request states: description, business justification, affected modules, affected documents, impact on
   schedule, cost and risk, and whether it displaces existing committed scope.
3. Product Owner decides priority; Sponsor decides if it changes cost, release content or launch date.
4. On approval, affected documents are updated to the next major version and the traceability matrix is updated.
5. Deferred requests remain open in the register with a review date.

**Rule:** no new feature enters a release in progress unless it is a defect fix or an approved change that
removes other scope of equal size.

---

## 8. SCOPE ASSUMPTIONS

Scope assumes:

- The primary provider supports NGN cards, transfers and USSD, plus webhooks with signature verification.
- Supabase Auth, Postgres and Storage are acceptable for launch scale (see
  [ASSUMPTIONS-REGISTER](ASSUMPTIONS-REGISTER.md) SN-ASM-004).
- Free and preview video is delivered from YouTube (unlisted); paid video is delivered by a protected provider that
  issues signed, time-limited playback URLs (SN-ADR-009 accepted 16 Nov 2026).
- Course content is produced in-house for R1; instructor supply starts in R2.

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | |
| | Product Owner | | |
