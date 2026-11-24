# Instructor Course Authoring — P10-3 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-ICA-001 |
| Title | P10-3 Instructor Course Authoring with Autosave and Validation — Implementation Plan |
| Version | 0.1 |
| Status | Delivered — slices A–E landed 24 November 2026 |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 24 November 2026 |
| Authority | [SN-FS-CM-001](../05-FUNCTIONAL-SPECIFICATIONS/COURSE-MANAGEMENT.md) §4 F01–F04, F11, F12, §5 SN-BR-303/305/310, §7, §9; SN-API-043…048 |
| Related | [SN-FS-IM-001](../05-FUNCTIONAL-SPECIFICATIONS/INSTRUCTOR-MANAGEMENT.md) §4 F06/§9 (the authoring capability approval grants), SN-UIS-001 §7, SN-API-001 §3.5, SN-DBD-001 §4.4 |
| Predecessor | [SN-IAD-001](P10-2-INSTRUCTOR-DASHBOARD-PLAN.md) (P10-2, `DONE`) |

---

## 1. Purpose and entry condition

P10-3 lets an approved instructor author the courses they own: create a draft, edit its metadata, build its
chapter and lesson structure, see the draft save itself, and see exactly what still blocks submission
(Roadmap P10-3, "Incomplete course cannot be submitted").

**Entry condition.** P10-1 and P10-2 are `DONE`. An approved instructor profile exists, `/instructor`,
`/instructor/courses` and `/instructor/students` render, and the ownership policies that make an instructor
the author of `owner_account_id = auth.uid()` rows already exist in the database. The roadmap row carried
`DEFERRED-R2`; the Product Owner's instruction to start P10-3 on 24 November 2026 is what lifts it.

**Exit condition.** SN-API-043…048 answer for an approved instructor, every write is refused for anyone else,
the editor autosaves draft metadata and lesson content with a visible save state, the validation checklist
matches SN-BR-303 and §7, and a SQL suite plus unit tests pin the ownership and validation refusals.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F01 create a course draft (instructor owner type) | SN-FS-CM-001 §4 F01; SN-API-043 | B, C, D, E |
| F02 edit metadata (subtitle, description, outcomes, requirements, thumbnail, promo) | SN-FS-CM-001 §4 F02; SN-API-044 | C, D, E |
| F03 create, rename, reorder, delete chapters (deletion draft-only) | SN-FS-CM-001 §4 F03; SN-API-045/046 | B, C, D, E |
| F04 create and edit lessons of type video, text, image, resource | SN-FS-CM-001 §4 F04; SN-API-047/048 | B, C, D, E |
| F11 autosave drafts with visible save state | SN-FS-CM-001 §4 F11 | D |
| F12 validation checklist blocking submission | SN-FS-CM-001 §4 F12, §5 SN-BR-303, §7 | C, D |
| Instructor edits only owned courses | SN-FS-CM-001 §5 SN-BR-310, §9 | B, C |
| Published metadata editable, curriculum frozen | SN-FS-CM-001 §6 guards; existing adapter states | C |
| Authoring is an approved-instructor capability | SN-FS-IM-001 §4 F06, `course.author_own` | C, E |

The roadmap row's Authority cell reads `SN-FS-CM-F01…`; it is left as the owner wrote it. The R2 half of
SN-FS-CM-001 is what this step implements; F05/F06 (uploads) are P10-4, F13 (submission) and F14/F18
(moderation and re-review) are P10-5.

---

## 3. What already exists (read from the repository on 24 November 2026)

| Piece | Where | State |
|---|---|---|
| `catalogue.courses.owner_type/owner_account_id`, chapters, lessons | `20261116090004_catalogue.sql` | Present |
| `courses_instructor_insert` — instructor insert must be own account, draft, approved profile | `20261116090007_rls.sql` | Present; already the create gate |
| `courses_author_update`, `chapters_author_write`, `lessons_author_write` via `identity.can_author_course` | RLS | Present; ownership enforcement needs no new policy |
| `identity.can_author_course` — staff (admin/course_manager) or the owning account | RLS | Present; **did not test approval status**, so a revoked instructor kept the write path — tightened in slice B |
| `modules/authoring` — domain, port, Postgres adapter, use cases, 33 unit tests | `modules/authoring/**` | Present from P6; platform-only create, and the metadata/curriculum use cases this step reuses |
| `admin.record_audit(...)` | `20261116150000`, `20261123120000` | Present but **staff-only**, so an instructor write would raise `42501` |
| `/admin/courses/[courseId]` editor and its actions | `app/admin/**` | Present; the markup and use cases the instructor editor follows |
| `/instructor`, `/instructor/courses`, `/instructor/students` | `app/(learner)/instructor/**` | Present; the course list is read-only |
| `LessonFields` | `components/admin/lesson-fields.tsx` | Present; shared lesson input markup |
| Actor `instructorStatus`, capability `course.author_own` | `lib/auth/actor.ts` | Present |

