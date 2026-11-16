# Implementation Plan — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-IMP-001 |
| Title | Implementation Plan |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead / Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-REL-001, SN-RTM-001, SN-EST-001, SN-DOD-001, SN-PLC-001 |

---

## 1. PURPOSE AND AUTHORISATION

This plan describes how SkillNation will be built once implementation is authorised. It does **not** authorise
implementation. Authorisation is granted only at Gate G-11 after the sponsor approves this plan and the
documentation suite passes its consistency audit.

---

## 2. DELIVERY APPROACH

| Aspect | Approach |
|---|---|
| Model | Sequential releases (R1–R5) with iterative cycles inside each release |
| Cycle length | 2 weeks (proposed), each ending in a demonstrable increment |
| Team | Small cross-functional team: 1–2 engineers, 1 designer (part-time), QA shared, product owner |
| Environments | Local → preview → staging → production ([ENVIRONMENT-STRATEGY](../07-DEVOPS-AND-DEPLOYMENT/ENVIRONMENT-STRATEGY.md)) |
| Quality | Definition of Ready and Done enforced; quality gates per release |
| Documentation | Updated as part of each increment; no behaviour ships undocumented |

### 2.1 Cycle shape

| Day | Activity |
|---|---|
| 1 | Planning: select items meeting Definition of Ready; confirm acceptance criteria |
| 2–8 | Design, implement, test (TDD for domain logic); daily async updates |
| 9 | Integration, staging deploy, security and accessibility checks |
| 10 | Demo, review, retrospective, document updates |

---

## 3. WORK BREAKDOWN — RELEASE 1

| # | Workstream | Key outputs |
|---|---|---|
| 1.1 | Project setup | Repository structure, CI pipeline, environments, design tokens, base layout |
| 1.2 | Identity | Registration, verification, login, reset, profile, session handling |
| 1.3 | Catalogue | Categories, course projections, listing, search, filters, course detail |
| 1.4 | Curriculum and delivery | Chapters/lessons, media integration, player, signed URLs |
| 1.5 | Enrolment and access | Enrolment, entitlements, access policy, progress, resumption |
| 1.6 | Administration | Admin shell, users, courses, categories, publish/unpublish, audit log |
| 1.7 | Notifications | Transactional email, in-app records, retry handling |
| 1.8 | Reporting | Basic operational dashboard |
| 1.9 | Content production | Four flagship courses authored and loaded |
| 1.10 | Hardening | Security matrix, performance tests, accessibility, runbooks |

---

## 4. WORK BREAKDOWN — RELEASE 2

| # | Workstream | Key outputs |
|---|---|---|
| 2.1 | Instructor applications | Form, review queue, decisions, notifications |
| 2.2 | Authoring | Course editor, chapters, lessons, reordering, autosave |
| 2.3 | Media pipeline | Upload intents, validation, processing states, resources |
| 2.4 | Moderation | Submission validation, review, decisions with reasons, re-review on structural edits |
| 2.5 | Instructor analytics | Course, student and completion metrics scoped by ownership |
| 2.6 | CMS | Static page editing, versioning |
| 2.7 | Payment preparation | Provider onboarding, sandbox integration scaffold (no live money) |

---

## 5. WORK BREAKDOWN — RELEASE 3

| # | Workstream | Key outputs |
|---|---|---|
| 3.1 | Orders and checkout | Order creation, provider init, checkout handoff, pending states |
| 3.2 | Verification | Webhook intake, signature validation, authoritative lookup, idempotent fulfilment |
| 3.3 | Ledger | Entry schema, append services, balance derivation, immutability enforcement |
| 3.4 | Earnings and settlement | Earnings states, settlement job, statements |
| 3.5 | Withdrawals | Requests, reservations, approval queue, payout recording |
| 3.6 | Refunds | Policy validation, provider refunds, reversals |
| 3.7 | Finance reporting | Reconciliation, exports, admin financial controls |
| 3.8 | Hardening | Financial test suite, replay/tamper tests, finance training |

---

## 6. WORK BREAKDOWN — RELEASE 4

Referral engine (codes, clicks, attribution, qualification, thresholds, unlocks, fraud signals, review), preview
access, reviews, certificates and public verification, quizzes, advertising placements, notification preferences,
advanced analytics.

---

## 7. DEPENDENCIES AND CRITICAL PATH

| Dependency | Blocks | Mitigation |
|---|---|---|
| ADR-009 streaming provider decision | R1 content load | Decide during cycle 1–2 |
| ADR-010 job mechanism | R1 email reliability | Decide during cycle 1 |
| Payment provider onboarding | R3 | Start in R2 |
| Provider sandbox credentials | R3 testing | Request at R2 start |
| Legal review of policies | Launch | Stage 9 before G-11 |
| Flagship course production | R1 launch | Start during cycle 1 |
| Instructor beta cohort | R2 | Recruit during R1 |

---

## 8. ROLES AND RESPONSIBILITIES

| Role | Responsibility |
|---|---|
| Product Owner | Priorities, acceptance, decisions, stakeholder communication |
| Technical Lead | Architecture, code quality, deployments, security |
| Engineers | Implementation, tests, documentation updates |
| Designer | Design system, screen specs, accessibility review |
| QA | Test planning and execution, release evidence |
| Finance Controller | Financial rules, reconciliation sign-off, payout process |
| Legal Reviewer | Policies and agreements before publication |

---

## 9. RISK CONTROLS DURING IMPLEMENTATION

| Risk | Control |
|---|---|
| Scope expansion | Change control; release scope frozen after planning |
| Financial defects | TDD for money logic; finance sign-off at R3 gate |
| Security gaps | Mandatory access matrix and RLS tests per release |
| Provider delays | Early onboarding; fallback provider documented |
| Knowledge concentration | Documentation-first practice; runbooks; pair review |
| Technical debt | Register with explicit repayment items per release |

---

## 10. DEFINITION OF DONE (SUMMARY)

A work item is done when: code reviewed and merged; tests written and passing; security and permission implications
handled; error and empty states implemented; accessibility checked; documentation updated; deployed to staging and
verified; acceptance criteria demonstrated to the Product Owner. Full version:
[DEFINITION-OF-READY-AND-DONE](DEFINITION-OF-READY-AND-DONE.md).

---

## 11. REPORTING

| Report | Audience | Frequency |
|---|---|---|
| Cycle summary | Delivery team | Every cycle |
| Release readiness | Product Owner, Sponsor | Per release |
| Risk and decision updates | Sponsor | Per gate |
| Financial reconciliation status | Finance, Sponsor | Monthly from R3 |

---

## 12. EXIT CRITERIA FOR IMPLEMENTATION PHASE

1. R1–R3 delivered and operating in production.
2. Financial reconciliation clean for three consecutive months.
3. No open S1/S2 defects.
4. Documentation suite updated to the delivered state.
5. Operational runbooks exercised at least once.

---

## 13. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor (authorises implementation) | | |
| | Product Owner | | |
| | Technical Lead | | |
