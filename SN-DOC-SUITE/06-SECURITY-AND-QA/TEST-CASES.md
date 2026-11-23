# Test Case Catalogue — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-TC-001 |
| Title | Test Case Catalogue |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | QA Lead |
| Classification | Internal — Confidential |
| Date | 23 November 2026 |
| Related | SN-TP-001, SN-SRS-001, SN-RTM-001 |

---

## 1. FORMAT

Each case has: ID, title, requirement, preconditions, steps, expected result, level, release. Cases are grouped by
area. This catalogue is the baseline set; detailed steps are maintained in the test management tool at
implementation time.

---

## 2. AUTHENTICATION (SN-MOD-002)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-001 | Register with valid data | SN-FR-010 | Account created, verification email queued, 201 | L3 | R1 |
| SN-TEST-002 | Register with duplicate email | SN-FR-010 | 422 with neutral message; no account enumeration | L3 | R1 |
| SN-TEST-003 | Register with weak password | SN-FR-014 | 422 field error | L3 | R1 |
| SN-TEST-004 | Protected route before verification | SN-FR-011 | Redirect to verify screen; no access | L5 | R1 |
| SN-TEST-005 | Verify with valid token | SN-FR-011 | Verified; protected access granted | L3 | R1 |
| SN-TEST-006 | Verify with expired token | SN-FR-011 | 410/expired state with resend option | L3 | R1 |
| SN-TEST-007 | Login valid credentials | SN-FR-012 | Session cookie set; 200 | L3 | R1 |
| SN-TEST-008 | Login invalid password | SN-FR-014 | 401 generic message | L3 | R1 |
| SN-TEST-009 | Login rate limit | SN-FR-014 | 429 after threshold with Retry-After | L6 | R1 |
| SN-TEST-010 | Password reset flow | SN-FR-013 | Email sent; token single-use; password changed | L5 | R1 |
| SN-TEST-011 | Reset token reuse | SN-FR-013 | Second use refused | L3 | R1 |
| SN-TEST-012 | Suspended account login | SN-FR-017 | 403 with support guidance | L3 | R1 |
| SN-TEST-013 | Session survives refresh | SN-FR-012 | Still authenticated | L4 | R1 |
| SN-TEST-014 | Logout revokes session | SN-FR-012 | Cookie cleared; server session revoked; protected route refused | L3 | R1 |

---

## 3. CATALOGUE AND MARKETPLACE (SN-MOD-001, SN-MOD-005)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-020 | Anonymous catalogue lists published only | SN-FR-040 | Unpublished/archived absent | L3 | R1 |
| SN-TEST-021 | Search by title | SN-FR-045 | Matching course returned first | L3 | R1 |
| SN-TEST-022 | Search by instructor name | SN-FR-045 | Instructor's courses returned | L3 | R1 |
| SN-TEST-023 | Filter free only | SN-FR-002 | Only free courses returned | L3 | R1 |
| SN-TEST-024 | Filter + sort combination | SN-FR-002 | Correct ordering and filter retained in URL | L4 | R1 |
| SN-TEST-025 | Empty result state | SN-FR-002 | Empty state with clear-filters action | L4 | R1 |
| SN-TEST-026 | Course detail hides lesson body | SN-FR-003 | Body content absent from HTML for unentitled user | L6 | R1 |
| SN-TEST-027 | Price shown before click | SN-FR-003 | Price or Free visible on load | L4 | R1 |
| SN-TEST-028 | Course unpublished mid-session | SN-FR-040 | Not-found page with explanation | L5 | R1 |
| SN-TEST-029 | Category deactivation guard | SN-FR-142 | Blocked while courses assigned | L3 | R1 |

---

## 4. ENTITLEMENT AND ACCESS (SN-MOD-004)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-040 | Anonymous lesson request | SN-FR-035 | 401/redirect | L6 | R1 |
| SN-TEST-041 | Authenticated without entitlement | SN-FR-035 | 403 paywall | L6 | R1 |
| SN-TEST-042 | Entitled learner opens lesson | SN-FR-035 | 200 with signed URL | L6 | R1 |
| SN-TEST-043 | Direct object storage path | SN-SEC-004 | 403 from storage | L6 | R1 |
| SN-TEST-044 | Expired signed URL | SN-SEC-004 | Refused; client refreshes silently | L6 | R1 |
| SN-TEST-045 | Signed URL used by another account | SN-SEC-004 | Refused or degrades safely within TTL; logged | L6 | R3 |
| SN-TEST-046 | Revoked entitlement access | SN-FR-042 | 403 immediately | L6 | R3 |
| SN-TEST-047 | Preview chapter access | SN-FR-044 | Allowed without entitlement; labelled preview | L6 | R4 |
| SN-TEST-048 | Non-preview chapter under threshold | SN-FR-044 | 403 with requirement messaging | L6 | R4 |
| SN-TEST-049 | Instructor opens another instructor's course | SN-FR-057 | 403 | L6 | R2 |
| SN-TEST-050 | Admin diagnostics access | SN-SEC-001 | 200 with audit entry | L6 | R1 |

