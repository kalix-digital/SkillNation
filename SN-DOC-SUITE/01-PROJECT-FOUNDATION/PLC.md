# Project Lifecycle and Governance Plan (PLC) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-PLC-001 |
| Title | Project Lifecycle and Governance Plan |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Kalix Digital Solutions |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-PCH-001, SN-PDPR-001, SN-DOC-REG-001, SN-CR-REG-001, SN-RTM-001 |

---

## 1. PURPOSE

This plan defines how the SkillNation project moves from discovery to a live platform: the phases, the gates
between them, what must be true to pass a gate, who approves, and how documentation and decisions are
controlled. It is the governance backbone referenced by every other document in the suite.

---

## 2. LIFECYCLE MODEL

SkillNation uses a **gated, stage-based lifecycle**: documentation stages (1–11) complete before and alongside
delivery releases (R1–R5). No stage begins before its predecessor's gate is passed.

```
STAGE 1-11  (documentation)                   RELEASES (delivery)
Discovery ─► Foundation ─► Product ─► Engineering ─► UI/UX
   ─► Module specs ─► Security/QA ─► DevOps ─► Legal
   ─► Consistency audit ─► Readiness  ══►  R1 ─► R2 ─► R3 ─► R4 ─► R5
                                          (iterative inside each release)
```

Delivery inside a release follows a short iterative cycle (design → build → verify → demonstrate → accept)
with the Definition of Ready and Definition of Done in
[DEFINITION-OF-READY-AND-DONE](../09-IMPLEMENTATION-ROADMAP/DEFINITION-OF-READY-AND-DONE.md).

Future expansion beyond Release 5 follows the same model: capability discovery → documentation update →
gate → delivery.

---

## 3. STAGES, OUTPUTS AND GATES

| Stage | Group | Primary outputs | Gate | Gate owner |
|---|---|---|---|---|
| 1 | Project Discovery | SN-PDPR-001 discovery report | G-01 Discovery accepted | Sponsor |
| 2 | Project Foundation | Charter, PLC, vision, scope, stakeholders, risk and assumption registers | G-02 Foundation approved | Sponsor |
| 3 | Product and Business | PRD, BRD, MRD, business model, roadmap | G-03 Product definition approved | Product Owner |
| 4 | Software Engineering | SRS, SDD, SAD, DDD, TDD, API specification, database design, ADR register | G-04 Engineering design approved | Technical Lead + Sponsor |
| 5 | UI/UX | UXDD, UI specification, design system, journeys, wireframes | G-05 Design approved | Product Owner |
| 6 | Functional Specifications | Module specifications for SN-MOD-001…020 | G-06 Module specs approved | Product Owner |
| 7 | Security and QA | Security architecture, threat model, access control, test plan, test cases, quality gates | G-07 Security and QA approved | Technical Lead + Sponsor |
| 8 | DevOps | Environment strategy, CI/CD, deployment runbook, observability, backup and recovery | G-08 Operations readiness approved | Technical Lead |
| 9 | Legal and Compliance | Terms, privacy, instructor agreement, refund policy, compliance register | G-09 Legal approval | Legal Reviewer + Sponsor |
| 10 | Consistency Audit | Traceability validation, contradiction review, register reconciliation | G-10 Audit passed | Documentation Lead |
| 11 | Final Readiness | Implementation plan, release plan, effort model, readiness report | G-11 Readiness approved — implementation authorised | Sponsor |

---

## 4. GATE DISCIPLINE

### 4.1 Universal gate criteria

Every gate requires:

1. **Deliverables complete** — all documents listed for the stage exist, are version 1.0 or later, and are
   internally free of `TODO` placeholders.
2. **Cross-references valid** — identifiers referenced exist; no dangling requirement, risk or decision IDs.
3. **Status updated** — documents moved from `Draft` to `Awaiting Approval`, then `Approved`.
4. **Recorded decision** — the gate outcome (pass, conditional pass, fail) is recorded in the
   [Decision Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DECISION-REGISTER.md) with date and approver.
5. **Conditional passes** — a gate may pass with conditions; each condition is a change request with an owner
   and a due date, and conditions must be cleared before the next gate.

### 4.2 Prohibited transitions

- Implementation work may not begin before G-11.
- Paid course sales may not be enabled before the financial controls in
  [PAYMENT-SYSTEM](../05-FUNCTIONAL-SPECIFICATIONS/PAYMENT-SYSTEM.md) are implemented and tested.
- Public policies (Stage 9) may not be published before legal review.
- A release may not deploy to production without the quality gates in
  [QUALITY-GATES](../06-SECURITY-AND-QA/QUALITY-GATES.md).

---

## 5. RELEASE STRUCTURE

| Release | Theme | Core capability | Depends on |
|---|---|---|---|
| R1 | Core Learning Platform | Public site, auth, student dashboard, catalogue, lessons, progress, entitlements | G-11 |
| R2 | Instructor Marketplace | Applications, approval, authoring, submission, moderation, instructor courses | R1 |
| R3 | Payments and Financial Management | Provider integration, verification, ledger, earnings, withdrawals, refunds | R2 |
| R4 | Engagement and Monetisation | Referral unlocking, ads, reviews, certificates, quizzes, notifications, analytics | R3 |
| R5 | Growth and Expansion | Corporate training, subscriptions, mobile, multi-currency, communities | R4 |

