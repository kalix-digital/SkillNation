# Course Submission, Moderation and Re-review — P10-5 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-CMS-001 |
| Title | P10-5 Course Submission, Moderation and Re-review — Implementation Plan |
| Version | 0.9 |
| Status | **Delivered** — slice A delivered 28 November 2026; G1 closed by its own migration on 29 November 2026; slices B, C, D and E delivered 29–30 November 2026; Q1–Q4 answered by the Product Owner on 30 November 2026 (D12–D15); all four P10-5 migrations applied to the hosted database (ledger 34 = 34) and read back; slice F closed the step on 30 November 2026, so the roadmap row is `DONE` |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 30 November 2026 |
| Authority | [SN-FS-CM-001](../05-FUNCTIONAL-SPECIFICATIONS/COURSE-MANAGEMENT.md) §4 F12/F13/F14/F15/F18, §5 SN-BR-303/305, §6, §9, §10, §12; [SN-FS-ADM-001](../05-FUNCTIONAL-SPECIFICATIONS/ADMIN-CONSOLE.md) §2, §3.4 F30–F32, §6, §8; SN-API-049, SN-API-104; SN-SEC-003 §4 |
| Related | SN-DBD-001 §4.2 (course and moderation tables), SN-API-001 §2.1 (envelopes) |
| Predecessor | [SN-UPL-001](P10-4-MEDIA-UPLOAD-PLAN.md) (P10-4, `DONE`) |

---

## 1. Purpose and entry condition

P10-5 closes the review loop that R2 exists for: an approved instructor finishes a course, submits it
once its F12 checklist passes, a moderator records a decision with a mandatory reason, the owner is
notified, an administrator publishes the approved course, and a structural edit to a published course
goes back through review (F18, SN-BR-305).

**Entry condition.** P10-3 delivered the editor and the F12 checklist, and P10-4 delivered media, so a
course can now be complete. The roadmap row still reads `DEFERRED-R2`. The Product Owner asked on
28 November 2026 that P10-5 be *begun* and it remains **deferred behind the R2 gate**, so this step
opens with its plan (slice A) and the implementation slices wait for the gate to be lifted, exactly
as P10-4 waited. The one exception, taken on the Product Owner's instruction on 29 November 2026, is
**G1**: the owner-writable review columns were exploitable in production, so that fix shipped early
as `20261129120000_course_review_guard.sql` with its own suite (§5.3). Nothing else in this step is
built.

**Exit condition (for the build, when the gate lifts).** `POST /api/v1/instructor/courses/{courseId}/submit`
(SN-API-049) refuses an incomplete course with the checklist the page already renders and moves a
complete one to `submitted` with `moderation_state = 'pending'`; `POST /api/v1/admin/courses/{courseId}/decision`
(SN-API-104) records `approve` / `reject` / `request_changes` with the reason rule and writes the
history row; a decision notifies the owner through a template that actually renders; publishing an
approved course becomes reachable; and no instructor can reach `approved`, `published` or another
course's review state by writing the table directly. That exit condition was met by slices B–E, and the step
closed as `DONE` on 30 November 2026 (slice F, §8). What the closure does not settle is named in §10: no surface
was seen rendered, and the hosted history still holds no decision, so the owner-read and re-review paths rest on the
local suites.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F12 validation checklist blocking submission | SN-FS-CM-001 §4 F12, §5 SN-BR-303 | B, C |
| F13 submit for review (draft → in_review) with completeness validation | SN-FS-CM-001 §4 F13; SN-API-049 | B, C, D |
| F14 moderation decision with mandatory reason | SN-FS-CM-001 §4 F14; SN-FS-ADM-001 F30/F31; SN-API-104 | B, C, D |
| F15 publish an approved course | SN-FS-CM-001 §4 F15; SN-FS-ADM-001 F32; SN-API-105 (exists) | D |
| F18 published course: metadata edits allowed, structural changes require re-review | SN-FS-CM-001 §4 F18, §6 | B, C |
| Deleting a completed lesson forces re-moderation and keeps completion | SN-FS-CM-001 §5 SN-BR-305 | B, C |
| Notices: submitted → moderators; decision → owner | SN-FS-CM-001 §10 | C |
| Role table: submit = own/admin; moderate = moderator/course_manager/admin; publish = admin (console: course_manager too, never moderator) | SN-FS-CM-001 §9; SN-FS-ADM-001 §2 | B, C, D |
| A course cannot be submitted incomplete, and no caller may submit another's | SN-FS-CM-001 §9, SN-BR-310 | B, C |

---

## 3. What already exists (read from the repository on 28 November 2026)

