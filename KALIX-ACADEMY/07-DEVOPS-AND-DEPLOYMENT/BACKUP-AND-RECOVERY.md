# Backup and Recovery — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-BCP-001 |
| Title | Backup and Recovery Plan |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-DBD-001, SN-OBS-001, SN-DRB-001, SN-SEC-001 |

---

## 1. OBJECTIVES

| Objective | Target |
|---|---|
| Recovery Point Objective (RPO) | ≤ 15 minutes for financial and entitlement data |
| Recovery Time Objective (RTO) | ≤ 4 hours for full platform restoration |
| Backup verification | Weekly automated check; restore drill twice yearly |
| Retention | Financial and audit ≥ 7 years; operational 30–90 days |

---

## 2. SCOPE

| Asset | Backup method | Retention | Restore owner |
|---|---|---|---|
| PostgreSQL database (all schemas) | Managed daily snapshots + point-in-time recovery | 30 days PITR; daily snapshots 90 days; monthly archives 7 years for financial tables | Technical Lead |
| Object storage (resources, certificates, images) | Provider versioning and redundancy | 90 days versions | Technical Lead |
| Course video | Provider redundancy; source masters retained by Kalix | Course life + 1 year | Product Owner |
| Application configuration | Repository (infrastructure as code) | Git history | Technical Lead |
| Secrets | Provider secret store; recovery codes held offline | Indefinite | Technical Lead |
| Email templates | Repository | Git history | Technical Lead |
| CMS content | Database; weekly export | 90 days | Product Owner |

---

## 3. BACKUP SCHEDULE

| Type | Frequency | Time | Verification |
|---|---|---|---|
| Full database snapshot | Daily | 02:00 WAT | Automated integrity check |
| PITR continuous | Continuous | — | Provider guarantee; weekly sample restore |
| Object storage versioning | Continuous | — | Bucket policy check monthly |
| Financial monthly archive | Monthly | 1st, 03:00 | Checksum recorded |
| Configuration export | On every merge | — | Git history |

---

## 4. RESTORE PROCEDURES

### 4.1 Restore full database to a point in time

1. Declare the incident and freeze writes (maintenance mode).
2. Identify the target timestamp (`T`) before the damaging event.
3. Initiate PITR restore to a new instance.
4. Verify row counts for critical tables: accounts, courses, entitlements, orders, ledger entries.
5. Verify ledger integrity: sum of entries per account equals the expected balance snapshot.
6. Point the application at the restored instance via configuration.
7. Run post-restore verification (Section 5).
8. Exit maintenance mode; monitor for 2 hours.
9. Record the restore: cause, timestamp, duration, data loss window.

### 4.2 Restore a single table or rows

1. Restore the snapshot to a temporary instance.
2. Export the required rows.
3. Compare against current data to identify conflicting changes.
4. Apply the minimum corrective inserts/updates through a reviewed migration.
5. Record the change and reason.

### 4.3 Restore object storage item

1. Locate the object version.
2. Restore the previous version in place or copy to a new path.
3. Verify the signed-URL path resolves correctly.
4. Record the restoration.

---

## 5. POST-RESTORE VERIFICATION

| # | Check |
|---|---|
| 1 | Login works for a test learner and an admin |
| 2 | Catalogue returns the expected number of published courses |
| 3 | An entitled learner can open a lesson |
| 4 | An unentitled learner is refused |
| 5 | Ledger totals match the pre-incident snapshot for the affected period |
| 6 | Pending withdrawals and earnings are in the correct states |
| 7 | Orders created after the restore point are identified and reconciled manually |
| 8 | Error rate and latency normal |
| 9 | Email and payment provider callbacks reach the restored instance |

---

## 6. DRILL SCHEDULE

| Drill | Frequency | Success criteria |
|---|---|---|
| Snapshot restore to staging | Quarterly | Restore completes within RTO; verification passes |
| PITR restore to staging | Twice yearly | Target timestamp honoured; integrity checks pass |
| Object restore | Twice yearly | Version restored and served |
| Secret recovery | Yearly | Access regained with recovery procedure |

Drill results are recorded with duration, issues found and fixes applied.

---

## 7. DATA LOSS HANDLING

If data loss is confirmed beyond the restore point:

1. Identify affected records precisely (orders, progress, ledger).
2. Use provider records (payment events, email logs) to reconstruct financial facts.
3. Recreate entitlements from verified payments only.
4. Append corrective ledger entries (never edit existing entries).
5. Notify affected users if their data or access was impacted, per policy.
6. Record the reconstruction in the release history and technical debt register if a process gap caused it.

---

## 8. RESPONSIBILITIES

| Role | Responsibility |
|---|---|
| Technical Lead | Backup configuration, drills, restore execution |
| Finance Controller | Verification of financial integrity after restore |
| Product Owner | User communication if access is affected |
| Sponsor | Informed of any incident with financial or reputational exposure |

---

## 9. REVIEW

This plan is reviewed after any restore event, at each release gate and annually.

---

## 10. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Finance Controller | | |
