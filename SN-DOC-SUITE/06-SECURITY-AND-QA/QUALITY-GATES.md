# Quality Gates — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-QG-001 |
| Title | Quality Gates |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | QA Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 November 2026 |
| Related | SN-TP-001, SN-TDD-001, SN-PLC-001, SN-DOD-001 |

---

## 1. PURPOSE

Quality gates are pass/fail checkpoints that prevent work from advancing without evidence. They apply to every
pull request, every release candidate and every production deployment.

A gate is satisfied only by recorded evidence, never by opinion.

---

## 2. PULL REQUEST GATE

| Check | Requirement |
|---|---|
| Build | Compiles; no type errors |
| Unit tests | Pass; coverage thresholds met for changed modules |
| Integration tests | Pass for affected use cases |
| Lint and formatting | Clean; no disabled rules without justification |
| Security scan | No new high/critical dependency findings |
| Secret scan | No secrets in diff |
| Migration review | Destructive changes documented with rollback note |
| Policy tests | New/changed policy functions have allow and deny tests |
| Documentation | Affected documents updated; traceability IDs present |
| Review | At least one approving reviewer who is not the author |

---

## 3. RELEASE CANDIDATE GATE (PER RELEASE)

### 3.1 Functional

- All release-scope test cases executed.
- 100% of baseline requirements for the release verified.
- No open S1/S2 defects.
- Acceptance criteria in the PRD for the release met and demonstrated.

### 3.2 Security

- Access matrix green across all roles and course types.
- RLS test suite green for every user table.
- Signed media URL tests green (expiry, foreign access, direct path).
- Webhook tamper/replay tests green (R3 onward).
- Rate-limit verification complete.
- No secrets in client bundle (verified by bundle inspection).
- Security headers present and verified.

### 3.3 Financial (R3 onward)

- Commission arithmetic verified at boundaries.
- Ledger immutability enforced and tested.
- Idempotent fulfilment verified (replay and concurrency).
- Reconciliation report produces zero variance on a controlled dataset.
- Withdrawal reservation prevents double spend.
- Refund reversal corrects balances.
- Finance Controller sign-off recorded.

### 3.4 Performance

| Metric | Threshold |
|---|---|
| Catalogue p95 | ≤ 800 ms |
| Lesson payload p95 | ≤ 300 ms |
| Lesson first frame (3G-fast) | ≤ 4 s |
| 500 concurrent lesson sessions | No errors, latency within target |
| Marketing page LCP | ≤ 2.5 s |

### 3.5 Accessibility

- Automated scan: no critical violations on core flows.
- Manual keyboard pass on registration, enrolment, player, checkout.
- Contrast verified against design tokens.

### 3.6 Data and operations

- Migrations applied cleanly on a copy of staging.
- Backup verified within the last 24 hours.
- Restore drill current (within 6 months).
- Rollback plan documented and rehearsed where the release changes schema.
- Monitoring dashboards and alerts in place for new capability.

### 3.7 Documentation

- Release notes drafted with scope, known issues and feature-flag state.
- Affected documents updated to the current version.
- Traceability matrix updated for new requirements.
- Change requests closed or explicitly deferred.

### 3.8 R1 release-candidate assessment (19 November 2026)

Status vocabulary matches the roadmap: `PASS` (evidence recorded), `OPEN` (no evidence yet — treated as failing),
`CONDITIONAL` (part met, the gap is named), `N/A` (out of release scope). Evidence is linked, not restated.

