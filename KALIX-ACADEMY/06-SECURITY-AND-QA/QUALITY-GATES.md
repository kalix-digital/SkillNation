# Quality Gates — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-QG-001 |
| Title | Quality Gates |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | QA Lead / Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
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
