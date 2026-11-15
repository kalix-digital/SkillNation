# CI/CD Pipeline — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-CICD-001 |
| Title | CI/CD Pipeline |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-ENV-001, SN-DRB-001, SN-QG-001, SN-PLC-001 |

---

## 1. PRINCIPLES

1. **Everything deploys through the pipeline.** No manual production builds or database edits.
2. **Fast feedback first.** Lint and unit tests run before slower suites.
3. **Evidence over assertion.** Gate results are attached to the deployment record.
4. **Reversible by default.** Every deployment has a documented rollback path.
5. **Least privilege.** CI uses scoped credentials per environment; production credentials are only available to
   the production job on the protected branch.

---

## 2. PIPELINE STAGES

```
Commit ─► Validate ─► Test ─► Build ─► Security ─► Deploy Preview ─► Deploy Staging ─► Verify ─► Deploy Production ─► Post-deploy
```

| Stage | Checks | Blocking |
|---|---|---|
| Validate | Install from lockfile, lint, typecheck, format check | Yes |
| Test | Unit, integration, API, component tests; coverage thresholds | Yes |
| Build | Production build; bundle size budget check | Yes |
| Security | Dependency audit, secret scan, SAST, licence check | Yes (high/critical) |
| Deploy Preview | Per-PR preview environment | No |
| Deploy Staging | Merge to `main`; run migrations | Yes |
| Verify | Smoke suite, RLS matrix, accessibility scan | Yes |
| Deploy Production | Tagged release with approval | Manual approval |
| Post-deploy | Smoke suite, error-rate and latency check for 15 minutes | Triggers rollback guidance |

---

## 3. BRANCHING AND RELEASE MODEL

| Branch | Purpose | Rules |
|---|---|---|
| `main` | Deployable baseline | Protected; requires PR review and green checks |
| `feature/*` | Feature work | Squash merge into `main` |
| `fix/*` | Defect fixes | Same as feature |
| `release/*` | Release stabilisation (optional) | Only fixes; tagged for production |
| Tags | `v{n}.{m}.{p}` | Created from `main` at release; immutable |

Commit messages follow conventional style with a scope (`feat(course): add lesson reorder`). Every PR references
the requirement or defect ID.

---

## 4. TEST EXECUTION MATRIX

| Trigger | Suites |
|---|---|
| Pull request | Lint, typecheck, unit (L1), integration (L2), API (L3), component (L4) |
| Merge to `main` | Full above plus smoke E2E (L5), RLS matrix (L6 subset), accessibility scan |
| Release candidate | Full L5–L8 including performance and complete RLS matrix |
| Nightly | Full suite plus dependency audit and restored-backup integrity check |

---

## 5. QUALITY THRESHOLDS

| Check | Threshold |
|---|---|
| Type errors | 0 |
| Lint errors | 0 |
| Unit + integration coverage (application modules) | ≥ 80% |
| Domain policy coverage | 100% branch |
| Dependency vulnerabilities | 0 critical, 0 high unpatched |
| Secrets in diff | 0 |
| Marketing page JS | ≤ 180 KB gzipped |
| Lesson page initial JS | ≤ 250 KB gzipped |

Failures block the merge; overrides require a recorded decision by the Technical Lead with a remediation date.

---

## 6. DATABASE MIGRATIONS IN THE PIPELINE

1. Migrations run as a dedicated step before application deployment.
2. Migrations must be backward compatible with the currently deployed application (expand → migrate → contract).
3. Long-running migrations are run separately with a maintenance note.
4. Destructive statements require a PR label and reviewer confirmation.
5. Migration failures abort the deployment and leave the previous build serving.

---

## 7. DEPLOYMENT APPROVAL

| Environment | Approval |
|---|---|
| Preview | Automatic |
| Staging | Automatic on merge to `main` |
| Production | Manual approval by Technical Lead; sponsor approval for feature-flag enabling of payments |

Production deploys are recorded with: release tag, commit SHA, migration list, flag state, approver, start and end
time, and post-deploy verification result.

---

## 8. ROLLBACK STRATEGY

| Change type | Rollback |
|---|---|
| Application only | Redeploy previous artefact; flags unchanged |
| Additive migration | Redeploy previous artefact; leave schema |
| Destructive migration | Forward-fix required; documented in runbook |
| Provider configuration | Revert settings in provider console; record in operations log |
| Feature causing harm | Disable feature flag immediately (no deploy required) |

Feature flags are the first line of incident response; deployment rollback is the second.

---

## 9. POST-DEPLOY VERIFICATION

Within 15 minutes of production deploy:

1. Home page renders with correct assets and no console errors.
2. Registration and login succeed for a test account.
3. Catalogue returns published courses only.
4. An entitled test learner opens a lesson with a working signed URL.
5. An unentitled request is refused.
6. Admin login works and the moderation queue loads.
7. Error rate and latency within normal range.
8. (R3+) a low-value real transaction fulfils and appears in the ledger.

Results are recorded in the release history entry.

---

## 10. NOTIFICATIONS AND VISIBILITY

| Event | Channel | Audience |
|---|---|---|
| Pipeline failure on `main` | Chat/email | Delivery team |
| Production deploy started/completed | Chat | Delivery team + sponsor |
| Post-deploy check failed | Alert | Technical Lead |
| Rollback executed | Alert + email | Sponsor, Technical Lead, Product Owner |

---

## 11. SECURITY OF THE PIPELINE

- CI credentials scoped per environment and short-lived.
- No secrets in workflow files; secrets injected from the platform secret store.
- Third-party actions pinned to commit SHAs.
- Production deployment job restricted to the protected branch and named approvers.
- Build artefacts retained for 90 days; release artefacts retained for 12 months.

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
