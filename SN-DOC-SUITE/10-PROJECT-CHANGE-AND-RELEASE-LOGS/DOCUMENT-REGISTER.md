# Document Register — ednori

| Field | Value |
|---|---|
| Document ID | SN-DOC-REG-001 |
| Title | Document Register |
| Version | 2.60 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Documentation Lead |
| Classification | Internal — Confidential |
| Date | 2 January 2027 |
| Related | SN-PLC-001, SN-RTM-001, SN-DEC-REG-001 |

---

## 1. PURPOSE

The authoritative list of every controlled document in the ednori suite: identifier, version, status, owner
and location. This register is the reference for the consistency audit (Gate G-10).

---

## 2. REGISTER

### 2.1 Project foundation

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-PDPR-001 | Project Discovery and Documentation Preparation Report | 1.0 | Draft | Kalix Digital Solutions |
| SN-PCH-001 | Project Charter | 1.0 | Draft | Sponsor |
| SN-PLC-001 | Project Lifecycle and Governance Plan | 1.0 | Draft | Sponsor |
| SN-PVS-001 | Product Vision | 2.0 | Draft — Studio Vision pillars and tagline approved 18 Dec 2026 (SN-CR-011) | Product Owner |
| SN-PSC-001 | Product Scope | 2.2 | Draft — Releases 5–10 approved 18 Dec 2026 (SN-CR-011); P16-1 Studio specs and ADRs noted 20 Dec 2026 | Product Owner; P17-1 Community and Opportunities specs, guidelines and moderation policy noted 23 Dec 2026 |
| SN-STR-001 | Stakeholder Register | 1.0 | Draft | Product Owner |
| SN-RSK-REG-001 | Risk Register | 1.4 | Draft — R6 AI risks SN-RSK-023…028 added 18 Dec 2026 (P15-1); Studio risks SN-RSK-029…032 added 20 Dec 2026 (P16-1) | Product Owner; R8 Community abuse, moderation load, minors/safety and opportunity scam risks SN-RSK-033…036 added 23 Dec 2026 (P17-1) |
| SN-ASM-REG-001 | Assumptions Register | 1.2 | Draft | Product Owner |

### 2.2 Product and business

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-BRD-001 | Business Requirements Document | 1.2 | Draft | Product Owner |
| SN-PRD-001 | Product Requirements Document | 1.4 | Draft — SN-NFR-004 500-concurrency target approved 23 Nov 2026; Studio Vision scope noted 18 Dec 2026 | Product Owner |
| SN-MRD-001 | Market Requirements Document | 1.2 | Draft | Product Owner |
| SN-BM-001 | Business Model | 1.3 | Draft — Studio Vision revenue streams added 18 Dec 2026 | Finance Controller |
| SN-RDM-001 | Product Roadmap | 1.1 | Draft — Releases 5–10 added 18 Dec 2026 | Product Owner |

### 2.3 Software engineering

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-SRS-001 | Software Requirements Specification | 1.6 | Draft — R6 requirements SN-FR-260…295 added 18 Dec 2026 (P15-1); R7 requirements SN-FR-300…326 added 20 Dec 2026 (P16-1) | Technical Lead; R8 requirements SN-FR-330…365 added 23 Dec 2026 (P17-1) |
| SN-SAD-001 | Software Architecture Document | 1.4 | Draft — R6 AI provider and runtime flow added 18 Dec 2026 (P15-1); R7 Studio worker, module and job flow added 20 Dec 2026 (P16-1) | Technical Lead |
| SN-SDD-001 | Software Design Description | 1.2 | Draft | Technical Lead |
| SN-DDD-001 | Domain-Driven Design Model | 1.0 | Draft | Technical Lead |
| SN-TDD-001 | Test Design Document | 1.1 | Draft | QA Lead |
| SN-DSS-001 | AI Design Studio Technical Specification | 1.0 | Approved — 20 Dec 2026 (P16-2 start); implementation notes through P16-8 (22 Dec 2026) | Technical Lead |
| SN-API-001 | API Specification | 1.32 | Draft — §3.12 Studio routes SN-API-171…174 (P16-2), 173 compare read (P16-3), SN-API-175/176/178/179 Mode 1, Modes 2/5 and Mode 4 (P16-4…P16-6), SN-API-177/180 Mode 3 and regions (P16-7), SN-API-183/184/185 templates and admin Studio plus SN-API-171 `templateId` (P16-8) implemented 20–22 Dec 2026; P15-7 daily free credits in SN-API-160/161/169 (23 Dec 2026); P15-8 time-based credits and `holdSeconds` (23 Dec 2026); §3.13 notes P17-2 community database functions applied locally 23 Dec 2026; §3.13 P17-3 status: Community routes SN-API-186…201, pages and admin console built locally, `community.viewer_state` added, categories/guidelines via admin server actions (25 Dec 2026); §3.13 P17-4 status: Opportunity routes SN-API-202…210, pages, admin console and verify route built, `opportunity.expire_due` scheduled job, categories via admin server actions; migration applied to the hosted database (ledger 96) (25 Dec 2026); §3.13 P17-5 status: retention jobs `community.purge_due()`/`opportunity.purge_due()` local only and staff overview clarified (SN-DEC-061) (25 Dec 2026); SN-API-181/182 planned | Technical Lead; R8 Community and Opportunities routes SN-API-186…210 drafted 23 Dec 2026 (P17-1); P17-3 routes recorded 25 Dec 2026; P17-4 routes recorded 25 Dec 2026; P17-5 status recorded 25 Dec 2026 |
| SN-DBD-001 | Database Design | 1.28 | Draft — §14 `studio` schema built in P16-2; `studio.fonts` seed P16-3; `studio.jobs` result columns and job functions P16-4; `studio.analysis_model()` P16-5; `studio.list_regions()`/`studio.save_regions()` P16-7; template and admin Studio functions P16-8 (22 Dec 2026); §13.3 `daily_free` source/kind, daily expiry rule and `ai.daily_free_credits` P15-7 (23 Dec 2026); P15-8 time-based `ai.complete_run`, `ai.run_estimate` `holdSeconds`, `ai.hold_seconds` and 300-credit daily free default (23 Dec 2026); §15 `community` schema, forced RLS and functions built locally in P17-2 (23 Dec 2026); §15.3 `community.viewer_state(uuid, uuid)` added in P17-3 (25 Dec 2026); §15.2/§15.3 `opportunity` schema and functions built in P17-4 and applied to the hosted database 25 Dec 2026; §15.3/§15.4 retention jobs `community.purge_due()`/`opportunity.purge_due()` added in P17-5 and applied to the hosted database on 25 Dec 2026 (ledger 97) | Technical Lead; §15 R8 `community` schema, RLS and functions built in P17-2 23 Dec 2026; `opportunity` built in P17-4 25 Dec 2026 and applied to the hosted database (ledger 96); P17-5 retention jobs local only; specs remain Draft pending approval |
| SN-ADR-REG-001 | Architecture Decision Register | 2.9 | Approved — 16 Nov 2026; SN-ADR-026 accepted 21 Nov 2026; SN-ADR-027…029 accepted 18 Dec 2026; SN-ADR-030…033 accepted 20 Dec 2026 (P16-2) | Technical Lead |

