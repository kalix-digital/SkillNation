# Product Scope — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-PSC-001 |
| Title | Product Scope |
| Version | 2.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 23 December 2026 |
| Related | SN-PVS-001, SN-PRD-001, SN-RDM-001, SN-REL-001, SN-CR-REG-001, SN-SIP-001 |

---

## 1. PURPOSE AND SCOPE RULE

This document fixes the boundary of the SkillNation product. Anything not listed as in scope is out of scope
and requires a change request to enter.

Scope is expressed in three rings:

1. **Release 1 scope** — the first shippable platform.
2. **Committed later scope** — documented and planned for Releases 2–5.
3. **Excluded scope** — deliberately not built, with the reason recorded.

**Change 18 December 2026 (SN-CR-011):** the Product Owner approved the Studio Vision expansion. Releases 5–9
are added below as committed scope (each feature still needs its own specification and gate before build), the
former Release 5 growth candidates move to Release 10, and the excluded list is revised per SN-DEC-020…039.
The full mapping is in [SN-SIP-001](../09-IMPLEMENTATION-ROADMAP/SN-SIP-001-STUDIO-VISION-INTEGRATION-PLAN.md).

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

### 3.4 Release 5 — Productivity (SN-MOD-021, SN-MOD-022, SN-MOD-026)

- Academy groups above categories (Academic, Technology, Vocational, Business, Creative, Language, Islamic
  Education), managed in admin, with mapped current categories and public academy pages.
- Free Tools hub with an admin-controlled catalogue; first 20 tools across education, business, documents, career,
  technology and practical work, with documented calculation rules and tests. Tools work without an account and
  store no personal data by default.
- Knowledge Library of free, licensed or SkillNation-authored resources with categories, tags, search, preview and
  download; no paid resource sales (SN-DEC-025).
- Downloadable lesson resources in courses (SN-DEC-035).
- Admin-managed blog moved into content management and linked with the Library (SN-DEC-036).
- Homepage and navigation refresh as a discovery hub; sections render only with real data.

### 3.5 Release 6 — SkillNation AI (SN-MOD-023, SN-MOD-024)

- Shared AI platform: provider adapter, model and preset configuration, prompt management, conversation history,
  usage metering, rate limits, cost tracking, safety controls and feature flags.
- General AI Assistant and specialised assistants delivered as presets of the same orchestrator (Writing, Study,
  Mathematics, Business, CV, Presentation, Document, Coding, Research, Translation, Image, Design routing).
- AI credits: prepaid, non-cash, non-withdrawable, non-transferable usage credits in a separate credit ledger; valid
  12 months with clear notice; refunds only where law requires; purchased in NGN through the existing checkout.
- Admin AI management: models, presets, limits, credit packages, consumption and cost reports.
- P15-1 drafted SN-ADR-027…029 (Proposed, pending Product Owner approval): OpenAI API as primary provider behind an `AiProvider` port with Gemini as evaluated alternative; prepaid credits at 1 credit = ₦1.00 of usage value in a separate append-only ledger with 12-month expiry and no cash-out; layered safety, data-processing terms and age rules (13+, guardian consent under 18, under-18 text-only limits).

### 3.6 Release 7 — AI Design Studio (SN-MOD-025)

- Five modes: text-only design creation, existing-design analysis, precision editing, reference-based creation and
  design consultation.
- Structured, editable design document (canvas, layers, text, images, shapes, fonts, colours, positions, effects,
  locked elements); real-text hybrid renderer; exports to PNG, JPG and PDF; version history; templates.
- Editable / Protected / Optional classifications for precise edits, before-and-after comparison, and honest limits
  for flattened images. Arabic and right-to-left text support.
- A separately deployed image/AI worker only after an approved ADR; preview QA corpus of test designs.
- P16-1 drafted [SN-FS-STU-001](../05-FUNCTIONAL-SPECIFICATIONS/AI-DESIGN-STUDIO.md), [SN-DSS-001](../03-SOFTWARE-ENGINEERING/DESIGN-STUDIO-TECHNICAL-SPEC.md) and SN-ADR-030…033 (Proposed, pending approval): structured design document and shared real-text renderer, stateless Python image/render worker behind signed job dispatch, private content-addressed assets and a licensed self-hosted font registry, and retention with Editable/Protected/Optional regions and diff flags.

### 3.7 Release 8 — Community and Opportunities (SN-MOD-027, SN-MOD-028)

