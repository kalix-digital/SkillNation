# Assumptions Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ASM-REG-001 |
| Title | Assumptions Register |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner (Kalix Digital Solutions) |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-RSK-REG-001, SN-DEC-REG-001, SN-PDPR-001 |

---

## 1. PURPOSE

An assumption is something the suite treats as true without proof. If an assumption fails, the documents that
depend on it must be revised. Every assumption therefore has an owner, a validation method and an impact
statement.

Status values: **Unvalidated**, **Validated**, **Invalidated**, **Retired**.

---

## 2. BUSINESS AND COMMERCIAL ASSUMPTIONS

| ID | Assumption | Basis | If false | Validation | Status |
|---|---|---|---|---|---|
| SN-ASM-001 | Kalix Digital Solutions is the legal entity that contracts with learners and instructors | Parent-company statement in discovery | Contracting structure, terms and payouts change | Legal confirmation | Unvalidated |
| SN-ASM-002 | Registration is free for learners; revenue comes from premium courses, commissions and advertising | Discovery Section 3 and 15 | Onboarding funnel and pricing model change; PRD pricing sections revised | Sponsor approval of Group A2/A3 — approved 15 Nov 2026 | Validated |
| SN-ASM-003 | Default instructor commission is 25%, configurable per course or globally by administrators | Discovery recommendation A4 | Ledger rates, economics and instructor messaging change | Sponsor approval of A4 — 25% approved 16 Nov 2026 | Validated |
| SN-ASM-004 | Instructor earnings settle after a holding period (proposed 7 days) before becoming withdrawable | Industry norm for refund windows | Immediate payouts create clawback exposure; ledger settlement logic simplified | Finance decision D2 — approved 15 Nov 2026 (7 days) | Validated |
| SN-ASM-005 | Minimum withdrawal is ₦5,000 and payouts are Nigerian bank transfers | Cost of transfers vs ticket size | Threshold or method changes; payout UI and validation change | Finance decision D3 — approved 15 Nov 2026 (bank transfer, ₦5,000) | Validated |
| SN-ASM-006 | Refunds are permitted within 7 days of purchase with limited lesson consumption | Consumer protection expectations | Refund policy, ledger reversals and instructor balances change | Sponsor decision D5 approved 15 Nov 2026 (7 days, ≤30%); legal review outstanding | Unvalidated |
| SN-ASM-007 | Referral unlocking applies only to selected free courses, not to paid ones | Discovery Section 7.2 | Commercial model and entitlement sources change | Sponsor approval of Group B — approved 15 Nov 2026 | Validated |
| SN-ASM-008 | Default referral threshold is 5 qualified referrals per course unlock | Discovery question B3 | Unlock economics and fraud exposure change | Sponsor approval of B3 — approved 15 Nov 2026 (5 referrals) | Validated |
| SN-ASM-009 | Instructors are independent contractors responsible for their own tax | Standard marketplace structure | Payroll, withholding tax and employment law implications | Legal review | Unvalidated |
| SN-ASM-010 | Advertising appears only in free-learning areas and never on premium lessons | Discovery Section 3.1C | Learner experience and premium promise change | Sponsor approval of advertising policy — approved 15 Nov 2026 | Validated |

---

## 3. MARKET AND USER ASSUMPTIONS

| ID | Assumption | Basis | If false | Validation | Status |
|---|---|---|---|---|---|
| SN-ASM-011 | Demand concentrates in four launch categories: UI/UX design, web development, digital marketing, practical/business skills | Visual reference and typical Nigerian digital-skills demand | Category taxonomy and catalogue plan change | Discovery interviews, search data | Unvalidated |
| SN-ASM-012 | Most learners browse on mid-range Android devices over variable mobile networks | Market reality in Nigeria | Performance budgets and media defaults change | Analytics after R1 | Unvalidated |
| SN-ASM-013 | Learners will accept email registration plus verification; social login is not required at launch | Simplicity | Registration friction rises; social login added | R1 funnel data | Unvalidated |
| SN-ASM-014 | Instructors can supply their own video content at acceptable quality | Instructor proposition | Kalix must produce more content; costs rise | Beta cohort review | Unvalidated |
| SN-ASM-015 | Sufficient instructor supply exists to make the marketplace credible by R2 | Market observation | Platform remains catalogue-only longer; revenue slower | Application volume in R2 | Unvalidated |