**Cross-cutting rule:** access control, audit logging, financial integrity and payment security are built in
R1–R3 and are never deferred to R4/R5.

Detail: [RELEASE-PLAN](../09-IMPLEMENTATION-ROADMAP/RELEASE-PLAN.md) and
[PRODUCT-ROADMAP](../02-PRODUCT-AND-BUSINESS/PRODUCT-ROADMAP.md).

---

## 6. DOCUMENTATION GOVERNANCE

### 6.1 Controlled artefacts

Every document carries an identifier, version, status, owner and date. The authoritative list is the
[Document Register](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/DOCUMENT-REGISTER.md).

### 6.2 Versioning

| Change type | Version increment |
|---|---|
| Typographical, formatting, link repair | 1.0 → 1.0.x (patch) |
| Clarification that does not change behaviour | 1.0 → 1.1 |
| New or changed requirement, scope, decision | 1.0 → 2.0 plus a change request |

Version history is maintained inside each document's closing section and in Git history.

### 6.3 Review cycle

- Each document is reviewed by at least one person who did not author it.
- Reviewers check: consistency with the PRD, correct use of identifiers, testability, absence of contradiction
  with approved architecture decisions.
- Reviews are recorded in the document's review log with reviewer, date and outcome.

### 6.4 Change control

Any change after approval requires a change request:

1. Raise SN-CR-nnn describing the change, reason, affected documents and impact.
2. Assess impact on scope, schedule, cost, risk and existing tests.
3. Approve or reject (Product Owner; Sponsor for scope, cost, or release-affecting change).
4. Update affected documents and the traceability matrix.
5. Record the outcome; close the change request.

Register: [CHANGE-REQUEST-REGISTER](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/CHANGE-REQUEST-REGISTER.md).

---

## 7. SUPPORTING REGISTERS

| Register | Owner | Location |
|---|---|---|
| Document register | Documentation Lead | 10-PROJECT-CHANGE-AND-RELEASE-LOGS |
| Requirements traceability matrix | Documentation Lead | 09-IMPLEMENTATION-ROADMAP |
| Architecture decision register | Technical Lead | 03-SOFTWARE-ENGINEERING |
| Project decision register | Product Owner | 10-PROJECT-CHANGE-AND-RELEASE-LOGS |
| Risk register | Product Owner | 01-PROJECT-FOUNDATION |
| Assumptions register | Product Owner | 01-PROJECT-FOUNDATION |
| Change request register | Product Owner | 10-PROJECT-CHANGE-AND-RELEASE-LOGS |
| Technical debt register | Technical Lead | 10-PROJECT-CHANGE-AND-RELEASE-LOGS |
| Test coverage matrix | QA Lead | 06-SECURITY-AND-QA |
| Release history | Technical Lead | 10-PROJECT-CHANGE-AND-RELEASE-LOGS |
| Glossary | Documentation Lead | 10-PROJECT-CHANGE-AND-RELEASE-LOGS |

Registers are reviewed at every gate and at the end of every release.

---

## 8. ROLES IN THE LIFECYCLE

| Role | Responsibility in this plan |
|---|---|
| Sponsor | Gate approvals G-01, G-02, G-04, G-07, G-09, G-11; budget authority |
| Product Owner | Gate approvals G-03, G-05, G-06; priority and scope authority |
| Technical Lead | Architecture authority; G-04, G-07, G-08; technical debt ownership |
| Documentation Lead | Suite integrity, registers, G-10 |
| QA Lead | Test strategy, coverage matrix, release quality evidence |
| Finance Controller | Commission configuration, payout approval rules, reconciliation |
| Legal Reviewer | G-09; all published policies |
| Delivery team | Produces deliverables to the Definition of Done |

Full stakeholder detail: [STAKEHOLDER-REGISTER](STAKEHOLDER-REGISTER.md).

---

## 9. QUALITY AND TRACEABILITY POLICY

1. Every requirement in the SRS has a unique ID and a status (Baseline, Proposed, Deferred).
2. Every baseline requirement traces **up** to a business need (BRD/PRD) and **down** to at least one test case.
3. Every test case references the requirement it verifies.
4. Orphan requirements and uncovered requirements are reported at G-10 and must be zero for a Baseline release.
5. Every module specification states its data ownership boundaries so modules cannot silently share tables.

---

## 10. MEETING AND REPORTING CADENCE (DOCUMENTATION PHASE)

| Ceremony | Frequency | Purpose | Output |
|---|---|---|---|
| Gate review | At each stage completion | Approve or reject the stage | Gate decision record |
| Documentation review | Weekly during a stage | Catch contradiction and gaps early | Review notes |
| Decision session | As required | Resolve open Group A–G questions | Decision register entries |
| Risk review | Per gate | Re-score risks and mitigation progress | Updated risk register |

---

## 11. CHANGE AND CONTINUITY

- If the sponsor changes priorities mid-stage, the change enters through the change request process; documents
  are not silently edited.
- If a gate fails, the stage returns to `Draft` with a documented list of deficiencies and a revised date.
- If the project pauses, the suite at its last approved version remains the baseline; resumption restarts at
  the last failed or unpassed gate.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | |
| | Product Owner | | |
| | Technical Lead | | |
