# Instructor Dashboard — P10-2 Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-IAD-001 |
| Title | P10-2 Instructor Dashboard Scoped to Ownership — Implementation Plan |
| Version | 0.1 |
| Status | Delivered — slices A–E landed 23 November 2026 |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 23 November 2026 |
| Authority | [SN-FS-IM-001](../05-FUNCTIONAL-SPECIFICATIONS/INSTRUCTOR-MANAGEMENT.md) §4 F09/F10, §5 SN-BR-203, §12 criterion 4; SN-FR-057; SN-API-042/051 |
| Related | [SN-FS-CM-001](../05-FUNCTIONAL-SPECIFICATIONS/COURSE-MANAGEMENT.md) (the course rows it reads), SN-UIS-001 §2.3/§7, SN-API-001 §3.5, SN-DBD-001 |
| Predecessor | [SN-IAP-001](P10-1-INSTRUCTOR-APPLICATION-PLAN.md) (P10-1, `DONE`) |

---

## 1. Purpose and entry condition

P10-2 gives an approved instructor the operational overview the suite requires: the courses they own, the
learners enrolled in those courses with a progress figure, and their own aggregate counts
(Roadmap P10-2, "Instructor sees only own courses, students, metrics"). The single property under test is
ownership: SN-FS-IM-001 §5 SN-BR-203 says an instructor "may only access courses they own and aggregate data
for learners in those courses", and §12 criterion 4 says another instructor's course list, students or
earnings must not load.

**Entry condition.** P10-1 is `DONE`: an approved instructor profile exists, `/instructor` serves the
application status page, and the ownership policies on `catalogue.courses` already exist. The roadmap row
carried `DEFERRED-R2`; the Product Owner's instruction to start P10-2 on 23 November 2026 is what lifts it.

**Exit condition.** The three surfaces read only owned data, `GET /api/v1/instructor/courses` and
`GET /api/v1/instructor/analytics` answer with the scoped figures, a SQL suite proves the cross-instructor
refusal, and the unit suite covers the refusals.

---

## 2. Authority map

| Requirement | Source | Slice |
|---|---|---|
| F09 own-course analytics: enrolments, completions, average progress | SN-FS-IM-001 §4 F09 | B, C, D |
| F10 student list: learners in owned courses with progress percentage only | SN-FS-IM-001 §4 F10, §5 SN-BR-203 | B, C, D |
| Owned-courses list (lifecycle, moderation, lessons, learners) | SN-FS-IM-001 §4 F09; SN-API-042 | B, C, D |
| Analytics endpoint scoped by ownership | SN-API-051, SN-FR-057 | C |
| Instructor surfaces: Overview, Courses, Students | SN-UIS-001 §2.3, §7 | D |
| Ownership enforcement | SN-FS-IM-001 §5 SN-BR-203, §8 permissions; existing `courses_read`/`can_view_course` policies | B |

The roadmap's Authority column names SN-MOD-007. SN-MOD-007 owns the course rows and the authoring lifecycle
(SN-FS-CM-001); the dashboard's own requirements are SN-FS-IM-001 F09/F10 and SN-FR-057. Both are cited here
and the roadmap cell is left as the owner wrote it.

---

## 3. What already exists (read from the repository on 23 November 2026)

| Piece | Where | State |
|---|---|---|
| `catalogue.courses.owner_account_id`, `owner_type = 'instructor'` | `20261116090004_catalogue.sql` | Present; the ownership key every read below filters on |
| `identity.can_view_course` — allows the owner, staff, or a published+approved course | `20261116090007_rls.sql` | Present; an instructor already sees their own drafts |
| `instructor.instructor_profiles` (+ `is_public_instructor`, `owns_instructor_profile`) | `20261116090003_instructor.sql`, RLS | Present |
| `enrolment.enrolments`, `enrolment.course_progress` (`percent`, `completed_at`) | `20261116090005_enrolment.sql` | Present; `course_progress` is refreshed by trigger |
| `enrolments_staff_read`, `course_progress_staff_read` | RLS | Staff only — **instructors cannot read them**, so F10 needs a definer projection |
| `modules/instructor` domain/ports/adapters/application | `modules/instructor/**` | Present from P10-1; the module this step extends |
| `/instructor` application status page | `app/(learner)/instructor/page.tsx` | Present; approved accounts see status, not a dashboard |
| Actor `instructorStatus`, capability `course.author_own` | `lib/auth/actor.ts` | Present |