### 2.4 UI/UX

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-UXDD-001 | User Experience Design Document | 1.1 | Draft | Design Lead |
| SN-UIS-001 | UI Specification | 1.8 | Draft — learner shell §2.2, settings hub §4 and learner routes §5.3 revised for SN-IAR-001 on 29 Dec 2026 | Design Lead |
| SN-IAR-001 | [Information Architecture Restructure](../04-UI-UX-DESIGN/INFORMATION-ARCHITECTURE-RESTRUCTURE.md) | 1.2 | Implemented (SN-DEC-067) — instructor dashboard access gate, onboarding page and mobile-only admin shell added, 29 Dec 2026 | Design Lead / Technical Lead |
| SN-DS-001 | Design System | 1.0 | Draft | Design Lead |
| SN-UJ-001 | User Journeys | 1.0 | Draft | Product Owner |
| SN-WF-001 | Wireframe Specifications | 1.0 | Draft | Design Lead |

### 2.5 Functional specifications

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-FS-SM-001 | Student Management | 1.2 | Draft | Product Owner |
| SN-FS-IM-001 | Instructor Management | 1.1 | Draft | Product Owner |
| SN-FS-CM-001 | Course Management | 1.2 | Draft — lesson resource rules added under R5 (P14-1) | Product Owner |
| SN-FS-ACA-001 | Academies | 1.0 | Draft — R5 (P14-1) | Product Owner |
| SN-FS-TOOLS-001 | Free Tools | 1.0 | Draft — R5 (P14-1) | Product Owner |
| SN-FS-LIB-001 | Knowledge Library | 1.0 | Draft — R5 (P14-1) | Product Owner |
| SN-FS-CH-001 | Admin Blog and Homepage Hub | 1.0 | Draft — R5 (P14-1) | Product Owner |
| SN-FS-AI-001 | ednori AI Assistant | 1.0 | Approved — R6 (P15-1; approved 18 Dec 2026) | Product Owner |
| SN-FS-AIC-001 | AI Credits | 1.2 | Approved — R6 (P15-1; approved 18 Dec 2026; amended 23 Dec 2026 for P15-7 daily free credits and P15-8 time-based billing) | Product Owner |
| SN-FS-STU-001 | AI Design Studio | 1.0 | Approved — 20 Dec 2026 (P16-2 start) | Product Owner |
| SN-FS-COM-001 | Community (Moderated Interest Groups) | 1.0 | Draft — R8 (P17-1, pending approval; P17-2 database core built locally 23 Dec 2026 on the direction to start, approval and legal/child-safety review still open) | Product Owner |
| SN-FS-OPP-001 | Opportunities (Verified Listings) | 1.0 | Draft — R8 (P17-1, pending approval) | Product Owner |
| SN-FS-MKT-001 | Marketplace | 1.1 | Draft | Product Owner |
| SN-FS-REF-001 | Referral System | 1.1 | Draft | Product Owner |
| SN-FS-PAY-001 | Payment and Financial System | 1.2 | Draft | Finance Controller |
| SN-FS-ADM-001 | Admin Console | 1.1 | Draft | Product Owner |
| SN-FS-OTH-001 | Remaining Modules | 1.1 | Draft | Product Owner |

