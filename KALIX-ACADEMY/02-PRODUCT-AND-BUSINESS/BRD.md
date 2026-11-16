# Business Requirements Document (BRD) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-BRD-001 |
| Title | Business Requirements Document |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PDPR-001, SN-PRD-001, SN-BM-001, SN-MRD-001 |

---

## 1. PURPOSE

This document states what the business needs SkillNation to achieve, independent of how the software is built.
It is the origin of every functional requirement in the [PRD](PRD.md) and the top of the traceability chain.

Audience: sponsor, product owner, finance, legal. Engineers use it for context, not for implementation detail.

---

## 2. BUSINESS CONTEXT

| Item | Statement |
|---|---|
| Business | Kalix Digital Solutions — digital products and services company, Nigeria |
| Product | SkillNation — digital learning ecosystem |
| Model | Platform-owned courses + instructor marketplace commissions + advertising |
| Launch market | Nigeria (NGN, English) |
| Scale ambition | National first, international later without re-architecture |
| Regulatory frame | Nigerian data protection (NDPA), consumer protection, payment via licensed providers, tax obligations |

### 2.1 The business opportunity

- Digital-skills demand in Nigeria is high while credible, structured, affordable training is scarce.
- Many competent professionals want to teach but lack the infrastructure to sell and deliver a course.
- A platform that supplies both audience and infrastructure can capture value from both sides simultaneously.
- Platform-owned flagship courses give immediate full-margin revenue without waiting for instructor supply.

---

## 3. BUSINESS OBJECTIVES

| ID | Objective | Business outcome | Success measure |
|---|---|---|---|
| BR-OBJ-01 | Establish a credible digital learning brand owned by Kalix | Brand equity and traffic | Launch within plan; organic traffic growth |
| BR-OBJ-02 | Generate revenue from platform-owned course sales | Full-margin revenue | Paid orders for flagship courses |
| BR-OBJ-03 | Generate revenue from instructor course commissions | Scale without content cost | Commission revenue per month |
| BR-OBJ-04 | Build a growing instructor supply base | Catalogue growth | Approved instructors with ≥1 published course |
| BR-OBJ-05 | Operate financially correctly | No disputes, no unexplained balances | Reconciliation variance = 0 |
| BR-OBJ-06 | Protect company and user data | Avoid regulatory and reputational loss | No reportable breach; policies published |
| BR-OBJ-07 | Build an extensible platform | Avoid rebuild cost | New modules added without schema rewrites |
| BR-OBJ-08 | prove free-to-paid funnel | Sustainable acquisition | Premium conversion rate tracked and improving |

---

## 4. BUSINESS NEEDS

### 4.1 Needs of the business

| ID | Need | Description |
|---|---|---|
| BN-01 | Publish and sell its own courses | Kalix must be able to create, price, publish and sell courses without external help |
| BN-02 | Onboard third-party instructors safely | Apply → review → approve → publish, with quality and authenticity control |
| BN-03 | Collect money reliably | Nigerian cards, transfers and USSD with server-side verification |
| BN-04 | Pay instructors correctly and on schedule | Traceable earnings, settlement, withdrawal approval, payout recording |
| BN-05 | Control commission and pricing policy | Configurable rates without code changes |
| BN-06 | Moderate content | Approve, reject, unpublish, archive |
| BN-07 | Know what is happening | Operational dashboards for registrations, sales, completions, payouts |
| BN-08 | Grow acquisition cheaply | Referral unlocking and free courses as acquisition engines |
| BN-09 | Protect paid content | Commercial video not freely downloadable |
| BN-10 | Defend against abuse | Referral fraud, refund abuse, chargeback, unauthorised access |
| BN-11 | Comply with Nigerian law | Data protection, consumer rights, tax, advertising standards |
| BN-12 | Operate with a small team | Automation over manual steps; one admin console |

### 4.2 Needs of learners

| ID | Need | Description |
|---|---|---|
| BN-20 | Start without paying | Free courses and free chapters |
| BN-21 | Trust the content | Instructor credibility, structured curriculum, reviews |
| BN-22 | Learn on a phone | Responsive, low-bandwidth-friendly experience |
| BN-23 | See progress | Persistent progress per lesson and course |
| BN-24 | Prove completion | Certificates for completed courses |
| BN-25 | Pay safely | Local payment methods and clear receipts |

### 4.3 Needs of instructors

| ID | Need | Description |
|---|---|---|
| BN-30 | Publish without infrastructure | Authoring, hosting, delivery, payments handled by the platform |
| BN-31 | Control their product | Price, curriculum, updates, free or paid |
| BN-32 | Understand earnings | Per-transaction commission visibility and settlement state |
| BN-33 | Be paid | Withdrawals to a Nigerian bank account |
| BN-34 | Reach learners | Marketplace placement and referral links |
| BN-35 | Be protected | Content IP terms, takedown process, protection from piracy where feasible |

---

## 5. BUSINESS RULES

Business rules are mandatory constraints the software must enforce. They are referenced by functional
requirements and tested explicitly.

