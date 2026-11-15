# Observability and Operations — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-OBS-001 |
| Title | Observability and Operations |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SAD-001, SN-DRB-001, SN-SEC-001, SN-CI-CD-001 |

---

## 1. OBJECTIVES

1. Detect user-impacting problems before users report them.
2. Diagnose a failure to the responsible module and request within minutes.
3. Prove what happened for financial and security disputes.
4. Keep costs visible as usage grows.

---

## 2. TELEMETRY LAYERS

| Layer | What is captured | Retention |
|---|---|---|
| Application errors | Exception, stack (server only), route, correlation ID, actor hash | 90 days |
| Structured logs | Request lifecycle, module, action, outcome, duration bucket | 30–90 days |
| Audit log | Privileged actions with before/after | ≥ 7 years |
| Financial events | Provider events, ledger entries | ≥ 7 years (ledger), 2 years (raw events) |
| Metrics | Latency percentiles, error rates, queue depth, job failures | 13 months |
| Product analytics | Page views, funnel events (aggregate) | 14 months |
| Uptime checks | Synthetic checks on key routes | 13 months |

---

## 3. CORRELATION AND LOGGING STANDARD

Every request receives a correlation ID (`01H…` ULID) that is:

- Attached to the response header `X-Correlation-Id`.
- Included in error payloads shown to users (for support).
- Written to every log line and error event for that request.
- Propagated to queued jobs created by that request.

Log fields (JSON): `timestamp`, `level`, `correlationId`, `route`, `method`, `status`, `durationMs`, `module`,
`actorHash`, `outcome`, `errorCode`. Never: passwords, tokens, full emails, bank numbers, provider secrets, full
payload bodies of payment events.

---

## 4. KEY METRICS AND DASHBOARDS

### 4.1 Platform health

| Metric | Target | Alert |
|---|---|---|
| Availability (public + learner) | ≥ 99.5% monthly | < 99% in 1 h |
| 5xx rate | < 0.5% | > 2% for 5 min |
| p95 catalogue latency | ≤ 800 ms | > 1.5 s for 10 min |
| p95 lesson payload | ≤ 300 ms | > 800 ms for 10 min |
| Auth failure spike | — | > 50 in 5 min from one origin |

### 4.2 Business health

| Metric | Why |
|---|---|
| Registrations per hour | Detect funnel breaks |
| Enrolments per hour | Detect catalogue or auth issues |
| Lesson completions per hour | Detect player issues |
| Orders created vs fulfilled | Detect payment breakage |
| Webhook success rate | Provider integration health |
| Reconciliation variance | Financial integrity |
| Pending withdrawal age | Payout operations |

### 4.3 Content delivery

| Metric | Alert |
|---|---|
| Video start failures | > 5% in 15 min |
| Signed URL generation failures | > 1% in 15 min |
| Egress vs budget | 70% and 90% thresholds |

### 4.4 Jobs

| Metric | Alert |
|---|---|
| Queue depth | > 1000 for 10 min |
| Job failure rate | > 2% in 15 min |
| Dead-letter count | > 0 |
| Settlement job skipped | Any missed run |

---

## 5. ALERT ROUTING

| Severity | Condition examples | Route | Response |
|---|---|---|---|
| P1 Critical | Site down, payments failing, ledger variance, breach signal | Page technical lead + sponsor | Immediate |
| P2 High | Elevated error rate, video failures, email outage | Notify technical lead | Within 1 h |
| P3 Medium | Queue backlog, single job failures, cost threshold | Notify delivery team | Same day |
| P4 Low | Warning trends, deprecation notices | Dashboard only | Weekly review |

Every alert links to the relevant runbook section.

---

## 6. SUPPORT DIAGNOSTICS

Support staff must be able to answer, without developer help:

| Question | Tool |
|---|---|
| Did this learner pay? | Order lookup by reference/email with provider event timeline |
| Why can't this learner open a lesson? | Entitlement lookup and lesson state |
| Did we send the email? | Email delivery record with status and attempts |
| Why was this course rejected? | Moderation record with reason and reviewer |
| Where is this payout? | Withdrawal record with state history |
| What changed recently? | Audit log filtered by target |

All diagnostic views are audited when they expose personal data.

---

## 7. OPERATIONAL ROUTINES

| Routine | Frequency | Owner |
|---|---|---|
| Dashboard review (health + business) | Daily | Technical Lead |
| Dead-letter queue review | Daily | Technical Lead |
| Failed payout review | Daily | Finance |
| Reconciliation snapshot review | Daily | Finance |
| Email bounce review | Weekly | Technical Lead |
| Backup verification | Weekly | Technical Lead |
| Cost review | Monthly | Technical Lead + Sponsor |
| Access review | Quarterly | Technical Lead |
| Provider policy review | Quarterly | Product Owner |

---

## 8. INCIDENT RECORDING

Every P1/P2 incident produces a record: start time, detection method, impact, affected users, timeline of actions,
root cause, resolution, prevention actions with owners, and register updates. Records are attached to the release
history entry for the affected release.

---

## 9. DASHBOARD SPECIFICATION (OPERATIONS)

| Panel | Content |
|---|---|
| Traffic | Requests/min, error %, p95 latency by route group |
| Auth | Logins, failures, verification emails sent |
| Learning | Lessons started and completed, video start failures |
| Commerce | Orders created, fulfilled, failed; revenue by day |
| Money | Ledger totals, payouts pending, reconciliation variance |
| Jobs | Queue depth, failures, dead letters |
| Providers | Payment, video, email, database status indicators |

---

## 10. COST OBSERVABILITY

| Cost driver | Metric | Guard |
|---|---|---|
| Video egress | GB/day | Budget alert at 70% and 90% |
| Database size | GB | Alert at 75% of plan |
| Storage | GB | Upload quotas + alerts |
| Compute | Function duration, invocations | Anomaly alert |
| Email | Volume and bounce rate | Daily cap alert |

Cost review decisions may trigger an ADR (for example changing video provider or bitrate ladder).

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