### 2.6 Security and QA

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-SEC-001 | Security Architecture | 1.4 | Draft — R6 AI security controls §15 added 18 Dec 2026; R7 Studio controls §16 added 20 Dec 2026 (P16-1) | Technical Lead; R8 Community and Opportunities security controls §17 added 23 Dec 2026 (P17-1) |
| SN-SEC-002 | Threat Model | 1.4 | Draft — R6 AI threats T-47…T-56 added 18 Dec 2026; R7 Studio threats T-57…T-64 added 20 Dec 2026 (P16-1) | Technical Lead; R8 threats T-65…T-70 added 23 Dec 2026 (P17-1) |
| SN-SEC-003 | Access Control Model | 1.4 | Draft — R6 AI permissions added 18 Dec 2026; R7 Studio permissions and policy functions §4.3 added 20 Dec 2026 (P16-1) | Technical Lead; R8 Community/opportunity permissions, `community_moderator` grants and policy functions §4.4 added 23 Dec 2026 (P17-1) |
| SN-TP-001 | Test Plan | 1.4 | Draft — R6 scope §4.6 added 18 Dec 2026; R7 Studio scope §4.7 added 20 Dec 2026 (P16-1) | QA Lead; R8 scope §4.8 added 23 Dec 2026 (P17-1) |
| SN-TC-001 | Test Case Catalogue | 1.6 | Draft — R6 cases SN-TEST-260…289 added 18 Dec 2026; R7 cases SN-TEST-290…318 added 20 Dec 2026 (P16-1); SN-TEST-338 clarified for the shared staff overview (25 Dec 2026) | QA Lead; R8 cases SN-TEST-319…348 added 23 Dec 2026 (P17-1); SN-TEST-338 clarified 25 Dec 2026 (P17-5, SN-DEC-061) |
| SN-QG-001 | Quality Gates | 1.37 | Approved by the Product Owner, 20 Nov 2026 — §3.8 verdict still not passed; §3.4's 500-concurrency row `PASS` on the target approved 23 Nov 2026; §3.2's bundle inspection `PASS` 3 Dec 2026, the migration rehearsal `CONDITIONAL`, and the backup row `FAIL`; §3.10 R5 and §3.11 R6 assessments added 18–20 Dec 2026, **not signed**; §5.5 enabling-AI gate added 18 Dec 2026 (P15-1); §5.6 enabling-Design-Studio gate added 20 Dec 2026 and assessed 22 Dec 2026 (P16-8), **not signed / not met**; D1–D5 fixed and re-tested 23 Dec 2026 (browser item PASS by agent re-test; human visual review open); §5.6 hosted ledger 87 with the R7 fix migration read back; R7 bundle/secret scan PASS and backup re-measured FAIL 22 Dec 2026; §5.7 enabling-Community-and-Opportunities gate assessed 25 Dec 2026 (P17-5), **not signed**; hosted ledger 97; P17-5 migration applied | QA Lead |
| SN-A11Y-001 | Accessibility, Responsive and Performance Evidence | 0.10 | Complete — human audit approved; §3.4 row wording synced to SN-QG-001 1.23, 23 Nov 2026 | Technical Lead |
| SN-A11Y-002 | P8-6 Browser Pass Checklist | 1.4 | Complete — human audit approved | Technical Lead |
| SN-WEB-001 | Website Audit — function, links, navigation and content | 1.0 | Complete — 16 defects fixed, 8 items open for the Product Owner; the signed-in shells were not audited (no credentials, no local database), 11 December 2026 | Technical Lead |
| SN-ACC-001 | R1 Acceptance Walkthrough Run Sheet | 0.10 | Complete — every criterion `PASS` or recorded `N/A` (C1 in one session, C1.5/1.6/1.11, C2.1–2.5, C4 after its defect was fixed and re-observed, C6.1–6.6, axe scan, C7 `PASS` at payload p95 127.5 ms against 300 ms), 20 Nov 2026 | Technical Lead |
| SN-ACC-002 | R2 Acceptance Walkthrough Run Sheet | 1.0 | Partial run — Flow A substantially complete plus A.10 (3 December 2026, decided as admin R because no moderator account exists — deviation D10); **Flow B complete** (B.1 run 3 December 2026 as a learner — deviation D11); Flow C complete except C.5 and C.7–C.8 (blocked, no moderator account); Flow D run 3 December 2026 (D.1 admin half, D.3–D.10 PASS; D.2 blocked); D.11 reinstatement applied to the hosted database and re-verified on the deployment 3 December 2026 (PASS; deviation D7 closed). B.6, B.9, B.11, B.12 and C.12 run 3 December 2026 once A1 was approved (deviations D8, D9). A2's address was already verified, so the earlier "unverified" blocker was wrong (deviation D12); the reapply instant counts from the submission, 67 s before the decision (D13, closed the same day: the migration is applied to the hosted database, ledger 36 → 37, and the deployment's refusal now reports the decision instant). Criteria: 1 PARTIAL, 2 PARTIAL (free half), 3 PASS, 4 PARTIAL, 5 PARTIAL, 6 PASS | Technical Lead |
| SN-ACC-003 | R5 Acceptance and Release-Gate Evidence | 1.0 | Evidence complete — hosted seed-free check, live route checks, acceptance assessment and R5 privacy/legal review; release gate assessed in SN-QG-001 §3.10 and not signed, 18 Dec 2026 | Technical Lead |
| SN-ACC-004 | R6 AI Acceptance and Release-Gate Evidence | 1.2 | Evidence complete — evaluation corpus 70/70, abuse suite, cost dashboard and reconciliation sample, in-app 70%/90% spend alerts, audited support diagnostics and acceptance assessment; hosted ledger 80 with the three P15-6 migrations read back, 20 Dec 2026; AI gate assessed in SN-QG-001 §3.11 and not signed | Technical Lead |
| SN-ACC-005 | R7 Design Studio Acceptance and Release-Gate Evidence | 1.4 | Evidence complete for P16-8, the live browser review of 22–23 Dec 2026 (§10) and the fix re-test of 23 Dec 2026 (§10.1) — defects D1–D5 fixed and re-tested on the live URL (rectangle save, PNG/JPG export, 0 px overflow at 320 px, Mode 3 region save before first version, learner sidebar routes); P16-8 migration (ledger 86) and R7 fix migration `20261223100000` (ledger 87) applied and read back; R7 gate assessed in SN-QG-001 §5.6 and **not signed**; human visual, legal, child-safety, worker, provider sandbox/cost and hosted backup items remain open | Technical Lead |
| SN-ACC-006 | R8 Community and Opportunities Acceptance and Release-Gate Evidence | 1.0 | Evidence complete for P17-5 (automated database and unit layer) — abuse and rate-limit tests, audit rows, retention purge jobs, SN-FS-COM-001 §12 and SN-FS-OPP-001 §11 assessments and SN-TEST-319…348 statuses; hosted ledger 97 with P17-3, P17-4 and P17-5 applied; R8 gate assessed in SN-QG-001 §5.7 and **not signed**; specs pending approval, legal and child-safety review, hosted schedules and browser/accessibility checks remain open | Technical Lead |

### 2.7 DevOps

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-ENV-001 | Environment Strategy | 1.2 | Draft — AI provider key and spend guard added 18 Dec 2026; Studio worker secrets and cost guard added 20 Dec 2026 (P16-1) | Technical Lead |
| SN-CICD-001 | CI/CD Pipeline | 1.0 | Draft | Technical Lead |
| SN-DRB-001 | Deployment Runbook | 1.2 | Draft — AI flag, rollback and incident entries added 18 Dec 2026; Studio flag, worker rollback and incidents added 20 Dec 2026 (P16-1) | Technical Lead |
| SN-OBS-001 | Observability and Operations | 1.2 | Draft — AI metrics, alerts and cost guard added 18 Dec 2026; Studio job, worker, diff and cost metrics added 20 Dec 2026 (P16-1) | Technical Lead |
| SN-BCP-001 | Backup and Recovery | 1.0 | Draft | Technical Lead |
| SN-WHK-001 | Email Webhook Runbook (bounce and complaint intake) | 0.5 | Verified — provider deliveries, suppression and the rejection cases all observed against production (2026-11-18/19) | Technical Lead |

### 2.8 Legal and compliance

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-LEG-001 | Terms of Service | 1.5 | Draft — Requires Legal Review; R6 AI wording added 18 Dec 2026; R7 Design Studio §5C added 20 Dec 2026 (P16-1, not published; hosted CMS serves v1.2) | Legal Reviewer; R8 Community and Opportunities §5D added 23 Dec 2026 (P17-1, not published; hosted CMS serves v1.2) |
| SN-LEG-002 | Privacy Policy | 1.5 | Draft — Requires Legal Review; R6 AI wording added 18 Dec 2026; R7 Design Studio retention, uploads and rights wording added 20 Dec 2026 (P16-1, not published; hosted CMS serves v1.2) | Legal Reviewer; R8 Community and Opportunities data, lawful bases and retention wording added 23 Dec 2026 (P17-1, not published; hosted CMS serves v1.2) |
| SN-LEG-003 | Instructor Agreement | 1.2 | Draft — Requires Legal Review | Legal Reviewer |
| SN-LEG-004 | Refund and Cancellation Policy | 1.1 | Draft — Requires Legal Review | Legal Reviewer |
| SN-LEG-005 | Compliance Register | 1.7 | Draft — Requires Legal Review; R6 AI items added 18 Dec 2026; R7 Design Studio rights, font and retention item CMP-14 added 20 Dec 2026 (P16-1) | Legal Reviewer; R8 Community content/moderation/child safety and Opportunities verification/scam items CMP-15 and CMP-16 added 23 Dec 2026 (P17-1) |
| SN-LEG-006 | Community Guidelines and Moderation Policy | 1.0 | Draft — Requires Legal Review; R8 (P17-1, not published) | Legal Reviewer |

