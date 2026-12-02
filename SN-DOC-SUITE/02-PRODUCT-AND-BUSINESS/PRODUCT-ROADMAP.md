# Product Roadmap — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-RDM-001 |
| Title | Product Roadmap |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner (Kalix Digital Solutions) |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PRD-001, SN-REL-001, SN-IMP-001, SN-BM-001 |

---

## 1. PURPOSE AND HORIZON MODEL

This roadmap sequences product capability across five releases. It expresses **order and dependency**, not
calendar promises: dates are set in the [Release Plan](../09-IMPLEMENTATION-ROADMAP/RELEASE-PLAN.md) after
Gate G-11.

```
R1 Core Learning ──► R2 Instructor Marketplace ──► R3 Payments & Finance
      ──► R4 Engagement & Monetisation ──► R5 Growth & Expansion
```

Rule: a later release may not absorb a security, access-control or financial-integrity item from an earlier
release. Those are permanent commitments from R1 onward.

---

## 2. RELEASE 1 — CORE LEARNING PLATFORM

**Theme:** a credible place to learn, with a catalogue Kalix controls.
**Primary users:** visitors, learners, administrators.

| Capability | Modules | Key requirements |
|---|---|---|
| Public website, brand pages, static content | SN-MOD-001, SN-MOD-018 (basic) | SN-FR-001…005 |
| Registration, verification, login, reset, profile | SN-MOD-002 | SN-FR-010…017 |
| Learner dashboard, enrolments, learning history | SN-MOD-003 | SN-FR-020…022 |
| Course structure, lesson types, progress, resumption | SN-MOD-004 | SN-FR-030…036 |
| Catalogue, search, filters, course detail | SN-MOD-005 | SN-FR-040…045 |
| Entitlements and access enforcement | SN-MOD-004/005 | SN-FR-033…034, SN-FR-042…043 |
| Platform-owned course administration | SN-MOD-017 | SN-FR-141…143, SN-FR-148 |
| Transactional email and in-app notifications | SN-MOD-015 | SN-FR-130…131, 134 |
| Basic operational reporting | SN-MOD-019 | SN-FR-151 |
| Audit logging | SN-MOD-017 | SN-FR-143 |

**Exit criteria:** a learner can register, learn free content with tracked progress, and be denied access to
content they are not entitled to. Administrators can operate the catalogue from the console.

**Deliberately absent:** instructor onboarding, payments, referrals, reviews, certificates, quizzes. Paid course
pages may exist but purchases are disabled until R3.

---

## 3. RELEASE 2 — INSTRUCTOR MARKETPLACE

**Theme:** third-party supply, under control.
**Primary users:** prospective instructors, approved instructors, moderators.

| Capability | Modules | Key requirements |
|---|---|---|
| Instructor application and review | SN-MOD-006 | SN-FR-050…055, 058 |
| Instructor dashboard and analytics | SN-MOD-006 | SN-FR-057 |
| Course authoring (chapters, lessons, media, pricing) | SN-MOD-007 | SN-FR-060…063 |
| Submission, moderation, lifecycle states | SN-MOD-007 | SN-FR-064…068 |
| Instructor-owned free and paid courses | SN-MOD-005/007 | SN-FR-056 |
| Downloadable resources attached to lessons | SN-MOD-004 | SN-FR-037 |
| Basic CMS for static pages | SN-MOD-018 | SN-FR-150 |
| Instructor-facing notifications | SN-MOD-015 | SN-FR-053, 132 |

**Exit criteria:** an approved instructor publishes a free and a paid course; a moderator can reject a
submission with a reason; no instructor can see another instructor's data.

*The paid half of the first criterion is proposed for deferral to R3 in [SN-DEC-019](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/SN-DEC-019-R2-PAID-COURSE-WAIVER.md),
which reconciles this sentence with the "purchases are disabled until R3" rule in §2 and with SN-ICA-001 D2. It is
pending the Product Owner's signature; until it is signed this criterion stands as written.*

**Dependency:** payment provider onboarding should complete during this release so R3 is not blocked.

---

## 4. RELEASE 3 — PAYMENTS AND FINANCIAL MANAGEMENT

**Theme:** money that can be trusted.
**Primary users:** buyers, instructors, finance, administrators.

