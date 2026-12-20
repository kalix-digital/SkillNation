# Deployment Runbook — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-DRB-001 |
| Title | Deployment Runbook |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-CICD-001, SN-ENV-001, SN-OBS-001, SN-BCP-001 |

---

## 1. WHEN TO USE THIS DOCUMENT

Use it to deploy a release to staging or production, to verify a deployment, to roll back, or to enable a
feature-flagged capability for the first time.

---

## 2. PRE-DEPLOYMENT CHECKLIST

| # | Item | Owner |
|---|---|---|
| 1 | Release candidate passed the release gate ([QUALITY-GATES](../06-SECURITY-AND-QA/QUALITY-GATES.md)) | QA Lead |
| 2 | Change requests for the release closed or deferred | Product Owner |
| 3 | Migrations reviewed and rehearsed on a staging copy | Technical Lead |
| 4 | Fresh database backup confirmed | Technical Lead |
| 5 | Feature flags documented with intended production state | Technical Lead |
| 6 | Rollback path documented for this release | Technical Lead |
| 7 | Support briefed on user-visible changes | Product Owner |
| 8 | Deploy window agreed (avoid provider incidents) | Technical Lead |
| 9 | Monitoring dashboards open | Technical Lead |

---

## 3. DEPLOYMENT PROCEDURE (STAGING)

1. Merge the release branch into `main`; pipeline runs validate → test → build → security.
2. Pipeline applies migrations to staging.
3. Wait for the staging deployment to report healthy.
4. Run the smoke suite (auth, catalogue, lesson access, admin login).
5. Run the access matrix subset and accessibility scan.
6. Record results in the release checklist.
7. If any check fails: fix on a branch, repeat from step 1.

---

## 4. DEPLOYMENT PROCEDURE (PRODUCTION)

1. Tag the release from the verified `main` commit (`v{n}.{m}.{p}`).
2. Open the production deployment job; confirm the release tag and migration list.
3. Confirm feature flags are set to the intended state: new risky capability **off**.
4. Take a fresh database backup; verify completion.
5. Approve the deployment (Technical Lead).
6. Watch the deployment log for build and migration success.
7. Immediately run the post-deploy verification (Section 5).
8. If verification fails, follow Section 7 (rollback).
9. Record the deployment in [RELEASE-HISTORY](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/RELEASE-HISTORY.md).

---

## 5. POST-DEPLOY VERIFICATION

| # | Check | Expected |
|---|---|---|
| 1 | Home page loads | 200, assets load, no console errors |
| 2 | Registration + verification email | Account created, email delivered |
| 3 | Login + logout | Session established and revoked |
| 4 | Catalogue | Published courses only; filters work |
| 5 | Entitled lesson | Player loads; signed URL valid |
| 6 | Unentitled lesson | 403/paywall, no content leakage |
| 7 | Admin login + queue | Console loads; moderation queue visible |
| 8 | Error rate | Within normal range for 15 minutes |
| 9 | Latency | Catalogue p95 within target |
| 10 | Financial (R3+) | Low-value real transaction fulfils and appears in ledger |

Record each result with time and observer.

---

## 6. ENABLING A FEATURE FLAG

| Capability | Prerequisites | Enable procedure |
|---|---|---|
| Payments | Financial gate signed; provider live keys verified | Enable `feature_payments`; run one real transaction; verify ledger; monitor 24 h |
| Referrals | Qualification tests green; fraud review owner assigned | Enable `feature_referrals`; verify preview access; monitor qualification counts |
| Certificates | Issue-once and verification tested | Enable `feature_certificates`; issue for one test completion; verify public page |
| Advertising | Placement exclusions verified; consent handled | Enable `feature_ads` per slot; verify no ads in paid player |
| AI (R6) | SN-QG-001 §5.5 prerequisites met: provider DPA and no-training confirmation recorded; legal and child-safety review signed; safety and credit suites green; spend cap and rate limits set; P15-6 evidence complete | Set `feature_ai` true with audit; confirm one preset and one credit purchase in production; monitor cost and safety reports for 24 h |
| Design Studio (R7) | SN-QG-001 §5.6 prerequisites met: SN-FS-STU-001 and SN-DSS-001 approved; SN-ADR-030…033 accepted; migrations and RLS verified; QA corpus green with Arabic/RTL, export and protected-region diff evidence; worker deployed with HMAC secret and no provider/DB secrets; legal and child-safety review signed; bundle scan, capped sandbox run and cost review complete | Set `feature_studio` true with audit; confirm one text-only design, one export and one worker job in production; monitor queue, diff-flag rate and cost for 24 h |

Enabling a flag is an audited administrative action and is recorded with the reason and the operator.

---

## 7. ROLLBACK PROCEDURE

### 7.1 First response: disable the feature

1. Identify the affected capability.
2. Disable its feature flag (payments, referrals, ads, certificates, `feature_ai`, `feature_studio`) or the affected route if no flag exists. For AI, a model switch can stop one model while `feature_ai` stops all provider calls. For Studio, `feature_studio` stops new work while saved projects stay readable by owners.
3. Verify the platform remains usable and the harm is stopped.
4. Record the action and time.

### 7.2 Second response: redeploy the previous artefact

1. Select the previous successful release tag.
2. Confirm no destructive migration was applied by this release (check the migration list).
3. Deploy the previous artefact.
4. Run post-deploy verification.
5. Record the rollback with reason.

### 7.3 If a destructive migration was applied

1. Do **not** attempt an automatic schema rollback.
2. Apply a forward fix migration or restore from backup per
   [BACKUP-AND-RECOVERY](BACKUP-AND-RECOVERY.md).
3. Escalate to Technical Lead and Sponsor.

---

## 8. INCIDENT RESPONSE QUICK GUIDE

| Symptom | First action |
|---|---|
| Payments failing | Disable `feature_payments`; check provider status; inspect webhook log |
| Entitlements not granted | Check webhook processing and provider events; run verification for affected references |
| Site unavailable | Check platform status page; review recent deploys; roll back if correlated |
| Video not playing | Check streaming provider status and signing key validity |
| Emails not delivered | Check provider status, sending domain reputation, dead-letter queue |
| Data error reported | Freeze the affected module, capture evidence, escalate |
| Suspected breach | Revoke sessions, rotate the affected secret, follow security incident procedure |
| AI provider down or errors | Turn off the affected model role or `feature_ai`; check provider status; holds release automatically; courses are unaffected |
| AI cost spike | `feature_ai` off or lower daily spend cap; inspect runs and usage; rotate provider key if compromised |
| Unsafe AI output reported | Disable model or preset; review report queue; record safety event and action |
| Studio worker down or queue stuck | Set `feature_studio` false to stop new work (existing projects remain readable); check worker health and signed dispatch secret; inspect queued jobs and expired holds; release stuck holds and retry or fail jobs; record the incident |
| Studio upload or secret suspected compromised | Set `feature_studio` false; rotate `STUDIO_WORKER_SECRET`; revoke signed URLs; remove affected objects; follow the security incident procedure |

Escalation contacts are held in the operations contact sheet (not in this repository).

---

## 9. MAINTENANCE WINDOW PROCEDURE

1. Announce the window at least 48 hours ahead for user-visible work.
2. Set a maintenance notice via CMS if the platform will be degraded.
3. Perform the work with a second engineer observing.
4. Verify and clear the notice.
5. Record the window, work performed and outcome.

---

## 10. POST-DEPLOYMENT REVIEW

For any release with an incident or rollback, complete a short review within 48 hours: what happened, detection
time, impact, root cause, fix, prevention, and register updates (risk, technical debt, change request).

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