### 2.9 Implementation roadmap

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-CHK-001 | Setup Checklist (Human Tasks) | 1.0 | Draft | Product Owner |
| SN-IMP-001 | Implementation Plan | 1.0 | Draft | Technical Lead |
| SN-REL-001 | Release Plan | 1.1 | Draft — Releases 5–10 added 18 Dec 2026 | Product Owner |
| SN-SIP-001 | Studio Vision Integration Plan | 1.1 | Approved 18 Dec 2026 (SN-CR-011) | Product Owner |
| SN-MOB-001 | React Native Mobile App — Monorepo Plan | 1.3 | IN PROGRESS — token auth, config route, shared package and `apps/mobile` Expo app built 30 Dec 2026; lesson view, video playback with position saving and auto-complete, CI mobile typecheck job, mobile course reviews, mobile course quiz and stand-alone quiz links, quiz proctoring added 30 Dec 2026 – 1 Jan 2027; splash, welcome/onboarding, auth, student dashboard, courses list, course detail and lesson screens redesigned to the owner's UI mockups 2 Jan 2027 (SN-DEC-092); quiz entry, quiz link and quiz attempt/result screens restyled to the same mockup look 2 Jan 2027; native extras next (SN-DEC-076…080, SN-DEC-087…089) | Technical Lead |
| SN-QZ-001 | Online Quiz — Implementation Plan | 0.9 | Phases 1–4 delivered (web and mobile) with review fixes SN-DEC-090, follow-up fixes SN-DEC-091 and the editor delete and export range (P22-7): proctoring, retention and export; automatic face matching open. | Technical Lead |
| SN-RTM-001 | Requirements Traceability Matrix | 1.8 | Draft — R6 status updated 20 Dec 2026; R7 Studio trace SN-FR-300…326 added 20 Dec 2026 (P16-1); R8 trace §4.12 status updated 25 Dec 2026 (P17-5) | Documentation Lead; R8 trace §4.12 added 23 Dec 2026 (P17-1); R8 status updated 25 Dec 2026 |
| SN-EST-001 | Effort and Resource Model | 1.0 | Draft | Technical Lead |
| SN-DOD-001 | Definition of Ready and Done | 1.0 | Draft | Technical Lead |
| SN-IAP-001 | P10-1 Instructor Application and Review Queue Plan | 0.1 | Draft — awaiting Product Owner approval | Technical Lead |

### 2.10 Governance records

| ID | Document | Version | Status | Owner |
|---|---|---|---|---|
| SN-DOC-REG-001 | Document Register | 2.26 | Draft — P17-5 recorded 25 Dec 2026; SN-MOB-001 mobile app plan recorded 27 Dec 2026 | Documentation Lead |
| SN-DEC-REG-001 | Project Decision Register | 3.53 | Approved — 16 Nov 2026; SN-DEC-018…019 recorded; SN-DEC-020…039 approved 18 Dec 2026 (SN-CR-011); SN-DEC-041…052 recorded 19–22 Dec 2026 (P15-4…P16-8); SN-DEC-053…056 recorded 23 Dec 2026 (P15-7, P15-8, P17-1, P17-2); SN-DEC-057…060 recorded 24–25 Dec 2026 (P20-1, AI quota errors, P17-3, P17-4); SN-DEC-061 recorded 25 Dec 2026 (P17-5); SN-DEC-062 recorded 27 Dec 2026 (mobile app plan); SN-DEC-063…075 recorded 28–29 Dec 2026; SN-DEC-076 recorded 30 Dec 2026 (mobile app started); SN-DEC-077 recorded 30 Dec 2026 (mobile lesson video playback); SN-DEC-078 recorded 30 Dec 2026 (mobile lesson position saving and auto-complete); SN-DEC-079 recorded 30 Dec 2026 (mobile CI job); SN-DEC-080 recorded 31 Dec 2026 (mobile course reviews and review API routes); SN-DEC-081 recorded 31 Dec 2026 (CI repair after the repository became public); SN-DEC-082 recorded 31 Dec 2026 (mobile release APK); SN-DEC-083 recorded 31 Dec 2026 (account can move to a new device); SN-DEC-084 recorded 31 Dec 2026 (online quiz plan); SN-DEC-085…091 recorded 1–2 Jan 2027 (online quiz); SN-DEC-092 recorded 2 Jan 2027 (mobile UI mockups); SN-DEC-093 recorded 2 Jan 2027 (mobile APK build re-enabled in CI) | Product Owner |
| SN-DEC-019 | Waive R2's paid-course criterion to R3 | 0.2 | Approved by the Product Owner, 2 Dec 2026 — R2 criterion 2 is the free course; the paid course moves to R3; valid for R2 only | Product Owner |
| SN-CR-REG-001 | Change Request Register | 1.4 | Draft — SN-CR-011 approved 18 Dec 2026 | Product Owner |
| SN-REL-HIST-001 | Release History | 1.15 | Approved by the Product Owner, 20 Nov 2026; R5.0 candidate entry §4.2 and R5 configuration changes added 18 Dec 2026 (candidate not approved) | Technical Lead |
| SN-TD-REG-001 | Technical Debt Register | 1.1 | Draft | Technical Lead |
| SN-GLS-001 | Glossary | 1.4 | Draft — R6 AI terms §6.2 added 18 Dec 2026; R7 Studio terms §6.3 added 20 Dec 2026 (P16-1) | Documentation Lead; R8 Community and Opportunities terms §6.4 added 23 Dec 2026 (P17-1) |

---

## 3. STATUS SUMMARY

| Status | Count |
|---|---|
| Draft | 60 |
| Draft — Requires Legal Review | 5 |
| In review | 0 |
| Awaiting approval | 0 |
| Approved | 2 |
| Superseded | 0 |

**Revision 1.1 — 15 November 2026:** the approved decision baseline (all Group A–G questions) was applied to the
Assumptions Register, Product Scope, BRD, PRD, MRD, Business Model, all eight functional specifications, the Instructor Agreement,
the Refund Policy and this register; the Project Decision Register is now version 2.0 and `Approved`.

**Revision 1.2 — 16 November 2026:** commission revised to 25% and Paystack selected; ADR-009 (hybrid video delivery)
and ADR-010 (outbox jobs) accepted, all ADRs now Accepted. Documents reissued: Business Model, PRD, MRD, BRD, Product
Scope, Assumptions Register, Payment System, SAD, SDD, TDD, UXDD, Instructor Agreement, Risk Register, Security
Architecture, Compliance Register, Technical Debt Register, Change Request Register, Release History, ADR Register
(v2.0), Decision Register (v3.0).

**Revision 1.3 — 16 November 2026:** added SN-CHK-001, the plain-English setup checklist of human tasks, to the
implementation roadmap group.

**Revision 2.6 — 20 December 2026:** P16-1 added SN-FS-STU-001 and SN-DSS-001, recorded SN-ADR-030…033 as Proposed
and updated the SRS, SAD, API, DBD, UI, security, test, DevOps, legal, risk, glossary and roadmap documents for
Release 7. No code, migration or hosted change was made.