---

## 5. LEARNING (SN-MOD-003, SN-MOD-004)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-060 | Enrol in free course | SN-FR-046 | Enrolment + entitlement created | L2 | R1 |
| SN-TEST-061 | Enrol twice | SN-FR-046 | Idempotent; single enrolment | L2 | R1 |
| SN-TEST-062 | Enrol in paid course | SN-FR-070 | 403 entitlement_required | L3 | R1 |
| SN-TEST-063 | Complete lesson | SN-FR-032 | Completion recorded; progress updated | L2 | R1 |
| SN-TEST-064 | Complete lesson twice | SN-FR-032 | No duplicate; timestamp unchanged | L2 | R1 |
| SN-TEST-065 | Progress percentage | SN-FR-033 | Matches completed/published ratio | L2 | R1 |
| SN-TEST-066 | Resume playback position | SN-FR-034 | Player starts at saved position | L5 | R1 |
| SN-TEST-067 | Sequential navigation enforced | SN-FR-036 | Skipping blocked with guidance | L2 | R1 |
| SN-TEST-068 | Lesson added after enrolment | SN-FR-033 | Progress recalculates per policy | L2 | R2 |
| SN-TEST-069 | Dashboard ordering | SN-FR-020 | Most recently active first | L2 | R1 |

---

## 6. INSTRUCTOR AND AUTHORING (SN-MOD-006, SN-MOD-007)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-080 | Submit application | SN-FR-050 | Created, pending, acknowledgement email | L3 | R2 |
| SN-TEST-081 | Second active application | SN-FR-050 | 409 refused | L3 | R2 |
| SN-TEST-082 | Approve application | SN-FR-052 | Instructor capability granted; dashboard accessible | L5 | R2 |
| SN-TEST-083 | Reject without reason | SN-FR-052 | 422 reason required | L3 | R2 |
| SN-TEST-084 | Unapproved user opens authoring | SN-FR-054 | 403 | L6 | R2 |
| SN-TEST-085 | Submit incomplete course | SN-FR-065 | Blocked with specific checklist | L3 | R2 |
| SN-TEST-086 | Publish approved course | SN-FR-064 | Visible in catalogue | L5 | R2 |
| SN-TEST-087 | Delete published course | SN-FR-068 | Blocked; archive offered | L3 | R2 |
| SN-TEST-088 | Edit published metadata | SN-FR-067 | Allowed; entitlements unaffected | L2 | R2 |
| SN-TEST-089 | Autosave draft | SN-FR-061 | Draft persisted after idle interval | L4 | R2 |
| SN-TEST-090 | Media type rejected | SN-FR-062 | 422 with allowed types | L3 | R2 |
| SN-TEST-091 | Revoke instructor | SN-FR-058 | Courses unlisted; learner access preserved | L5 | R2 |

---

## 7. PAYMENTS (SN-MOD-009, SN-MOD-010)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-100 | Create order | SN-FR-070 | Order with server amount, 30-min expiry | L3 | R3 |
| SN-TEST-101 | Client-supplied amount ignored | SN-FR-043 | Amount not accepted; order uses course price | L6 | R3 |
| SN-TEST-102 | Successful payment fulfils | SN-FR-072 | Entitlement + ledger set + receipt | L5 | R3 |
| SN-TEST-103 | Duplicate webhook ×5 | SN-FR-073 | One entitlement, one ledger set | L2 | R3 |
| SN-TEST-104 | Concurrent webhooks | SN-FR-073 | No double fulfilment | L2 | R3 |
| SN-TEST-105 | Invalid signature | SN-SEC-003 | 401; no state change; alert logged | L6 | R3 |
| SN-TEST-106 | Amount mismatch | SN-FR-072 | No fulfilment; alert; order pending | L6 | R3 |
| SN-TEST-107 | Provider says failed | SN-FR-072 | Order stays pending; no entitlement | L2 | R3 |
| SN-TEST-108 | Webhook before order lookup | SN-FR-075 | Handled; retried; no loss | L2 | R3 |
| SN-TEST-109 | Fulfilment rollback | SN-FR-073 | No partial entitlement or ledger entry | L2 | R3 |
| SN-TEST-110 | Commission split exact | SN-BR-606 | gross = commission + net | L1 | R3 |
| SN-TEST-111 | Rounding boundary | SN-BR-606 | Remainder to instructor; sum exact | L1 | R3 |
| SN-TEST-112 | Refund creates reversal | SN-FR-077 | Reversal entries reference originals; balance corrected | L2 | R3 |
| SN-TEST-113 | Refund outside policy | SN-FR-077 | 409 with reason | L3 | R3 |
| SN-TEST-114 | Ledger immutability | SN-FR-086 | Update/delete rejected by DB | L6 | R3 |
| SN-TEST-115 | Reconciliation zero variance | SN-FR-085 | Report total matches provider | L2 | R3 |

