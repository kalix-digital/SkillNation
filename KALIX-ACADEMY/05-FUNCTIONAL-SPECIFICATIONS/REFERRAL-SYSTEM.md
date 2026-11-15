# Functional Specification — Referral Engine (SN-MOD-008)

| Field | Value |
|---|---|
| Document ID | SN-FS-REF-001 |
| Module ID | SN-MOD-008 |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-FS-CM-001, SN-RSK-001, SN-BM-001 |

---

## 1. PURPOSE

Operate SkillNation's referral-based unlocking: issue referral codes, record clicks, attribute registrations,
decide qualification, count progress toward a threshold and grant a permanent entitlement when the threshold is
met.

The engine exists to acquire real users at low cost. Its hardest requirement is **resisting fraud** while keeping
the rules explainable to honest learners.

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Learner | Own code, link, stats and unlock progress |
| Referred visitor | Uses a link; nothing else required |
| Instructor | Referral links for own free-referral courses (if enabled) |
| Administrator | Configure thresholds, disable gating, grant or revoke unlocks, review fraud signals |

---

## 3. DEFINITIONS

| Term | Definition |
|---|---|
| **Referral code** | Stable 8-character code unique to an account |
| **Click** | A recorded visit through a referral link |
| **Attribution** | The immutable binding of a newly registered account to the referrer |
| **Qualified referral** | An attributed account that satisfies every qualification condition |
| **Threshold** | Number of qualified referrals required to unlock a specific course |
| **Unlock** | The permanent entitlement granted when the threshold is reached |

---

## 4. DATA OWNED

Referral codes, clicks, attributions, qualification state, unlocks, fraud signals, per-course threshold overrides.

---

## 5. FUNCTIONAL REQUIREMENTS

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-REF-F01 | Issue code | Generated on first use; 8 chars from an unambiguous alphabet; immutable | R4 |
| SN-FS-REF-F02 | Build link | `/{courseSlug}?ref={CODE}` or `/?ref={CODE}`; code validated server-side at registration | R4 |
| SN-FS-REF-F03 | Record click | Stores code, course context, hashed IP and user agent, timestamp; returns 204 | R4 |
| SN-FS-REF-F04 | Attribute registration | On registration with valid code and no existing attribution, write attribution `pending` | R4 |
| SN-FS-REF-F05 | Qualify | On verification, evaluate rules; set `qualified` with timestamp or leave pending | R4 |
| SN-FS-REF-F06 | Count progress | Qualified count per (referrer, course) with threshold and remaining required | R4 |
| SN-FS-REF-F07 | Unlock at threshold | Create exactly one permanent entitlement, record unlock row, notify referrer | R4 |
| SN-FS-REF-F08 | Preview access | Non-entitled learner sees configured preview chapters and the requirement card | R4 |
| SN-FS-REF-F09 | Referral dashboard | Shows clicks, registrations, qualified, unlocks, remaining needed per course | R4 |
| SN-FS-REF-F10 | Threshold configuration | Admin sets default and per-course threshold; instructors cannot lower it | R4 |
| SN-FS-REF-F11 | Disable gating | Admin converts a course to plain free; creates entitlements for existing previewers | R4 |
| SN-FS-REF-F12 | Fraud signals | Record signals: same-network cluster, disposable email domain, burst signups, no lesson activity | R4 |
| SN-FS-REF-F13 | Review and revoke | Admin disqualifies attributions and revokes unlocks with reason and audit entry | R4 |
| SN-FS-REF-F14 | Alternative unlock | Admin grants entitlement manually (support, promotion) | R4 |

---

## 6. QUALIFICATION RULES

A referral qualifies only when **all** conditions hold:

| # | Condition | Rationale |
|---|---|---|
| 1 | The referred account registered with the referrer's code | Attribution integrity |
| 2 | No prior attribution exists for the referred account | Prevents double counting |
| 3 | The referred account has verified its email | Blocks throwaway signups |
| 4 | The referred account is not the referrer | Blocks self-referral |
| 5 | The referrer account is active (not suspended) at qualification time | Blocks abuse from penalty-boxed accounts |
| 6 | The referred account was created after the referrer's code existed | Prevents historical reattribution |
| 7 | Optional condition (proposed): the referred account completed at least one lesson | Quality signal |
| 8 | Optional condition (proposed): device/network not identical to the referrer's | Fraud signal |

