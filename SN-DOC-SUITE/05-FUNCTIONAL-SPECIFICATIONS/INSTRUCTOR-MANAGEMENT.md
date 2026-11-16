# Functional Specification — Instructor Management (SN-MOD-006)

| Field | Value |
|---|---|
| Document ID | SN-FS-IM-001 |
| Module ID | SN-MOD-006 |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-FS-CM-001, SN-FS-PAY-001, SN-DBD-001 |

---

## 1. PURPOSE

Govern who may teach on SkillNation: application intake, review, approval, profile publication, revocation and the
instructor's operational surface (courses, learners, earnings entry points).

It answers one question authoritatively: **is this account entitled to create and sell courses?**

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Verified user | Submit and edit their own application |
| Approved instructor | Instructor dashboard for owned resources only |
| Moderator / Course Manager | Review applications, request changes |
| Administrator | Approve, reject, revoke, view all |
| Finance | View instructor payout readiness, not application content beyond payout fields |

---

## 3. DATA OWNED

| Entity | Key fields |
|---|---|
| Instructor profile | Account, slug, headline, biography, expertise, portfolio links, status, approval metadata, revocation reason |
| Application | Account, revision, payload, state, reviewer, decision reason |
| Bank accounts | Instructor, bank, encrypted account number, last4, name, verification state |
| Public profile projection | Slug, display name, headline, expertise, published course count |

---

## 4. FUNCTIONAL REQUIREMENTS

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-IM-F01 | Apply for instructor status | Form with expertise (≥ 1), biography (≥ 80 chars), portfolio links (optional), identity reference, consent to instructor agreement | R2 |
| SN-FS-IM-F02 | One active application | Only one `submitted` or `changes_requested` application at a time; revisions increment | R2 |
| SN-FS-IM-F03 | Application status view | Shows state, submission date, reviewer notes, expected response time | R2 |
| SN-FS-IM-F04 | Review queue | Moderators see age, applicant summary, revision history, prior decisions | R2 |
| SN-FS-IM-F05 | Decision | Approve, reject, request changes; reason mandatory for reject/request-changes; reviewer recorded | R2 |
| SN-FS-IM-F06 | Approval effects | Creates/activates instructor profile, grants authoring capability, sends notification, exposes public profile | R2 |
| SN-FS-IM-F07 | Public instructor profile | Headline, biography, expertise chips, published courses, aggregate learner count | R2 |
| SN-FS-IM-F08 | Profile editing | Instructor may update headline, biography, expertise, links, avatar | R2 |
| SN-FS-IM-F09 | Instructor analytics | Own courses: enrolments, completions, average progress, rating summary, revenue (R3) | R2 |
| SN-FS-IM-F10 | Student list | Learners enrolled in owned courses with progress percentage only | R2 |
| SN-FS-IM-F11 | Bank account management | Add account with name verification; only one default; change requires re-verification | R3 |
| SN-FS-IM-F12 | Revocation | Administrator revokes status with reason: unlists courses, blocks new submissions, preserves learners' access | R2 |
| SN-FS-IM-F13 | Reapplication policy | Rejected applicants may reapply after the configured cooling period (proposed 30 days) | R2 |

---

## 5. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-201 | Instructor status is granted only by administrative action |
| SN-BR-202 | Approval is per account, not per course |
| SN-BR-203 | An instructor may only access courses they own and aggregate data for learners in those courses |
| SN-BR-204 | An instructor may be a learner simultaneously with no capability conflict |
| SN-BR-205 | Commission terms shown at approval are the terms for future sales; historical sales retain their recorded rate |
| SN-BR-206 | Revocation does not delete courses or learner access; it unlists and blocks new sales |
| SN-BR-207 | Identity reference is stored as a reference, never as an uploaded document in the operational database |
| SN-BR-208 | Bank account name must match the verified legal name before any payout |
| SN-BR-209 | An instructor may not review their own course |
| SN-BR-210 | Applications containing false information may be rejected and the account suspended |

---

## 6. STATES

### 6.1 Application

```
submitted ──approve──► approved
    │
    ├──request_changes──► changes_requested ──resubmit──► submitted
    └──reject──► rejected ──(cooling period)──► submitted
```

### 6.2 Instructor profile

`pending → approved → revoked` (revoked may return to approved only by explicit re-approval).

---

## 7. VALIDATION

| Field | Rule |
|---|---|
| Expertise | At least one, maximum five, from controlled list plus free-text |
| Biography | 80–2000 characters |
| Portfolio links | Valid URLs, maximum five |
| Identity reference | 3–100 characters, no document upload in R2 |
| Bank account number | 10 digits for Nigerian accounts; verified against bank and name |
| Reason on decision | 10–1000 characters, required unless approving |

---

## 8. PERMISSIONS

| Action | User | Instructor | Moderator | Admin |
|---|---|---|---|---|
| Submit application | ✔ | n/a | ✖ | ✖ |
| View own application | ✔ | ✔ | ✔ | ✔ |
| View all applications | ✖ | ✖ | ✔ | ✔ |
| Decide application | ✖ | ✖ | ✔ | ✔ |
| Edit instructor profile | ✖ | own | ✖ | ✔ |
| View other instructor earnings | ✖ | ✖ | ✖ | finance only |
| Revoke instructor | ✖ | ✖ | ✖ | ✔ |
| Manage bank accounts | ✖ | own | ✖ | read (finance) |

---

## 9. NOTIFICATIONS

| Event | Channel | Recipient |
|---|---|---|
| Application received | Email + in-app | Applicant |
| Changes requested | Email + in-app with reason | Applicant |
| Approved | Email + in-app with next steps | Instructor |
| Rejected | Email + in-app with reason and reapply policy | Applicant |
| Revoked | Email + in-app with reason | Instructor |
| Bank account verified | In-app | Instructor |

---

## 10. INTERFACE MAPPING

| Function | Endpoint |
|---|---|
| Apply | `POST /api/v1/instructor/applications` |
| Status | `GET /api/v1/instructor/applications/me` |
| Review queue | `GET /api/v1/admin/instructors/applications` |
| Decision | `POST /api/v1/admin/instructors/applications/{id}/decision` |
| Public profile | `GET /api/v1/instructors/{slug}` |
| Analytics | `GET /api/v1/instructor/analytics` |
| Bank accounts | `GET/POST /api/v1/instructor/bank-accounts` |

---

## 11. AUDIT REQUIREMENTS

Every decision records: actor, application revision, decision, reason, timestamp, correlation ID. Revocation
records the affected course count and the learners whose access is preserved.

---

## 12. ACCEPTANCE CRITERIA

1. A learner can apply and sees a clear pending state with expected response time.
2. A moderator can request changes with a specific reason and the applicant can resubmit.
3. Approval immediately enables the instructor dashboard and public profile.
4. An instructor cannot load another instructor's course list, students or earnings (verified by test).
5. Revocation unlists courses but learners retain access to purchased content.
6. A payout is impossible to a bank account whose name does not match.

---

## 13. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Approved: **human review of every application**; **instructor analytics** provided (sales from R3, students and
> course performance throughout), scoped to owned courses; **every withdrawal requires finance approval**;
> instructor-to-student messaging **deferred** beyond R4. Source: SN-DEC-REG-001 v2.0.

| Ref | Question | Impact |
|---|---|---|
| C1 | Must every application be reviewed by a human? | Queue capacity; auto-approval rules |
| C5 | Depth of instructor analytics | Reporting scope |
| D4 | Whether every withdrawal needs approval | Instructor expectations |
| G5 | Instructor-student messaging | Future module |

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
