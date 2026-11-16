# Technical Debt Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-TD-REG-001 |
| Title | Technical Debt Register |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SAD-001, SN-ADR-REG-001, SN-RSK-REG-001, SN-REL-HIST-001 |

---

## 1. PURPOSE

Record known shortcuts, deferred hardening and design compromises so they are repaid deliberately rather than
forgotten. Debt is not automatically bad; unrecorded debt is.

---

## 2. CLASSIFICATION

| Type | Examples |
|---|---|
| Design | A simpler structure chosen to ship sooner |
| Code | Duplication, unclear boundaries, missing abstraction |
| Test | Coverage gaps, manual-only verification |
| Operational | Missing automation, manual runbook steps |
| Security | Controls deferred with compensating measures |
| Documentation | Behaviour not yet reflected in the suite |

**Priority:** P1 = must repay in the current release; P2 = next release; P3 = backlog with review date.

---

## 3. ANTICIPATED DEBT AT PROJECT START

These items are known *before* implementation. Recording them now ensures they are planned for rather than
discovered later.

| ID | Item | Type | Priority | Reason accepted | Repayment |
|---|---|---|---|---|---|
| SN-TD-001 | Paid streaming provider account not yet opened (ADR-009 default: Cloudflare Stream) | Design | P2 | R1 has no paid courses, so it does not block R1 | Open account and integrate before the first paid course ships | Closed — decision made 16 Nov 2026; setup tracked in SN-CR-002 |
| SN-TD-002 | Job processing initially limited to a single scheduled worker | Operational | P2 | Sufficient at launch volume | Replace with a managed queue behind the same interface if volume or latency demands | Closed — decision made 16 Nov 2026 (ADR-010) |
| SN-TD-003 | Single payment provider (Paystack; Flutterwave not integrated) | Design | P2 | Cost and reconciliation complexity; port allows a second adapter | Activate the Flutterwave adapter if availability problems emerge | Accepted 16 Nov 2026 (ADR-025) |
| SN-TD-004 | Search implemented with database trigram matching | Design | P3 | Sufficient at launch catalogue size | Revisit beyond ~5,000 courses |
| SN-TD-005 | No native mobile app | Design | P3 | Web-first constraint | R5 candidate |
| SN-TD-006 | Referral fraud controls partly manual | Operational | P1 | Automated detection needs data | Automate thresholds after R4 metrics |
| SN-TD-007 | Certificate generation synchronous with retry | Operational | P3 | Low volume at launch | Move to dedicated job if volume grows |
| SN-TD-008 | Manual finance review of withdrawals | Operational | P2 | Decision D4 requires Approval | Automate after trust established |
| SN-TD-009 | Analytics limited to daily snapshots | Design | P3 | Cost and simplicity | Introduce warehouse if reporting slows |
| SN-TD-010 | English-only copy | Design | P3 | Launch market | Localisation project when expanding |
| SN-TD-011 | No automated visual regression testing | Test | P2 | Time at launch | Add in R2 |
| SN-TD-012 | Impersonation unavailable for support | Operational | P3 | Security risk accepted | Revisit with audit-safe design |
| SN-TD-013 | Advertising limited to provider embeds | Design | P3 | Speed of delivery | Consider direct sponsorships later |
| SN-TD-014 | Support via contact form only | Operational | P2 | G3 deferred | Ticket system when volume justifies |

---

## 4. DEBT DISCOVERED DURING DELIVERY

| ID | Item | Type | Priority | Release found | Owner | Target release | Status |
|---|---|---|---|---|---|---|---|
| — | None yet | — | — | — | — | — | — |

New items receive the next SN-TD-nnn identifier.

---

## 5. REPAYMENT RULES

1. Each release allocates capacity for debt repayment: 10% of effort, or all P1 items, whichever is greater.
2. P1 debt must be repaid or re-classified with sponsor approval before the next release ships.
3. Security debt may only be deferred with a documented compensating control and a dated repayment plan.
4. Debt that affects financial correctness may not be deferred past the release in which it appears.
5. Repayment is verified by tests, not by assertion.

---

## 6. DEBT REVIEW CADENCE

| Review | Frequency | Output |
|---|---|---|
| Debt triage | End of each cycle | New items classified and prioritised |
| Release planning | Per release | Debt items selected for repayment |
| Architecture review | Per gate | Design debt assessment |
| Annual review | Yearly | Long-term items re-evaluated or retired |

---

## 7. METRICS

| Metric | Purpose |
|---|---|
| Open P1 items | Must trend to zero before each release |
| Average age of P2+ items | Detect accumulation |
| Debt repayment effort per release | Confirm the 10% commitment |
| Incidents attributable to known debt | Prove the register is meaningful |

---

## 8. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |
