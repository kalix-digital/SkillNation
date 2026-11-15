# Functional Specification — Admin Console (SN-MOD-017)

| Field | Value |
|---|---|
| Document ID | SN-FS-ADM-001 |
| Module ID | SN-MOD-017 |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-SEC-003, SN-FS-PAY-001, SN-FS-CM-001, SN-RSK-022 |

---

## 1. PURPOSE

Provide Kalix staff with the operational control surface for the platform: users, instructors, courses, orders,
withdrawals, settings, audit and reporting.

The console must be **fast for routine work**, **deliberate for dangerous work**, and **fully attributable** —
every privileged action leaves a record.

---

## 2. ROLES AND CAPABILITIES

| Capability | Course Manager | Moderator | Administrator | Finance |
|---|---|---|---|---|
| View dashboard | ✔ | ✔ | ✔ | ✔ (financial tiles) |
| Manage users and roles | ✖ | ✖ | ✔ | ✖ |
| Review instructor applications | ✔ | ✔ | ✔ | ✖ |
| Moderate courses | ✔ | ✔ | ✔ | ✖ |
| Publish / unpublish / archive | ✔ | ✖ | ✔ | ✖ |
| Manage categories | ✔ | ✖ | ✔ | ✖ |
| View orders and provider events | ✖ | ✖ | ✔ | ✔ |
| Process refunds | ✖ | ✖ | ✖ | ✔ |
| Approve withdrawals | ✖ | ✖ | ✖ | ✔ |
| View ledger and reconcile | ✖ | ✖ | read | ✔ |
| Change settings | ✖ | ✖ | ✔ | commission/payout keys only |
| View audit log | own actions | own actions | ✔ | ✔ (financial actions) |
| Revoke instructor status | ✖ | ✖ | ✔ | ✖ |
| Revoke referral unlock | ✖ | ✖ | ✔ | ✖ |

---

## 3. FUNCTIONAL REQUIREMENTS

### 3.1 Dashboard

| ID | Function |
|---|---|
| SN-FS-ADM-F01 | KPI tiles: registrations, enrolments, lesson completions, paid orders, revenue, payouts (period selectable) |
| SN-FS-ADM-F02 | Queue counts: instructor applications, courses awaiting review, withdrawals pending, refunds pending, fraud signals |
| SN-FS-ADM-F03 | Recent activity feed derived from the audit log (privileged actions only) |
| SN-FS-ADM-F04 | Trend charts for the selected period with export to CSV |

### 3.2 Users

| ID | Function |
|---|---|
| SN-FS-ADM-F10 | Search by email, name or account ID |
| SN-FS-ADM-F11 | View account detail: status, roles, enrolments, orders, referrals, instructor status |
| SN-FS-ADM-F12 | Change status: active, suspended, deactivated (reason required) |
| SN-FS-ADM-F13 | Assign or remove staff roles (super admin only) |
| SN-FS-ADM-F14 | Grant entitlement manually with reason and audit entry |
| SN-FS-ADM-F15 | Export a user's data package for a subject access request |

### 3.3 Instructor operations

| ID | Function |
|---|---|
| SN-FS-ADM-F20 | Application queue with age, summary and history |
| SN-FS-ADM-F21 | Decision: approve, reject, request changes with mandatory reason |
| SN-FS-ADM-F22 | Revoke instructor status with reason; shows affected course and learner counts |
| SN-FS-ADM-F23 | View instructor payout readiness (bank verification, balance, holding period) |

### 3.4 Course operations

| ID | Function |
|---|---|
| SN-FS-ADM-F30 | Moderation queue with preview, curriculum sample and history |
| SN-FS-ADM-F31 | Decision with reason; notifies owner |
| SN-FS-ADM-F32 | Publish, unpublish, archive with confirmation and consequence copy |
| SN-FS-ADM-F33 | Category management with reassignment guard |
| SN-FS-ADM-F34 | Platform-owned course authoring (full authoring rights) |
| SN-FS-ADM-F35 | Featured course curation for the home page |

### 3.5 Orders and payments

| ID | Function |
|---|---|
| SN-FS-ADM-F40 | Search orders by reference, email or course |
| SN-FS-ADM-F41 | Order detail with provider event timeline and ledger entries |
| SN-FS-ADM-F42 | Trigger server verification of a pending order |
| SN-FS-ADM-F43 | Process refund with policy validation and reason |
| SN-FS-ADM-F44 | View reconciliation snapshot and variance detail |

### 3.6 Withdrawals

| ID | Function |
|---|---|
| SN-FS-ADM-F50 | Pending queue with instructor, amount, bank verification, balance and history |
| SN-FS-ADM-F51 | Approve with confirmation of bank details; records actor |
| SN-FS-ADM-F52 | Reject with mandatory reason; releases reservation |
| SN-FS-ADM-F53 | Record payout reference and mark paid or failed |
| SN-FS-ADM-F54 | Export payout statement per period |

