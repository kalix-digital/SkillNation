# Project Charter — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-PCH-001 |
| Title | Project Charter |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PDPR-001, SN-PLC-001, SN-PVS-001, SN-PSC-001, SN-RDM-001 |

---

## 1. CHARTER PURPOSE

This charter authorises the SkillNation project at the documentation and discovery level only. It establishes
the project's reason for existing, its objectives, its boundaries, the authority of the project owner and the
conditions that must be met before implementation may begin.

It does **not** authorise software development. Implementation authorisation is granted separately at Gate G-11
(see [PLC](PLC.md)).

---

## 2. PROJECT BACKGROUND

Kalix Digital Solutions intends to operate a digital learning ecosystem in Nigeria that serves both learners
and independent instructors. Existing local offerings are typically single-academy websites: they publish
their own content, do not let third parties sell courses, and provide limited learner progress or
monetisation tooling.

SkillNation is proposed as market infrastructure rather than a single academy: a platform on which Kalix
publishes its own courses, independent instructors publish theirs, learners consume free and premium content,
and the platform earns through course sales, commissions and advertising.

The discovery report ([SN-PDPR-001](SN-PDPR-001-PROJECT-DISCOVERY-REPORT.md)) establishes that the business
case is credible but that several commercial and technical decisions remain open. This charter therefore
covers the documentation phase and sets the conditions for a build decision.

---

## 3. PROJECT OBJECTIVES

| ID | Objective | Measure of success |
|---|---|---|
| OBJ-01 | Establish an approved, traceable specification for the platform | All 11 documentation stages complete; Readiness Gate passed |
| OBJ-02 | Launch a public platform that lets learners discover and consume free and premium courses | Release 1 accepted against its acceptance criteria |
| OBJ-03 | Enable independent instructors to publish and sell courses on the platform | Release 2 accepted; first external instructor course published |
| OBJ-04 | Operate a trustworthy financial system for course sales, commissions and payouts | Ledger reconciles to provider settlements with zero unexplained variance in the first 90 days |
| OBJ-05 | Protect learner and instructor data and paid content | No critical security finding open at release; RLS and entitlement tests green |
| OBJ-06 | Create a platform that can be extended without re-architecture | New modules added without cross-module data access violations |

### 3.1 Product-level goals (12 months after Release 1)

These are planning targets, not commitments, and are subject to approval:

- A curated catalogue of platform-owned courses across the four launch categories.
- A functioning instructor pipeline with approved instructors publishing paid courses.
- Verified, server-side payment flows for NGN course purchases.
- An operational admin console covering users, courses, payments and withdrawals.

Target volumes and revenue figures are intentionally not fixed in this charter; they are set in the
[Business Model](../02-PRODUCT-AND-BUSINESS/BUSINESS-MODEL.md) and tracked in the
[PRD](../02-PRODUCT-AND-BUSINESS/PRD.md) once the stakeholder decisions in Group A and Group D are approved.

---

## 4. SCOPE SUMMARY

| Dimension | Summary |
|---|---|
| In scope (documented, Release 1) | Public website, authentication, student dashboard, platform-owned course catalogue, free and premium courses, chapters and lessons, progress tracking, enrolment and entitlements, basic administration |
| In scope (documented, later releases) | Instructor marketplace, payments and ledger, withdrawals, referral unlocking, reviews, certificates, quizzes, advertising, analytics, support |
| Out of scope (all releases) | Native mobile applications, live video classes, corporate LMS integrations, marketplace for non-course digital goods, multi-tenant white-labelling |
| Deferred | Subscriptions, multi-currency, international payouts, community feeds, mobile apps (Release 5 candidates) |

The authoritative boundary is [PRODUCT-SCOPE](PRODUCT-SCOPE.md).

---

## 5. HIGH-LEVEL DELIVERABLES

| # | Deliverable | Group |
|---|---|---|
| D1 | Discovery and clarification report | 01 |
| D2 | Foundation set: charter, lifecycle plan, vision, scope, stakeholders, risk and assumption registers | 01 |
| D3 | Product and business set: PRD, BRD, MRD, business model, roadmap | 02 |
| D4 | Engineering set: SRS, design, architecture, domain model, test design, API, database | 03 |
| D5 | UI/UX set: UXDD, UI specification, design system, journeys, wireframes | 04 |
| D6 | Module specifications for all 20 platform modules | 05 |
| D7 | Security and QA set: security architecture, threat model, access control, test plan, test cases, quality gates | 06 |
| D8 | DevOps set: environments, CI/CD, deployment, observability, backup and recovery | 07 |
| D9 | Legal and compliance set: terms, privacy, instructor agreement, refunds, compliance register | 08 |
| D10 | Implementation set: implementation plan, release plan, traceability matrix, effort model, definition of ready and done | 09 |
| D11 | Governance records: document, decision, change, release, technical debt registers and glossary | 10 |
| D12 | Consistency audit outcome and implementation readiness report | 10/11 |