**Revision 2.8 — 21 December 2026:** P16-3 recorded the renderer, editable canvas, font registry seed and browser
exports: SN-DSS-001 v1.0 implementation notes, DBD v1.11 (`studio.fonts` seeded with six OFL fonts by
`20261221090000_studio_fonts.sql`), API v1.13 (SN-API-173 `?versionId=` compare read and locked-layer save guard;
SN-API-181/182 still planned) and SN-DEC-047. The font migration is local only; nothing was applied to the hosted
database or deployed.

**Revision 2.7 — 20 December 2026:** P16-2 recorded the approval of SN-FS-STU-001 and SN-DSS-001 and the acceptance
of SN-ADR-030…033, DBD v1.10 (`studio` schema built), API v1.12 (SN-API-171…174 implemented) and SN-DEC-046. The
migration is local only; nothing was applied to the hosted database or deployed.

**Revision 2.9 — 21 December 2026:** P16-4 recorded Mode 1 text-only creation: SN-DSS-001 v1.0 implementation note,
DBD v1.12 (`studio.jobs.result` and `result_version_id`; migration `20261221091000_studio_mode1.sql`), API v1.14
(SN-API-175 generate, SN-API-178 job status and SN-API-179 cancel implemented; 176, 177 and 180…185 still planned)
and SN-DEC-048. Raster image generation, worker render checks and `ai.runs` provider cost rows are deferred. The
migration is local only; nothing was applied to the hosted database or deployed.

**Revision 2.10 — 21 December 2026:** P16-5 recorded Mode 2 analysis and Mode 5 consultation: SN-DSS-001 v1.0
implementation note, DBD v1.13 (`studio.analysis_model()`; migration `20261221092000_studio_modes25.sql`), API v1.15
(SN-API-176 analyze implemented; 177 and 180…185 still planned) and SN-DEC-049. OCR/layout worker measurements and
`ai.runs` provider cost rows are deferred. The migration is local only; nothing was applied to the hosted database
or deployed.

**Revision 2.11 — 21 December 2026:** P16-6 recorded Mode 4 reference-based creation: SN-DSS-001 v1.0 implementation
note, API v1.16 (SN-API-175 also serves Mode 4 with role-tagged references; 177 and 180…185 still planned) and
SN-DEC-050. No new migration: existing job and credit functions are reused. Raster image generation, worker
style measurements and `ai.runs` provider cost rows are deferred. Nothing was deployed.

**Revision 2.12 — 22 December 2026:** P16-7 recorded Mode 3 precision editing and protected regions: SN-DSS-001 v1.0
implementation note, DBD v1.14 (`studio.list_regions()` and `studio.save_regions()`; migration
`20261222090000_studio_mode3.sql`), API v1.17 (SN-API-177 edit and SN-API-180 regions implemented; 181…185 still planned)
and SN-DEC-051. Worker OCR, segmentation, masks, compositing and the pixel-difference map are deferred. The migration
is local only; nothing was applied to the hosted database or deployed.

**Revision 2.13 — 22 December 2026:** P16-8 recorded templates, Admin Studio management, the QA corpus and the R7
acceptance and cost evidence: SN-ACC-005 v1.0, SN-DSS-001 v1.0 implementation note, DBD v1.15 (template and admin
Studio functions; migration `20261223090000_studio_templates_admin.sql`), API v1.18 (SN-API-183/184/185 implemented;
SN-API-181/182 still planned), SN-QG-001 v1.32 (§5.6 assessment, not signed), SN-RTM-001 and SN-DEC-052. The QA corpus
holds 34 automated cases and 6 pending cases; the cost review is not complete. The P16-8 migration is not applied to
the hosted database and nothing was deployed.

**Revision 2.14 — 22 December 2026:** Recorded the P16-8 hosted migration apply and read-back (at the owner's
instruction, ledger 85 → 86, latest `20261223090000`; eight security-definer functions read back, `feature_studio`
false): SN-ACC-005 v1.1, SN-QG-001 v1.33 and roadmap/log/state. Nothing was deployed.

**Revision 2.15 — 22 December 2026:** Recorded the R7 client-bundle and secret scan (12 matchers, 316 client
files, 0 hits, self-test passed, server boundary control) and the hosted backup re-measurement (no backup,
row stays FAIL): SN-ACC-005 v1.2 (§8–§9), SN-QG-001 v1.34 (§5.6), roadmap log and resume state. R7 gate remains
NOT SIGNED; `feature_studio` stays false.

**Revision 2.16 — 23 December 2026:** Recorded the live browser and visual review of 22–23 December 2026
(agent-driven, at `https://skillnation-v1.vercel.app`, with the Admin and learner accounts from `sample_user`, Studio
switch ON only for the review and OFF again): SN-ACC-005 v1.3 (§10; hosted review data and audit rows recorded),
SN-QG-001 v1.35 (§5.6 browser item **FAIL** with defects D1–D4 and D5 outside Studio), roadmap log and resume state.
The live URL serves the P16-8 build; the earlier "nothing deployed" notes are corrected in SN-ACC-005 §2. The R7 gate
remains NOT SIGNED; `feature_studio` and `feature_ai` are false; the legal review was left for the owner.

**Revision 2.17 — 23 December 2026:** Recorded the fix of R7 review defects D1–D5 (commit `5bca9d5`), hosted migration `20261223100000_studio_fix_layer_fields.sql` (ledger 86 → 87, validator accepts `strokeWidth`) and the live re-test of 23 December 2026: SN-ACC-005 v1.4 (§2, §10.1), SN-QG-001 v1.36 (§5.6 browser item **PASS (agent re-test)**, human visual review still open), roadmap, log and resume state. Tests: typecheck 0, focused vitest 23/23, build 0. R7 gate remains **NOT SIGNED**; `feature_studio` and `feature_ai` are false.

**Revision 2.18 — 23 December 2026:** Recorded P15-7 daily free AI credits (SN-DEC-053): SN-FS-AIC-001 v1.1 (§4, §5, F16, SN-BR-453), SN-DBD-001 v1.16 (§13.3), SN-API-001 v1.19 (§3.11 SN-API-160/161/169), road map P15-7, log and resume state. Migration `20261223110000_ai_daily_free_credits.sql` was applied to the hosted database on 23 December 2026 at the owner's instruction (ledger 88, latest `20261223110000`) and the grant was read back; the repository/UI code changes are not deployed and remain uncommitted.

