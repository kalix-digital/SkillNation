# Project Decision Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-DEC-REG-001 |
| Title | Project Decision Register |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PDPR-001, SN-ADR-REG-001, SN-ASM-REG-001, SN-DOC-REG-001 |

---

## 1. PURPOSE

Record every project-level decision (business, scope, process, policy) with its status, the person accountable and
the documents it affects. Open decisions from the discovery report are tracked here as `Pending Approval` with the
proposed default the suite currently documents.

---

## 2. STATUS VALUES

| Status | Meaning |
|---|---|
| Pending Approval | Proposed default documented; stakeholder decision outstanding |
| Approved | Confirmed by the accountable stakeholder |
| Deferred | Deliberately postponed; no work depends on it yet |
| Superseded | Replaced by a later decision |
| Rejected | Considered and declined |

---

## 3. RESOLVED / SETTLED DECISIONS

| ID | Decision | Rationale | Status | Owner |
|---|---|---|---|---|
| SN-DEC-001 | Product name is SkillNation; parent company Kalix Digital Solutions | Discovery report and brand identity | Approved (confirmed from project discussion) | Sponsor |
| SN-DEC-002 | Documentation suite is organised as `KALIX-ACADEMY/` with 10 folders matching the documentation stages | Structure requested by the sponsor | Approved | Sponsor |
| SN-DEC-003 | No implementation begins before Gate G-11 | Discovery report Section 16 | Approved | Sponsor |
| SN-DEC-004 | Dark-mode-first interface based on the supplied visual reference | Reference supplied with the brief; suits the brand | Approved (per Group F2) | Product Owner |
| SN-DEC-005 | Nigeria-first market, English language, NGN currency | Discovery report | Approved | Sponsor |

---

## 4. OPEN DECISIONS — GROUP A: BRAND AND BUSINESS MODEL

| ID | Question | Proposed default in suite | Impact | Status |
|---|---|---|---|---|
| SN-DEC-A1 | Confirm product name and parent company in all documents | SkillNation / Kalix Digital Solutions | Entire suite | Approved |
| SN-DEC-A2 | Free-registration model with paid premium courses | Adopted | Pricing, funnel, PRD | Pending Approval |
| SN-DEC-A3 | No instructor registration or subscription fee | Adopted | Marketplace economics | Pending Approval |
| SN-DEC-A4 | Default commission rate | 20%, configurable by administrators | Ledger, payouts, instructor terms | Pending Approval |
| SN-DEC-A5 | Individual courses only at launch (no subscriptions) | Adopted; subscriptions deferred to R5 | Scope, pricing UI | Pending Approval |

---

## 5. OPEN DECISIONS — GROUP B: FREE COURSE AND REFERRAL

| ID | Question | Proposed default | Impact | Status |
|---|---|---|---|---|
| SN-DEC-B1 | Preview chapters before referral unlock | 2 chapters | Course configuration, preview policy | Pending Approval |
| SN-DEC-B2 | Definition of a qualified referral | New account + referral link + email verified (+ optional activity condition, off at launch) | Referral engine rules | Pending Approval |
| SN-DEC-B3 | Default referral threshold | 5 qualified referrals | Unlock economics, fraud exposure | Pending Approval |
| SN-DEC-B4 | Can instructors set referral requirements | No — administrators only | Permissions | Pending Approval |
| SN-DEC-B5 | Can administrators disable referral gating | Yes, per course | Configuration, entitlement conversion | Pending Approval |

---

## 6. OPEN DECISIONS — GROUP C: INSTRUCTOR AND MARKETPLACE

| ID | Question | Proposed default | Impact | Status |
|---|---|---|---|---|
| SN-DEC-C1 | All instructor applications require approval | Yes | Onboarding flow | Pending Approval |
| SN-DEC-C2 | All instructor courses require moderation before publication | Yes | Lifecycle, moderation capacity | Pending Approval |
| SN-DEC-C3 | Instructors set prices within admin bounds | Yes | Pricing validation | Pending Approval |
| SN-DEC-C4 | Instructors may create free and paid courses | Yes | Authoring | Pending Approval |
| SN-DEC-C5 | Instructors receive sales, student and performance analytics | Yes, scoped to owned courses | Instructor dashboard | Pending Approval |

---

## 7. OPEN DECISIONS — GROUP D: PAYMENTS AND FINANCE