**Not present:** instructor create/edit endpoints (SN-API-043…048), an instructor editor surface, autosave,
a readiness/validation function, and any audit path an instructor may use.

---

## 4. The two gaps the SQL and the module close

**4.1 Audit.** `admin.record_audit` refuses every non-staff actor (`42501`), so the existing authoring
adapter's `record()` would abort an instructor's write after the row had been changed in the same
transaction. A new `security definer` function, `admin.record_course_audit(p_action, p_target_type,
p_target_id, p_course, p_before, p_after)`, takes the actor from `auth.uid()`, requires
`identity.can_author_course(p_course)` — the same helper the write policies use — and inserts the entry.
Staff keep it too, because `can_author_course` includes admin and course_manager.

**4.1a Revocation.** `identity.can_author_course` tested ownership alone, so a revoked instructor whose
course still carried their account id could keep editing it. It now requires an `approved` instructor
profile for the owner path (staff unchanged), which is SN-FS-IM-F12's revocation applied where the write
policies read it. The route gate in slice C still answers `403 instructor_not_approved` rather than a
silent zero-row update.

**4.2 A cross-owner write that would otherwise report success.** The adapter's `loadState` reads the course
under RLS. Another instructor's *published* course is readable (`can_view_course` allows published+approved),
so `updateCourse` would run an UPDATE that matches zero rows and answer `ok: true`. `loadState` therefore
also reads `identity.can_author_course(id)` and every write answers `not_found` when it is false — a
defence the admin console gets for free and the instructor surface cannot do without.

Nothing else moves in SQL: the insert policy, the update/curriculum policies and the lifecycle guards are
already correct. The step adds no table, column or policy.

---

## 5. Slices

Each slice is one commit with its roadmap/log update, in this order.

### A. Open the step (documentation only)

This plan, roadmap P10-3 `DEFERRED-R2` → `IN PROGRESS`, the R2 paragraph and §3 row in RESUME-STATE, and the
EXECUTION-LOG entry.

### B. Audit function, ownership guard and the SQL suite

- `supabase/migrations/20261124120000_instructor_authoring.sql`: `admin.record_course_audit` as §4.1, granted
  to `authenticated` only.
- `supabase/tests/instructor_authoring.sql` wired into `supabase/tests/verify_local.py`, proving: an approved
  instructor may insert an instructor-owned draft; the same account may not insert a platform course, another
  account's owned course, or a course while pending/revoked; chapters and lessons write only on owned
  courses; the audit function records for the owner and refuses a foreign course with `42501`; the actor
  recorded is `auth.uid()` and never an argument.

### C. Module, readiness and the six endpoints

- `modules/authoring` gains an owner kind on `CreateCourseInput`, `isApprovedInstructor(actorId)` on the port,
  the `can_author` guard in the adapter's `loadState`, the audit call switched to `record_course_audit`, and
  `application/instructor-authoring.ts`:
  - `createInstructorCourse(actorId, body)` — refuses an unapproved actor before any write, then reuses the
    F01 validation with `owner: 'instructor'`;
  - `courseReadiness(course)` in the domain — the F12 checklist from SN-BR-303 and §7.
- `AuthoringCourse` carries `accessType` and `priceMinor` so the checklist can evaluate the price rule.
- Routes, each `401` without a session, `403 instructor_not_approved` for an unapproved account, ownership
  enforced by RLS and the adapter guard:
  - `POST /api/v1/instructor/courses` (043), `PATCH …/{courseId}` (044),
  - `POST …/{courseId}/chapters` (045), `PATCH …/{courseId}/chapters/reorder` (046),
  - `POST …/{courseId}/chapters/{chapterId}/lessons` (047), `PATCH …/{courseId}/lessons/{lessonId}` (048).
- Unit tests: the approval refusal, the owner kind, the readiness checklist item by item, and the existing
  authoring suite kept green after the port change.

### D. Surfaces

- `/instructor/courses` gains "New course" and per-row "Edit" links.
- `/instructor/courses/new` — the F01 form (title, category, level, language) and a server action that creates
  the draft and opens the editor.