| Gate | Item | Status | Evidence or gap |
|---|---|---|---|
| §3.1 Functional | All release-scope test cases executed | CONDITIONAL | Unit (207/207), RLS and CI cases pass. SN-ACC-001 now records C1's enrol → complete leg (lesson **Completed**, dashboard 3 of 3 at 100%) and C2's anonymous and un-enrolled refusals (2026-11-20); all of C4, C2 steps 2.5–2.7, C1 steps 1.5/1.6/1.11 and C7 remain unrun |
| §3.1 Functional | 100% of baseline requirements verified | OPEN | Depends on the walkthrough above; SN-RTM-001 has not been re-verified against the implementation |
| §3.1 Functional | No open S1/S2 defects | CONDITIONAL | None recorded — and no defect register exists yet, so this is an absence of records, not a proven clean state |
| §3.1 Functional | PRD acceptance criteria met and demonstrated | CONDITIONAL | Register → verify, enrol → complete and the anonymous/un-enrolled refusals are demonstrated live (2026-11-18, 2026-11-20); admin authoring/publish/audit and the performance criteria are not |
| §3.2 Security | Access matrix green across roles and course types | CONDITIONAL | RLS suite covers the database rules; C2 now shows the anonymous `401 unauthenticated` for a real and a fabricated lesson id and the un-enrolled gate in a live session, but the authenticated `403` codes (C2.5, C2.7) and the full role-by-course-type matrix were not exercised |
| §3.2 Security | RLS suite green for every user table | PASS | `supabase/tests/verify_local.py` exit 0 over `rls_smoke.sql` (P8-3) |
| §3.2 Security | Signed media URL tests (expiry, foreign access, direct path) | N/A | R1 serves free courses only; ADR-009 defers protected streaming to R3. Recorded `N/A` in SN-ACC-001 C3 |
| §3.2 Security | Webhook tamper/replay tests | N/A (R3 onward) | The R1 intake (bounce/complaint, not the R3 payment webhooks this item targets) is verified against production: unsigned and wrong-bearer requests answered `401`, an authenticated malformed body answered `400 invalid_json`, and on 2026-11-19 the provider round trip was confirmed — Resend's send log shows real deliveries and two hard bounces, and the intake counted them (`hard_bounce_count = 2`, `suppressed_at` set), so signed provider events are accepted. A hand-made *validly signed* replay and the stale-timestamp case were not isolated (both need the secret) |
| §3.2 Security | Rate-limit verification complete | PASS | Limits implemented and covered in `rls_smoke.sql`; the course-search limit has its own unit test |
| §3.2 Security | No secrets in client bundle (bundle inspection) | OPEN | gitleaks proves the history is clean, not that no secret reached a built chunk; no bundle was inspected |
| §3.2 Security | Security headers present and verified | PASS | Measured on production 2026-11-19: CSP with `frame-ancestors 'none'`, HSTS, `nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies on `/` and `/courses` |
| §3.3 Financial | All items | N/A | R3 onward; no money path exists in R1 |
| §3.4 Performance | Catalogue p95 ≤ 800 ms | PASS (with caveat) | **0.551 s** p95, median 0.492 s, 20 sequential requests to `/courses?search=design&price=free&sort=newest` from a cloud VM on 2026-11-19. Not a load test |
| §3.4 Performance | Lesson payload p95 ≤ 300 ms | OPEN | Not measured |
| §3.4 Performance | Lesson first frame ≤ 4 s on 3G-fast | OPEN | Not measured; C7 outstanding |
| §3.4 Performance | 500 concurrent lesson sessions | OPEN | No load test has been run |
| §3.4 Performance | Marketing page LCP ≤ 2.5 s | OPEN | Not measured; C7 outstanding |
| §3.5 Accessibility | Automated scan: no critical violations on core flows | OPEN | No axe, pa11y or Lighthouse run exists; there is no such dependency in the project |
| §3.5 Accessibility | Manual keyboard pass on registration, enrolment, player | CONDITIONAL | The repository owner approved a whole-site browser review on 2026-11-17 (P8-6) with no issues found; the flow-level keyboard and viewport checks inside C6 have not been run step by step. The 2026-11-20 phone captures show the 64 px rail rather than the mobile tab bar C6.5 expects, which needs a measured 360 px check |
| §3.5 Accessibility | Contrast verified against design tokens | PASS | WCAG 2.1 ratios computed per token pair; `ink.muted` 5.46/5.79, control border 3.05/3.23, category-card body ≥ 5.18 |
| §3.6 Data and operations | Migrations applied cleanly on a copy of staging | OPEN | Applied directly to the hosted database by the owner; no staging rehearsal was recorded |
| §3.6 Data and operations | Backup verified within the last 24 hours | OPEN | Not evidenced anywhere in the suite |
| §3.6 Data and operations | Restore drill current (within 6 months) | OPEN | Not evidenced; SN-BCP-001 requires a drill twice a year |
| §3.6 Data and operations | Rollback plan documented and rehearsed | CONDITIONAL | Documented in DEPLOYMENT-RUNBOOK §7 and SN-BCP-001; not rehearsed, and prior-artefact retention is unconfirmed |
| §3.6 Data and operations | Monitoring and alerts in place for new capability | OPEN | SN-OBS-001 describes what to monitor; no dashboard, alert or uptime check is recorded as configured |
| §3.7 Documentation | Release notes drafted with scope, known issues and flag state | PASS | SN-REL-HIST-001 §4.1 (this release) |
| §3.7 Documentation | Affected documents updated to current version | PASS | Version and register discipline followed through R1; SN-WHK-001, SN-ACC-001, SN-A11Y-001 and the roadmap all carry the current state |
| §3.7 Documentation | Traceability matrix updated for new requirements | OPEN | R1 added no new requirements, but SN-RTM-001 (1.0, 15 Nov) has not been checked against what was built |
| §3.7 Documentation | Change requests closed or explicitly deferred | OPEN | SN-CR-005 (legal review of published policies) is still open |

**Overall: not passed.** The release candidate may not be approved while §3.1, §3.4 and §3.6 hold open items. Under §6,
this is not a conditional pass: §3.1's remaining rows and §3.2's role matrix close only through the rest of the P9-5
walkthrough — C4, C2 steps 2.5–2.7, C6's keyboard pass and C7 — and §3.4 and §3.6 have no subject there. §3.3 is out of
scope for R1, and the signed-media and webhook rows are deferred by ADR-009 and by the R3 boundary respectively.

---

## 4. PRODUCTION DEPLOYMENT GATE

| Check | Requirement |
|---|---|
| Release candidate approved | Staging sign-off recorded |
| Feature flags | Risky capabilities OFF until post-deploy verification |
| Deploy window | Agreed; no deploys during known provider incidents |
| Database backup | Fresh backup taken |
| Rollback ready | Previous build artefact retained; rollback tested where feasible |
| Smoke plan | Prepared and assigned |
| Communications | Support briefed; status page ready |
| Post-deploy smoke | Auth, catalogue, lesson access, admin login pass |
| Financial check (R3+) | One sandbox-free real low-value transaction verified end to end |

---

## 5. CAPABILITY-SPECIFIC GATES

### 5.1 Enabling payments (R3)

All of: financial gate §3.3, security gate §3.2, provider production credentials verified, reconciliation job
running, refund procedure documented, finance trained on the withdrawal queue.

### 5.2 Enabling referrals (R4)

All of: qualification tests green, cluster detection producing signals, revocation flow demonstrated, thresholds
configured, support scripts updated, fraud review owner assigned.

### 5.3 Enabling advertising (R4)

All of: placement exclusions verified (no ads in paid player), consent handling implemented where required,
provider policy compliance confirmed, revenue reporting set up.

### 5.4 Enabling certificates (R4)

All of: issue-once verified, public verification privacy-checked, revocation display verified, document access
restricted to owner.

---

## 6. GATE FAILURE HANDLING

1. Failing gate blocks the release; no exceptions without sponsor approval recorded in the decision register.
2. A conditional pass requires: named condition, owner, due date, and a plan that does not expose users or money.
3. Conditions never include "fix security later" or "reconcile later".
4. Re-gating requires re-running the failed check, not the whole suite, plus any dependent checks.

---

## 7. METRICS TRACKED PER RELEASE

| Metric | Target |
|---|---|
| Defect escape rate (found in production) | ≤ 2 per release |
| S1/S2 defects at release | 0 |
| Requirement coverage | 100% of baseline |
| Automated test duration (core suite) | ≤ 15 minutes |
| Mean time to restore after failed deploy | ≤ 30 minutes |
| Post-deploy rollback rate | ≤ 10% of deploys |

---

## 8. SIGN-OFF TABLE (PER RELEASE)

Sign-offs are per release. R1's assessment is in §3.8; every row below is unsigned, so no R1 gate is signed off.

| Gate area | Evidence | Signed by | Date |
|---|---|---|---|
| Functional | Test summary | QA Lead | |
| Security | Matrix results | Technical Lead | |
| Financial | Reconciliation and ledger tests | Finance Controller | |
| Performance | Load test report | QA Lead | |
| Accessibility | Scan and manual pass | QA Lead | |
| Operations | Runbook and rollback plan | Technical Lead | |
| Documentation | Updated documents and matrix | Documentation Lead | |
| Release approval | Overall recommendation | Product Owner | |

---

## 9. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | QA Lead | | |
| | Technical Lead | | |
| | Product Owner | | |