| ID | Question | Proposed default | Impact | Status |
|---|---|---|---|---|
| SN-DEC-D1 | Primary payment provider | Evaluate Paystack and Flutterwave; select one for launch | Payment integration, fees | Pending Approval |
| SN-DEC-D2 | Settlement period for instructor earnings | 7 days | Ledger settlement, cash flow | Pending Approval |
| SN-DEC-D3 | Withdrawal methods and minimum | Nigerian bank transfer; ₦5,000 minimum | Payout flow | Pending Approval |
| SN-DEC-D4 | Administrative approval of every withdrawal | Yes | Admin queue, SLAs | Pending Approval |
| SN-DEC-D5 | Refunds supported | Yes — 7-day window, ≤ 30% progress | Reversal flow, policy | Pending Approval |

---

## 8. OPEN DECISIONS — GROUP E: LEARNING EXPERIENCE

| ID | Question | Proposed default | Impact | Status |
|---|---|---|---|---|
| SN-DEC-E1 | Course content types | Video, text, image, downloadable resources | Authoring, storage | Pending Approval |
| SN-DEC-E2 | Permanent access to purchased courses | Yes (lifetime) | Entitlement validity | Pending Approval |
| SN-DEC-E3 | Automatic certificate issuance on completion | Yes | Certification | Pending Approval |
| SN-DEC-E4 | Instructors create quizzes and assignments | Quizzes yes (R4); assignments deferred | Assessment scope | Pending Approval |
| SN-DEC-E5 | Reviews restricted to enrolled or purchasing learners | Yes | Review eligibility | Pending Approval |

---

## 9. OPEN DECISIONS — GROUP F: PLATFORM AND TECHNOLOGY

| ID | Question | Proposed default | Impact | Status |
|---|---|---|---|---|
| SN-DEC-F1 | Responsive web only at launch | Yes; mobile apps in R5 | Scope | Approved (per scope) |
| SN-DEC-F2 | Dark-mode-first interface | Yes, per visual reference | Design system | Approved |
| SN-DEC-F3 | English as initial language | Yes, with strings externalised | Localisation readiness | Approved |
| SN-DEC-F4 | NGN as launch currency | Yes, currency stored per amount | Money model | Approved |
| SN-DEC-F5 | Architected for future international expansion | Yes | Currency/provider abstractions | Approved |

---

## 10. OPEN DECISIONS — GROUP G: ADMINISTRATION

| ID | Question | Proposed default | Impact | Status |
|---|---|---|---|---|
| SN-DEC-G1 | Multiple administrators with different permissions | Yes (role-based) | Admin console roles | Pending Approval |
| SN-DEC-G2 | Administrators control pricing bounds, commission, referrals, ads, settings | Yes | Settings surface | Pending Approval |
| SN-DEC-G3 | Customer support ticketing system | Deferred; contact form at launch | Support module scope | Deferred |
| SN-DEC-G4 | Audit logs and approval workflows for financial operations | Yes | Audit, payout approvals | Pending Approval |
| SN-DEC-G5 | Instructor-to-student messaging | Deferred | Communication features | Deferred |

---

## 11. PROCESS DECISIONS

| ID | Decision | Status | Owner |
|---|---|---|---|
| SN-DEC-010 | Modular monolith architecture | Pending Approval | Technical Lead |
| SN-DEC-011 | Documentation-first delivery with gate reviews | Approved | Sponsor |
| SN-DEC-012 | Change control for all post-approval changes | Approved | Product Owner |
| SN-DEC-013 | Quality gates block releases on S1/S2 defects | Approved | QA Lead |
| SN-DEC-014 | Financial controls (ledger, reconciliation) built in R3, not deferred | Approved | Finance |
| SN-DEC-015 | Legal review required before publishing policies | Approved | Legal |

---

## 12. DECISION PROCESS

1. Any stakeholder may raise a decision item.
2. The Product Owner records it here with the proposed default and affected documents.
3. The accountable owner approves, defers or rejects; the decision date and approver are recorded.
4. Affected documents are updated and version-incremented.
5. Approved defaults replace the "proposed default" text in the affected documents at the next revision.

---

## 13. DECISION COUNT SUMMARY

| Status | Count |
|---|---|
| Approved | 10 |
| Pending Approval | 22 |
| Deferred | 3 |
| Rejected | 0 |

The 22 pending items are the discovery report's stakeholder questions. They must be resolved or formally deferred
before Gate G-03 (Product definition approved).

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Project Sponsor | | |
