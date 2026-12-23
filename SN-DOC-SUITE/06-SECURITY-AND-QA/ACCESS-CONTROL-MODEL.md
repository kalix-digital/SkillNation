# Access Control Model — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-SEC-003 |
| Title | Access Control Model |
| Version | 1.4 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-SEC-001, SN-SEC-002, SN-DBD-001, SN-DDD-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-FS-AI-001, SN-FS-AIC-001, SN-FS-STU-001, SN-FS-COM-001, SN-FS-OPP-001 |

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
| `finance` | Staff role assignment; labelled Finance Manager in the admin UI (SN-DEC-032) | No |
| `super_admin` | Staff role assignment (restricted) | No |
| `content_manager` | Staff role assignment (R5, SN-DEC-032); owns academies, Free Tools, Library and blog content | No |
| `community_moderator` | Staff role assignment (R8, SN-DEC-032); community moderation only; specified in §4.4 | No |
| `support_agent` | Staff role assignment (planned with the support phase, SN-DEC-032); read-only diagnostics | No |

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
| `academy.manage` | Create, edit, reorder and deactivate academies; map categories to an academy (R5) |
| `tool.manage` | Edit tool descriptions, order and visibility (R5) |
| `library.manage` | Manage Library categories, tags and resources; upload, publish, archive and take down (R5) |
| `blog.manage` | Create, edit, preview, schedule, publish and archive blog posts (R5) |
| `ai.use` | Use the AI Assistant within quota (R6; granted to verified active accounts subject to the age rule) |
| `ai.manage` | Manage AI models, presets, prompt versions, limits, packages, rate card and kill switches (R6) |
| `ai.credit.read` | Read all AI credit ledgers, package sales, provider cost and margin reports (R6) |
| `ai.credit.adjust` | Issue promotional credits or adjustments with a reason (R6) |
| `ai.cost.read` | Read AI usage and cost reports (R6) |
| `ai.report.review` | Review and close AI safety reports (R6) |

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

### 4.1 R5 Content Manager and phased staff roles

The new staff roles (SN-DEC-032) follow least privilege. Their grants are added with their phase; no role receives
finance or settings-write rights by default.

| Role | Phase | Grants | Explicitly denied |
|---|---|---|---|
| `content_manager` | R5 | `academy.manage`, `tool.manage`, `library.manage`, `blog.manage`, `category.manage`, `settings.read`; may read published courses and diagnostics needed for content links | Finance keys, `settings.manage`, `user.manage`, `course.publish`, `course.moderate`, withdrawal and refund actions, role assignment |
| `course_manager` | existing | Existing course rights plus `academy.manage`, `category.manage`, `tool.manage` | Library and blog writes unless separately granted |
| `moderator` | existing | Existing moderation rights; read-only view of Academy, Tools, Library and blog admin lists | Any content publish/manage permission |
| `finance` (Finance Manager) | existing | Existing finance rights; no R5 content writes | Academy, Tools, Library, blog management |
| `community_moderator` | R8 | Community moderation queue and actions (hide, remove, restore, warn, mute, ban, resolve reports), opportunity report review; read-only member context | Finance, settings, user roles, course publishing, Library/blog/tool/Studio writes, group publish/archive, guideline changes, listing edits |
| `support_agent` | Support phase | Read-only account and order diagnostics with audit trail; no writes | Finance, settings, content or role changes |

Policy functions for R5 follow the same pattern as §5:

```
canManageAcademy(actor): actor has academy.manage
canManageTool(actor): actor has tool.manage
canManageLibrary(actor): actor has library.manage
canManageBlog(actor): actor has blog.manage
canReadLibraryResource(actor, resource): resource.status == 'published' and flag on
```

The Content Manager role is seeded by the R5 migration and assigned by an Administrator through
`identity.role_assignments`. Existing sessions gain the new capability on next request.

### 4.2 R6 AI permissions and policy functions

| Role | R6 AI grants | Explicitly denied |
|---|---|---|
| Verified active learner (13+) | `ai.use` subject to guardian consent for under 18 and the text-only rule | Models, prompts, packages, rate card, any credit adjustment, other accounts' data |
| Moderator | `ai.report.review` (safety report queue and resolution note); content view audited | Prompt, model, limit or credit changes; no blanket conversation browsing |
| Administrator | `ai.manage`, `ai.credit.read`, `ai.credit.adjust`, `ai.cost.read`, `ai.report.review` | No cash-out or transfer action exists |
| Finance Manager | `ai.credit.read`, `ai.cost.read` | `ai.manage`, `ai.credit.adjust`, prompt or model edits |
| Support Agent | Read balance, entries and run status for a ticket, audited | Conversation content by default; any adjustment or prompt access |
| Content Manager / Course Manager / Instructor | None beyond `ai.use` as a learner | AI management, credit adjustment, global cost reports |

```
canUseAi(actor):
  require actor is active and email verified
  require actor has ai.use
  require feature_ai is on
  require actor is 13+ (date of birth on record; unknown age = deny until confirmed)
  if actor is under 18: require guardian consent recorded and preset is text-only
  allow

canManageAi(actor): actor has ai.manage and actor role is admin
canAdjustCredits(actor): actor has ai.credit.adjust and actor role is admin
canReadAllCredits(actor): actor has ai.credit.read
canReviewAiReport(actor): actor has ai.report.review
```

Knowledge Library, blog and Free Tools permissions remain as in §4.1. No R6 role receives finance, settings-write or
course-publish rights by default. R6 migrations, policies and RLS tests are listed in SN-DBD-001 §15 and
SN-TC-001 §12.