---

## 8. WITHDRAWALS (SN-MOD-011)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-120 | Request above balance | SN-FR-091 | 409 with shortfall | L3 | R3 |
| SN-TEST-121 | Request below minimum | SN-FR-090 | 422 with minimum | L3 | R3 |
| SN-TEST-122 | Unverified bank account | SN-FR-092 | 403 | L6 | R3 |
| SN-TEST-123 | Approve payout | SN-FR-093 | State approved; actor recorded | L5 | R3 |
| SN-TEST-124 | Non-finance approves | SN-FR-093 | 403 | L6 | R3 |
| SN-TEST-125 | Double spend attempt | SN-FR-091 | Second request refused via reservation | L2 | R3 |
| SN-TEST-126 | Failed payout releases funds | SN-FR-094 | Reservation released; instructor notified | L2 | R3 |

---

## 9. REFERRAL (SN-MOD-008)

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-130 | Click recorded | SN-FR-101 | 204; click row with hashed identifiers | L3 | R4 |
| SN-TEST-131 | Attribution on registration | SN-FR-102 | Attribution pending written once | L2 | R4 |
| SN-TEST-132 | Qualification after verification | SN-FR-103 | Qualified state set | L2 | R4 |
| SN-TEST-133 | Unverified referral | SN-FR-103 | Not qualified | L2 | R4 |
| SN-TEST-134 | Self-referral | SN-FR-105 | Refused | L2 | R4 |
| SN-TEST-135 | Duplicate attribution | SN-FR-105 | First wins; second refused | L2 | R4 |
| SN-TEST-136 | Threshold reached | SN-FR-104 | One permanent entitlement | L2 | R4 |
| SN-TEST-137 | Threshold reached twice | SN-FR-104 | Still one entitlement | L2 | R4 |
| SN-TEST-138 | Threshold raised later | SN-BR-504 | Existing unlock retained | L2 | R4 |
| SN-TEST-139 | Fraud revoke | SN-FR-107 | Access removed; reason audited | L5 | R4 |
| SN-TEST-140 | Gating disabled | SN-FR-106 | Previewers gain access; requirement card hidden | L5 | R4 |

---

## 10. ADMIN, CERTIFICATES, REVIEWS, NOTIFICATIONS

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-150 | Non-staff admin access | SN-FR-140 | 403 | L6 | R1 |
| SN-TEST-151 | Audit entry on publish | SN-FR-143 | Entry with actor, target, timestamp | L2 | R1 |
| SN-TEST-152 | Settings change audited | SN-FR-144 | Previous value recorded | L2 | R3 |
| SN-TEST-153 | Certificate issued once | SN-FR-120 | Single certificate; reference unique | L2 | R4 |
| SN-TEST-154 | Public verification | SN-FR-123 | Name, course, date only | L3 | R4 |
| SN-TEST-155 | Review without entitlement | SN-FR-110 | 403 | L6 | R4 |
| SN-TEST-156 | Review aggregate update | SN-FR-111 | Average and count reflect change | L2 | R4 |
| SN-TEST-157 | Email retry | SN-FR-134 | Failed send retried; status recorded | L2 | R1 |
| SN-TEST-158 | Ad excluded from paid lesson | SN-FR-007 | No ad slot in player | L4 | R4 |

---

## 11. NON-FUNCTIONAL

| ID | Title | Req | Expected | Level | Rel |
|---|---|---|---|---|---|
| SN-TEST-160 | Catalogue p95 latency | SN-NFR-002 | ≤ 800 ms under load | L7 | R1 |
| SN-TEST-170 | Lesson first frame on 3G | SN-NFR-001 | ≤ 4 s | L7 | R1 |
| SN-TEST-171 | 500 concurrent sessions | SN-NFR-004 | No errors; server p95 ≤ 2 000 ms, client p95 ≤ 3 000 ms at 500 in flight | L7 | R1 |
| SN-TEST-180 | Keyboard-only learner flow | SN-NFR-007 | All actions reachable | L8 | R1 |
| SN-TEST-181 | Contrast compliance | SN-NFR-007 | Body ≥ 4.5:1 | L8 | R1 |
| SN-TEST-182 | Responsive 320 px | SN-NFR-008 | No horizontal scroll; readable | L8 | R1 |
| SN-TEST-190 | Backup restore drill | SN-NFR-006 | Data restored within RTO | L5 | R1 |

---

## 12. COVERAGE SUMMARY

| Area | Cases | Primarily automated |
|---|---|---|
| Authentication | 14 | Yes |
| Catalogue | 10 | Yes |
| Entitlement | 11 | Yes |
| Learning | 10 | Yes |
| Instructor/authoring | 12 | Mostly |
| Payments | 16 | Yes |
| Withdrawals | 7 | Yes |
| Referral | 11 | Yes |
| Admin/other | 9 | Mostly |
| Non-functional | 7 | Partial |

---

## 13. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | QA Lead | | |