| Piece | Where | State |
|---|---|---|
| `catalogue.course_lifecycle` = `draft, submitted, published, unpublished, archived` | `20261116090001_foundation.sql` | Present; `submitted` is never written |
| `catalogue.moderation_state` = `none, pending, approved, rejected, changes_requested` | same | Present; only `none` is ever written for an instructor course |
| `catalogue.moderation_decision` = `approve, reject, request_changes` | same | Present; unused |
| `catalogue.course_moderation` (reviewer, decision, reason, `check (decision = 'approve' or reason non-empty)`) | `20261116090004_catalogue.sql` | Present; RLS forced, staff-only read/insert policies, `authenticated` has no update/delete |
| Publish / unpublish / archive (SN-API-105) requiring `moderation_state = 'approved'` and one published lesson | `modules/admin/adapters/postgres-admin-repository.ts`; `app/api/v1/admin/courses/[courseId]/publish/route.ts` | Present and correct — but **unsatisfiable**: nothing can reach `approved` |
| F12 checklist as a pure function | `modules/authoring/application/readiness.ts` | Present; called by the editor page only, never by a write path |
| Instructor editor with the checklist and no submit button | `app/(learner)/instructor/courses/[courseId]/page.tsx` | Present; states that submission is P10-5 |
| Course-scoped audit for owner writes | `admin.record_course_audit` (`20261124120000_instructor_authoring.sql`) | Present; actor is `auth.uid()`, guarded by `can_author_course` |
| Staff audit | `admin.record_audit` | Present; staff only |
| `/admin/courses` with a `submitted` filter chip | `app/admin/courses/page.tsx`; `modules/admin` | Present; the filter has never had a row, and there is no review queue or decision surface |
| Notification templates | `modules/notifications/domain/notification.ts` | `enrolment_confirmed` and the five instructor-application keys; **no course-lifecycle key** |
| Instructor notice queue | `instructor.queue_notice(account, template, kind, title, body, link, payload)` | Present; scoped to instructor notices and its own keys |
| Submit / decision endpoints, queue, re-review | — | **Missing** — this step |

---

## 4. Gaps

| # | Gap | Severity |
|---|---|---|
| G1 | **A course's review state is writable by its owner.** `authenticated` holds table-level UPDATE on `catalogue`, and `courses_author_update` is a row policy only; `identity.can_author_course` is true for the owner. An approved instructor can therefore set `moderation_state = 'approved'` and `lifecycle_state = 'published'` on their own course with one PostgREST update, bypassing review entirely. This is the escalation shape P10-1 closed on the instructor tables and it was live | **High — closed 2026-11-29 by `20261129120000_course_review_guard.sql` and `supabase/tests/course_review_guard.sql`, ahead of the gate (§5.3)** |
| G2 | No submission path. `draft → submitted` is never written, `moderation_state` never leaves `none`, and F12 is only a page render, so a client can neither submit nor be refused server-side | High |
| G3 | No decision path. SN-API-104 is unimplemented, `catalogue.course_moderation` has never had a row, and `approved` — the precondition the publish endpoint already checks — is unreachable | High — the function landed in slice B, the endpoint in slice C and the queue in slice D |
| G4 | No review queue. SN-FS-ADM-F30 asks for a queue with preview, curriculum sample and history; `/admin/courses?lifecycle=submitted` is a plain list with no decision action | Medium — fixed in slice D |
| G5 | **The publish guard is broader than the role table.** `canWrite(actor, 'courses')` admits `moderator`, so a moderator can publish, while SN-FS-ADM-001 §2 gives publish/unpublish/archive to Course Manager and Administrator only | Medium — fixed in slice D (D13) |
| G6 | No course lifecycle notice. SN-FS-CM-001 §10 needs a moderator-facing submission notice and an owner-facing decision notice; neither template exists, so a queued row would dead-letter exactly as the instructor notices did before P10-1 slice D | Medium |
| G7 | No `submitted_at`. The queue's age (F30, and SN-FS-ADM-001 §6's 48-hour digest) would have to be read from `updated_at`, which any autosave moves | Low |
| G8 | Re-review has no defined path. The suite says a structural edit to a published course requires re-review (F18) and that deleting a completed lesson forces re-moderation (SN-BR-305), but the editor simply blocks structural edits while a course is published, and the schema has no versioned curriculum, so an edited published course cannot stay live while it is re-reviewed | Medium — built in slice E (Q1, D12) |

---

## 5. Design

### 5.1 The two columns, and what each transition writes

The lifecycle enum already carries `submitted`, and moderation carries the decision, so no new enum is
needed. F13's "in_review" is `lifecycle_state = 'submitted'` with `moderation_state = 'pending'`.