- `/instructor/courses/[courseId]` — the editor: metadata form that **autosaves** (debounced PATCH, visible
  `Saving… / All changes saved / Not saved` state with an `aria-live` region), the live F12 checklist, and the
  curriculum: add/rename/move chapters, add/edit lessons with the shared field component, delete only while
  the course is a draft. Lesson content autosaves on the same contract (048).
- Server actions for the structural operations SN-API-001 gives no endpoint for (chapter and lesson deletion),
  each guarded by the approved-instructor check and the existing draft-only rule.
- The page states that submission for review arrives with P10-5; no disabled submit button is rendered.

### E. Evidence and handoff

Roadmap P10-3 → `DONE` with the commit SHAs and an evidence paragraph; RESUME-STATE takes the P10-4 position;
this plan moves to `Delivered`.

---

## 6. Decisions recorded rather than invented

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | Which spec owns P10-3? | SN-FS-CM-001 F01–F04/F11/F12 own authoring; SN-FS-IM F06 grants the capability | The roadmap names SN-FS-CM-F01…, and instructor authoring is the R2 half of that spec |
| D2 | Access type and price on an instructor course | Created `free` with `price_minor = 0`; F07/F08 are not exposed | Paid courses, prices and the payment path are R3; an instructor cannot price a course before there is an order path. The checklist still evaluates the price rule |
| D3 | Thumbnail and promo media | An https link, as the admin editor already accepts | F05's upload pipeline with validation and processing states is P10-4; the link field is F02's, and inventing an uploader now would duplicate P10-4 |
| D4 | Submission (F13, SN-API-049) | Not built; the checklist is | P10-5 is submission, moderation and re-review. P10-3's done-when is that an incomplete course *cannot be submitted*, which is the checklist plus a course state that no caller can submit |
| D5 | What autosaves | Course metadata and lesson content | F11 says "autosave drafts". Chapter titles, reorder and deletion stay explicit, because they are structural and move the publication review boundary (F18) |
| D6 | Save-state contract | Debounced PATCH, `aria-live` text, and a stated failure with retry on the next edit | F11 requires a *visible* save state; silence would be a hidden failure |
| D7 | Deletion endpoints | None; deletion is a server action | SN-API-001 lists 043…048 only. The admin console already deletes through actions, so the instructor editor follows the same pattern rather than inventing a DELETE contract |
| D8 | Can a revoked instructor still author? | No — `403 instructor_not_approved` on every route and page, and `can_author_course` now requires an approved profile | SN-FS-IM-F12 revokes the authoring capability; enforcing it in the helper means the write policies agree with the route, so neither layer alone is trusted |
| D9 | Audit trail | One `admin.record_course_audit` per write, actor from `auth.uid()` | SN-BR-701 requires an entry and the staff function refuses instructors; the scoped function reuses the same `can_author_course` helper as the policies |
| D10 | Editing a published course | Metadata editable, curriculum frozen | The existing lifecycle guards are SN-FS-CM §6's; the instructor surface keeps them rather than widening them |

---

## 7. Security cases that must pass before the step is DONE

| Case | Expected |
|---|---|
| Instructor A creates a course | `owner_type = 'instructor'`, `owner_account_id = A`, draft |
| Instructor A patches instructor B's course | `404 not_found` (adapter guard), zero rows changed |
| Instructor A adds/moves/deletes a chapter or lesson on B's course | `404`, nothing written |
| Instructor A posts a platform or foreign-owner course insert | Refused by `courses_instructor_insert` (`42501`) |
| Applicant, revoked instructor or plain learner posts a write | `403 instructor_not_approved` |
| No session | `401 unauthenticated` |
| Cross-site POST/PATCH | `403 forbidden` before any write |
| Instructor write audit | One entry with `actor_account_id = auth.uid()` and the scoped course |
| Published course metadata edit | Allowed; curriculum write refused `409 conflict` |
| Readiness on an incomplete draft | Not ready, with the blocking items named |
| Readiness on a complete draft | Ready |

---

## 8. Acceptance mapping

| Criterion | Demonstrated by |
|---|---|
| SN-API-001 §3.5's instructor authoring routes exist and are ownership-scoped | C's routes plus B's suite |
| SN-FS-CM §12 criterion 2 — submitting an incomplete course is blocked with a specific, linked checklist | C's readiness function and D's checklist surface |
| SN-FS-CM §7's content rules | C's validation (already in the use cases) and the readiness items |
| SN-FS-CM §6's lifecycle guards | B's suite and C's adapter guard |

---

## 9. Out of scope

Media upload and processing (P10-4), submission, moderation and re-review (P10-5), pricing and paid access
(R3), instructor analytics beyond P10-2 (P10-7), CMS pages (P10-6), and any change to the learner read path,
the catalogue or the notification system.