**Revision 2.19 — 23 December 2026:** P17-1 drafted SN-FS-COM-001 Community and SN-FS-OPP-001 Opportunities (v1.0, pending approval) and SN-LEG-006 Community Guidelines and Moderation Policy (v1.0, pending Legal Review), recorded SN-DEC-054, and updated PRODUCT-SCOPE v2.2, SRS v1.6 (SN-FR-330…365, §3.15), DBD v1.17 (§15 R8 `community`/`opportunity` schemas; §16 RLS; renamed later sections), API v1.20 (§3.13 SN-API-186…210, §5.3 limits), UI v1.7 (§3.12), SEC-001 v1.4 (§17), SEC-002 v1.4 (§9.4 T-65…T-70), SEC-003 v1.4 (R8 permissions and `community_moderator` grants, §4.4), TP v1.4 (§4.8), TC v1.5 (§14 SN-TEST-319…348), RTM v1.7 (§4.12), RISK v1.4 (SN-RSK-033…036), Terms v1.5 (§5D), Privacy v1.5, Compliance v1.7 (CMP-15, CMP-16), Glossary v1.4 (§6.4), roadmap P17/P17-1, execution log and resume state. Docs only: no code, migration, hosted or deployment change; legal and child-safety review and Product Owner approval remain open.

**Revision 2.20 — 23 December 2026:** Recorded P15-8 time-based AI credit billing (SN-DEC-055): 1 credit = 1 second of answer time, `ai.complete_run` charges by latency, `ai.hold_seconds` default 60, daily free default 300 (control 0–86400), `ai.run_estimate` adds `holdSeconds`, and the interface shows time next to credits. Updated SN-FS-AIC-001 v1.2 (§4, §5.3, §6.2, §6.3, F05, F16, SN-BR-441/445/446/453/454, §10, §11), SN-DBD-001 v1.18 (§13.3), SN-API-001 v1.21 (§3.11), SN-DEC-055, roadmap P15-8, execution log and resume state. Migration `20261224100000_ai_time_credits.sql` is local only: not applied to the hosted database and not deployed; R7 gate remains NOT SIGNED.

**Revision 2.21 — 23 December 2026:** Recorded P17-2 Community database core built locally on the direction to start while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending approval: new migrations `20261224110000_community_moderator_role.sql` and `20261224120000_community_core.sql` (12 tables, forced RLS, closed direct writes, guarded public/learner/moderator functions, reports with three-reporter auto-hide, appeals, rate limits, `feature_community` false), SQL suite `community_core.sql` wired into `verify_local.py`, recorded SN-DEC-056, updated SN-DBD-001 v1.19 (§15 `community` schema/functions, §16 RLS rows), SN-API-001 v1.22 (§3.13 status; HTTP routes remain planned for P17-3), roadmap P17-2, execution log and resume state. Local only: not applied to the hosted database and not deployed; full `verify_local.py` stops at the pre-existing date-sensitive `settlement.sql` failure before the new suite, and the new suite passes on a fresh database. R7 gate remains NOT SIGNED.

**Revision 2.22 — 24 December 2026:** Recorded P20-1 learner country and time zone and one-device account binding (SN-DEC-057): new migration `20261224140000_identity_region_device.sql` (`identity.profiles.timezone`, `identity.record_own_region`, `identity.device_bindings`, `identity.bind_device`, `identity.admin_reset_device`), SQL suite `identity_region_device.sql` wired into `verify_local.py`, `POST /api/v1/account/region` (SN-API-211), onboarding and profile region forms, device binding on login/register/verify/reset, and profile-time-zone display through the `sn_tz` cookie. Updated SN-DBD-001 v1.20 (§3.2, new §3.6), SN-API-001 v1.23 (§3.1, error codes), SN-FS-SM-001 v1.2 (F07), SN-DEC-057, DECISION-REGISTER v3.22, roadmap P20-1, execution log and resume state. Local only: migration not applied to the hosted database (ledger stays 93) and nothing deployed; R7 gate remains NOT SIGNED.

**Revision 2.23 — 25 December 2026:** Recorded P17-3 Community pages, HTTP routes and admin console built locally on the direction to continue P17 while SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending approval (SN-DEC-059): new migration `20261225100000_community_viewer_state.sql` (`community.viewer_state(uuid, uuid)`, authenticated only), SQL suite `community_viewer_state.sql` wired into `verify_local.py`, routes SN-API-186…201, pages `/communities`, `/communities/[slug]`, `/communities/[slug]/posts/[postId]`, `/community-guidelines` and `/admin/community`, `community_moderator` in the application actor roles and admin console, and `feature_community` hidden navigation links. Updated SN-DBD-001 v1.21 (§15.3), SN-API-001 v1.24 (§3.13 P17-3 status), SN-DEC-059, DECISION-REGISTER v3.23, roadmap P17-3, execution log and resume state. The migration was applied to the hosted database on 25 December 2026 at the owner's instruction (hosted ledger 95, latest `20261225100000`) and the work was committed and pushed; nothing deployed yet; R7 gate remains NOT SIGNED.

**Revision 2.24 — 25 December 2026:** Recorded P17-4 Opportunities built locally on the owner's direction while SN-FS-OPP-001 remains Draft pending approval (SN-DEC-060): new migration `20261226090000_opportunity_core.sql` (`opportunity` schema, forced RLS, guarded functions, `opportunity.expire_due` scheduled job, `feature_opportunities` seeded false), SQL suite `opportunity_core.sql` wired into `verify_local.py`, routes SN-API-202…210 (including `POST /api/v1/admin/opportunities/listings/{id}/verify` under SN-API-207), pages `/opportunities`, `/opportunities/[slug]`, `/opportunities/[slug]/apply` and `/admin/opportunities`, `showOpportunities` navigation links and admin Opportunities area. Updated SN-DBD-001 v1.22 (§15.2, §15.3), SN-API-001 v1.25 (§3.13 P17-4 status), SN-DEC-060, DECISION-REGISTER v3.24, roadmap P17-4, execution log and resume state. Migration applied to the hosted database on 25 December 2026 in one transaction with its ledger row (ledger 96, latest `20261226090000`) and read back; nothing deployed; `feature_opportunities` stays false; R7 gate remains NOT SIGNED.

**Revision 2.25 — 25 December 2026:** Recorded P17-5 abuse tests, rate limits, audit, retention purge and acceptance (SN-DEC-061): new migration `20261226100000_r8_retention_purge.sql` (`community.purge_due()`, `opportunity.purge_due()`, local only), SQL suite `r8_abuse_audit.sql` wired into `verify_local.py`, unit abuse suites `tests/unit/community/abuse.test.ts` and `tests/unit/opportunity/abuse.test.ts` (19/19), and new SN-ACC-006 (R8 evidence, gate **not signed**). Updated SN-API-001 v1.26 (§3.13 P17-5 status), SN-DBD-001 v1.23 (§15.3, §15.4), SN-TC-001 v1.6 (SN-TEST-338 clarified), SN-QG-001 v1.37 (§5.7 R8 assessment), SN-RTM-001 v1.8 (§4.12), SN-DEC-061, DECISION-REGISTER v3.25, roadmap P17-5, execution log and resume state. Checks: fresh-database harness **ALL OK (101 files)**, `npx tsc --noEmit` **0**, focused vitest **19/19**. `feature_community` and `feature_opportunities` stay false; the P17-5 migration is not applied to the hosted database (ledger stays 96) and nothing is deployed.