| Action | lifecycle before → after | moderation before → after | Who |
|---|---|---|---|
| Submit (F13) | `draft` → `submitted` | `none`/`changes_requested`/`rejected` → `pending` | Owner instructor, or an admin for a platform course |
| Approve (F14) | `submitted` → `submitted` | `pending` → `approved` | Moderator, Course Manager, Admin |
| Reject (F14) | `submitted` → `draft` | `pending` → `rejected` | same |
| Request changes (F14) | `submitted` → `draft` | `pending` → `changes_requested` | same |
| Publish (F15) | `submitted` → `published` | must be `approved` | Admin, Course Manager (G5) |
| Resubmit after changes | `draft` → `submitted` | `changes_requested`/`rejected` → `pending` | Owner |
| Structural edit of a published course (F18) | `published` → `submitted` | `approved` → `pending` | Owner — Q1 answered 30 November 2026, see §5.7 (D12) |

The lifecycle diagram in SN-FS-CM-001 §6 draws `approved` and `rejected` as lifecycle nodes; the schema
keeps them as moderation values on a course that stays `submitted` or returns to `draft`. Decision D2
records that reading, because two of the diagram's nodes have no enum member.

### 5.2 Submission is validated in the database, not in the page

The F12 rule already exists once, in TypeScript, for the editor. Submission must not trust a client
payload, so slice B adds `catalogue.submit_course(p_course uuid)` which reproduces §4 F12/§5 SN-BR-303
against the rows themselves — title length, 1–12 outcomes of ≤120 characters, a thumbnail, at least one
chapter, no empty chapter, lesson content for its type, and a valid price for the access type — and
raises `22023` with `detail = 'readiness'` on the first failure. The TypeScript checklist stays the
page's explanation; the SQL is the authority. This mirrors `instructor.submit_application`: one
function per transition, actor from `auth.uid()`, guard first, reason rules enforced by the function,
and the same transaction writes the audit row and the notice.