---

## 6. MILESTONES

| ID | Milestone | Exit condition |
|---|---|---|
| M0 | Discovery complete | SN-PDPR-001 issued |
| M1 | Foundation approved | Stakeholder sign-off on vision, scope, charter, risks |
| M2 | Product definition approved | PRD and roadmap approved; open decisions from Groups A–G resolved or formally deferred |
| M3 | Engineering design approved | SRS, SAD, DDD, database and API designs approved |
| M4 | UX and module specifications approved | Wireframes, design system and all module specifications approved |
| M5 | Security, QA, DevOps and Legal approved | Threat model reviewed; test plan approved; policies legally reviewed |
| M6 | Documentation consistency audit passed | Traceability matrix complete; no orphan or contradictory requirements |
| M7 | Readiness gate passed | Implementation plan approved and funded — implementation authorised |
| M8 | Release 1 in production | Acceptance criteria met; security and financial controls verified |

---

## 7. CONSTRAINTS

| ID | Constraint | Implication |
|---|---|---|
| CON-01 | Nigeria-first market | NGN pricing, Nigerian payment providers, local compliance obligations |
| CON-02 | Single small delivery team expected | Modular monolith, one deployable application, no premature microservices |
| CON-03 | Managed services preferred over self-hosted infrastructure | Supabase (database, auth, storage) and Vercel hosting unless an ADR says otherwise |
| CON-04 | Financial accuracy is non-negotiable | Append-only ledger and reconciliation must exist before paid courses go live |
| CON-05 | Content protection is commercially material | Commercial video must not be delivered as plain downloadable files |
| CON-06 | Documentation precedes implementation | No build work before Gate G-11 |

---

## 8. ASSUMPTIONS AND DEPENDENCIES

The project assumes:

1. Kalix Digital Solutions is the product owner, operator and legal entity contracting with instructors.
2. The platform launches as a responsive web application; native mobile applications are later work.
3. English is the launch language and NGN the launch currency.
4. Payment processing is provided by a licensed Nigerian provider; the platform never holds learner funds in
   its own right beyond provider settlement timing.
5. Instructors are independent contractors, not employees, and are responsible for their own tax obligations.
6. Legal review of terms, privacy and instructor agreements will be performed by a qualified professional
   before launch.

Detailed assumptions are maintained in [ASSUMPTIONS-REGISTER](ASSUMPTIONS-REGISTER.md); dependencies are
tracked in the [Risk Register](RISK-REGISTER.md).

---

## 9. GOVERNANCE AND AUTHORITY

| Role | Authority |
|---|---|
| Project Sponsor (Kalix Digital Solutions) | Approves charter, scope, budget, release go-live and all gate transitions |
| Product Owner (Kalix Digital Solutions) | Approves requirements, priorities and acceptance of deliverables |
| Documentation Lead | Maintains the document suite, registers and traceability |
| Technical Lead | Owns architecture decisions and technical quality |
| Finance Controller | Owns commission configuration, payout approval rules and reconciliation sign-off |
| Legal Reviewer | Approves all published policies and instructor agreements |

Decision rights are detailed in the [Stakeholder Register](STAKEHOLDER-REGISTER.md) and gate rules in the
[PLC](PLC.md).

---

## 10. BUDGET AND RESOURCING

Budget, staffing and delivery estimates are held in
[EFFORT-AND-RESOURCE-MODEL](../09-IMPLEMENTATION-ROADMAP/EFFORT-AND-RESOURCE-MODEL.md). This charter records
only that:

- No budget is committed by this document.
- Any spend on implementation requires M7 approval.
- Ongoing operating costs (hosting, database, email, video, monitoring, payment fees) must be modelled before
  launch approval.

---

## 11. SUCCESS CRITERIA FOR THE DOCUMENTATION PHASE

The documentation phase is successful when:

1. Every module in Section 5 of the discovery report has a functional specification.
2. Every requirement in the SRS is traceable to a business need and to at least one test.
3. Every architecture decision is recorded with context, decision, consequences and status.
4. Every open stakeholder question has a recorded decision or a formal deferral.
5. A reviewer with no prior involvement can build Release 1 from the suite without asking clarifying questions.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor — Kalix Digital Solutions | | |
| | Product Owner — Kalix Digital Solutions | | |
| | Technical Lead | | |
| | Legal Reviewer | | |

*Charter status: Draft. Execution of implementation work is withheld until M7.*