**Revision 2.27 — 29 December 2026:** Recorded the learner information architecture restructure (SN-IAR-001 v1.0, SN-DEC-067): grouped learner sidebar, learning and rewards hub tab strips, new tabbed `/settings` hub with redirects from `/profile`, `/preferences` and `/account-security`, compact heading rows on secondary learning tabs, card grids for reviews and course progress, and duplicate promo, role, apply and review blocks removed. Updated SN-UIS-001 v1.8, SN-DEC-067, DECISION-REGISTER v3.27, execution log and resume state.

**Revision 2.30 — 29 December 2026:** Recorded the new ednori logo mark (ednori bloom, SN-DEC-068); updated DECISION-REGISTER, execution log and SN-DEC-068. No specification version changed.

**Revision 2.31 — 29 December 2026:** Replaced the bloom mark with the ednori spark (two four-point sparks, no circle or letter form) and kept signed-in learners in the learner shell while they browse courses, categories and search (SN-DEC-069). Updated DECISION-REGISTER v3.29, execution log and SN-DEC-069. No specification version changed.

**Revision 2.32 — 29 December 2026:** Replaced the spark mark with the book-play mark (an open book with a play triangle cut out of its centre) so the logo ties learning to media (SN-DEC-070). Updated DECISION-REGISTER v3.30, execution log, resume state and SN-DEC-070. No specification version changed.

**Revision 2.33 — 29 December 2026:** Redesigned the home page to the supplied hero layout and removed the hero search box; the hero photo shows on tablet and desktop only (SN-DEC-071). Updated DECISION-REGISTER v3.31, execution log, resume state and SN-DEC-071. No specification version changed.

**Revision 2.34 — 29 December 2026:** The home page labels now say "academics" instead of "categories" and keep the tile colours and `/categories` links (SN-DEC-072). Updated DECISION-REGISTER v3.32, execution log, resume state and SN-DEC-072. No specification version changed.

**Revision 2.35 — 29 December 2026:** Home links now go to the academy pages (tiles, hero action and "View All Academics"), and `/courses` filters by academy first, then category, with both filters working together with price, search and sort (SN-DEC-073). Updated DECISION-REGISTER v3.33, execution log, resume state and SN-DEC-073. No specification version changed.

**Revision 2.36 — 29 December 2026:** Rewrote the home hero headline and copy for what the site offers and removed the Nigeria reference from the home description (SN-DEC-074). Updated DECISION-REGISTER v3.34, execution log, resume state and SN-DEC-074. No specification version changed.

**Revision 2.37 — 29 December 2026:** Public hero images are hidden on phones and shown from the tablet width up (SN-DEC-075). Updated DECISION-REGISTER v3.35, execution log, resume state and SN-DEC-075. No specification version changed.

**Revision 2.49 — 31 December 2026:** Added the online quiz plan document (SN-QZ-001) with course quiz and stand-alone quiz scopes, timed links, access code and payment options, docx/xlsx/pdf export, optional proctoring with 30-day default retention (admin sets), and stand-alone quiz requiring a signed-in account (SN-DEC-084). No code written.

**Revision 2.60 — 2 January 2027:** The `mobile-build` CI job is re-enabled (SN-DEC-093) so GitHub Actions builds the Android release APK and uploads it as the `ednori-mobile-android` artifact. Updated DECISION-REGISTER v3.53, execution log and resume state. No app, API or database change.

**Revision 2.59 — 2 January 2027:** SN-MOB-001 v1.3 records the quiz screens restyled to the owner's mockup look (SN-DEC-092): course quiz entry, quiz link entry and the shared quiz attempt and result screens. No API or database change.

**Revision 2.58 — 2 January 2027:** SN-MOB-001 v1.2 records the mobile app redesign to the owner's UI mockups (SN-DEC-092): splash, welcome and onboarding, auth with forgot password, student dashboard, courses list, course detail tabs and lesson screen; `expo-linear-gradient` and `@expo/vector-icons` added. DECISION-REGISTER v3.52. No API or database change.

**Revision 2.57 — 2 January 2027:** SN-QZ-001 v0.9 records the instructor quiz editor delete action and export date range (P22-7). No API or database change.

**Revision 2.55 — 1 January 2027:** SN-QZ-001 v0.7, SN-API-001 v1.31 and SN-DBD-001 v1.27 record the quiz review fixes (SN-DEC-090): schema usage grant, server consent and reference-photo gate, web basic checks, retention rule and schedule, export date range and behaviour columns, delete quiz, mobile screenshot detection and the web timer fix. DECISION-REGISTER v3.50.

**Revision 2.54 — 1 January 2027:** SN-QZ-001 v0.6, SN-MOB-001 v1.1, SN-API-001 v1.30 and SN-DBD-001 v1.26 record quiz Phase 4 proctoring (SN-DEC-089): migration, proctoring API routes, mobile consent and face capture, instructor review, admin retention and the purge job.

**Revision 2.53 — 1 January 2027:** SN-QZ-001 v0.5 and SN-MOB-001 v1.0 record stand-alone quiz links in the mobile app (SN-DEC-088). No API or database change.

**Revision 2.52 — 1 January 2027:** SN-QZ-001 v0.4 records Phase 3 delivery: taking the course quiz in the mobile app (SN-DEC-087). SN-MOB-001 v0.9 records the mobile quiz screens. No API or database change.

**Revision 2.51 — 1 January 2027:** SN-QZ-001 v0.3 records Phase 2 delivery: stand-alone quiz, timed links, access code, payment through the order flow and the attendance export (SN-DEC-086). SN-API-001 v1.29 adds the quiz link routes (SN-API-224…230). SN-DBD-001 v1.25 records `assessment.quiz_links`, `assessment.quiz_link_access`, `attempts.link_id` and `orders.orders.quiz_link_id`.

**Revision 2.50 — 1 January 2027:** SN-QZ-001 v0.2 records Phase 1 delivery: course quiz authoring, learner attempt and scoring, docx/xlsx/pdf export on the extended `assessment` schema (SN-DEC-085). SN-API-001 v1.28 adds §3.14 (quiz routes). SN-DBD-001 v1.24 records the `assessment` schema changes.
**Revision 2.48 — 31 December 2026:** An account can now move to a new device: `identity.bind_device` re-binds instead of refusing with `device_mismatch`; login, verify-email and reset-password no longer map `device_mismatch`. The device daily free AI credit rule is unchanged (one free grant per device per UTC day). Migration `20261231100000_device_allow_account_move.sql` (SN-DEC-083). Updated DECISION-REGISTER v3.43, execution log and resume state.
**Revision 2.47 — 31 December 2026:** The `mobile-build` CI job builds a release APK instead of a debug APK so the app embeds the JS bundle and runs on a phone without Metro; the artifact is renamed `ednori-mobile-android` (SN-DEC-082). Updated DECISION-REGISTER v3.42, execution log and resume state.