**Delivered 2026-11-29 (`ddc3ed2`).** `catalogue.validate_course_readiness(uuid)` reproduces the
checklist item by item — 1–12 outcomes of ≤120 characters, a thumbnail, at least one chapter, no
empty chapter, and content for each lesson's own type — and raises `22023` with `detail =
'readiness'` and the failing `ReadinessId` in the exception's HINT, so the API can name the field
without parsing prose. `catalogue.submit_course(uuid)` guards with `identity.can_author_course`
(owner instructor, or staff on a platform course), requires `draft`, validates, then writes
`submitted` + `pending` + `submitted_at`, one audit row and the reviewers' notices. Title length and
the paid-price rule are table constraints, so an existing row cannot break them and they are not
re-tested; a `mixed` or `quiz` lesson counts as contentless, exactly as `readiness.ts` reads it, and
neither is authorable in R1.

### 5.3 The escalation hole (G1) closes by a guard, not by policy — delivered 2026-11-29

Row-level security cannot say "this column and not that one", so this fix was planned as the
column-level grant P10-1 used on the instructor tables. That mechanism cannot work on this table:
Supabase has one `authenticated` role, so a column grant cannot distinguish the instructor who must
not write `lifecycle_state` from the administrator whose publish, unpublish and archive path
(SN-API-105, `postgres-admin-repository.setCourseLifecycle`) is a live write of exactly that column
under the same role. Revoking the columns would have broken a delivered feature.

`20261129120000_course_review_guard.sql` therefore closes G1 with a row trigger that makes the
distinction the privilege system cannot. `catalogue.guard_course_review_columns` refuses, with
`42501` and message `course_review_columns_are_managed`, any change to `lifecycle_state`,
`moderation_state`, `published_at`, `archived_at`, `owner_account_id`, `owner_type` or
`deleted_at` where the current role is `authenticated` or `anon` and the caller is not an
administrator or a course manager — the staff `courses_author_update` and `courses_staff_all`
already admit. On INSERT it refuses a non-`none` `moderation_state` from a non-staff caller, because
`courses_instructor_insert` pins `lifecycle_state = 'draft'` but not the moderation value. A
security-definer transition function runs as its owner (`current_user` is not an application role),
so the submit/decide/re-review functions this plan specifies are not obstructed, and every existing
owner metadata edit and staff lifecycle write is unchanged. Chapters and lessons keep their
policies. `anon` keeps `select`.

`supabase/tests/course_review_guard.sql` (wired into `verify_local.py`) is the regression: an
owner's direct write of `moderation_state`, `lifecycle_state`, `published_at`/`archived_at`,
`owner_account_id` or `deleted_at` is refused with `42501` and changes nothing; a title/subtitle
edit still lands and leaves the review columns alone; a mixed metadata-plus-state update is refused
whole; an instructor cannot create a pre-approved course; a foreign course and a learner's write
match no row; `anon` is refused; and an admin's lifecycle write still changes one row, which is the
SN-API-105 path.

### 5.4 Decision, history and notice in one transaction

`catalogue.decide_course(p_course uuid, p_decision catalogue.moderation_decision, p_reason text)`:
guard = `identity.is_staff(array['moderator','course_manager','admin'])`; the course must be
`submitted` with `pending` (otherwise `409`-shaped `invalid_state` as `22023`); a reason of 10–1000
characters is required for `reject` and `request_changes` and refused on `approve`; the function
updates the two columns, inserts the `catalogue.course_moderation` row, writes `course.approve` /
`course.reject` / `course.request_changes` to the audit log with the correlation id, and queues the
owner's notice. `approve` does not publish: SN-FS-CM-001 §9 gives publication to an administrator, and
SN-API-105 already enforces its own preconditions.

**Delivered 2026-11-29 (`ddc3ed2`)** as `catalogue.decide_course(p_course, p_decision, p_reason,
p_correlation)`. It refuses a non-staff caller, a course that is not `submitted` + `pending`
(`22023 invalid_state`) and — on SN-BR-209 — the course's own owner, so a moderator cannot approve a
course they wrote. The reason rule is enforced before any write, the update also clears
`submitted_at`, and the history, audit and notice rows are written in the same transaction. No
cooling period follows a decision (Q4 answered 30 November 2026, D15): a course returned to `draft`
can be resubmitted as soon as its checklist passes.

### 5.5 Notices

Four templates join `EmailTemplate` and the renderer, at `@1`: `course_submitted` (to moderators, with
the course, its owner, its curriculum count and the queue link), `course_approved`, `course_rejected`
and `course_changes_requested` (to the owner, each with the reviewer's reason and the editor link). A
course-scoped queue function (`catalogue.queue_course_notice`, modelled on `instructor.queue_notice`)
writes the in-app record and the email outbox row in the same transaction, so a decision cannot be
recorded without its notice.

**Delivered 2026-11-29 (`ddc3ed2`)** as `catalogue.queue_course_notice(p_account, p_template,
p_kind, p_title, p_body, p_link_path, p_payload, p_send_email boolean default true)`, callable by
none of the application roles. Q3 was still open when slice B shipped, so it applied the recommendation
above: the submission notice reaches every moderator, course manager and administrator **in-app only**
(`p_send_email = false`) while the existing daily digest carries the email, and the three decision
notices queue their email as well. The Product Owner answered Q3 on 30 November 2026 in favour of that
behaviour (D14), so what shipped is the decision, not a placeholder, and per-submission email remains one argument in `submit_course` should it ever
be wanted. The four template keys are queued but not yet registered in `EmailTemplate`; slice C adds
them, and until it does a queued course notice would dead-letter exactly as the instructor notices
did before P10-1 slice D.

**Delivered 2026-11-30 (`fae28a4`).** All four keys are now in `EmailTemplate` and the renderer at
`@1`, so a queued course notice renders instead of dead-lettering: `course_submitted` names the
course, its owner and its chapter and lesson counts and links the queue, and the three decision
templates carry the reviewer's reason and link the owner's editor. The submission payload's
`queueUrl` is used as the call to action, falling back to `/admin/courses?lifecycle=submitted`.

### 5.6 Surfaces

- `/instructor/courses/[courseId]`: a real "Submit for review" button, enabled only when the checklist
  is clear, posting through the route; after submission the page shows the review state, the submitted
  date and the reviewer's note, and the editor becomes read-only for structural changes.
- `/admin/courses?lifecycle=submitted`: the queue becomes reviewable — course, owner, age since
  `submitted_at`, curriculum sample and prior decisions — with a decision dialog whose submit stays
  disabled until the reason rule is met (the same dialog contract P10-1 slice E used).
- The owner's `/instructor/courses` list gains the moderation state, so a `changes_requested` course
  is visible without opening the editor.

**Delivered 2026-11-30 (`79beefe`).** The editor's readiness section now ends in a *Submit for
review* form whose button is disabled until every F12 item passes; it posts to `submitOwnedCourse`,
which calls `submitCourse` and shows the failing item's own label when the function refuses. A course
with the reviewers states the submitted date and that it is read-only, an approved one says an
administrator publishes it, and a returned course shows the last decision, its date and the reviewer's
reason with the no-cooling-period reminder (D15). `/admin/courses?lifecycle=submitted` renders
`CourseReviewQueue`: waiting so far, owner, a curriculum sample, the three most recent decisions and a
dialog whose submit stays disabled until the D6 reason rule is met. Courses already decided stay in the
table below it, so an approved course still reaches the publication control — which only an
Administrator or Course Manager now sees (`canPublish`, G5/D13) — and the plain publish form is
replaced by a sentence for a moderator. The editor's reviewer note needed one migration,
`20261129140000_course_moderation_owner_read.sql`: the history table was staff-read only, so an owner
could not see the reason sent back to them.

### 5.7 Re-review (Q1)

The schema holds one curriculum, so an edited published course cannot keep serving the approved version
while the edit is reviewed. This is the Product Owner's answer of 30 November 2026 (Q1, D12): a
structural edit (new/removed/reordered chapter, added/removed/changed lesson content) on a `published`
course takes it to `submitted` + `pending`, which removes it from the catalogue through the existing
`published and approved` gate until it is re-approved and published again — with the consequence
stated in the editor before the edit is saved. Metadata-only edits stay allowed on a published course
(F18) and do not change moderation. "Stay live until re-approval" was considered and rejected: the
schema holds one curriculum, so it needs versioned curriculum and is a schema change, not a P10-5
refinement.

**Delivered 2026-11-30 (`d811839`).** `catalogue.reopen_course_review(uuid)` is the transition: guarded
by `identity.can_author_course`, it refuses anything whose moderation is not `approved` with `22023
invalid_state`, writes `submitted` + `pending` + a fresh `submitted_at`, records
`course.rereview_requested` and queues the reviewers' in-app notice, all in one transaction. The
authoring adapter calls it inside the write that needs it — chapter create, rename, reorder and delete,
and lesson create, edit and delete — and only when the course is approved and either published or
submitted, so a structural edit and its re-review cannot be separated and a course already pending is
left alone. The editor's curriculum is editable for `published` and `submitted` courses, it states
before saving that a structural change takes the course out of the catalogue until re-approval while
metadata does not, and it shows the whole decision history through `getModerationHistory`.
`supabase/tests/course_rereview.sql` proves the transition, the audit and notice rows, the owner's
retained access, the catalogue gate, the refusals (another instructor, a learner, `anon`, a second
call, a draft) and that a second instructor reads no history.

---

## 6. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | Submission, decision, publish and re-review are **SQL functions**, not adapter-side updates | Every transition here is a state machine with a privilege boundary. The instructor-application work (P10-1) set the precedent, and G1 shows why a policy alone is not enough |
| D2 | `in_review` = `lifecycle_state 'submitted'` + `moderation_state 'pending'`; `approved`/`rejected` are moderation values, not lifecycle ones | The enums already exist and the catalogue gate already reads both columns; adding lifecycle members would rewrite the §6 diagram's other readers |
| D3 | A rejection or a change request returns the course to `draft`, keeping `moderation_state = 'rejected'` / `'changes_requested'` | F13's transition starts at `draft`, and the owner needs an editable course. The last decision survives in the moderation row and the state column |
| D4 | Approval does **not** publish | SN-FS-CM-001 §9 and SN-FS-ADM-001 §2 give publication to staff, and SN-API-105 already checks `approved` plus a published lesson |
| D5 | G1 closes by a `BEFORE INSERT OR UPDATE` guard on `catalogue.courses` that refuses a protected-column change from `authenticated`/`anon` unless the caller is an administrator or course manager — **revised 2026-11-29** from the column-level grant this plan first recorded | Column-level RLS does not exist, but column privileges are also role-based and the publish path shares `authenticated` with the instructor path, so a grant would break SN-API-105. The guard draws the distinction the privilege system cannot and leaves every delivered write path intact (see §5.3) |
| D6 | The reason rule is 10–1000 characters on `reject`/`request_changes`, refused on `approve` | SN-FS-CM-001 F14 says "mandatory reason"; the length mirrors `instructor.decide_application` so the two decision surfaces read alike. `catalogue.course_moderation`'s own check stays as a backstop |
| D7 | A new `submitted_at` column, set by submit and cleared on a decision | The queue's age must not be `updated_at`, which autosave moves, and SN-FS-ADM-001 §6 wants a 48-hour digest |
| D8 | Four new templates at `@1`, queued by the function in the decision's transaction | An unrenderable template dead-letters silently — the failure P10-1 slice D existed to prevent |
| D9 | Thumbnails keep their https link; submission does not require an uploaded thumbnail | P10-4 D5 deferred signed thumbnails; F12 only needs a thumbnail to exist |
| D10 | `submitted_at` joins the G1 guard's protected columns and is cleared by any decision | The queue's age must not be spoofable by the owner, and a decided course is no longer in the queue. `submit_course` and `decide_course` run as their owner, so the guard does not obstruct them (D1) |
| D11 | Slice B takes Q3 as recommended — in-app per submission, no per-submission email — pending the Product Owner's answer; **answered 30 November 2026 as D14 in favour of that behaviour** | The plan's recommendation is the conservative reading of SN-FS-CM-001 §10 and SN-FS-ADM-001 §6, and expressing it as one argument (`p_send_email`) means the other answer is a one-line change, not a redesign |
| D12 | **Q1 answered 30 November 2026:** a structural edit to a published course returns it to `submitted` + `pending` and removes it from the catalogue until it is re-approved and published again | The schema holds one curriculum, so the approved version cannot keep serving while the edit is reviewed. The alternative needs versioned curriculum — a schema change, not a refinement of this step |
| D13 | **Q2 answered 30 November 2026:** publication belongs to Administrator and Course Manager; `moderator` loses the publish route (G5, slice D) | SN-FS-CM-001 §9 names the administrator, SN-FS-ADM-001 §2 adds Course Manager, and neither gives a moderator publication. The guard is application code, so no migration is needed |
| D14 | **Q3 answered 30 November 2026:** a submission notice is in-app per submission, with the existing daily digest carrying the email; no per-submission email to every moderator | SN-FS-ADM-001 §6 already puts the 48-hour reminder on a daily digest, and slice B's `p_send_email = false` becomes the decision rather than a default |
| D15 | **Q4 answered 30 November 2026:** no cooling period before resubmission; completeness and the reviewer's reason are the only gates | SN-FS-CM-001 F13 requires only completeness, the suite specifies no cooling figure for courses (unlike instructor applications), and the moderation history plus the reason carry the guidance |

---

## 7. Security cases (for `supabase/tests/course_moderation.sql`)

| # | Case | Expected |
|---|---|---|
| S1 | Approved instructor submits a complete draft | `submitted` + `pending`, `submitted_at` set, audit row, moderator notice queued |
| S2 | Submit with a missing item (no chapter / empty chapter / no thumbnail / no outcomes / contentless lesson / paid course at zero) | `22023` with `detail = 'readiness'`, nothing changed |
| S3 | A learner, a pending applicant, a revoked instructor, `anon` submits | `42501` |
| S4 | An instructor submits another owner's course | `42501` |
| S5 | An owner writes `moderation_state`/`lifecycle_state`/`submitted_at` directly as `authenticated` | `42501` from the guard, while a title edit still changes 1 row |
| S6 | Approve / reject / request changes as a moderator | state, moderation row and audit row written; owner notice queued |
| S7 | Decision by an instructor or a learner | `42501` |
| S8 | `reject`/`request_changes` with no reason, 9 characters, or 1001 characters; `approve` carrying a reason | `22023` |
| S9 | A second decision on a decided course, or a decision on a `draft` | `22023` `invalid_state` |
| S10 | Publish as a moderator (after G5) | `403`; Course Manager and Admin still publish an approved course |
| S11 | Publish a `submitted` but unapproved course | `409 course_not_approved` (existing behaviour, re-proved) |
| S12 | Structural edit of a published course (per Q1's answer) | returns to `submitted` + `pending`, leaves the catalogue, entitlements untouched |

---

## 8. Slices

| Slice | Content | State |
|---|---|---|
| A | This plan; roadmap row to `IN PROGRESS` with the gate recorded; RESUME-STATE; EXECUTION-LOG | **Delivered 2026-11-28** |
| B | `catalogue.submit_course`, `catalogue.decide_course`, `catalogue.queue_course_notice`, the `submitted_at` column, and `supabase/tests/course_moderation.sql` wired into `verify_local.py` | **Delivered 2026-11-29 (`ddc3ed2`)** as `20261129130000_course_moderation.sql` and its suite, at the Product Owner's request while the gate stays closed. In the local harness only; not applied to the hosted database. The G1 half shipped separately on 2026-11-29 (§5.3) |
| C | `modules/moderation` (or the authoring module extended) with the submit and decision use cases and their ports; `POST /api/v1/instructor/courses/{courseId}/submit` (SN-API-049) and `POST /api/v1/admin/courses/{courseId}/decision` (SN-API-104); the four templates | **Delivered 2026-11-30 (`fae28a4`)** — `modules/moderation` (domain, port, Postgres adapter over `submit_course`/`decide_course`, two use cases), both routes, `canModerate` in the admin guard, and the four `@1` templates. No surface changed; the editor's button and the queue are slice D |
| D | Surfaces: the submit button and review state in the instructor editor, the reviewable queue and decision dialog on `/admin/courses`, the moderation state on the course list; the G5 publish guard narrowed to Admin/Course Manager (Q2, D13) | **Delivered 2026-11-30 (`79beefe`)** — the editor's submit form and review state, `CourseReviewQueue` with its decision dialog behind `decideCourseReview`, `canPublish` used by the publish route, the console action and the console table, and the owner-read policy for the decision note. In the local harness only; not applied to the hosted database |
| E | Re-review path (Q1, D12) and the moderation-history read | **Delivered 2026-11-30 (`d811839`)** — `catalogue.reopen_course_review`, the authoring adapter's structural gate that calls it, the editor's re-review warning and decision history, and `supabase/tests/course_rereview.sql`. **Applied to the hosted database on 2026-11-30** at the Product Owner's instruction (ledger 34 = 34, read back) |
| F | Roadmap `DONE` with SHAs and evidence, this plan to `Delivered`, RESUME-STATE handoff, log closure | **Delivered 2026-11-30** — the roadmap row carries the five code SHAs (`e4ff060`, `ddc3ed2`, `fae28a4`, `79beefe`, `d811839`) and the evidence, this plan is v0.9 `Delivered`, `RESUME-STATE.md` takes the R2 handoff and `EXECUTION-LOG.md` carries the closure. Documentation only: no code, migration or deployment changed |

Each slice is its own commit, and no slice is applied to the hosted database without the Product
Owner's instruction, per the working contract.

---

## 9. Product Owner questions — answered 30 November 2026

The four questions this plan opened were answered by the Product Owner on 30 November 2026, each
taking the plan's recommendation. They are recorded as D12–D15 and are no longer open; the answers
are what slices D–F build to. Only Q2 needs code (slice D); Q3 and Q4 confirm behaviour already
delivered by slice B, and Q1 settles the design slice E will build.

| # | Question | Answer (2026-11-30) | Decision | Effect on the build |
|---|---|---|---|---|
| Q1 | Does a structural edit to a published course take it out of the catalogue until it is re-approved, or must the approved version stay live? The schema has one curriculum, so "stay live" needs versioned curriculum | **Out of the catalogue.** A structural edit on a `published` course sets `submitted` + `pending`, and the existing `published and approved` gate removes it until it is re-approved and published again; the editor states that consequence before the edit is saved. "Stay live" is rejected because it needs versioned curriculum | D12 | Slice E builds the path; a versioned curriculum is out of scope for P10-5 |
| Q2 | Who may publish? SN-FS-CM-001 §9 says administrator; SN-FS-ADM-001 §2 adds Course Manager; the code currently admits moderator too | **Admin and Course Manager.** `moderator` loses the publish route, so the guard matches both role tables | D13 | Slice D narrows `canWrite(actor, 'courses')` (G5); the guard is application code, so no migration is needed |
| Q3 | Is a moderator's submission notice an email digest or in-app only? §10 says "in-app + email digest" for the queue, while §6 of SN-FS-ADM-001 puts the 48-hour reminder on a daily digest | **In-app per submission plus the existing daily digest**; no per-submission email to every moderator | D14 | None — slice B already queues the submission in-app only (`p_send_email = false`, D11), so the answer confirms the delivered behaviour |
| Q4 | Does a rejection need a cooling period before resubmission, as an instructor application does? The suite does not say | **No cooling period.** F13 requires only completeness; the reviewer's reason is the guidance and the history keeps the record | D15 | None — `submit_course` already admits a resubmission from `draft` once the checklist passes, and no cooling setting is read |

---

## 10. Environment and carried forward

| Item | State |
|---|---|
| Migration on the hosted database | The standalone G1 migration `20261129120000_course_review_guard.sql` was applied on 2026-11-29 (`e4ff060`, ledger 31 = 31). **Both remaining P10-5 migrations were applied to the hosted database on 2026-11-30** at the Product Owner's instruction: `20261129130000_course_moderation.sql` and `20261129140000_course_moderation_owner_read.sql` went in as one `begin; … commit;` batch each with its ledger row, and the ledger is **33 = 33** with both versions recorded. The read-back from the database — not the script's exit code — shows the four functions (`validate_course_readiness`, `submit_course`, `decide_course`, `queue_course_notice`), `submit_course` as `SECURITY DEFINER`, the `submitted_at` column and its `idx_courses_review_queue` index, the `course_moderation_owner_read` select policy, the G1 guard now covering `submitted_at`, and execute for `authenticated` on `submit_course`/`decide_course` but not on `queue_course_notice`. A rolled-back probe could not discriminate the owner policy because the hosted history table holds no decision yet (0 rows), so the owner/non-owner cases rest on the local harness, which passes them. **Slice E's migration was applied on 2026-11-30** at the Product Owner's instruction: `20261129150000_course_rereview.sql` went in as one `begin; … commit;` batch with its ledger row, and the read-back shows the ledger at **34 = 34** with all three P10-5 versions recorded; `catalogue.reopen_course_review(uuid)` exists as a `SECURITY DEFINER` function whose definition carries the `course.rereview_requested` audit path and the `queue_course_notice` call; `authenticated` holds EXECUTE on it and no `public` grant remains; and the earlier probes still read the same (five functions, `submitted_at` with its `idx_courses_review_queue` index, the owner-read policy and the G1 guard naming `submitted_at`) |
| Slice B evidence | `npm run db:verify` **exit 0** over **32 migrations** and **nine SQL suites**; `supabase/tests/course_moderation.sql` proves S1–S9 (§7): a complete draft submits with its audit row and moderator notice, five separate F12 refusals leave five courses untouched, a learner/applicant/revoked instructor/foreign owner/`anon` is refused, the reason rule refuses absent, 9-character and 1001-character reasons and a reason on approval, a decision on a draft or a decided course is `22023`, request-changes returns the course to draft with its history/audit/notice, resubmit-then-approve leaves it `submitted` + `approved`, and a moderator cannot approve their own course. No TypeScript changed, so no typecheck, lint or unit run was needed |
| Browser check | **Not possible in the cloud shell**; no surface will be claimed as observed |
| Publish reachable through the API | Slice B let the database reach `approved` and slice C put SN-API-104 in front of `decide_course`, so a moderator's approval now unblocks SN-API-105's existing `moderation_state = 'approved'` precondition. The path is still not reachable from a screen, because no button submits a course and no queue offers a decision until slice D — the remaining gap is a surface, not an endpoint |
| Slice C evidence | `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npx vitest run --coverage` **exit 0** at **29 files / 470 tests** with the 80% thresholds met, including a new `tests/unit/moderation/moderation.test.ts` and the four course templates in `tests/unit/notifications/templates.test.ts`. No SQL changed, so `npm run db:verify` was not re-run. No surface changed, so no browser check applies |
| Slice D evidence | `npm run db:verify` **exit 0** over **33 migrations** and **nine SQL suites**, including the new `20261129140000_course_moderation_owner_read.sql` and two cases in `course_moderation.sql`: the owner reads both decisions on their own course with the change-request reason, and a second instructor reads none. `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npx vitest run --coverage` **exit 0** at **30 files / 477 tests** with the thresholds met, including the two review reads in `tests/unit/moderation/moderation.test.ts` and the new `tests/unit/admin/guard.test.ts` pinning that a moderator reviews but does not publish; `npm run build` **exit 0** with the editor and both console pages in the route table. **Not run:** no browser exists in this shell, so the submit button, the review state, the queue, the dialog and the hidden publish form were not seen rendered — they are the markup contract, not an observation |
| Slice E evidence | `npm run db:verify` **exit 0** over **34 migrations** and **ten SQL suites**, including the new `20261129150000_course_rereview.sql` and `supabase/tests/course_rereview.sql` (the transition, audit and notice rows, retained entitlement, the catalogue gate, four refusals, a draft refusal, the owner/staff history and the closing approval). `npx tsc --noEmit` **exit 0**; `npm run lint` **exit 0** (0 errors, the same 7 warnings); `npx vitest run --coverage` **exit 0** at **30 files / 479 tests** with the thresholds met, including the history read. `npm run build` **exit 0**. **Not run:** no browser exists in this shell, so the editor's re-review warning and history list were not seen rendered. `20261129150000_course_rereview.sql` was **applied to the hosted database on 2026-11-30** at the Product Owner's instruction — the hosted ledger is **34 = 34** and the function was read back |
| Slice F evidence (closure) | **Documentation only, 2026-11-30:** the roadmap row moved to `DONE` with the five code SHAs and the per-slice evidence, this plan to v0.9 `Delivered`, and `RESUME-STATE.md` plus `EXECUTION-LOG.md` took the handoff. **No command was run and none was needed**, because no code, migration, test, database or deployment changed in this slice; the evidence the row cites is the per-slice verification already recorded above and in `RESUME-STATE.md` §3 (34 migrations and ten SQL suites, `npx tsc --noEmit`, lint at 0 errors with the same 7 warnings, 30 files / 479 tests, `npm run build`, and the hosted ledger read back at **34 = 34**). **Carried forward:** no browser in this shell, so no surface is claimed as observed; the hosted `catalogue.course_moderation` holds no decision yet, so the owner-read and re-review paths rest on the local suites; and a versioned curriculum stays out of scope, so Q1/D12 leaves the structural-edit consequence as delivered. **Next (recorded at closure):** P10-6 and P10-7, both then `DEFERRED-R2`. **Both have since closed:** P10-6 was delivered on 2026-12-01 (`DONE`, `68463e0`) and P10-7 is `CLOSED` as superseded by the delivered P10-2 analytics on 2026-12-01 (`05e5a99`) |
| Product Owner questions | **Q1–Q4 answered 30 November 2026** (v0.5, §9), each taking the plan's recommendation and recorded as D12–D15: the course leaves the catalogue on a structural edit (Q1), publication is Administrator + Course Manager (Q2), submission notices are in-app with the daily digest (Q3), and no cooling period follows a rejection (Q4). Documentation only — no code, migration, endpoint or surface changed, so no command was needed. Slices D–F stay held behind the R2 gate |
| G1 window | **Closed in the repository on 2026-11-29** (`e4ff060`) by `20261129120000_course_review_guard.sql` and proven by `supabase/tests/course_review_guard.sql`. **Applied to the hosted database the same day** at the Product Owner's instruction: the trigger, function and grants were read back, the ledger is 31 = 31, and a rolled-back probe as `authenticated` answered `42501 course_review_columns_are_managed` for both review columns while an ordinary subtitle edit still changed one row |