Conditions 1–6 are mandatory. Conditions 7–8 are configurable and default **off** at launch, then enabled if fraud
appears (decision B2/B3).

---

## 7. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-501 | Attribution is written once and never reassigned |
| SN-BR-502 | Qualification is evaluated server-side on verification and on the daily reconciliation job |
| SN-BR-503 | One unlock per (referrer, course); repeated threshold crossings create nothing |
| SN-BR-504 | Unlocks are permanent and unaffected by later threshold increases |
| SN-BR-505 | Preview chapters never grant downloadable resources or certificates |
| SN-BR-506 | Referral gating applies only to `free_referral` courses; paid courses are never unlocked by referral |
| SN-BR-507 | Instructors cannot lower the threshold, disable gating or unlock their own course for others |
| SN-BR-508 | Disqualified attributions decrement counts; an unlock already granted is revoked only by explicit admin action |
| SN-BR-509 | Click data is retained for 12 months in aggregate, with hashed identifiers only |
| SN-BR-510 | A referrer whose account is suspended cannot accumulate further qualified referrals |

---

## 8. STATE MACHINE

```
attribution: pending ──conditions met──► qualified
                  │                          │
                  └──disqualified──► disqualified ◄──review
                                             │
                                             └──revoked (admin action)
unlock: none ──threshold met──► granted ──admin revoke──► revoked
```

---

## 9. FRAUD CONTROLS

| Control | Implementation |
|---|---|
| Email verification required | Mandatory condition 3 |
| Duplicate attribution blocked | Unique constraint on referred account |
| Self-referral blocked | Account comparison |
| Velocity limits | Registration rate limits; burst detection query on clicks |
| Network clustering | Hashed IP grouping; flag when ≥ 3 attributions share a network in 24 h |
| Disposable domains | Configurable blocklist |
| Engagement signal | Optional "completed ≥ 1 lesson" condition |
| Manual review | Signal list with one-click disqualify and revoke |
| Thresholds | Per-course, admin controlled, auditable |
| Revocation | Admin action with reason; learners notified |

---

## 10. NOTIFICATIONS

| Event | Recipient | Channel |
|---|---|---|
| Referral qualified | Referrer | In-app (batched daily) |
| Progress milestone (50%) | Referrer | In-app |
| Course unlocked | Referrer | Email + in-app |
| Unlock revoked | Referrer | Email with reason and support link |
| Attribution disqualified | Referrer | In-app with reason |

---

## 11. INTERFACE MAPPING

| Function | Endpoint |
|---|---|
| Own referral summary | `GET /api/v1/me/referral` |
| Record click | `POST /api/v1/referrals/click` |
| Referral list | `GET /api/v1/me/referrals` |
| Unlock progress | `GET /api/v1/me/unlocks` |
| Revoke unlock | `POST /api/v1/admin/referrals/{id}/revoke` |

---

## 12. ACCEPTANCE CRITERIA

1. A learner who registers through a link is attributed to exactly one referrer.
2. An attributed account that verifies its email becomes qualified; an unverified one does not.
3. Reaching the threshold grants one permanent entitlement and notifies the referrer.
4. Self-referral, duplicate attribution and suspended referrers are refused.
5. Setting the threshold higher later does not revoke existing unlocks.
6. Disabling gating converts existing previewers to full access and hides the requirement card.
7. Admin revocation removes access and records the reason in the audit log.

---

## 13. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Approved: **preview of 2 chapters**; qualification = new account + referral link + verified email with optional
> engagement and device conditions **off at launch**; **threshold 5** qualified referrals; **administrators only**
> control thresholds; administrators **may disable gating** per course, converting existing previewers to full
> access. Source: SN-DEC-REG-001 v2.0.

| Ref | Question | Proposed default | Impact |
|---|---|---|---|
| B1 | Preview chapters before unlocking | 2 chapters | Course configuration |
| B2 | Definition of qualified referral | Verify email (+ optional activity) | Qualification policy |
| B3 | Default threshold | 5 | Unlock economics |
| B4 | Can instructors set thresholds | No — admin only | Permission model |
| B5 | Can admins disable gating per course | Yes | Configuration |

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
