# Release History — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-REL-HIST-001 |
| Title | Release History |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-REL-001, SN-CICD-001, SN-TP-001, SN-DOC-REG-001 |

---

## 1. PURPOSE

Record every documentation and software release: what changed, who approved it, what was verified, and what issues
remain. This is the audit trail for "what was live, when".

---

## 2. ENTRY FORMAT

| Field | Content |
|---|---|
| Release | Version and name |
| Date | Date and time (WAT) |
| Type | Documentation / Feature / Fix / Configuration |
| Contents | Summary of changes |
| Approver | Name and role |
| Verification | What was checked and by whom |
| Known issues | Open defects or limitations |
| Feature flags | State after release |
| Rollback | Whether a rollback occurred |
| Links | Change requests and decisions included |

---

## 3. DOCUMENTATION RELEASES

### DOC-1.0 — Initial documentation suite

| Field | Detail |
|---|---|
| Release | DOC-1.0 — SkillNation documentation suite |
| Date | 15 November 2026 |
| Type | Documentation |
| Contents | Complete suite across 10 folders: discovery, foundation, product and business, software engineering, UI/UX, functional specifications, security and QA, DevOps, legal and compliance, implementation roadmap, and governance registers (61 controlled documents plus the suite index) |
| Approver | Pending — this release is a draft for stakeholder review |
| Verification | Suite consistency audit pending (Stage 10) |
| Known issues | Superseded by DOC-1.1; legal documents still require counsel review; ADR-009 and ADR-010 pending |
| Feature flags | Not applicable |
| Rollback | Not applicable |

### DOC-1.1 — Decision baseline applied

| Field | Detail |
|---|---|
| Release | DOC-1.1 — Approved decision baseline |
| Date | 15 November 2026 |
| Type | Documentation |
| Contents | All 22 discovery-report questions (Groups A–G) approved and applied: commission 20%; settlement 7 days; minimum withdrawal ₦5,000 by bank transfer with finance approval; refunds 7 days / ≤30% consumption; referral threshold 5 with 2 preview chapters, admin-only control; all instructor applications and courses moderated; lifetime access; quizzes in R4 with assignments deferred; dark-mode-first English NGN launch; role-based administration with mandatory audit and financial approvals; support ticketing and instructor messaging deferred. 16 documents revised to version 1.1; Project Decision Register reissued at version 2.0 as Approved. |
| Approver | Project Sponsor (Kalix Digital Solutions) |
| Verification | Relative-link validation re-run across all 62 files: 0 broken links |
| Known issues | Legal wording review outstanding on four policies; ADR-009 (streaming), ADR-010 (jobs) and the payment provider selection were still open at this release — **all three resolved in DOC-1.2** |
| Feature flags | Not applicable |
| Rollback | Not applicable — documents only |

### DOC-1.2 — Commission, provider, streaming and jobs decisions applied

| Field | Detail |
|---|---|
| Release | DOC-1.2 — Architecture and commercial revisions |
| Date | 16 November 2026 |
| Type | Documentation |
| Contents | Commission raised from 20% to **25%** (instructor share 75%) across business case, PRD, module specs, UI copy, test design, instructor agreement and settings defaults. **Paystack** selected as primary payment provider (ADR-025); Flutterwave retained as contingency behind the same port. **ADR-009 accepted:** YouTube unlisted for free/preview and marketing, protected provider (default Cloudflare Stream) for paid lessons, TikTok for marketing only. **ADR-010 accepted:** Postgres outbox table plus scheduled worker with retries and dead-letter alerting. All remaining ADRs marked Accepted. |
| Approver | Project Sponsor |
| Verification | Link validation 0 broken; no stale percent values; version consistency between headers and register |
| Known issues | Legal wording review still outstanding; NDPA registration/DPO and tax treatment unresolved; paid streaming account and Paystack merchant onboarding are operational tasks before R3 |
| Feature flags | Not applicable |
| Rollback | Not applicable — documents only |

---

## 4. SOFTWARE RELEASES

No software releases exist. Implementation is not authorised (Gate G-11 not passed).

Planned entries, to be completed at delivery time:

| Release | Planned contents | Status |
|---|---|---|
| R1 | Core learning platform | Not started |
| R2 | Instructor marketplace | Not started |
| R3 | Payments and financial management | Not started |
| R4 | Engagement and monetisation | Not started |
| R5 | Growth and expansion (candidates) | Not started |

---

## 5. CONFIGURATION CHANGES

| Date | Change | Reason | Operator | Verified |
|---|---|---|---|---|
| — | None recorded | — | — | — |

Configuration changes that must be logged here: domain/DNS changes, provider plan changes, feature-flag changes,
secret rotations, policy settings changes affecting money, and webhook URL changes.

---

## 6. MAINTENANCE WINDOWS

| Date | Window | Purpose | Outcome |
|---|---|---|---|
| — | None scheduled | — | — |

---

## 7. INCIDENTS

| ID | Date | Severity | Summary | Resolution | Follow-up |
|---|---|---|---|---|---|
| — | — | — | No incidents recorded | — | — |

---

## 8. HOW TO RECORD A RELEASE

1. Copy the entry format into the appropriate section.
2. Complete every field; "none" is a valid value, blank is not.
3. Link change requests and decisions by ID.
4. Attach the test summary reference.
5. Have the Technical Lead or Product Owner confirm the entry.

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Product Owner | | |