**Not present:** any instructor dashboard, course list or student list, `GET /api/v1/instructor/courses`,
`GET /api/v1/instructor/analytics`, or an ownership-scoped projection over enrolments and progress.

---

## 4. The gap the SQL closes

`enrolment.enrolments` and `enrolment.course_progress` are readable only by the learner who owns the row and
by `admin`/`course_manager` (`enrolments_staff_read`, `course_progress_staff_read`). Lifting the policies to
include "the instructor who owns the course" would widen two of the busiest tables for every reader; a
`security definer` projection keeps the widening inside one function per answer and makes the ownership
filter reviewable in one place — the same shape `instructor.public_profile` already uses.

Three functions, all `security definer`, `stable`, `set search_path = public, pg_temp`, granted to
`authenticated` only (revoked from `public`/`anon`):

- `instructor.require_approved()` — raises `42501 forbidden` unless `auth.uid()` holds an `approved`
  `instructor_profiles` row. Every read below calls it first, so the surface cannot be reached by an
  applicant, a revoked instructor or a plain learner.
- `instructor.my_courses()` — owned, non-deleted courses with lifecycle, moderation, published date, published
  lesson count, live enrolment count, completion count and average progress. Newest activity first.
- `instructor.my_analytics()` — one `jsonb` object: course totals by state, distinct learners across owned
  courses, completions, and the average progress across those learners.
- `instructor.my_students(p_course uuid, p_limit int)` — learners enrolled in owned courses (optionally one
  course), with display name, course, progress percent, enrolment and completion instants. No email, no
  contact field, no lesson-level history.

All filters are `owner_account_id = auth.uid()` inside the function; no identifier that selects the owner
arrives from the client.

---

## 5. Slices

Each slice is one commit with its roadmap/log update, in this order.

### A. Open the step (documentation only)

This plan, the roadmap row `DEFERRED-R2` → `IN PROGRESS`, the R2 paragraph and §3 row in RESUME-STATE, and the
EXECUTION-LOG entry.

### B. Ownership-scoped read functions

One migration (`supabase/migrations/2026<date>_instructor_dashboard.sql`) with the four functions in §4, plus
`supabase/tests/instructor_dashboard.sql` wired into `supabase/tests/verify_local.py`:

- instructor A sees only A's course, learner count and student rows; instructor B sees only B's;
- a learner, an applicant with no profile, a revoked instructor and an anonymous role are refused with
  `42501`;
- the student projection carries no email column and no revenue column;
- a course filter the caller does not own returns no rows rather than another instructor's rows;
- `my_analytics` counts only owned courses.

### C. Module and the two endpoints

`modules/instructor` gains `domain/dashboard.ts`, three port methods (`myCourses`, `myAnalytics`, `myStudents`)
and their adapter reads, plus `application/dashboard.ts` use cases that validate the course id and the limit
before calling the database:

- `GET /api/v1/instructor/courses` (SN-API-042) → `401`, `403 instructor_not_approved`, `200 { courses }`.
- `GET /api/v1/instructor/analytics` (SN-API-051) → `401`, `403 instructor_not_approved`,
  `200 { analytics }`.
- The student list has **no new public endpoint** — SN-API-001 defines none for it, and the page calls the use
  case directly, exactly as `/instructor` already calls `getMyApplication`.

Unit tests cover the refusals, the limit and id validation, the empty list and the ownership pass-through.

### D. Surfaces

- `/instructor` — for an approved instructor the page becomes the Overview: counts (courses, published,
  learners, completions), average progress, the owned-course table and a link to Students. Non-approved
  accounts keep the F03 status page unchanged, so P10-1's behaviour is preserved.
