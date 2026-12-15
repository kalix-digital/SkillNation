# Release Plan — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-REL-001 |
| Title | Release Plan |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-RDM-001, SN-IMP-001, SN-QG-001, SN-REL-HIST-001, SN-SIP-001 |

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
| R5 | Productivity | Free Tools, Knowledge Library, academies hierarchy, admin blog, homepage hub | R4 outcomes reviewed; SN-CR-011 approved; R5 specs written in P14-1 |
| R6 | SkillNation AI | AI platform, Assistant presets, prepaid AI credits, admin controls | R5 stable; AI ADR and specs approved |
| R7 | AI Design Studio | Editable designs from text, five modes, precision editing, exports | R6 AI platform and credits stable; Studio spec and worker ADR approved |
| R8 | Community and Opportunities | Moderated interest groups, opt-in portfolios, verified opportunities | R5–R7 stable; community policy and legal review approved |
| R9 | Challenges, Portfolios and Rewards | Daily challenges, badges, portfolio sharing, funded free-course reward pool | R8 stable; reward finance spec approved |
| R10 | Growth and Expansion | Corporate, subscriptions, mobile, multi-currency candidates | R9 outcomes reviewed; new change requests approved |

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

## 7. RELEASES 5–10 — STUDIO VISION EXPANSION

Approved 18 December 2026 by SN-CR-011. Module specifications, data, API, UI, security and legal updates are written
in each phase-opening slice (P14-1…P18-1) before its build starts. Scope summary: PRODUCT-SCOPE §3.4–3.9;
integration map: SN-SIP-001.

### Release 5 — Productivity
**Included:** academies above categories; Free Tools hub and first 20 tools; Knowledge Library (free licensed or
authored resources only); downloadable lesson resources; admin-managed blog linked with Library; homepage and
navigation hub that shows real data only.
**Acceptance criteria**
1. Current categories map into academy groups and every existing course still opens.
2. The first 20 tools work without an account, match their documented calculation rules and pass unit tests.
3. Library resources are free and licensed/authored; search, tags and preview work; takedown path exists.
4. Admins manage academies, tools visibility, Library resources and blog posts without code changes.
5. Homepage sections disappear when they have no real data; no fake quotes, counters or forms.
**Entry gate:** SN-CR-011 approved; P14-1 specs approved.

### Release 6 — SkillNation AI
**Included:** shared AI platform; general Assistant; specialised assistants as presets; usage metering, limits and
cost tracking; prepaid AI credits (non-cash, 12-month expiry, separate ledger); admin AI management.
**Acceptance criteria**
1. Limits and credit balances are checked server-side before provider calls.
2. Every run records model, usage, cost, status and user; admin sees cost reports.
3. A credit purchase through checkout and its consumption reconcile; no withdrawal path exists.
4. Assistants share one orchestrator with preset instructions and guardrails; Design requests route to Studio.
5. Minor-account restrictions per SN-DEC-030 hold.
**Entry gate:** R5 stable; AI ADR and specs approved.

### Release 7 — AI Design Studio
**Included:** studio shell and projects; structured editable design document; real-text renderer; editable canvas;
five modes; Editable/Protected/Optional regions; comparison; exports; version history; admin Studio management.
**Acceptance criteria**
1. A text-only brief creates an editable design with real, accurate text; Arabic/RTL renders correctly.
2. Layers can be selected and edited; PNG/JPG/PDF exports match the canvas.
3. Precision edits change only authorised regions or explicitly flag that a flattened image prevents a guarantee.
4. Analysis and consultation reports do not change the image.
5. The QA corpus passes; credits and costs are recorded per run.
**Entry gate:** R6 stable; Studio spec and worker ADR approved.

### Release 8 — Community and Opportunities
**Included:** moderated interest communities (no open global feed); opt-in public portfolios; opportunities with
verification, expiry, reporting and external apply links; admins publish first.
**Acceptance criteria**
1. Posts, comments, reactions and reports work inside groups; moderators can act and every action is audited.
2. Portfolios are private by default and share only what the learner chose.
3. Opportunities show verification and expiry; expired unverified listings never appear publicly.
4. Rate limits and abuse tests pass; community guidelines and legal review are approved.
**Entry gate:** R7 stable; community policy, moderation model and legal review approved.

### Release 9 — Challenges, Portfolios and Rewards
**Included:** daily challenges with validated participation; points and badges; full opt-in portfolio sharing;
funded free-course reward pool with finance rules.
**Acceptance criteria**
1. Challenge completion is validated server-side; clicks alone earn nothing.
2. Portfolio sharing stays opt-in and privacy controls hold.
3. Reward distributions come only from a funded ring-fenced pool, with ledger entries and finance approval.
4. Every payout reconciles; no reward is promised on a page before money is received.
**Entry gate:** R8 stable; reward finance spec approved and finance sign-off recorded.

### Release 10 — Growth and Expansion (candidates)
Each candidate requires a change request, specification update and gate: corporate accounts, subscriptions,
native mobile apps, multi-currency and international providers, instructor promotional services, advanced cohort
analytics, manual assignment grading. Flutterwave is added only if a clear need appears (SN-DEC-026).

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