### 4.3 R7 Design Studio permissions and policy functions

| Role | R7 Studio grants | Explicitly denied |
|---|---|---|
| Verified active learner aged 18+ | `studio.use` on own projects when `feature_studio` is on and the Studio age rule passes | Other accounts' projects/assets; templates/fonts/pricing; staff reports |
| Account under 18 | None — refused by the Studio server-side (SN-FR-277) | Every `/studio` page action, upload and API beyond the public description |
| Moderator | Review a reported Studio project when a report exists; audited content view | Browsing projects or assets without a report |
| Administrator | `studio.manage` (templates, fonts, pricing, limits, `feature_studio`, queue), content review and disable with audit | No provider key or worker secret view; no cash-out path exists |
| Finance Manager | Read Studio usage, credit consumption, provider cost and margin | `studio.manage`, template, font, price or flag edits |
| Support Agent | Read project/job status and credit balance for a ticket, audited | Project content, uploads or brief/OCR text by default |
| Content Manager / Course Manager / Instructor | None beyond `studio.use` as an 18+ learner | Studio management, pricing, other accounts' content |

```
canUseStudio(actor):
  require actor is active and email verified
  require actor has studio.use
  require feature_studio is on
  require actor is 18+ (date of birth on record; unknown age = deny)
  allow

canManageStudio(actor): actor has studio.manage and actor role is admin
canViewStudioCost(actor): actor has studio.cost.read (admin or finance)
canViewStudioReport(actor, project): actor has studio.report.review and a report exists; view audited
canReadStudioSupport(actor, project): actor has studio.support.read and a ticket; view audited, no content by default
```

Knowledge Library, blog, Free Tools and AI permissions remain as in §4.1–§4.2. No R7 role receives finance write,
settings-write or course-publish rights by default. R7 tables and RLS rules are in SN-DBD-001 §14–§15 and test cases
in SN-TC-001 §13.

### 4.4 R8 Community and Opportunities permissions and policy functions

Permissions added in R8: `community.read`, `community.write`, `community.report`,
`community.moderate`, `community.group.edit`, `community.group.publish`, `community.guidelines.manage`,
`opportunity.read`, `opportunity.report`, `opportunity.report.review`, `opportunity.manage`.

| Role | Grants | Explicitly denied |
|---|---|---|
| `student` (verified, 18+) | `community.read`, `community.write` (after guidelines acceptance), `community.report`, `opportunity.read`, `opportunity.report` | Any moderation, group, guideline or listing action |
| `student` (under 18) | `community.read`, `community.report`, `opportunity.read`, `opportunity.report` | `community.write`; server returns `community_adults_only` |
| `content_manager` | `community.read`, `community.write`, `community.report`, `community.group.edit`, `opportunity.read`, `opportunity.report` | `community.moderate`, `community.group.publish`, `community.guidelines.manage`, `opportunity.manage` |
| `community_moderator` | `community.read`, `community.write`, `community.report`, `community.moderate`, `opportunity.read`, `opportunity.report`, `opportunity.report.review` | `community.group.edit`, `community.group.publish`, `community.guidelines.manage`, `opportunity.manage`, finance, settings, `user.manage`, course publish/moderate, Library/blog/tool/Studio writes |
| `moderator` (generic) | No Community or Opportunity write permissions; read-only published content | All R8 writes |
| `admin`, `super_admin` | `community.moderate`, `community.group.edit`, `community.group.publish`, `community.guidelines.manage`, `opportunity.manage`, `opportunity.report.review`, appeal decisions | Finance and payment actions remain under `finance`/`super_admin` rules |
| `finance`, `support_agent` | No R8 write permissions; support reads audited | All R8 writes |

Policy functions (pure checks called by database functions and API handlers):

```
canWriteCommunity(actor, group):
  require group.state == 'published'
  require actor is active, email verified, not restricted
  require isAdult(actor) from ai.account_age
  require acceptedCurrentGuidelines(actor)
  allow

canModerateCommunity(actor, item):
  require actor has community.moderate or is admin
  require item.author_id != actor.id
  allow

canAppealCommunity(actor, decision, appeal):
  require actor is admin
  require actor.id != decision.moderator_id
  require appeal within 14 days of decision
  allow

canPublishOpportunity(actor, listing):
  require actor has opportunity.manage (admin/super_admin)
  require listing.verifications has current content_version row
  require listing.expires_at > now() and <= published_at + 180 days
  require listing.apply_url is https and not a shortener
  allow
```

R8 tables, RLS and functions are drafted in SN-DBD-001 §15; tests are in SN-TC-001 §14.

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

R5 tables follow the closed-write pattern:

- `catalogue.academies` and `library.categories`/`library.tags`: anonymous reads only where `is_active`; writes via
  guarded staff functions checking `academy.manage` or `library.manage`.
- `tools.tools`: anonymous reads only where `is_active`; writes via guarded staff function checking `tool.manage`.
- `library.resources`: anonymous reads only where `status = 'published'`; every write, publish, archive and
  takedown goes through a guarded security-definer function that takes the actor from `auth.uid()`.
- `content.blog_posts`: anonymous reads only where `status = 'published'` and `publish_at <= now()`; writes through
  guarded functions checking `blog.manage`; `content.blog_post_versions` is append-only and closed to clients.
- Storage buckets for Library files and cover images remain private; access is only through server-signed URLs.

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
