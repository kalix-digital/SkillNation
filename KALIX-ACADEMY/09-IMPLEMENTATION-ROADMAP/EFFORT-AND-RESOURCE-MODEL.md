# Effort and Resource Model — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-EST-001 |
| Title | Effort and Resource Model |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead / Project Sponsor |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-IMP-001, SN-REL-001, SN-BM-001, SN-PLC-001 |

---

## 1. PURPOSE

Provide an order-of-magnitude effort model for planning and staffing. Figures are **ranges in engineer-days**,
not commitments, and are deliberately coarse: they support sequencing and staffing decisions, not invoicing.

Everyone should treat these numbers as estimates with uncertainty, to be replaced by measured velocity after the
first two implementation cycles.

---

## 2. ASSUMED TEAM

| Role | Allocation |
|---|---|
| Technical Lead / senior engineer | 1.0 |
| Engineer | 1.0 |
| Designer | 0.4 |
| QA | 0.5 |
| Product Owner | 0.5 |
| Finance / operations involvement | As needed per release |

Assumption SN-ASM-026: a single small team; no parallel feature teams.

---

## 3. EFFORT BY RELEASE

| Release | Scope | Effort range (engineer-days) | Notes |
|---|---|---|---|
| Foundation | Repo, CI, environments, design tokens, base layouts, auth shell | 20–30 | Shared by all releases |
| R1 Core Learning | Site, auth, catalogue, curriculum, player, progress, entitlements, admin basics, email | 90–130 | Largest single release |
| R2 Marketplace | Applications, authoring, uploads, moderation, instructor analytics, CMS | 70–100 | Media pipeline adds risk |
| R3 Payments and Finance | Orders, verification, ledger, settlement, withdrawals, refunds, reporting | 80–120 | Financial testing dominates |
| R4 Engagement | Referral, reviews, certificates, quizzes, ads, notifications, analytics | 70–100 | Referral fraud controls add effort |
| R5 Candidates | Corporate, subscriptions, mobile, multi-currency | 150+ | Requires separate business case |

**Indicative total to end of R4:** ~330–480 engineer-days plus design, QA and product effort.

---

## 4. EFFORT BY ACTIVITY

| Activity | Share of effort |
|---|---|
| Feature implementation | 45% |
| Automated tests and test infrastructure | 20% |
| Security and access control hardening | 10% |
| Design and UX implementation | 8% |
| Documentation updates | 7% |
| Deployment, monitoring and operations | 5% |
| Defect fixing and rework | 5% |

---

## 5. NON-ENGINEERING EFFORT

| Item | Effort | Owner |
|---|---|---|
| Flagship course production (4 courses) | Substantial; schedule-dependent | Content team |
| Legal review of policies and agreements | External counsel time | Legal |
| Finance process design (payouts, reconciliation) | 5–10 days | Finance |
| Instructor recruitment and beta | Ongoing during R1–R2 | Product Owner |
| Support playbooks and training | 3–5 days | Operations |
| Marketing launch assets | Schedule-dependent | Marketing |

---

## 6. RUNNING COSTS (MONTHLY, INDICATIVE)

| Item | Basis | Notes |
|---|---|---|
| Hosting/compute | Plan tier by traffic | Review quarterly |
| Database and storage | Plan tier plus growth | Grows with enrolments and media |
| Video streaming | Per minute/GB delivered | Largest variable cost |
| Transactional email | Per 1,000 emails | Low at launch |
| Monitoring and analytics | Plan tier | Free tiers may suffice initially |
| Domain, certificates, tooling | Annual | Low |
| Payment processing | ~1.5% + fixed per transaction | Deducted at source |
| Support and operations staff | Salaries | Human cost |

A costed forecast is owned by Finance and updated monthly; this table is orientation only.

---

## 7. SEQUENCING CONSTRAINTS

1. Foundation work must precede R1 features.
2. ADR-009 (streaming) must be decided before loading R1 video content.
3. ADR-010 (jobs) must be decided before R1 email reliability work.
4. Payment provider onboarding starts during R2; R3 cannot begin live integration without sandbox access.
5. Legal review must complete before publishing policies and before enabling payments.
6. Content production must finish before R1 launch, not before R1 development ends.

---

## 8. UNCERTAINTY AND BUFFERS

| Uncertainty | Effect | Buffer |
|---|---|---|
| Provider integration surprises | R3 slip | 15% on R3 |
| Media pipeline complexity | R2 slip | 10% on R2 |
| Referral fraud controls | R4 slip | 10% on R4 |
| Content production delays | Launch slip | Schedule separately, not absorbed by engineering |

Recommended management reserve: 15% of total estimated effort.

---

## 9. STAFFING SCENARIOS

| Scenario | Team | Implication |
|---|---|---|
| Lean | 1 engineer + part-time design | R1–R2 only in year one; slower roadmap |
| Base (assumed) | 2 engineers, 0.4 designer, 0.5 QA | R1–R3 in year one, R4 following |
| Accelerated | 3 engineers plus full designer/QA | Parallel streams possible; coordination cost rises; still one deployable |

---

## 10. WHAT THIS MODEL DOES NOT COVER

Marketing spend, content licensing, office or administrative costs, legal fees beyond policy review, and any
Release 5 business case. These belong to the sponsor's financial plan.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project Sponsor | | |
| | Technical Lead | | |
| | Finance Controller | | |