---

## 4. TECHNICAL ASSUMPTIONS

| ID | Assumption | Basis | If false | Validation | Status |
|---|---|---|---|---|---|
| SN-ASM-016 | Supabase (Auth, Postgres, Storage) supports launch scale and RLS requirements | Proposed stack | Migration to alternative platform; architecture revision | Load test with realistic data volume | Unvalidated |
| SN-ASM-017 | Vercel hosting supports the required server-side behaviour and long-running limits for R1–R3 | Proposed stack | Background jobs move to a separate worker service | Spike during R1 | Unvalidated |
| SN-ASM-018 | A protected streaming provider can issue short-lived signed playback URLs and enforce domain restrictions; free/preview content may be hosted on YouTube unlisted | Common provider capability; ADR-009 | Paid content protection weakens if false; alternate DRM needed | ADR-009 accepted 16 Nov 2026; account setup before first paid course | Validated |
| SN-ASM-019 | Paystack (selected 16 Nov 2026) supports NGN cards, bank transfer and USSD with signed webhooks and server-side verification endpoints | Provider documentation | Alternative provider or dual integration required | Sandbox integration test | Unvalidated |
| SN-ASM-020 | Long-running work (email, certificate generation, reconciliation) can be handled by a queue or scheduled jobs rather than synchronous requests | Standard architecture | Additional infrastructure and cost | ADR-010 accepted 16 Nov 2026 (outbox + scheduled worker) | Validated |
| SN-ASM-021 | Course video is delivered as streamed media, never as a direct downloadable file | Discovery Section 8.4 | Piracy risk rises to unacceptable levels | Design review | Unvalidated |
| SN-ASM-022 | One account can hold multiple capabilities without separate instructor accounts | Discovery Section 6 | Data model and permission model change | Design review | Unvalidated |
| SN-ASM-023 | NGN is the only currency at launch; currency is stored with every monetary value | Discovery Group F | Multi-currency work pulled forward | Architecture review | Unvalidated |
| SN-ASM-024 | English only at launch; copy is externalised so translation is a later content task | Discovery Group F | Localisation rework of UI strings | Design review | Unvalidated |

---

## 5. DELIVERY AND GOVERNANCE ASSUMPTIONS

| ID | Assumption | Basis | If false | Validation | Status |
|---|---|---|---|---|---|
| SN-ASM-025 | Documentation is approved before implementation begins | Discovery Section 16 | Rework risk and financial control gaps | Gate G-11 | Unvalidated |
| SN-ASM-026 | A single small team delivers R1–R3; no parallel feature teams | Project context | Coordination overhead, more documentation structure needed | Sponsor confirmation | Unvalidated |
| SN-ASM-027 | External legal counsel is available before Stage 9 closes | Project context | Launch delay; policies cannot be published | Engagement confirmation | Unvalidated |
| SN-ASM-028 | Payment provider onboarding can complete during R2, ahead of R3 delivery | Provider lead times | R3 slips | Onboarding start date | Unvalidated |

---

## 6. HOW ASSUMPTIONS ARE MANAGED

1. New assumptions are raised during any documentation stage and given the next SN-ASM-nnn identifier.
2. Each assumption is either validated (evidence recorded), invalidated (impact assessed, documents corrected),
   or retired.
3. An invalidated assumption triggers a change request; it is never quietly overwritten in a document.
4. At every gate, the Product Owner confirms the assumptions that gate depends on.
5. Any assumption marked `Unvalidated` that underpins a Critical risk must be validated before the release that
   depends on it ships.

---

## 7. CHANGE LOG

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0 | 15 Nov 2026 | Initial register: SN-ASM-001…028 | Documentation Lead |