| Capability | Modules | Key requirements |
|---|---|---|
| Order creation and checkout | SN-MOD-009 | SN-FR-070…071 |
| Server-side verification and idempotent fulfilment | SN-MOD-009 | SN-FR-072…075 |
| Receipts and purchase history | SN-MOD-009/003 | SN-FR-076, SN-FR-024 |
| Append-only ledger and balances | SN-MOD-010 | SN-FR-080…086 |
| Instructor earnings and statements | SN-MOD-010 | SN-FR-083…084 |
| Withdrawals with approval and payout recording | SN-MOD-011 | SN-FR-090…095 |
| Refunds and reversals | SN-MOD-009/010 | SN-FR-077 |
| Finance reporting and reconciliation | SN-MOD-019 | SN-FR-085, SN-FR-152 |
| Commission and policy configuration | SN-MOD-017 | SN-FR-144, SN-FR-146 |

**Exit criteria:** a paid purchase produces exactly one entitlement and one balanced set of ledger entries; a
refund correctly reverses; an instructor withdraws to a verified bank account; monthly reconciliation matches
provider settlement.

**Hard gate:** paid course sales remain disabled for learners until the TDD financial and security suites pass.

---

## 5. RELEASE 4 — ENGAGEMENT AND MONETISATION

**Theme:** growth loops and completion credibility.
**Primary users:** learners, instructors, marketing.

| Capability | Modules | Key requirements |
|---|---|---|
| Referral links, attribution, qualification | SN-MOD-008 | SN-FR-100…105, 108 |
| Referral thresholds and fraud review | SN-MOD-008/017 | SN-FR-106…107 |
| Preview chapters for restricted free courses | SN-MOD-005 | SN-FR-044 |
| Reviews and ratings | SN-MOD-016 | SN-FR-110…113 |
| Certificates and public verification | SN-MOD-014 | SN-FR-120…124, SN-FR-006 |
| Quizzes with pass marks | SN-MOD-013 | SN-FR-038 |
| Advertising in free areas | SN-MOD-012 | SN-FR-007, SN-FR-147 |
| Notification preferences and centre | SN-MOD-015 | SN-FR-133 |
| Advanced analytics | SN-MOD-019 | SN-FR-151/152 extension |

**Exit criteria:** a referral link converts a verified new account and unlocks the configured lessons; reviews
appear only from entitled learners; certificates are issued and verify publicly; adverts appear only in eligible
placements.

---

## 6. RELEASE 5 — GROWTH AND EXPANSION (CANDIDATES)

**Theme:** new markets, new buyers, new surfaces.
**Status:** candidates only — each needs a change request and its own specification update.

| Candidate | Value | Prerequisite |
|---|---|---|
| Corporate training accounts | Higher-value B2B revenue | Billing entity, seat management, invoicing |
| Course subscriptions / memberships | Recurring revenue | Entitlement model extension |
| Native mobile applications | Better mobile experience | API stabilisation |
| Multi-currency and international providers | Diaspora and regional expansion | Currency and tax model |
| Learning communities and discussion | Retention and engagement | Moderation capacity |
| Instructor promotional services | Additional revenue | Marketplace scale |
| Advanced analytics and cohort reporting | Content investment decisions | Data volume |
| Manual assignment grading | Deeper learning outcomes | Instructor capacity |

---

## 7. CROSS-CUTTING COMMITMENTS (EVERY RELEASE)

| Commitment | Evidence |
|---|---|
| Server-side authorisation and RLS | Security tests per release |
| Audit logging of privileged actions | Audit log review per release |
| Entitlement correctness | Access test suite green |
| Financial integrity | Ledger tests and reconciliation |
| Accessibility and responsiveness | Accessibility checks in definition of done |
| Documentation updated | Documents revised with each release |

---

## 8. DEPENDENCIES AND CRITICAL PATH

| Dependency | Affects | Mitigation |
|---|---|---|
| Payment provider onboarding | R3 | Start during R2 |
| Video streaming provider selection (ADR-009) | R1 content load | Decide before first paid course |
| Legal review of policies | Launch | Stage 9 before G-11 |
| Instructor beta cohort | R2 quality | Recruit during R1 |
| Background job capability (ADR-010) | R1 email reliability, R3 reconciliation | Decide during R1 |
| Design system finalisation | R1 UI | Stage 5 before build start |

---

## 9. WHAT COULD CHANGE THIS ROADMAP

| Trigger | Effect |
|---|---|
| Referral fraud at scale | R4 referral feature paused; thresholds hardened |
| Low paid conversion | Pricing experiments promoted ahead of R4 extras |
| Instructor supply shortfall | Kalix content production increases; R2 recruitment extended |
| Provider limitations (payouts, webhooks) | Provider switch; R3 re-planned |
| Regulatory change | Compliance work inserted ahead of growth work |

Changes enter through the [Change Request Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/CHANGE-REQUEST-REGISTER.md).

---

## 10. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Project Sponsor | | |
| | Technical Lead | | |
