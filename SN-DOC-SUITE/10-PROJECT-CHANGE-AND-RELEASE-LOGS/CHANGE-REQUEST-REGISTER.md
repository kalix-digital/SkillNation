# Change Request Register — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-CR-REG-001 |
| Title | Change Request Register |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-PLC-001, SN-DEC-REG-001, SN-DOC-REG-001, SN-TD-REG-001 |

---

## 1. PURPOSE

Control every change to approved scope, requirements, architecture, policy or release content. This register is
the single place where a change is proposed, assessed, decided and closed.

---

## 2. CHANGE REQUEST TEMPLATE

| Field | Content |
|---|---|
| ID | SN-CR-nnn |
| Title | Short imperative description |
| Raised by / date | Name and date |
| Type | Scope / Requirement / Architecture / Policy / Defect / Operations |
| Description | What is being changed and why |
| Affected documents | Document IDs |
| Affected modules | Module IDs |
| Impact — scope | Added, removed or modified capability |
| Impact — schedule | Estimate delta |
| Impact — cost | Estimate delta |
| Impact — risk | New or changed risks |
| Impact — tests | Tests to add or change |
| Recommendation | Accept / reject / defer, with reasoning |
| Decision | Approved / Rejected / Deferred + approver + date |
| Implementation notes | Where the change was applied |

---

## 3. PROCESS

1. **Raise** — any stakeholder submits the request using the template.
2. **Assess** — Product Owner and Technical Lead complete the impact fields.
3. **Decide** — Product Owner approves changes within approved scope; Sponsor approves anything affecting cost,
   launch content or release boundaries.
4. **Apply** — affected documents are updated and version-incremented; traceability matrix updated.
5. **Verify** — QA confirms tests exist for the change; documentation gate confirms references.
6. **Close** — outcome recorded; if rejected, the reason remains on file.

Turnaround target: 5 working days for assessment, except emergencies which are handled the same day.

---

## 4. SEEDED CHANGE REQUESTS

These requests are pre-registered items that the suite currently flags as needed; they are placeholders until the
relevant stakeholder decides.

| ID | Title | Type | Description | Affected documents | Status |
|---|---|---|---|---|---|
| SN-CR-001 | Confirm and apply stakeholder decisions A–G | Requirement | Replace proposed defaults with approved values across PRD, payment spec, referral spec and decision register | SN-PRD-001, SN-FS-PAY-001, SN-FS-REF-001, SN-DEC-REG-001 | Closed — approved and applied 15 Nov 2026 |
| SN-CR-002 | Select streaming provider (ADR-009) | Architecture | Record provider choice and pricing basis; update architecture and environment docs | SN-ADR-REG-001, SN-SAD-001, SN-ENV-001 | Closed — ADR-009 accepted 16 Nov 2026 (YouTube for free/preview; protected provider for paid, default Cloudflare Stream) |
| SN-CR-003 | Select job processing mechanism (ADR-010) | Architecture | Decide queue/scheduler approach for email, settlement and reconciliation | SN-ADR-REG-001, SN-SDD-001 | Closed — ADR-010 accepted 16 Nov 2026 (Postgres outbox + scheduled worker) |
| SN-CR-004 | Select primary payment provider (D1) | Architecture / Policy | Evaluate Paystack vs Flutterwave; record decision and fees | SN-ADR-REG-001, SN-FS-PAY-001, SN-BM-001 | Closed — **Paystack selected 16 Nov 2026** |
| SN-CR-005 | Legal review of published policies | Policy | Review terms, privacy, instructor agreement and refund policy; complete placeholders | SN-LEG-001…004 | Open |
| SN-CR-006 | Add support ticketing module (G3) | Scope | If approved, add specification, data model and release assignment | SN-FS-OTH-001, SN-SRS-001, SN-PRD-001 | Deferred |
| SN-CR-007 | Enable subscriptions (A5) | Scope | If approved, extend entitlement model and pricing; significant re-plan | SN-PRD-001, SN-PSC-001, SN-DBD-001 | Deferred |
| SN-CR-008 | Instructor-to-student messaging (G5) | Scope | If approved, add messaging module with moderation and abuse controls | SN-PRD-001, SN-FS-IM-001 | Deferred |
| SN-CR-009 | Administrator impersonation (G6) | Requirement | High-risk capability; requires explicit approval and audit design | SN-SEC-001, SN-FS-ADM-001 | Rejected for launch |
| SN-CR-010 | Multi-currency support (F5 follow-up) | Scope | Only after R4; requires provider, tax and display changes | SN-PRD-001, SN-BM-001, SN-FS-PAY-001 | Deferred (moved to R10 by SN-CR-011) |
| SN-CR-011 | Studio Vision expansion: seven-pillar ecosystem (`SN_STUDIO_INSTRUCTION`) | Scope / Requirement / Architecture / Policy | Add Free Tools, AI and AI credits, AI Design Studio, Knowledge Library, Community, Opportunities, Challenges/Portfolios and deferred funded free-course rewards as Releases 5–9; move growth candidates to Release 10; revise exclusions, tagline, staff roles, age policy and delivery order | SN-PVS-001, SN-PSC-001, SN-RDM-001, SN-REL-001, SN-PRD-001, SN-SRS-001, SN-SAD-001, SN-BM-001, SN-DBD-001, SN-UIS-001, SN-ADR-REG-001, SN-SIP-001, SN-DEC-REG-001 | **Approved 18 December 2026** — Product Owner approved all twenty recommendations (SN-DEC-020…039). Foundation, scope, roadmap, release plan, business model and governance docs updated; module specifications and the remaining detailed doc updates follow in P14-1…P18-1 before build starts |

---

## 5. DECISION AUTHORITY

| Change type | Approver |
|---|---|
| Wording or clarification with no behaviour change | Documentation Lead |
| Requirement clarification within approved scope | Product Owner |
| New requirement or feature within a release | Product Owner + Technical Lead |
| Cost, launch date or release content change | Sponsor |
| Architecture decision | Technical Lead (Sponsor if cost affected) |
| Policy or legal wording | Legal Reviewer (Sponsor to publish) |
| Security control change | Technical Lead |

---

## 6. EMERGENCY CHANGE PROCEDURE

For production incidents:

1. Technical Lead applies the minimum change to restore service (including disabling a feature flag).
2. Change is recorded retrospectively as a change request within 24 hours.
3. Post-incident review confirms whether documentation needs a formal update.
4. Any permanent change follows the standard process.

---

## 7. REGISTER SUMMARY

| Status | Count |
|---|---|
| Open | 1 |
| Deferred | 4 |
| Rejected | 1 |
| Approved — documentation wave applied, implementation pending | 1 |
| Closed | 4 |

Note: SN-CR-004 records the *execution* of decision D1 (selecting Paystack or Flutterwave). The policy itself —
evaluate both, launch on one primary provider — is approved and closed.

---

## 8. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Project Sponsor | | |