| ID | Rule | Rationale |
|---|---|---|
| SN-BR-001 | A user has exactly one account; that account may hold learner capability, instructor status and staff roles simultaneously | Prevents duplicate identities and split entitlements |
| SN-BR-002 | Instructor status is granted only after administrative approval | Quality and accountability |
| SN-BR-003 | A course is visible to learners only in published state and only after moderation approval | Quality control |
| SN-BR-004 | Access to lessons is granted only by an entitlement record; enrolment alone does not grant paid access | Paid-content integrity |
| SN-BR-005 | Free referral-restricted courses expose the configured preview chapters without referrals; the remainder requires the configured number of qualified referrals or an administrator grant | Discovery Section 7.2 |
| SN-BR-006 | A referral is qualified only when the referred account is new, registered through the referral link, email-verified and not already attributed to another referrer | Fraud control |
| SN-BR-007 | Commission is calculated on the net course price at the moment of successful payment and stored immutably with the sale | Financial accuracy |
| SN-BR-008 | Every financial movement produces a ledger entry; entries are never updated or deleted, only appended and reversed | Auditability |
| SN-BR-009 | Instructor earnings become withdrawable only after the settlement holding period has elapsed and the order is not refunded or disputed | Clawback protection |
| SN-BR-010 | A withdrawal is paid only after administrative approval and only to a verified bank account matching the instructor's name | Fraud control |
| SN-BR-011 | Course price changes apply to future purchases only; existing entitlements are unaffected | Fairness and ledger integrity |
| SN-BR-012 | Refund eligibility follows the published refund policy; an approved refund creates a reversal entry and adjusts instructor balance | Consumer protection + finance |
| SN-BR-013 | Platform-owned courses yield 100% of net revenue to the platform; instructor courses yield the configured commission split | Business model |
| SN-BR-014 | Course media is served only through short-lived authorised URLs; direct permanent file links are prohibited | Piracy mitigation |
| SN-BR-015 | Administrative actions on users, courses, money and settings are recorded in an immutable audit log | Accountability |
| SN-BR-016 | Advertising may not appear inside paid course lessons or on the lesson player | Premium experience promise |
| SN-BR-017 | Prices are stored in the smallest currency unit with an explicit currency code; display formatting never affects stored value | Money correctness |
| SN-BR-018 | Deleting published educational content is prohibited; content is archived and entitlements preserved | Contractual obligation to learners |
| SN-BR-019 | A learner may review a course only after enrolment or purchase | Review integrity |
| SN-BR-020 | Certificates are issued only when the course's completion conditions are met and are publicly verifiable by reference | Credibility |

---

## 6. SCOPE OF BUSINESS CHANGE

| Area | Current state | Required state |
|---|---|---|
| Course delivery | None | Platform delivers structured courses with progress |
| Payments | None | Online NGN collection with verified fulfilment |
| Instructor operations | Informal | Formal application, approval, authoring and payout lifecycle |
| Finance | No course revenue | Ledger, commission, settlement, payout and reconciliation |
| Marketing | None | Free courses, referrals, ads, reviews as acquisition channels |
| Compliance | None published | Terms, privacy, instructor agreement, refund policy in force |
| Operations | Ad hoc | Admin console with roles, audit trail and runbooks |

---

## 7. BUSINESS CONSTRAINTS

| ID | Constraint |
|---|---|
| BC-01 | Launch must be achievable with a small team; no bespoke infrastructure |
| BC-02 | Money must move through a licensed Nigerian payment provider; the platform must not hold funds as a wallet |
| BC-03 | Commission configuration must be changeable by administrators without deployment |
| BC-04 | Legal review is mandatory before publishing any policy |
| BC-05 | Instructor content must remain protected while learners can stream reliably |
| BC-06 | All monetary reporting must be reproducible from the ledger alone |

---

## 8. BENEFITS AND RETURN

| Benefit | Type | Notes |
|---|---|---|
| Course sales margin | Direct revenue | Platform-owned courses carry full net margin |
| Commission revenue | Direct revenue | Grows with instructor catalogue |
| Advertising revenue | Indirect revenue | Limited to free areas |
| Instructor audience growth | Strategic | Supply attracts demand and vice versa |
| Owned audience and email list | Strategic asset | Reduces future acquisition cost |
| Brand authority in Nigerian digital skills | Strategic | Enables corporate training later |
| Reusable platform | Cost avoidance | Later products (corporate, mobile) reuse the same core |

Financial modelling (prices, volumes, break-even) is in [BUSINESS-MODEL](BUSINESS-MODEL.md).

---

## 9. BUSINESS RISKS AND MITIGATIONS

Consolidated in the [Risk Register](../01-PROJECT-FOUNDATION/RISK-REGISTER.md). Business-critical items:

| Risk | Business mitigation |
|---|---|
| Referral fraud (SN-RSK-001) | Qualification rules, verification, anomaly reporting |
| Wrong instructor balances (SN-RSK-003) | Ledger, reconciliation, payout approval |
| Piracy (SN-RSK-005) | Signed URLs, watermarking, contractual terms |
| Low conversion (SN-RSK-019) | Funnel instrumentation, pricing tests, flagship quality |
| Scope expansion (SN-RSK-012) | Change control and release boundaries |

---

## 10. STAKEHOLDER APPROVAL REQUIREMENTS — SATISFIED

All items below were **approved on 15 November 2026** at the values recorded in the
[Decision Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md) (SN-DEC-REG-001 v2.0). The table
is retained for traceability against the discovery report's questions.

| Ref | Question | Impact |
|---|---|---|
| A2 | Free registration, paid premium only | Pricing model |
| A3 | No instructor registration fee | Marketplace economics |
| A4 | Default commission 25% (revised 16 Nov 2026) | Ledger and payouts |
| A5 | Individual courses only at launch | Scope |
| D1 | Primary payment provider | Integration |
| D2 | Settlement period | Ledger timing |
| D3 | Withdrawal methods and minimum | Payout flow |
| D4 | Administrative approval of withdrawals | Admin design |
| D5 | Refunds supported | Reversal flow |

---

## 11. ACCEPTANCE OF THIS DOCUMENT

The BRD is accepted when the sponsor confirms that it describes the business the platform must serve, and that
no business need has been omitted.

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | |
| | Product Owner | | |
| | Finance Controller | | |