### 3.7 Settings

| ID | Function |
|---|---|
| SN-FS-ADM-F60 | Edit commission rate, price bounds, referral thresholds, settlement days, minimum withdrawal, refund rules |
| SN-FS-ADM-F61 | Toggle feature flags: payments, referrals, ads, certificates |
| SN-FS-ADM-F62 | Every change requires confirmation, shows previous value and writes an audit entry |
| SN-FS-ADM-F63 | Settings validation: rate 0–5000 bps, thresholds ≥ 1, settlement 0–60 days, minimum ≥ ₦100 |

### 3.8 Audit and reports

| ID | Function |
|---|---|
| SN-FS-ADM-F70 | Audit log with filters: actor, action, target type, target ID, date range |
| SN-FS-ADM-F71 | Audit entry detail with before/after diff |
| SN-FS-ADM-F72 | Report exports: revenue, enrolments, completions, payouts, referral performance |
| SN-FS-ADM-F73 | Exports record the filter set used and requesting actor |

---

## 4. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-701 | Every privileged action writes an audit entry, including reads of sensitive personal data |
| SN-BR-702 | Destructive or financial actions require typed confirmation naming the target |
| SN-BR-703 | Administrators cannot approve payouts unless they hold the finance role |
| SN-BR-704 | Staff cannot modify ledger entries; only append reversals through refund flows |
| SN-BR-705 | Role assignment changes take effect on the next request; active sessions re-evaluate capabilities |
| SN-BR-706 | Impersonation is not available at launch; any future impersonation requires explicit approval and audit |
| SN-BR-707 | The console never displays raw secret values; masked values only |
| SN-BR-708 | Bulk actions display the affected count and require confirmation |
| SN-BR-709 | Deactivating staff accounts revokes sessions immediately |
| SN-BR-710 | Settings changes take effect immediately but are versioned in the audit log |

---

## 5. UI REQUIREMENTS

| Requirement | Detail |
|---|---|
| Density | Table rows 44–48 px, 13–15 px text, sticky headers |
| Speed | Search results ≤ 1 s; queue loads ≤ 2 s |
| Keyboard | `/` focuses search; arrow keys move rows; `Enter` opens detail |
| Context | Always show environment badge and current role in the top bar |
| Feedback | Every mutation shows a toast and refreshes the affected row |
| Empty states | Explain what the queue means and when it fills |
| Safety | No destructive button adjacent to a primary action without separation |

---

## 6. NOTIFICATIONS AND ALERTS

| Condition | Channel |
|---|---|
| Withdrawal request submitted | Email to finance |
| Reconciliation variance detected | Email + in-app to finance |
| Course waiting > 48 h in review | Daily digest to moderators |
| Instructor application waiting > 3 days | Daily digest |
| Repeated failed payouts | Alert to finance |
| Fraud cluster detected | Alert to admin |

---

## 7. INTERFACE MAPPING

| Area | Endpoint group |
|---|---|
| Users | `/api/v1/admin/users` |
| Instructors | `/api/v1/admin/instructors/applications` |
| Courses | `/api/v1/admin/courses/...` |
| Categories | `/api/v1/admin/categories` |
| Withdrawals | `/api/v1/admin/withdrawals` |
| Ledger | `/api/v1/admin/ledger/summary` |
| Settings | `/api/v1/admin/settings` |
| Audit | `/api/v1/admin/audit-log` |
| Reports | `/api/v1/admin/reports/{report}` |

---

## 8. ACCEPTANCE CRITERIA

1. A moderator can review a submission and reject it with a reason; the instructor is notified.
2. Publishing and unpublishing immediately change catalogue visibility.
3. A finance user can approve a withdrawal and record a payout reference; an administrator without the finance
   role cannot.
4. Every action listed in Section 3 produces an audit entry visible in the log with actor and timestamp.
5. Changing the commission rate affects new sales only; historical entries retain their rate.
6. Role changes take effect without requiring the user to log out and back in.
7. No screen discloses a provider secret or service key.

---

## 9. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Approved: **multiple administrators with role-based permissions**; administrators control **pricing bounds,
> commission, referrals, advertising and settings**; **audit logs and approval workflows are mandatory** for
> financial operations; support ticketing **deferred**; impersonation **not available** at launch.
> Source: SN-DEC-REG-001 v2.0.

| Ref | Question | Impact |
|---|---|---|
| G1 | Multiple administrators with distinct permissions | Role matrix depth |
| G2 | Scope of administrative control over pricing and referrals | Settings surface |
| G3 | Support ticketing in console | Future module |
| G4 | Approval workflows for financial operations | Queue design |
| G6 | Impersonation | Deferred; high risk |

---

## 10. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