- `/instructor/courses` — the SN-API-042 list read server-side: lifecycle and moderation pills, lessons,
  learners, completions, average progress, and a link to the public listing when published.
- `/instructor/students` — the F10 list with a per-course filter, display name, course, progress bar and
  completion state; no contact details.
- The learner shell's sidebar gains Overview / Courses / Students for an approved instructor, and a
  "Switch to learning" link to `/dashboard` (SN-UIS-001 §2.3). Earnings and Withdrawals are R3 and are not
  rendered.

### E. Evidence and handoff

Roadmap P10-2 → `DONE` with the commit SHAs and an evidence paragraph; RESUME-STATE takes the P10-3 position;
this plan's status is updated; acceptance results are recorded where the suite puts them.

---

## 6. Decisions recorded rather than invented

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | Which spec owns P10-2? | SN-FS-IM-001 F09/F10 + SN-FR-057 own the dashboard; SN-MOD-007 supplies the course rows | The roadmap cell names SN-MOD-007, while the dashboard's requirements are the instructor module's |
| D2 | Earnings summary on `/instructor` (SN-UIS-001 §7) | **Not rendered** | Revenue, commission and balances are R3 (SN-FS-IM-F09 says "revenue (R3)"; SN-MOD-010 owns it). A zero tile would imply a figure the suite has not defined |
| D3 | What identifies a learner in F10? | Display name, course, progress, completion state | SN-FS-IM-F10 says "progress percentage only" and SN-UIS-001 §7 says "no personal contact details"; the name is not a contact field and the queue already uses display names |
| D4 | Actions on `/instructor/courses` (SN-UIS-001 §7 lists edit, submit, unpublish) | Read-only in P10-2 | Editing is P10-3 (authoring/autosave) and submission/moderation is P10-5. Rendering disabled controls would promise behaviour that does not exist |
| D5 | A public endpoint for the student list | None added | SN-API-001 defines no instructor-students endpoint; the surface reads the use case server-side, the same pattern as `/instructor` |
| D6 | Deeper analytics | P10-7 stays deferred | P10-2 delivers F09's own-course figures (enrolments, completions, average progress). Ratings need R4 reviews and revenue needs R3; neither is faked |
| D7 | Revoked or applicant access to the dashboard | `403 instructor_not_approved`; the status page remains | SN-FS-IM-F09/F10 are approved-instructor functions, and SN-BR-201 grants status only by administrative action |
| D8 | Course list membership | `owner_account_id = auth.uid()`, `owner_type = 'instructor'`, not deleted | SN-BR-203/SN-BR-310: ownership is per account and never transfers |

---

## 7. Security cases that must pass before the step is DONE

| Case | Expected |
|---|---|
| Instructor A reads courses | Only A's rows; B's course id absent |
| Instructor A passes B's course id to the student projection | No rows, never B's learners |
| Instructor A reads analytics | Counts cover A's courses only |
| Plain learner calls either endpoint | `401` without a session; `403 instructor_not_approved` with one |
| Applicant or revoked instructor calls the functions | `42501 forbidden` |
| Anonymous role calls the functions | `42501` (no `anon` grant) |
| Student projection payload | No email, phone or revenue field |
| Analytics and student counts | Exclude cancelled enrolments; a learner enrolled in two owned courses counts once in the learner total |
| Deleted course | Excluded from the list and from every count |

---

## 8. Acceptance mapping (SN-FS-IM-001 §12)

| Criterion | Demonstrated by |
|---|---|
| 3. Approval enables the instructor dashboard | D renders the Overview for an approved account; an applicant sees the status page |
| 4. An instructor cannot load another instructor's course list, students or earnings | B's SQL suite names both accounts; C's unit tests pin the refusal mapping; no earnings surface exists until R3 |

---

## 9. Out of scope

Course creation and editing (P10-3), media and resources (P10-4), submission and moderation (P10-5), deeper
analytics (P10-7), earnings, withdrawals and bank accounts (R3), messaging (beyond R4), and any change to the
lesson read path, the catalogue or the application workflow.
