# Stakeholder Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-STR-001 |
| Title | Stakeholder Register |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PCH-001, SN-PLC-001, SN-DEC-REG-001 |

---

## 1. PURPOSE

This register identifies everyone with an interest in SkillNation, what they need from the project, how much
influence they hold, and who decides what. It is the reference for approval authority across the documentation
suite.

---

## 2. STAKEHOLDER REGISTER

| ID | Stakeholder | Type | Interest | Influence | Engagement approach |
|---|---|---|---|---|---|
| SN-SH-001 | Kalix Digital Solutions — Executive Leadership | Internal / Sponsor | Commercial success, brand reputation, capital allocation | High | Gate approvals; monthly steering review |
| SN-SH-002 | Product Owner (Kalix) | Internal | Product definition, priorities, acceptance | High | Weekly; owns PRD and decisions |
| SN-SH-003 | Technical Lead / Engineering | Internal | Architecture integrity, delivery feasibility | High | Weekly; owns SRS, SAD, ADRs |
| SN-SH-004 | Finance Controller (Kalix) | Internal | Commission economics, ledger accuracy, payouts | High | Per gate affecting money; owns finance rules |
| SN-SH-005 | Legal Reviewer (external counsel) | External | Compliance, contracts, liability | Medium | Stage 9 and any policy change |
| SN-SH-006 | Documentation Lead | Internal | Suite integrity, traceability, audit | Medium | Continuous; owns registers |
| SN-SH-007 | QA Lead | Internal | Test coverage, release quality | Medium | Per release; owns test artefacts |
| SN-SH-008 | Support / Operations staff | Internal | Day-to-day platform operation | Medium | Requirements input; runbook training |
| SN-SH-009 | Instructors (prospective and approved) | External | Earning income, course control, fair commission | High | Interviews, beta cohort, feedback loop |
| SN-SH-010 | Learners (prospective and enrolled) | External | Access to skills, fair price, working platform | High | Usability testing, reviews, support data |
| SN-SH-011 | Payment provider (Paystack / Flutterwave) | External | Compliant merchant activity | Medium | Integration onboarding, technical contact |
| SN-SH-012 | Hosting and data platform providers (Vercel, Supabase) | External | Acceptable use, quota | Low | Account administration |
| SN-SH-013 | Transactional email provider | External | Deliverability compliance | Low | Sender verification, monitoring |
| SN-SH-014 | Video streaming provider | External | Content policy compliance | Medium | Technical integration, ADR-009 |
| SN-SH-015 | Advertising provider (if AdSense or similar) | External | Policy compliance, placement quality | Low | Stage 9 policy review |
| SN-SH-016 | Regulatory and tax authorities (Nigeria) | External | Data protection, consumer protection, tax | Medium | Compliance register |
| SN-SH-017 | Marketing and content production (Kalix) | Internal | Launch content, flagship courses | Medium | Content calendar; course production |
| SN-SH-018 | Investors / funding parties (if applicable) | External | Return, governance, reporting | Medium | Milestone reporting |

---

## 3. DECISION AUTHORITY MATRIX (RACI)

R = Responsible, A = Accountable, C = Consulted, I = Informed.

| Decision area | Sponsor | Product Owner | Technical Lead | Finance | Legal | QA |
|---|---|---|---|---|---|---|
| Charter, budget, launch go/no-go | A | C | C | C | I | I |
| Scope in / out | A | R | C | I | I | I |
| Requirement priorities | C | A/R | C | C | I | I |
| Architecture and technology | I | C | A/R | I | I | C |
| Data model and API contracts | I | I | A/R | I | I | C |
| Commission rate and payout rules | A | C | I | R | C | I |
| Refund rules | A | C | I | R | C | I |
| Security model and controls | I | C | A/R | I | C | C |
| Test strategy and release quality | I | C | C | I | I | A/R |
| Published policies (terms, privacy) | A | C | I | C | R | I |
| Instructor agreements | A | C | I | C | R | I |
| Brand and UX direction | C | A/R | C | I | I | I |
| Change request approval | A (if cost/scope) | R | C | C | I | I |
| Documentation baseline | I | A | C | I | C | I |

---

## 4. ENGAGEMENT PLAN

### 4.1 Kalix leadership (SN-SH-001)

- Bi-weekly written status: stage progress, gate readiness, risks, decisions required.
- Decision pack before every gate: summary, options, recommendation, implications.
- Escalation route for anything affecting cost, launch date or brand.

### 4.2 Instructors (SN-SH-009)

- Discovery interviews before R2 specification is finalised.
- A small beta cohort before public instructor onboarding.
- Explicit communication of commission, settlement period, payout method and content obligations.
- Feedback channel for authoring friction.

### 4.3 Learners (SN-SH-010)

- Usability testing on R1 flows before launch (registration, enrolment, lesson playback, progress).
- Support data reviewed monthly to identify friction.
- Review and refund data used as quality signals.

### 4.4 Providers (SN-SH-011 … SN-SH-015)

- Written integration contacts and escalation paths recorded in the deployment runbook.
- Sandbox / test credentials issued to the delivery team, never to the browser.
- Provider policy changes reviewed at each release.

### 4.5 Regulators and legal (SN-SH-005, SN-SH-016)

- Compliance obligations captured in
  [COMPLIANCE-REGISTER](../08-LEGAL-AND-COMPLIANCE/COMPLIANCE-REGISTER.md).
- Legal review required before any policy is published.
- Data subject requests handled through a documented internal process.

---

## 5. COMMUNICATION MATRIX

| Audience | Channel | Frequency | Owner |
|---|---|---|---|
| Sponsor / leadership | Written status + decision pack | Bi-weekly and per gate | Product Owner |
| Delivery team | Standup + working session | Weekly | Technical Lead |
| Instructors | Email + in-platform announcements | Per milestone | Product Owner |
| Learners | In-platform and email | Per release | Marketing |
| Regulators | Formal correspondence as required | As required | Legal |

---

## 6. STAKEHOLDER RISKS

| ID | Risk | Mitigation |
|---|---|---|
| SH-R1 | Sponsor availability delays gate approvals | Pre-booked gate review slots; written delegated authority |
| SH-R2 | Instructor expectations mismatch real commission and settlement terms | Publish terms early; beta cohort with explicit terms |
| SH-R3 | Legal review arrives after build work assumes a policy | Stage 9 runs before G-11; policies specified as drafts early |
| SH-R4 | Provider onboarding (payment/video) slips and blocks R3 | Start onboarding during R2; document fallback providers |
| SH-R5 | Internal operations staff not ready for admin console | Training and runbook as part of R3 acceptance |

---

## 7. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | |
| | Product Owner | | |