- Moderated interest communities: posts, comments, reactions, reporting, guidelines, community moderator role and
  admin moderation queue. No open global feed (SN-DEC-021).
- Opt-in public learner portfolio showing chosen achievements; private by default.
- Opportunities: jobs, scholarships, internships, grants, competitions, fellowships and programmes with expiry
  dates, verification status, reporting and external application links. Admins publish and verify first; verified
  partners follow later (SN-DEC-037).
- P17-1 drafted [SN-FS-COM-001](../05-FUNCTIONAL-SPECIFICATIONS/COMMUNITY.md) and [SN-FS-OPP-001](../05-FUNCTIONAL-SPECIFICATIONS/OPPORTUNITIES.md) (Draft, pending approval) and [SN-LEG-006](../08-LEGAL-AND-COMPLIANCE/COMMUNITY-GUIDELINES-AND-MODERATION-POLICY.md) (Community Guidelines and Moderation Policy): moderated interest groups only with no global feed, 18+ posting (under-18 read-only), text-only posts and comments, reporting with auto-hide at three reporters, recorded moderation and appeals to a different Administrator; and a staff-verified, admin-published Opportunities board with expiry dates, https-only external apply links, trust notices, reporting and no application collection.

### 3.8 Release 9 — Challenges, Portfolios and Rewards (SN-MOD-029, SN-MOD-030)

- Daily learning and productivity challenges with real validation, points, badges, notifications and anti-abuse
  rules.
- Opt-in public portfolio sharing for courses, certificates, badges, designs and skills.
- Free-course reward pool, only after a finance specification: ring-fenced pool funded solely from money actually
  received (ads, sponsorships, grants); eligibility from real learning events and fraud checks; ledger-backed
  distributions; no payout promise before funding (SN-DEC-024).

### 3.9 Release 10 — Growth and expansion (former Release 5 candidates)

- Corporate training accounts and seats.
- Course subscriptions and membership plans.
- Native mobile applications.
- Multi-currency pricing and international payment providers (Flutterwave later only if a clear need appears;
  Paystack remains the provider, SN-DEC-026).
- Advanced instructor promotional services and cohort analytics; manual assignment grading.

Release 10 items remain **candidates**. Each requires its own specification, business case and gate before it
enters delivery.

---

## 4. EXCLUDED FROM ALL PLANNED RELEASES

| Excluded item | Reason |
|---|---|
| Live classes, webinars, scheduled video sessions | Different operational and infrastructure model |
| White-label / multi-tenant platform sales | Changes the product into infrastructure for third parties |
| Paid standalone digital product store | Different tax and delivery model; the Knowledge Library holds free licensed or authored resources only (SN-DEC-025) |
| Crypto payments or cash wallet balances | Regulatory and financial risk; provider settlement is used instead. AI credits are non-cash prepaid usage credits with a 12-month expiry (SN-DEC-022) |
| Native desktop applications | No validated demand |
| Native mobile apps before R10 | Web-first constraint |
| Open unmoderated global social feed | Moderation and safety burden; Community is limited to moderated interest groups with opt-in portfolios (SN-DEC-021) |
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
| Manual assignment grading | Deferred | Approved E4: assignments deferred beyond R4; SN-DEC-035 keeps assignments and manual grading deferred beyond R9 |
| Course discussion threads | Superseded | Replaced by moderated interest communities in Release 8 (SN-DEC-021) |
| Paid resource sales | Deferred | SN-DEC-025: Library holds free licensed or authored resources only |
| Affiliate income, corporate training, paid design services | Deferred | SN-DEC-039: allowed first are courses, commission, ads, AI credits and sponsorships/partnerships |
| Cash wallet balances | Excluded | SN-DEC-022: AI credits are non-cash usage credits; My Wallet shows real receipts and credits only |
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
| Academy groups | Catalogue (Academies) | Read via service |
| Tool registry and usage | Free Tools | Read via service |
| AI sessions, runs and usage | AI Platform | Read via service |
| AI credit accounts and entries | AI Credits | Append only through credit service |
| Design projects, versions, assets, exports | Design Studio | Read via service |
| Library resources and categories | Knowledge Library | Read published projections |
| Communities, posts, comments, reports | Community | Read via service |
| Opportunities and verification | Opportunities | Read published listings |
| Challenges, badges, portfolios | Engagement | Read via service |
| Reward pools and distributions | Rewards / Financial Ledger | Append through service |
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
