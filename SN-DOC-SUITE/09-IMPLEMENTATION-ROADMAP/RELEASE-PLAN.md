# Release Plan — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-REL-001 |
| Title | Release Plan |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-RDM-001, SN-IMP-001, SN-QG-001, SN-REL-HIST-001 |

---

## 1. PURPOSE

Define what each release contains, its acceptance criteria, its entry conditions, its launch checklist and how it is
verified and recorded. Dates are deliberately excluded: they are set at implementation planning after Gate G-11.

---

## 2. RELEASE OVERVIEW

| Release | Theme | Primary outcome | Entry condition |
|---|---|---|---|
| R1 | Core Learning Platform | Learners can register, discover and complete free courses with tracked progress | Gate G-11 passed |
| R2 | Instructor Marketplace | Approved instructors can author, submit and publish courses | R1 stable in production |
| R3 | Payments and Finance | Paid courses, ledger, earnings, withdrawals and refunds operate correctly | R2 stable; provider onboarding complete |
| R4 | Engagement and Monetisation | Referrals, reviews, certificates, quizzes and ads add growth and credibility | R3 reconciliation clean for one month |
| R5 | Growth and Expansion | Corporate, subscriptions, mobile, multi-currency candidates | R4 outcomes reviewed; new change requests approved |

---

## 3. RELEASE 1 — CORE LEARNING PLATFORM

**Included:** public website; registration, verification, login, reset, profile; learner dashboard; catalogue with
search/filter/sort; course detail; chapters and lessons; video/text/image delivery; progress and resumption;
enrolment and entitlements; admin console (users, courses, categories, publish, audit); transactional email;
basic reporting.

**Excluded:** instructor onboarding, payments, referrals, reviews, certificates, quizzes, ads.

**Acceptance criteria**

1. New learner registers, verifies, enrols in a free course and completes lessons in one session.
2. Anonymous and unentitled users cannot access gated lesson content or media.
3. Entitled users receive working signed URLs; expired URLs never show raw errors.
4. Administrator can create a course with chapters/lessons, publish, unpublish and see audit entries.
5. Verification and reset emails arrive within 2 minutes in staging tests.
6. Core flows pass accessibility and responsive checks.
7. Performance targets met (catalogue p95 ≤ 800 ms; first frame ≤ 4 s on throttled connection).

**Feature flags:** `feature_payments=false`, `feature_referrals=false`, `feature_ads=false`,
`feature_certificates=false`.

---

## 4. RELEASE 2 — INSTRUCTOR MARKETPLACE

**Included:** instructor application and review; approval notifications; instructor dashboard; course authoring with
autosave; media and resource upload; pricing with bounds; submission validation; moderation decisions; instructor
analytics scoped to ownership; CMS for static pages; instructor notifications.

**Acceptance criteria**

1. A verified user can apply and receive a decision with a reason.
2. An approved instructor publishes a free course and a paid course (paid purchases remain disabled).
   *Deferred by **SN-DEC-019, approved 2 December 2026**: for R2 this criterion is the free course, and the paid
   course belongs to R3 under its own criterion 1. SN-ICA-001 D2 keeps every instructor course `free` until an order
   path exists, so the paid half was not testable in R2 by design rather than by defect.*
3. An incomplete course cannot be submitted; blocking issues link to their fields.
4. An instructor cannot access another instructor's courses, students or earnings.
5. Structural edits to a published course trigger re-review.
6. Revocation unlists courses while preserving learner access.

**Feature flags:** payments still off; referrals off.

---

## 5. RELEASE 3 — PAYMENTS AND FINANCIAL MANAGEMENT

**Included:** orders and checkout; provider integration; webhook verification; authoritative lookup; idempotent
fulfilment; receipts and purchase history; append-only ledger; earnings and settlement; withdrawals with approval;
refunds and reversals; finance reporting and reconciliation; settings for commission and rules.

**Acceptance criteria**

1. Card and bank-transfer purchases fulfil correctly; entitlement granted only after verification.
2. Replayed and concurrent webhooks produce exactly one entitlement and one ledger set.
3. Commission split is exact at boundary prices; ledger entries immutable.
4. Withdrawal requires verified bank account and finance approval; payout recorded.
5. Refund reverses ledger and corrects instructor balance.
6. Reconciliation shows zero variance on the controlled dataset.
7. Non-finance staff cannot refund or approve payouts.

**Entry gate:** financial quality gate signed by Finance Controller.

---

## 6. RELEASE 4 — ENGAGEMENT AND MONETISATION

**Included:** referral codes, clicks, attribution, qualification, thresholds, unlocks, fraud signals and review;
preview access; reviews and ratings; certificates with public verification; quizzes; advertising in eligible free
areas; notification preferences; advanced analytics.

**Acceptance criteria**

1. Referral link converts a verified new account and counts toward the threshold.
2. Self-referral and duplicate attribution are refused.
3. Reaching the threshold unlocks permanently; later threshold changes do not revoke.
4. Reviews require entitlement; aggregates update immediately.
5. Certificates issue once and verify publicly without exposing personal data.
6. Ads never appear in a paid lesson player.
7. Required quizzes block completion until passed.

---

## 7. RELEASE 5 — GROWTH AND EXPANSION (CANDIDATES)

Each candidate requires a change request, specification update and gate. Candidates: corporate accounts,
subscriptions, native mobile apps, multi-currency and international providers, communities, instructor promotional
services, advanced cohort analytics, manual assignment grading.

---

## 8. LAUNCH CHECKLIST (EVERY RELEASE)

| # | Item |
|---|---|
| 1 | Release gate evidence complete |
| 2 | Migrations rehearsed and reversible or forward-fixable |
| 3 | Feature flags configured for intended state |
| 4 | Support briefed with known issues and scripts |
| 5 | Policies updated if user-facing terms changed |
| 6 | Monitoring dashboards and alerts active |
| 7 | Backup verified; rollback path documented |
| 8 | Post-deploy verification assigned and completed |
| 9 | Release history entry written |
| 10 | Stakeholder informed |

---

## 9. POST-LAUNCH REVIEW (EVERY RELEASE)

Within two weeks of each release: compare actual metrics with targets (conversion, completion, defects, support
volume, latency), record learnings, and update the roadmap and technical debt register.

---

## 10. COMMUNICATIONS

| Audience | Message | Timing |
|---|---|---|
| Learners | What is new, what changed | At release |
| Instructors | Authoring or earnings changes affecting them | At release, with guidance |
| Staff | Operational changes and scripts | Before release |
| Sponsor | Release outcome summary | Within 1 week |

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
