# Access Control Model — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SEC-003 |
| Title | Access Control Model |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SEC-001, SN-SEC-002, SN-DBD-001, SN-DDD-001 |

---

## 1. MODEL OVERVIEW

SkillNation uses **capability-based RBAC combined with resource ownership and entitlement checks**, enforced in
the application and reinforced with PostgreSQL Row Level Security.

Three orthogonal concepts:

| Concept | Where stored | Meaning |
|---|---|---|
| Identity | `identity.accounts` | Who the person is |
| Capability | `identity.role_assignments` + `instructor.instructor_profiles.status` | What they may do (learn, teach, moderate, administer, finance) |
| Entitlement | `enrolment.entitlements` | What gated content they may access |

A single account may hold all three simultaneously. They are never collapsed into a single "role" column.

---

## 2. ROLES

| Role | Source | Default |
|---|---|---|
| `student` | Implicit for every verified account | Yes |
| `instructor` | Approved instructor profile | No |
| `moderator` | Staff role assignment | No |
| `course_manager` | Staff role assignment | No |
| `admin` | Staff role assignment | No |
| `finance` | Staff role assignment | No |
| `super_admin` | Staff role assignment (restricted) | No |

---

## 3. PERMISSION CATALOGUE

| Permission | Description |
|---|---|
| `course.read_public` | Read published course metadata |
| `course.read_gated` | Read a gated lesson (requires entitlement) |
| `course.learn` | Record progress and completion |
| `course.author_own` | Create and edit own courses |
| `course.author_platform` | Create and edit platform courses |
| `course.moderate` | Approve/reject submissions |
| `course.publish` | Publish, unpublish, archive |
| `category.manage` | Create and reorder categories |
| `instructor.apply` | Submit an application |
| `instructor.decide` | Approve/reject applications |
| `instructor.revoke` | Revoke instructor status |
| `order.create` | Create an order |
| `order.read_own` | Read own orders |
| `order.read_all` | Read all orders |
| `order.refund` | Process refunds |
| `ledger.read_own` | Read own earnings |
| `ledger.read_all` | Read platform ledger |
| `withdrawal.request` | Request a withdrawal |
| `withdrawal.decide` | Approve/reject withdrawals |
| `withdrawal.record_payout` | Record payout execution |
| `referral.use` | Use own referral code |
| `referral.configure` | Set thresholds, disable gating |
| `referral.revoke` | Revoke unlocks for fraud |
| `review.write` | Submit a review (requires entitlement) |
| `review.moderate` | Hide/remove reviews |
| `certificate.read_own` | Read own certificates |
| `certificate.verify_public` | Verify by reference |
| `user.read_all` | Read user records |
| `user.manage` | Change status and roles |
| `settings.read` | Read platform settings |
| `settings.manage` | Change platform settings |
| `audit.read` | Read audit log |
| `report.export` | Export reports |
| `entitlement.grant` | Grant entitlement manually |

---

## 4. ROLE → PERMISSION MATRIX

| Permission | Student | Instructor | Moderator | Course Manager | Admin | Finance |
|---|---|---|---|---|---|---|
| course.read_public | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| course.read_gated | entitlement | entitlement | diagnostics | diagnostics | ✔ | ✖ |
| course.learn | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| course.author_own | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| course.author_platform | ✖ | ✖ | ✖ | ✔ | ✔ | ✖ |
| course.moderate | ✖ | ✖ | ✔ | ✔ | ✔ | ✖ |
| course.publish | ✖ | ✖ | ✖ | ✔ | ✔ | ✖ |
| category.manage | ✖ | ✖ | ✖ | ✔ | ✔ | ✖ |
| instructor.apply | ✔ | n/a | ✖ | ✖ | ✖ | ✖ |
| instructor.decide | ✖ | ✖ | ✔ | ✔ | ✔ | ✖ |
| instructor.revoke | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ |
| order.create | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| order.read_own | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| order.read_all | ✖ | ✖ | ✖ | ✖ | ✔ | ✔ |
| order.refund | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ |
| ledger.read_own | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| ledger.read_all | ✖ | ✖ | ✖ | ✖ | read | ✔ |
| withdrawal.request | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| withdrawal.decide | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ |
| withdrawal.record_payout | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ |
| referral.use | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| referral.configure | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ |
| referral.revoke | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ |
| review.write | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| review.moderate | ✖ | ✖ | ✔ | ✔ | ✔ | ✖ |
| certificate.read_own | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| certificate.verify_public | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| user.read_all | ✖ | ✖ | limited | limited | ✔ | limited |
| user.manage | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ |
| settings.read | ✖ | ✖ | ✖ | ✔ | ✔ | ✔ |
| settings.manage | ✖ | ✖ | ✖ | ✖ | ✔ | finance keys |
| audit.read | ✖ | own | own | own | ✔ | financial |
| report.export | ✖ | own course | catalogue | catalogue | ✔ | ✔ |
| entitlement.grant | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ |

---

## 5. POLICY FUNCTIONS

Each use case calls exactly one policy function. Examples:

```
canReadLesson(actor, lesson):
  course = lesson.course
  if actor is staff with course.read_gated: allow (diagnostics, audited)
  if course.lifecycle != published and not staff: deny
  if hasActiveEntitlement(actor, course): allow
  if course.accessType == 'free_referral' and lesson.chapter.isPreview: allow
  if course.accessType == 'free' and hasEnrolment(actor, course): allow
  deny

canEditCourse(actor, course):
  if actor has course.publish: allow
  if actor has course.author_own and course.ownerAccountId == actor.id: allow
  deny

canRequestWithdrawal(actor, amount):
  require actor has withdrawal.request
  require instructorStatus(actor) == 'approved'
  require verifiedBankAccount(actor)
  require amount >= settings.minWithdrawal
  require amount <= availableBalance(actor)
  allow

canApproveWithdrawal(actor, withdrawal):
  require actor has withdrawal.decide
  require actor.id != withdrawal.instructorAccountId
  require withdrawal.state == 'requested'
  allow
```

Rules: policy functions are pure, unit tested with allow and deny cases, and never rely on UI state.

---

## 6. ENTITLEMENT RULES

| Source | Created by | Permanent | Revocable |
|---|---|---|---|
| `free` | Learner enrolment in a free course | Yes | Yes (admin, suspension) |
| `purchase` | Verified payment fulfilment | Yes (subject to E2) | Yes (refund, chargeback, admin) |
| `referral` | Threshold unlock | Yes | Yes (fraud, admin) |
| `admin_grant` | Administrator action | Per grant | Yes (admin) |

Access rules:

1. An entitlement grants access to all published lessons of the course except resources flagged as premium
   separately.
2. Revoked entitlements immediately lose access; progress is retained.
3. Preview access never creates an entitlement and never grants resources or certificates.
4. Entitlement checks run on every gated request, never cached across requests.

---

## 7. ROW LEVEL SECURITY POLICIES

Representative policies (all tables follow this pattern):

```sql
-- Learners read only their own enrolments
create policy enrolments_owner_read on enrolment.enrolments
  for select using (account_id = auth.uid());

-- Instructors read only courses they own
create policy courses_owner_all on catalogue.courses
  for select using (owner_account_id = auth.uid());

-- Anonymous read published courses only
create policy courses_public_read on catalogue.courses
  for select using (lifecycle_state = 'published' and moderation_state = 'approved');

-- Staff read all orders
create policy orders_staff_read on payments.orders
  for select using (exists (
    select 1 from identity.role_assignments r
    where r.account_id = auth.uid() and r.role in ('admin','finance')
  ));
```

Rules:

1. `alter table ... enable row level security` and `force row level security` on every user table.
2. Default deny: no permissive policies beyond the explicit ones.
3. Service-role connections bypass RLS by design and are used only by trusted server code inside the same
   application; they never serve a client directly.
4. Every policy has an automated test (see Section 9).

---

## 8. SENSITIVE ACTION CONTROLS

| Action | Additional control |
|---|---|
| Role assignment | Super admin only; reason; audit |
| Instructor revocation | Reason; affected course count displayed; audit |
| Entitlement grant/revoke | Reason; audit; optional expiry |
| Refund | Finance role; policy validation; audit |
| Withdrawal approval | Finance role; bank details confirmation; segregation from requester |
| Settings change | Confirmation with previous value; audit |
| Data export | Requester identity recorded; purpose required |
| Secret rotation | Technical lead only; recorded in operations log |

---

## 9. TEST MATRIX (MANDATORY)

For every protected resource, verify:

| Identity | Expected |
|---|---|
| Anonymous | 401 or public-only response |
| Verified learner, no entitlement | 403 on gated content |
| Verified learner with entitlement | 200 |
| Learner with revoked entitlement | 403 |
| Instructor, own course | 200 |
| Instructor, other instructor's course | 403 |
| Moderator | Per permission matrix |
| Admin | Full within matrix |
| Finance | Financial resources only; no authoring |
| Suspended account | 401/403 everywhere |
| Service role (server path) | 200, never exposed to client |

RLS matrix per table: anonymous → 0 rows; owner → own rows; other user → 0 rows; staff → as permitted; write
outside policy → error.

---

## 10. REVIEW AND CHANGE

- The matrix is reviewed at every gate and whenever a new permission is introduced.
- Adding a permission requires: update here, update policy functions, add tests, update audit expectations.
- Removing or narrowing a permission requires a change request and a member communication note.

---

## 11. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Project Sponsor | | |