**Revision 2.46 — 31 December 2026:** CI repair after the repository became public (SN-DEC-081): lockfile audit refresh, `gitleaks` false-positive allowlist for the `SN-API-001` `idempotencyKey` example, local database shim for `extensions.gen_random_bytes`, date-proof settlement test fixture and corrected AI credit balance assertions. Updated DECISION-REGISTER v3.41, EXECUTION-LOG and RESUME-STATE.

**Revision 2.45 — 31 December 2026:** Added mobile course reviews and the review API routes on the existing review use cases (SN-MOB-001 v0.8, SN-DEC-080). Added unit tests for the older application modules so all four coverage thresholds pass. Updated SN-MOB-001 v0.8, DECISION-REGISTER v3.40, AI-EXECUTION-ROADMAP P19 note, execution log and resume state.

**Revision 2.44 — 31 December 2026:** CI failure analysis: the `unit` job fails on the declarative-domain guard and on the 80% branch coverage threshold (73.56%). Runtime code moved out of three domain modules (`modules/library/rules.ts`, `modules/private-courses/rules.ts`, `modules/studio/modes.ts`); the guard now passes. Coverage shortfall remains. Updated EXECUTION-LOG and RESUME-STATE.

**Revision 2.43 — 30 December 2026:** Added the CI `mobile` job that runs the shared and mobile typechecks (SN-MOB-001 v0.7, SN-DEC-079). Updated DECISION-REGISTER v3.39, execution log, resume state and AI-EXECUTION-ROADMAP P19 note.

**Revision 2.42 — 30 December 2026:** Added position saving every 15 seconds, auto-complete at 95% watched and resume from the saved position to mobile lesson video playback (SN-MOB-001 v0.6, SN-DEC-078). Updated SN-MOB-001 v0.6, DECISION-REGISTER v3.38, AI-EXECUTION-ROADMAP P19 note, execution log and resume state.

**Revision 2.41 — 30 December 2026:** Added lesson video playback to the `apps/mobile` lesson view (SN-MOB-001 v0.5, SN-DEC-077): YouTube lessons play in a WebView with the privacy-enhanced `youtube-nocookie.com` embed and protected lessons play in the native `expo-video` player from the signed lesson URL. Updated SN-MOB-001 v0.5, DECISION-REGISTER v3.37, AI-EXECUTION-ROADMAP P19 note, execution log and resume state.

**Revision 2.40 — 30 December 2026:** Added the lesson view to `apps/mobile` (SN-MOB-001 v0.4, SN-DEC-076): lesson image and written body, mark complete through the complete route, course progress, previous/next lesson and links from the course detail curriculum. Updated SN-MOB-001 v0.4, AI-EXECUTION-ROADMAP P19 note, execution log and resume state.

**Revision 2.39 — 30 December 2026:** Added the `apps/mobile` Expo app (SN-MOB-001 v0.3, SN-DEC-076): login, register, dashboard, course list, course detail and profile screens on the token login, with `@ednori/shared` and `expo-secure-store`. Updated SN-MOB-001 v0.3, AI-EXECUTION-ROADMAP P19 note, execution log and resume state.

**Revision 2.38 — 30 December 2026:** Mobile app started on the Product Owner's direction (SN-DEC-076): SN-MOB-001 v0.2 becomes IN PROGRESS; §2.2 of SN-API-001 v1.27 records the mobile token session (`x-sn-client: mobile`, `Authorization: Bearer`, `POST /api/v1/auth/refresh` and `GET /api/v1/config`). Root npm workspaces add `packages/shared`. Updated DECISION-REGISTER v3.36, SN-API-001 v1.27, AI-EXECUTION-ROADMAP P19 note, execution log and resume state.

**Revision 2.29 — 29 December 2026:** Extended SN-IAR-001 to v1.2: the instructor dashboard opens only for approved instructors and the Super Administrator and all other accounts go to `/instructor/apply`; the onboarding page merges the application status, revisions and form, and the learner sidebar's "Apply to teach" points there; the admin console uses the mobile drawer layout at every width. Updated SN-DEC-067, execution log and resume state.

**Revision 2.28 — 29 December 2026:** Extended SN-IAR-001 to v1.1: the instructor portal adds one shared tab strip across Overview, Courses, Students, Earnings and Withdrawals with compact heading rows on secondary pages, a shorter instructor sidebar (Overview, Courses, Students, Earnings, Switch to learner) and no duplicate hero buttons; the admin sidebar groups its twenty role-gated destinations under Catalogue, People and content, Finance and System. Updated SN-DEC-067, execution log and resume state.

**Revision 2.26 — 27 December 2026:** Recorded the React Native mobile app plan (SN-MOB-001 v0.1, **PLANNED — not started**) and SN-DEC-062. The plan is deferred until the website is stable and the Product Owner is satisfied with it. It proposes a low-risk npm-workspaces layout (root stays the Next.js web app, add `apps/mobile` and `packages/shared`), a pure-TypeScript shared package, token auth for mobile, and moving needed server actions to API routes. No code, dependency, migration or repository change; native mobile apps stay `DEFERRED-R10` (P19). Updated DOCUMENT-REGISTER v2.26, DECISION-REGISTER v3.26, AI-EXECUTION-ROADMAP P19 note, EXECUTION-LOG and RESUME-STATE.

Total controlled documents: 71 (plus the suite `README.md` index). Note: the suite is delivered at version 1.0 in draft form. The first approval cycle moves each document to
`Awaiting Approval`, then `Approved`.

---

## 4. VERSION HISTORY POLICY

| Change | Version effect |
|---|---|
| Typographical or link repair | 1.0 → 1.0.x |
| Clarification without behaviour change | 1.0 → 1.1 |
| Requirement, scope or decision change | 1.0 → 2.0 (with change request) |

Each document records its own change log in Git history; material changes are also noted in
[RELEASE-HISTORY](RELEASE-HISTORY.md).

---

## 5. OWNERSHIP AND REVIEW REQUIREMENTS

| Owner | Documents |
|---|---|
| Product Owner | Vision, scope, PRD, roadmap, module specs (non-payment), journeys |
| Technical Lead | Architecture, design, API, database, ADRs, security, DevOps |
| Finance Controller | Business model, payment specification, compliance financial items |
| QA Lead | Test design, test plan, test cases, quality gates |
| Design Lead | Design system, UI spec, wireframes, UXDD |
| Legal Reviewer | All legal and compliance documents |
| Documentation Lead | Registers, traceability matrix, glossary |

Every document requires review by at least one person who did not author it before approval.

---

## 6. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Documentation Lead | | |
| | Project Sponsor | | |
