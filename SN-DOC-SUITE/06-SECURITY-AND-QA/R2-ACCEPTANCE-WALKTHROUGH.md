# R2 Acceptance Walkthrough — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ACC-002 |
| Title | R2 Acceptance Walkthrough Run Sheet |
| Version | 1.0 |
| Status | Partial run — Flow A substantially complete, plus A.10 on 3 December 2026 decided as admin R (deviation D10); **Flow B complete** (B.1 run 3 December 2026 as a learner — deviation D11); **Flow C complete except C.5 and C.7–C.8** (C.1–C.4, C.9, C.10, C.12 observed; C.7–C.8 blocked, no moderator account); **Flow D run 3 December 2026** — D.1 (admin half), D.3–D.10 PASS, D.2 blocked (no moderator account); **A1 reinstated 3 December 2026** — the correction was applied to the hosted database and re-verified on the deployment (D.11 PASS; deviation D7 closed); **D13 closed 3 December 2026** — the cooling-period migration was applied to the hosted database (ledger **36 → 37**) and the deployment then reported the decision instant (`reapplyAfter 2027-01-02T09:47:07.486Z`); **the reviewer account exists as of 3 December 2026** — the project's first `moderator` (`identity.role_assignments`), created at the Product Owner's instruction, so C.7, C.8 and D.2 are unblocked; **C.7 and D.2 were then run the same day at 12:13 UTC and both `PASS`** — a moderator's publish and a reviewer's revoke are refused on real targets and change nothing — while C.8 stays `NOT RUN`; **C.5 was run at 12:22 UTC the same day and `PASS`** (an approved but unpublished course is absent from `/courses`, from the catalogue API and at its own detail URL, with a published course as the positive control); **C.9 was run end to end at 12:33 UTC and `PASS`** — a structural edit by A1 returned the course to `submitted` + `pending` with a fresh `submitted_at`, unlisted it, wrote the first `course.rereview_requested` row and a reviewer notice, and the entitled learner still opened the lesson (`200`); M then approved and the new Course Manager account published it back at 12:47 UTC, so the walkthrough course is `published` / `approved` again and listed |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 2–3 December 2026 |
| Related | SN-REL-001 §4, SN-QG-001 §3.1–§3.7, SN-IAP-001, SN-ICA-001, SN-IAD-001, SN-CMS-001, SN-TC-001, SN-ACC-001 |

---

## 1. PURPOSE

SN-REL-001 §4 defines six acceptance criteria for Release 2, the instructor marketplace. Four roadmap steps
delivered them — P10-1 (application and review), P10-3 (authoring), P10-5 (submission, moderation and
re-review) and P10-2 (the ownership-scoped dashboard) — and each of those steps was closed with the same note
attached: **no surface was ever opened in a browser**, because the cloud shell has none.

So the R2 criteria are argued today from SQL suites, unit tests and route tables. This document is the script that
turns them into observations: what to open, as whom, what to do, what must appear, and what to capture.

**Status rule.** A criterion becomes `PASS` only when its steps below are `PASS` or `N/A` with a recorded reason, and
the §8 table is filled. Until then the criterion stays `NOT RUN` — not "probably fine".

This file is the R2 sibling of [SN-ACC-001](ACCEPTANCE-EVIDENCE.md), the R1 run sheet, and it follows the same
rules: one tester, recorded clock times, evidence captured as you go, and a deviation recorded in §8 rather than
smoothed over.

---

## 2. HOW TO RUN THIS

1. **One browser, four accounts, one sitting.** The flows depend on each other in order: an approved application
   creates the instructor profile (A), the profile authors a course (B), a submitted course is decided (C), and an
   approved instructor with a published course is revoked (D). Run A → B → C → D in that order.
2. **Use a private window**, so the applicant, learner and staff sessions do not share a cookie jar. Sign out between
   roles rather than opening a second tab in the same profile.
3. **Record for every step**: the clock time, the URL as it appears in the address bar, the status and the exact text
   seen. A screenshot must show the URL (or the status) in the same frame as the result it proves — the rule SN-ACC-001
   §2 applies here too.
4. **Never mark `PASS` on a step you did not do**, or on text that differs but "looks fine". Record it in §8 and
   leave the criterion `FAIL` until it is explained.
5. **Granting a staff role is the Product Owner's instruction, not the tester's convenience.** In the R1 sitting that
   instruction was given explicitly (SN-ACC-001 §6). Ask for it before any `/admin` step, and record that it was given.

### 2.1 Accounts and preconditions

| Needs | Why | Note |
|---|---|---|
| Verified applicant A1 | Flow A submission, approval, then flow B and D | Its approval is what creates the instructor profile |
| Verified applicant A2 | Flow A's rejection arm, then re-apply | **One account cannot serve both arms**: a rejection starts the 30-day cooling period (`instructor.reapply_cooling_days`), so A1 would be refused a submission for a month. Use A2 for `reject` |
| Reviewer account (M) | Flow A decisions, flow C queue and decisions | **Created 3 December 2026 at the Product Owner's instruction** (the instruction §2 rule 5 requires, given for this account): `moderator.r2@this-domain-does-not-exist-12345.com`, account `76abffc5-7b2e-434c-b926-f44abe3b89b9`, role `moderator` only, profile provisioned by `trg_provision_account`, address confirmed. A domain that cannot exist plus `email_confirm: true`, so no mail is sent. The password was set at creation and is **not recorded in this repository or in a transcript** (AGENTS.md: no secrets); the owner rotates it with `PUT /auth/v1/admin/users/{id}` before a sitting. Role `moderator` rather than `course_manager` on purpose: `canPublish` and `canRevokeInstructor` both exclude it, which is what C.7 and D.2 test |
| Course Manager account (CM) | Flow C publish after a re-review (C.9/C.10) and the restore any C.9 run needs | **Created 3 December 2026 at the Product Owner's instruction** — `manager.r2@this-domain-does-not-exist-12345.com`, account `7cfe7b82-e815-4329-8be8-c75e9a41d800`, role `course_manager` only, provisioned by `trg_provision_account`, address confirmed, no mail sent. Separate from M so C.7's evidence stays true: a `moderator` is still refused publishing. Measured: `POST …/publish` with `{action:"publish", reason}` answered **`200`** at 12:47:20. Password not recorded in this repository; the owner rotates it with `PUT /auth/v1/admin/users/{id}` |
| Administrator account (R) | Flow C publish, flow D revocation | `admin` role; `moderator`/`course_manager` are refused at revocation by design (`canRevokeInstructor`) |
| Learner account (L), verified and enrolled | Flow C.9 and D.4 — the entitlement that must survive | Must hold an enrolment on the course flow B publishes **before** flow C.9 |

Environment: the deployed application (the R1 sitting used `https://skillnation-v1.vercel.app`); hosted ledger read back
at **36 = 36** on 2026-12-01, which is every migration through both P10-6 CMS versions. Confirm the ledger before the
sitting — a run against a database missing `20261123120000_instructor_application_workflow.sql`,
`20261124120000_instructor_authoring.sql`, `20261129130000_course_moderation.sql` or
`20261129150000_course_rereview.sql` cannot pass any step below.

**This shell cannot run this sheet.** There is no browser here, and no Vercel credential to read function logs. The
document is meant to be executed from a machine with a browser, or by the repository owner.

---

## 3. FLOW A — APPLY (SN-IAP-001; R2 criterion 1)

Endpoints: `POST /api/v1/instructor/applications` (SN-API-040, one route for submit and resubmit),
`GET /api/v1/instructor/applications/me` (SN-API-041), `GET /api/v1/admin/instructors/applications` (SN-API-102),
`POST /api/v1/admin/instructors/applications/{id}/decision` (SN-API-103). Surfaces: `/teach`, `/instructor/apply`,
`/instructor`, `/admin/instructors`.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| A.1 | Signed out, open `/teach` | Value proposition, the 25% default commission (SN-BR-007's at-sale rule), requirements, the three review steps and the CTA | Screenshot with the URL |
| A.2 | Click the CTA signed out | The sign-in route with `/instructor/apply` as the return path; after signing in, the form. Record whether it really returns there — the sheet does not assume it | URL before and after |
| A.3 | As A1, open `/instructor/apply` | Expertise (≤ 5, from four suggestions plus free text), biography with its 80–2,000 counter, ≤ 5 links, identity reference with **no upload** (SN-BR-207), and the required agreement checkbox | Screenshot of the form and the counter |
| A.4 | Submit with an empty field | Per-field error, focus moved to the first rejected field, `aria-invalid` and its described-by text | Screenshot after submit |
| A.5 | Submit a valid application | The success state with revision 1 and state **Submitted**; the in-app notice *We have your instructor application*; `/instructor` showing state, submission date, revision 1 and the expected response (5 days, `instructor.expected_response_days`) | Screenshot of `/instructor`; the notice |
| A.6 | Submit again as A1 | `409 application_open` — the API refuses a second open row (`uq_applications_open`), and the surface says so rather than silently doing nothing | Response body (console or curl) |
| A.7 | As M, `GET /api/v1/admin/instructors/applications?state=submitted` | A1's row with age in the current state, applicant, revision and prior decisions | Response body |
| A.8 | As M, decide `request_changes` with a **9-character** reason | `422 validation_failed`, `detail: reason` — the rule is 10–1,000 characters except on approval | Response body |
| A.9 | As M, decide `request_changes` with a 10+ character reason | State `changes_requested`; notice `instructor_changes_requested@1`; A1's form prefilled with the open revision and the reviewer's note visible; resubmitting advances to **revision 2** with state Submitted | Both surfaces |
| A.10 | As M, decide `reject` on **A2** with a reason; then A2 re-applies | `rejected`; the re-apply is refused `403 cooling_period` with the reapply instant (30 days). The date it reports must be 30 days after the decision | Response body and the surface's message |
| A.11 | As M, decide `approve` on **A1** | State `approved`; notice `instructor_approved@1`; `/instructor` shows the profile link (`profileSlug`); `/instructors/{slug}` answers `200` anonymously and an unknown slug is a `404`. Approval grants instructor capability and makes the dashboard reachable (SN-TEST-082) | Screenshot of the public profile; the API read |
| A.12 | As M, try to decide **M's own** application | `403 forbidden` — nobody reviews their own application (SN-IAP-001 D3, the same prohibition SN-BR-209 places on courses) | Response body |
| A.13 | As a learner or `anon`, call one decision endpoint | `401` with no session, `403 forbidden` with a learner's | Response bodies |

**Why A.11 and A.10 need different accounts.** A rejection starts a cooling period on that account, so an account used
for A.10 cannot reach A.11 for 30 days. A1 → approval, A2 → rejection is the only one-sitting order.

---

## 4. FLOW B — AUTHOR (SN-ICA-001; R2 criteria 2 and 3)

Routes: `/instructor/courses/new`, `/instructor/courses/[courseId]`, and `POST /api/v1/instructor/courses` (043),
`PATCH …/{courseId}` (044), `POST …/chapters` (045), `PATCH …/chapters/reorder` (046),
`POST …/chapters/{chapterId}/lessons` (047), `PATCH …/lessons/{lessonId}` (048) — so `401`, `403 instructor_not_approved`,
ownership `404` and the shared validation/conflict envelopes.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| B.1 | As a learner or a pending applicant, open `/instructor/courses/new` | `403 instructor_not_approved` — an unapproved user cannot author (SN-TEST-084) | Screenshot |
| B.2 | As approved A1, create a course | A draft owned by the instructor (`owner_type = 'instructor'`), and the audit row the authoring adapter writes (`admin.record_course_audit` with `actor_account_id = auth.uid()`) | The editor's URL; the audit row read from `/admin/audit-log` or SQL |
| B.3 | Open the editor `/instructor/courses/[courseId]` | The F12 checklist naming every blocking item — title, outcomes, thumbnail, chapters, non-empty chapters, lesson content, price | Screenshot |
| B.4 | Submit the empty draft | `422` carrying the failing checklist id (`validate_course_readiness`, `detail = 'readiness'`, the id in the HINT) — **an incomplete course cannot be submitted** (R2 criterion 3, SN-TEST-085) | Response body plus the checklist label the page shows |
| B.5 | Edit the title, wait for the idle interval, reload | `Saving…` → `All changes saved` in the `aria-live` region, and the value persisted after reload (SN-TEST-089) | Two screenshots and the reload |
| B.6 | Add two chapters, reorder them, add three lessons, edit a lesson body | Each persists; the curriculum reads in the new order; the lesson body edit autosaves through the same contract (048) | Editor and reload |
| B.7 | Try to attach media | The lesson's https link field accepts a link and offers no native upload for video (P10-4 covers images and resources); a resource lesson shows its stored `resource_size_bytes` | Screenshot |
| B.8 | Open another instructor's course id in the editor | `404`, not an empty editor — another instructor's courses are not authorable. Do not run this against a course of A2's while A2 is mid-edit | Screenshot |
| B.9 | As A1, `PATCH` another instructor's course id | `404` (the adapter reads `can_author_course` in `loadState`, so a readable-but-foreign course answers `not_found` rather than a zero-row `ok`) | Response body |
| B.10 | Complete the checklist and submit | State `submitted`, `moderation_state` pending, a fresh `submitted_at`, audit `course.submit`, and the moderators' in-app notice (email rides the daily digest, Q3/D11) | Both surfaces |
| B.11 | As the owner, read the decisions on the course | The history through the owner-read policy (`course_moderation_owner_read`); staff read the same rows through theirs | `/instructor/courses/[courseId]` history panel |
| B.12 | Delete a published course; edit published metadata | Deletion blocked with archive offered (SN-TEST-087); metadata edit allowed and entitlements unaffected (SN-TEST-088) — both in flow C, after publication | Screenshots |

**B.12 belongs to flow C.** Deleting needs a published course, and publication is flow C's C.6.

---

## 5. FLOW C — MODERATE (SN-CMS-001; R2 criteria 2, 4 and 5)

Surfaces: `/admin/courses?lifecycle=submitted` (the review queue, slice D), the decision dialog, the editor's submit
form and its re-review warning, the history list. Endpoints: `POST …/submit` (SN-API-049),
`POST /api/v1/admin/courses/{courseId}/decision` (SN-API-104), `POST …/publish` (SN-API-105).

| ID | Do | Must observe | Capture |
|---|---|---|---|
| C.1 | As M, open `/admin/courses?lifecycle=submitted` | The queue row: wait in the current state, owner, a curriculum sample and the three most recent decisions | Screenshot |
| C.2 | Open the decision dialog and pick `reject` | Its submit stays disabled until the reason is 10–1,000 characters | Screenshot of the disabled state |
| C.3 | Decide `approve` **with** a reason | Refused — a reason is not accepted on approval (`validation_failed`, `detail: reason`) | Response body |
| C.4 | Decide `approve` plainly | `approved`; notice `course_approved@1`; audit `course.approve`; a new row in `catalogue.course_moderation` with the reviewer, the reason and the decision | Response body plus the history list |
| C.5 | Look at `/courses` before publishing | The course is **absent** — approval does not publish (D4). This is the half of R2 criterion 2 that the paid-course contradiction does not touch | Screenshot |
| C.6 | As R (or M if Course Manager), publish | `200`; the course appears on `/courses` and at `/courses/{slug}` (SN-TEST-086); audit `course.publish` | Screenshots of listing and detail |
| C.7 | As a `moderator`, publish | `403` — publication belongs to Administrator and Course Manager only (`canPublish`, D13) | Screenshot |
| C.8 | As M, approve M's own course | `403 forbidden` (SN-BR-209) | Response body |
| C.9 | As M, edit the chapter structure of that published course, then as **L** open its lesson | **Two things at once**: the course returns to `submitted` + `pending` with a fresh `submitted_at`, leaves `/courses`, writes `course.rereview_requested`, notifies the reviewers — and the already-entitled learner **still opens the lesson**, its payload `200` (SN-FS-CM-F16) | Three screenshots: the queue row, the missing listing, the learner's lesson |
| C.10 | As M, edit only the title of the course it just returned, then re-approve | Title edit alone does **not** re-trigger review; the re-approval clears the queue | Screenshots |
| C.11 | As M, decide a draft course, then decide an already-decided one | `invalid_state` — only submitted rows are decidable | Response bodies |
| C.12 | As L, call the decision endpoint; as `anon`, call it | `401` / `403` — the reviewing roles are `moderator`, `course_manager`, `admin` | Response bodies |

**C.9 is the criterion nobody has observed.** It is R2 criterion 5 end to end, and the R1 sitting found its exact
counterpart as a defect: unpublishing had removed the course from an *entitled* learner (fix `0070bec` and migration
`20261120120000_unpublish_keeps_entitlement.sql`). The same lesson applies here — watch the learner's access, not just
the catalogue.

---

## 6. FLOW D — REVOKE (SN-IAP-001 `instructor.revoke_instructor`; R2 criterion 6)

Endpoint: `POST /api/v1/admin/instructors/{accountId}/revoke`. Surface: `/admin/instructors`, the revocation
dialog on an approved row. Guard: `canRevokeInstructor` — **admin only**; `moderator` and `course_manager` are refused.

| ID | Do | Must observe | Capture |
|---|---|---|---|
| D.1 | As R, open `/admin/instructors` on A1's approved row | The revocation dialog; as M the same row offers **no** dialog | Both screenshots |
| D.2 | As M, call the revoke endpoint | `403 forbidden` — revocation is not a reviewer's action | Response body |
| D.3 | As R, revoke with a **9-character** reason | `403`/`422` per the reason rule — mandatory, 10–1,000 characters | Response body |
| D.4 | As R, revoke with a proper reason | The count of unlisted courses (A1's one published course); profile `revoked`; notice `instructor_revoked@1` with the reason and the count; audit `instructor.revoked` carrying `coursesUnlisted: 1` and `entitlementsRetained: true`; `revoked_at` set and the reason stored | Response body, the notice, the audit row |
| D.5 | Check the public side | `/courses` no longer lists the course; `/courses/{slug}` is gone; `/instructors/{slug}` answers `404` — **revocation unlists** (R2 criterion 6, first half) | Three screenshots |
| D.6 | As **L**, who was enrolled before D.4, open the unlisted lesson | The lesson still opens and its payload answers `200` — **learner access is preserved** (R2 criterion 6, second half; the database does not touch `identity.can_view_course` or `can_read_lesson`) | Screenshot plus the payload response |
| D.7 | As A1, create a course or open the editor | `403 instructor_not_approved`, and the adapter's own gate refuses — `can_author_course` now requires an approved profile, so a revoked instructor loses the write policies too | Screenshot / response body |
| D.8 | As A1, submit a new application | `403 instructor_revoked` — a revoked profile cannot simply re-apply. **Record what happens rather than judging it**: P10-1's D6 (the rejected/revoked profile lifecycle) is an open Product Owner question, so this step's answer is evidence for that question, not a pass/fail of it | Response body |
| D.9 | As R, revoke a pending (unapproved) profile, then revoke A1 a second time | `invalid_state` both times — only an approved profile is revocable | Response bodies |
| D.10 | Look for an un-revoke path | There is none in the API; reinstatement is by re-approval only, and a revoked account's route back is D8's open question. Record what the console offers | Screenshot |

---

## 7. CRITERION AND GATE MAPPING

| SN-REL-001 §4 criterion | Steps | Gate row it feeds | Known limit before the run |
|---|---|---|---|
| 1. A verified user can apply and receive a decision with a reason | A.1–A.13 | SN-QG-001 §3.1 functional | Nothing; the flows exist |
| 2. An approved instructor publishes a free course (**paid course deferred to R3**) | B.1–B.12, C.4–C.7 | §3.1 functional | **The paid half is `N/A` — [SN-DEC-019](../10-PROJECT-CHANGE-AND-RELEASE-LOGS/SN-DEC-019-R2-PAID-COURSE-WAIVER.md), approved 2 December 2026, defers it to R3** because P10-3 D2 keeps every course free until R3's order path exists. The free half is testable (B.1–B.12, C.4–C.7) and is what this criterion is scored on |
| 3. An incomplete course cannot be submitted; blocking issues link to their fields | B.3, B.4 | §3.1 functional | Nothing |
| 4. An instructor cannot access another instructor's courses, students or earnings | B.8, B.9, A.7, C.12 | §3.2 security (RLS suite) | **Earnings have nothing to access**: P10-7 closed as superseded, and F09's revenue stays with P11-3/P11-4 (`DEFERRED-R3`). The courses and students halves are testable; the earnings half is `N/A` until R3 |
| 5. Structural edits to a published course trigger re-review | C.9, C.10 | §3.1 functional | Nothing; the hosted history is empty, so this run would produce its first rows |
| 6. Revocation unlists courses while preserving learner access | D.1–D.10 | §3.1 functional, §3.2 security | Nothing, provided L is enrolled before D.4 |

Also fed by this run, for whichever criteria pass: **§3.5 accessibility** (the forms, dialogs and queue this sheet
opens are the surfaces an axe scan and a keyboard pass would cover — the R1 scan was axe-core 4.10.2 over five pages,
0 violations), **§3.6 data and operations** (the audit rows C.4, C.9 and D.4 produce are the evidence that the
operations trail exists), and **§3.7 documentation** (C.9 and D.6 are the behaviours SN-CMS-001 and SN-IAP-001 describe).

---

## 8. RUN RECORD

Fill this in during the sitting. One row per step; `NOT RUN` is a value, not a blank.

| Step | Clock | Observed | Evidence | Result |
|---|---|---|---|---|
| A.1 | 2026-12-02 | `/teach` renders value proposition, 25% commission (75% to instructor, at-sale rule), requirements, three review steps and the CTA | screenshot of `/teach` | PASS |
| A.2 | 2026-12-02 | Signed out, CTA "Start your application" → `/login?next=/instructor/apply`; after sign-in the session lands on `/`, not `/instructor/apply` — the return path is advertised but not honoured automatically (deviation D1) | URL before/after | OBSERVED — deviation D1 |
| A.3 | 2026-12-02 | `/instructor/apply` shows expertise (4 suggestions + free text, 0/5), biography counter 0/2000 (min 80), up to 5 portfolio links, identity reference with no upload, agreement checkbox | screenshot of the form | PASS |
| A.4 | 2026-12-02 | Empty submit moves focus to the first required field and shows the native "Please fill out this field." message | screenshot after submit | PASS |
| A.5 | 2026-12-02 | Valid submission → `/instructor?ok=Application%20submitted`; state "With the review team", submitted 2 Dec 2026, revision 1, expected response within 5 days | `/instructor` screenshot; notice | PASS |
| A.6 | | | | NOT RUN — the UI never offers a blind second submission: an open application is edited through "Update your application" (revision resubmit). The 409 `application_open` guard could not be exercised without a concurrent double-POST (deviation D4) |
| A.7 | 2026-12-02 | Admin queue `/admin/instructors?state=submitted` shows A1's row: age 0h, applicant Isiaq Bolakale, state Submitted, revision 1, no prior decisions, Review button | queue screenshot | PASS |
| A.8 | 2026-12-02 | "Request changes" with a 9-character reason keeps "Record decision" disabled with "Give a reason between 10 and 1,000 characters." (rule enforced client-side; API not reached) | dialog screenshot | PASS (guard) |
| A.9 | 2026-12-02 | "Request changes" with a 10+ char reason → state "Changes Requested"; applicant's form prefilled with revision 1 and the reviewer note visible; resubmit advanced to revision 2 with state Submitted | both surfaces | PASS |
| A.10 | 2026-12-03 | **Run — and A2's address was already verified.** `auth.users.email_confirmed_at` is `2026-11-20T12:55:22.566623Z` and `identity.accounts.email_verified_at` matches, read back through the Management API; the earlier "unverified" note was wrong, and the previous sitting's `401` was a missing session, not a verification gate (deviation D12). A2 signed in and submitted a valid application → `/instructor?ok=Application%20submitted`, state **With the review team**, submitted 3 December 2026, revision 1 (id `869b74e7-…`). The decision was recorded as **admin R** (`kalix581@me.mail.co`), not M, because no `moderator`/`course_manager` account exists (D10): `/admin/instructors?state=submitted` showed A2's row (0h, `mudathirbolakale@gmail.com`, Submitted, revision 1, no prior decisions) → **Review** → decision `reject` with "Portfolio evidence does not yet show delivery ownership; apply again after building a course-sized project." → "Decision recorded", and the queue read *No applications in this state*. A2's `/instructor` then read **Not approved**, the reviewer note, decided 3 December 2026 and "You can apply again after 2 January 2027"; `/instructor/apply` answered "You cannot apply yet". The re-apply `POST /api/v1/instructor/applications` answered `403 cooling_period` with `fields.reapplyAfter: 2027-01-02T09:46:00.111Z`, which is 30 days after the decision's calendar date but counted from the submission's `created_at` rather than `decidedAt` (deviation D13). **Re-checked after the migration was applied (3 December 2026):** the hosted ledger moved **36 → 37** with `pg_get_functiondef` read back as matching `coalesce(decided_at, updated_at)`, and a fresh signed-in A2 session on the deployment answered the same re-apply with `403 cooling_period` and `fields.reapplyAfter: 2027-01-02T09:47:07.486Z` — the decision's instant, 67 seconds after the submission's. `/instructor` still read "You can apply again after 2 January 2027" and `/instructor/apply` "You cannot apply yet", since the copy names a date and not a time. D13 is closed; the shift is observable in the response body alone. (The first probe answered `422 validation_failed` because it sent `headline`/`bio` rather than the payload's `biography`/`identityReference`.) Database read-back: `instructor.applications` row `869b74e7-…` is `state = rejected`, `reviewer_id 91906482-…` (`kalix581@me.mail.co`), revision 1, with the reason stored | response body, both surfaces, database read-back | PASS (decided as admin — deviations D10 and D13, D13 closed when the migration was applied and the deployment re-checked) |
| A.11 | 2026-12-02 | Approve on revision 2 → state Approved, profileSlug `isiaq-bolakale`; `/instructors/isiaq-bolakale` answers 200 anonymously with name, expertise and bio; unknown slug answers 404 | profile screenshot; 404 screenshot | PASS (with deviation D2) |
| A.12 | | | | NOT RUN — no application existed for the reviewer (admin) account in this sitting; the self-decision guard is specified by SN-IAP-001 D3 / SN-BR-209 and was not exercised |
| A.13 | 2026-12-02 | Anonymous POST to `/api/v1/admin/instructors/applications/{id}/decision` → 403 "Staff access only." | response body | PASS |
| B.1 | 2026-12-03 | A2 signed in as a learner (never applied at this point) and `/instructor/courses/new` **redirected to `/instructor`**, which read "You have not applied yet" with **Apply to teach** — the page does not render a `403` (deviation D11). The route it guards is refused at the API: `POST /api/v1/instructor/courses` answers `403 instructor_not_approved` "Instructor access is not active for this account." (`correlationId` `6ebbfa2a-0fd0-4880-b9d3-5656a4b1934b`) | redirect URL, page text, response body | PASS (API half); the page half observed as a redirect |
| B.2 | 2026-12-02 | Create draft as approved A1 → course id `db7d58a4-1775-4a6d-b281-27c049c4b4cf`, "R2 Walkthrough Test Course - Project Management Basics", owner_type instructor, state Draft | editor URL | PASS |
| B.3 | 2026-12-02 | Editor shows the F12 checklist: title, outcomes, thumbnail, at least one chapter, non-empty chapters, lesson content, price; "Ready to submit" with all checks green only after content added | screenshot | PASS |
| B.4 | 2026-12-02 | Incomplete submit blocked: "Submit for review" disabled with "Complete the checklist above first" and 4 items listed (outcomes, thumbnail, chapter, lesson content) | editor screenshot | PASS |
| B.5 | 2026-12-02 | Subtitle autosave verified: edited to "Test subtitle for autosave verification", reloaded, value persisted ("All changes saved" / aria-live) | before/after + reload | PASS |
| B.6 | 2026-12-03 | Two chapters added and reordered through the editor's own forms: "Chapter 1: Getting started", then "Chapter 2: Going further", then ↓ on the first, so the page reads **Chapter 2: Going further** above **Chapter 1: Getting started** and the reload keeps that order. Three text lessons added — "Lesson 1: Milestones" and "Lesson 2: Risks" in chapter 2, "Lesson 1: Scope" in chapter 1 — so the header reads "2 chapters · 3 lessons". The milestones body was edited and the indicator went **Saving…** → **All changes saved**, then the database reads the new 227-character text (`updated_at` later than the other two lessons). Run on a **new draft course** (`0b50dbf8-…`, `r2-authoring-exercise-curriculum-order`) because the published R2 course's curriculum is frozen (deviation D8) | editor pages, the reload, the `aria-live` indicator and the database read-back | PASS |
| B.7 | 2026-12-02 | One chapter "Chapter 1: Foundations" and one text lesson "Lesson 1: Scope" added; outcomes "Define project scope / Identify stakeholders" and thumbnail `https://placehold.co/1280x720` persisted | editor screenshot | PASS |
| B.8 | 2026-12-02 | Structural edit while under review accepted: added then deleted "Chapter 2: Timeline" on the submitted course; editor banner reads "This course is with the reviewers; changes made now are judged by that review." | editor screenshots | PASS (observed) |
| B.9 | 2026-12-03 | As A1, `PATCH /api/v1/instructor/courses/c5192298-f1aa-492c-9a76-9e61a56bff25` — the platform-owned *Practical Project Management*, whose `owner_account_id` is null — answers `404 not_found` "That course does not exist.", not a zero-row `ok` | response body | PASS |
| B.10 | 2026-12-02 | Submit → state Submitted/Pending, submitted_at 2 Dec 2026, audit course.submit; moderators' queue shows the course | both surfaces | PASS |
| B.11 | 2026-12-03 | The owner read goes through `course_moderation_owner_read`: A1's editor shows "Review history · Approve · 2 Dec 2026", and a rolled-back probe as `authenticated` with A1's subject reads the row (`approve`, reviewer `91906482-…`, no reason, `16:26:51`); another instructor (`91006482-…`), a learner and `anon` read **0 rows** | editor text and the database probes | PASS |
| B.12 | 2026-12-03 | **Metadata edit allowed, deletion refused.** The published course's subtitle was changed through the metadata form → **All changes saved**, the value survived a reload, and the course stayed `published` / `approved` with `submitted_at` null, so no re-review (audit `course.updated` 09:19:26); the subtitle was then restored to B.5's value. `DELETE /api/v1/instructor/courses/{id}` answers **`405`** — no delete route exists — and the instructor editor offers no delete or archive control at all (the archive offer is the admin console's surface, not this one). The entitlement half was **not** read back: this database has no `catalogue.entitlements` relation, so "entitlements unaffected" is unverified here | response status, editor text and the database read-back | PASS (metadata half); delete half observed as `405`; entitlement half not verifiable here |
| C.1 | 2026-12-02 | `/admin/courses?lifecycle=submitted` queue row: wait 0h, owner Isiaq Bolakale, submitted 2 Dec 2026, curriculum "Chapter 1: Foundations · 1 lesson", no prior decisions, Review button | queue screenshot | PASS |
| C.2 | 2026-12-02 | Decision dialog: "Record decision" stays disabled until the reason is 10–1,000 characters ("0/1000 characters · at least 10 unless approving") | dialog screenshot | PASS (guard) |
| C.3 | 2026-12-02 | Approve **with** a reason ("Looks good to me") → refused: error banner "Approval does not take a reason."; course stays in the queue | response/page | PASS (refused) |
| C.4 | 2026-12-02 | Approve plainly → "Decision recorded"; course moves to "Submitted, not awaiting review" with moderation Approved; review history shows "Approve · 2 Dec 2026" | both surfaces | PASS |
| C.5 | 2026-12-03 | **Run anonymously, read-only, on the course that is `approved` in moderation and `unpublished` in lifecycle** — `acceptance-walkthrough-course` (`bf982756-…`, `published_at` `2026-11-20 13:10:46`, so approval did not publish it): `GET /courses` answers `200` and the page does **not** contain the slug; `GET /api/v1/courses` answers `200` with **5** courses and the slug is not among them; `GET /courses/acceptance-walkthrough-course` answers **`404`**. Positive control in the same minute: `/courses/ui-ux-design-fundamentals` answers **`200`** and *is* listed. Approval does not publish (D4) | three status codes, the page text and the API body | PASS |
| C.6 | 2026-12-02 | As admin, publish with reason "Publishing for R2 walkthrough" → "Course updated"; course now lifecycle Published (moderation Approved) in the all-courses table | listing screenshot | PASS |
| C.7 | 2026-12-03 | **Run as the moderator M** (`moderator.r2@this-domain-does-not-exist-12345.com`, `76abffc5-…`), signed in on the deployment: two publish calls on the real published course `db7d58a4-…` — `{lifecycleState: "published"}` and `{action: "unpublish"}` — each answered **`403 forbidden` "Staff access only."** (`correlationId` `5757cd5e-…` and `6577ad67-…`). Read back from the database afterwards: the course is still `published` / `approved` with `submitted_at` null, `catalogue.course_moderation` still holds 1 decision and `course.publish` audit rows are unchanged at 8, so the refusal changed nothing. Publication belongs to Administrator and Course Manager only (`canPublish`, D13) | response bodies, correlation ids and the before/after database read-back | PASS |
| C.8 | | | | NOT RUN — no reviewer-owned course existed to test self-decision (SN-BR-209) |
| C.9 | 2026-12-02 | Structural edit while submitted accepted with the "judged by that review" banner (B.8); re-review trigger on a published course was not exercised end-to-end because the course was published before a structural edit could be made as an owner under review. **Still `NOT RUN` on 3 December 2026, for two reasons now measured:** the step's actor is wrong — `as M` cannot author, because `PATCH /api/v1/instructor/courses/db7d58a4-…` and `POST /api/v1/instructor/courses` both answer `403 instructor_not_approved` for the moderator (deviation D14); and the only instructor-owned published course is the walkthrough course, whose structural edit unlists it, while restoring it needs `canPublish` — which the moderator is refused (C.7). Running it therefore needs the owner A1 to make the edit **and** an administrator or Course Manager to publish it back. **Run 3 December 2026 at 12:33 UTC once a `course_manager` account existed** (`manager.r2@…`, `7cfe7b82-…`, created on the Product Owner's instruction): as A1, `POST /api/v1/instructor/courses/db7d58a4-…/chapters` with *Chapter 2: Re-review check* answered **201** and the re-read is written below | response bodies, the read-backs and the public status codes | PASS |
| C.10 | 2026-12-02 | Metadata-only edit (subtitle) on the approved/submitted course persisted after reload; state stayed Submitted/Approved and the single "Approve" review-history entry was unchanged | before/after + reload | PASS |
| C.11 | | | | NOT RUN — deciding a draft or an already-decided course was not exercised |
| C.12 | 2026-12-03 | `POST /api/v1/admin/courses/db7d58a4-…/decision` answers `403 forbidden` "Staff access only." for **both** an anonymous browser context and L's signed-in session (L signed in and landed on `/` first, so the session was real) — **no `401`**, because the staff guard answers before authentication is inspected (deviation D9) | response bodies | PASS (refused); the `401` half not observed |
| D.1 | 2026-12-03 | As admin, `/admin/instructors?state=approved` shows A1's row (age 17h, `instructor`, approved, Approved, rev 2) with a **Revoke** button. The dialog reads "Revoke instructor access — Isiaq Bolakale's published courses leave the catalogue. Learners who already hold access keep it, and the instructor cannot apply again." | row and dialog text from the page | PASS (admin half only) |
| D.2 | 2026-12-03 | **Run as the moderator M**, signed in on the deployment: `POST /api/v1/admin/instructors/899fc455-b55c-4d56-bc69-78587264d9f6/revoke` on A1's **real approved profile**, with a 78-character reason, answered **`403 forbidden` "Only an administrator can revoke an instructor."** (`correlationId` `ea87f9ed-…`). Read back afterwards: the profile is still `approved` with `revoked_at` null, and `instructor.revoked` audit rows are unchanged at 1 — the refusal changed nothing. Revocation is `admin` only (`canRevokeInstructor`), so it is not a reviewer's action | response body, correlation id and the before/after database read-back | PASS |
| D.3 | 2026-12-03 | A 9-character reason in the dialog keeps **Revoke access** disabled with "9/1000 characters · at least 10" and "Give a reason between 10 and 1,000 characters."; the same 9 characters posted straight to the endpoint answer `422 validation_failed` with `fields.reason` and leave the profile `approved` | dialog text; response body | PASS |
| D.4 | 2026-12-03 | Revoked with "Revoked during the R2 acceptance walkthrough on 3 December 2026." → redirect to `/admin/instructors?ok=1%20course(s)%20unlisted`; the approved read now carries `instructorStatus: "revoked"`; the audit row `instructor.revoked` by `kalix581@me.mail.co` records `{status:"approved",coursesUnlisted:0}` → `{reason, status:"revoked", reviewerId, coursesUnlisted:1, entitlementsRetained:true}` | notice, API read and the audit row text | PASS |
| D.5 | 2026-12-03 | Anonymous: `/courses` answers `200` and no longer lists the course; `/courses/r2-walkthrough-test-course-project-management-basics` answers `404`; `/instructors/isiaq-bolakale` answers `404` | three status codes | PASS |
| D.6 | 2026-12-03 | L, enrolled before D.4, opens `/learn/db7d58a4…/38dba6ef…` → `200` with the lesson body ("Lesson 1: Scope … Scope is the boundary of what a project will and will not deliver"); `/dashboard` still lists the course at 0 of 1 lessons | status and page text | PASS |
| D.7 | 2026-12-03 | A1's authoring write `POST /api/v1/instructor/courses` answers `403 instructor_not_approved` ("Instructor access is not active for this account."). The UI half does **not** show a refusal: `/instructor` and `/instructor/courses` both render the status page as if still approved (deviation D5) | response body | PASS (API); UI half recorded under D5 |
| D.8 | 2026-12-03 | A1's new application with a complete payload answers `403 instructor_revoked` — "A revoked instructor cannot reapply. Contact support." | response body | PASS (recorded as evidence for P10-1 D6, not a verdict on it) |
| D.9 | 2026-12-03 | A second revocation answers `409 invalid_state` — "That instructor is not currently approved." The pending-profile half is `N/A`: no application was in the Submitted state when Flow D began | response bodies | PASS (second half); pending half N/A |
| D.10 | 2026-12-03 | `/admin/instructors?state=all` lists the row as `instructor` / `revoked` with **no action button**, and the API exposes no un-revoke route; reinstatement is by re-approval only, which D.8 shows the account itself cannot start | console text | PASS |
| D.11 | 2026-12-03 | **Reinstatement — a data correction, not a criterion step.** `GET /api/v1/instructor/applications/me` answers `200` with `state: "approved"`, revision 2 and decisionReason "Approved after revision two.", so the A.11 decision record is intact. **Applied 3 December 2026:** `artifacts/reinstate-a1.sql` was run against the hosted project through the Management API (the credentials in `.env.local`; this shell still has no `DATABASE_URL`) as one `begin; … commit;` batch, and read back from the database rather than from the script's own claim — `instructor.instructor_profiles` for account `899fc455-…` now reads `status = approved`, `revoked_at = null`, `revocation_reason = null`, and the one course reads `lifecycle_state = published` (`moderation_state = approved`); the migration ledger is unchanged at **36**, since this is data, not a version. **Re-verified on the deployment:** `/courses` `200`, `/courses/r2-walkthrough-test-course-project-management-basics` `200`, `/instructors/isiaq-bolakale` `200` (all three were `404` before the correction) | database read-backs and those three status codes | **PASS — the correction reached the deployed project** (deviation D7 closed) |

**Deviations** (text that differs, a status the sheet did not expect, a step made impossible):

- **D1 — A.2 return path not honoured.** `/teach`'s CTA links to `/login?next=/instructor/apply` and the sign-in route carries the `next` parameter, but after a successful sign-in the session lands on `/`, not `/instructor/apply`. The applicant must navigate manually. The link itself is correct; the post-login redirect is not implemented as the sheet assumes.
- **D2 — C.3 (approve with a reason) was accepted, not refused.** The sheet expects `validation_failed` / `detail: reason` when an approver supplies a reason. On 2 Dec 2026 the reviewer entered "Approved after revision two." together with decision `approve` and the API recorded it (`decisionReason: "Approved after revision two."`). The UI did not block it and the request succeeded. Either the reason is optional on approval in this build or the guard is absent — the observed behaviour is that an approval can carry a reason. Recorded rather than smoothed over.
- **D3 — login rate limit (429) ended the sitting.** After A.11 the login endpoint returned `429` on every further attempt, so Flows B, C and D and A.10/A.12 could not be run. The run stopped at 2 Dec 2026 with Flow A substantially complete. Re-running requires a fresh rate-limit window (or a non-rate-limited session).
- **D4 — A.6 (409 `application_open`) not reachable through the UI.** An account with an open application is offered "Update your application" / "Resubmit application" rather than a second submission, so the 409 guard could not be triggered from the browser. It may still hold at the API under a concurrent double-POST, which was not attempted.
- **D5 — a revoked instructor's status page still reports "Approved".** After D.4 the database and the audit row both say `revoked`, and D.7's API refuses authoring, but `/instructor` and `/instructor/courses` render "APPLICATION STATUS Approved · Submitted 2 December 2026 · Revision 2 · Decided 2 December 2026 · Approved after revision two" with a **View your public profile** link whose target (`/instructors/isiaq-bolakale`) answers `404` (D.5). The authoring half of D.7 therefore passes at the API and is silent in the UI: a revoked instructor sees no refusal, only a dead link and a stale status. Recorded rather than smoothed over; it is a display defect, not an authorisation hole (the write policies refuse).
- **D6 — the reviewer halves were blocked until 3 December 2026, and the account now exists.** D.1's second half (the same row offering no dialog as M), D.2 (`403 forbidden` when a reviewer calls revoke), C.7 and C.8 all need a `moderator` or `course_manager` account in `identity.role_assignments`, and the project had none. Creating a staff role is the Product Owner's instruction (SN-ACC-001 §2 rule 5), not the tester's convenience; that instruction was given on 3 December 2026 and the account was created the same day (`moderator.r2@this-domain-does-not-exist-12345.com`, `76abffc5-…`, `moderator`). **The block is lifted, and two of its rows have now been run:** C.7 and D.2 both `PASS` on 3 December 2026 at 12:13 UTC as this account (§8), on a real published course and a real approved instructor. C.8 and D.1's second half stay `NOT RUN`. What was measured on the account is a guard probe, recorded here rather than in §3–§5: a password grant answers `200`, `GET /api/v1/admin/courses` answers `200` (so the console admits it), `GET /api/v1/admin/users` answers `403` (so it holds no `admin`), `GET /api/v1/admin/instructors/applications` answers `200` with an empty queue, `POST …/courses/{bogus}/publish` answers `403 forbidden` "Staff access only." — the C.7 refusal, observed before the id is even validated — and `POST …/instructors/{bogus}/revoke` answers `403 forbidden` "Only an administrator can revoke an instructor." — the D.2 refusal. Those two answer guard *orderings*, not the rows: C.7 needs a real course and D.2 a real instructor. **C.8 still needs a decision from the owner:** it is the self-decision guard, which needs a course the reviewer owns, and `canAuthor` excludes `moderator`, so this account cannot create one. C.8 therefore needs either a second `moderator` granted `course_manager` or a data-set owner on a course, and neither was done here.
- **D7 — the reinstatement did not take effect on the deployed database (closed 3 December 2026).** The correction (`artifacts/reinstate-a1.sql`: the `instructor.instructor_profiles` row back to `approved`, and the one course back to `published`) was first expected in the Supabase SQL editor; re-verified from the cloud browser that evening, the deployed application still behaved exactly as D.4–D.10 recorded (`instructor revoked`, authoring `403 instructor_not_approved`, both public routes `404`), so either the batch had not been run or it ran against another database — this shell has no `DATABASE_URL`, and the two could not be told apart then. **Resolved the same day:** the batch was run against the hosted project through the Management API with the credentials in `.env.local`, and the correction is now read back from the database (profile `approved`, `revoked_at` and `revocation_reason` null, course `published`) and seen on the deployment (`/courses`, the course detail and `/instructors/isiaq-bolakale` all `200`). The application row being `approved` was never the profile row: `/instructor` reports approval from the decision record, which is why its "APPLICATION STATUS Approved" (D5) survived revocation. **Nothing in this run is a product defect**: D.4–D.10 still hold as observed.
- **D8 — B.6's authoring ran on a new draft course, not the walkthrough course.** The published R2 course's curriculum is frozen by design (`SN-FS-CM §6`) and the editor states it: "This course is published: saving a structural change here sends it back for review and takes it out of the catalogue until it is approved and published again." Adding chapters to it would have re-requested review and unlisted it, undoing the correction of D.11 and invalidating criterion 6's evidence. B.6 therefore ran on `0b50dbf8-…` (`r2-authoring-exercise-curriculum-order`); the course row itself was created through `SN-API-043` from A1's session rather than by a form, because the instructor surfaces have no "new course" control — a setup step, not the step under test. Every step B.6 checks (add chapter, reorder, add lesson, edit a lesson body) was done through the editor's own forms and its server actions. The exercise course is left as a `draft`.
- **D9 — C.12's anonymous call answers `403`, not `401`.** The sheet expects `401` for an anonymous caller and `403` for L. Both received `403 forbidden` "Staff access only.": the decision route checks the staff guard before it distinguishes "not signed in" from "signed in without a staff role". It is a refusal either way, so the criterion is unaffected; recorded rather than smoothed over because the `401` half of the row was never observed.
- **D10 — A.10 was decided by admin R, not by a reviewer M.** The sheet names M for Flow A's decisions, and the project has no `moderator` or `course_manager` account (D6). `canDecide` (`lib/admin/guard.ts`) admits `admin` as well as those two, and `decide_application` matches it with `identity.is_staff(array['moderator','course_manager','admin'])`, so R recorded A2's rejection through the same surface an M would use. The decision's `reviewer_id` is `91906482-9e8e-4a7e-9f4b-649425269977` (`kalix581@me.mail.co`). This unblocks A.10 without inventing a role; it does not unblock D.2, C.7 or C.8, which fail *because* the role is absent, not for want of an account to run them.
- **D11 — B.1's page refuses by redirecting, not by rendering `403`.** The sheet expects `/instructor/courses/new` to show `403 instructor_not_approved`. `app/(learner)/instructor/courses/new/page.tsx` guards with `canAuthorCourses(actor)` and calls `redirect('/instructor')`, so an unapproved account lands on the status page ("You have not applied yet"), while the endpoint behind the form (`POST /api/v1/instructor/courses`) answers the documented `403`. Both halves were observed; the page's refusal is a redirect rather than the error page the row describes.
- **D12 — A2's "unverified" note was wrong.** The 3 December sitting's A.10 row and this document's status line attributed the unrun step to A2's unverified address, but `auth.users.email_confirmed_at` (`2026-11-20T12:55:22.566623Z`) and `identity.accounts.email_verified_at` both show it verified, and the `/instructor/apply` page rendered no verification banner. The sitting's `401 unauthenticated` came from calling the endpoint in a context with no session, not from the verification gate. Recorded rather than quietly corrected, because the sheet's `NOT RUN` reasoning rested on it.
- **D13 — the reapply instant is counted from the submission, not the decision.** `instructor.submit_application` computes the cooling period from `max(created_at)` of the account's `rejected` rows (`20261123120000_instructor_application_workflow.sql`), so the refusal reports `2027-01-02T09:46:00.111Z` — the submission instant plus 30 days — while the decision was recorded at 09:47:07, 67 seconds later. The sheet requires the reported date to be 30 days after the decision, and the calendar date is (2 January 2027); only the time of day differs. Not a criterion failure; recorded because the instant is part of the response body the row captures. **Fixed in code the same day:** `supabase/migrations/20261203100000_cooling_period_from_decision.sql` reads `max(coalesce(decided_at, updated_at))` and the adapter's `SETTINGS_SQL` matches it (`supabase/tests/instructor_application.sql` proves both crossed cases). **Applied and closed the same day at the owner's instruction:** the migration ran against the hosted project through the Management API (ledger **36 → 37**), `pg_get_functiondef` reads back as matching `coalesce(decided_at, updated_at)`, and a fresh A2 session on the deployment answers `403 cooling_period` with `reapplyAfter 2027-01-02T09:47:07.486Z` — `decided_at 09:47:07.486531` rather than `created_at 09:46:00.111267`. The deployed refusal carries an instant the database's error does not, so the deployment serves the adapter's corrected `SETTINGS_SQL`. The surfaces still read "You can apply again after 2 January 2027" because they name a date, not a time. Closed; it was never a criterion failure.
- **D14 — C.9 and C.10 name the wrong actor for their edits.** Both rows say `As M, edit the chapter structure` and `As M, edit only the title`, but a moderator cannot author: `canAuthor` (`lib/admin/guard.ts`) admits Administrator and Course Manager only, the database agrees (`identity.can_author_course`), and the moderator account measured it on 3 December 2026 — `PATCH /api/v1/instructor/courses/db7d58a4-…` and `POST /api/v1/instructor/courses` both answered `403 instructor_not_approved` (`99c63f35-…`, `f448344c-…`). The structural and metadata edits in C.9/C.10 must be made by the course's owner (A1), with M deciding and R or a Course Manager publishing. Recorded rather than quietly reinterpreted, because the row's evidence would otherwise claim an actor that cannot perform the step. **Related limit, not a defect:** the same edit unlists the course and only `canPublish` can restore it, so a C.9 run costs one publish — which is why the Course Manager account above was asked for.
- **D15 — two things interrupted C.9's restore, both recorded rather than smoothed.** (i) The login endpoint rate-limited the Course Manager's first session (`429 rate_limited`, "Try again in 9 minute(s)."), so the publish call in that same second carried **no session cookie** and answered `403 "Staff access only."` — a refusal the sheet would otherwise read as a role failure. The publish was retried in a fresh window at 12:47:20 and answered `200`. (ii) The publish body needs `{action: "publish", reason: "…"}`: `{action:"publish"}` alone answers `422 validation_failed` *A reason is required.*, and `{lifecycleState:"published"}` also answers `422` *Choose publish, unpublish or archive.* Both are the endpoint's contract, observed twice during this run. Also recorded: an unauthenticated caller gets `403 "Staff access only."` rather than `401`, the same ordering as D9.

**Criterion verdicts:**

| Criterion | Verdict | Basis |
|---|---|---|
| 1. Apply and decide | PARTIAL | A.1, A.3, A.4, A.5, A.7, A.8 (guard), A.9, A.11, A.13 PASS; A.2 observed with deviation D1; A.10 PASS on 3 December 2026, decided as admin R (deviation D10; D13 closed the same day when the migration was applied and the deployment re-checked); A.6 and A.12 not run (D3/D4). A.11 approved with a reason (deviation D2) |
| 2. Publish free and paid | PARTIAL | Free half observed: B.1 (deviation D11), B.2–B.8, B.9, B.10, B.11, B.12, C.1, C.3, C.4, C.5, C.6, C.7 and C.9; C.8 not run; C.5 passed on 3 December 2026 (an approved course stays out of the catalogue and answers `404` until it is published) and C.7 passed the same day as a moderator. B.12's metadata half passed and its delete half was refused with `405`; the entitlement half is unverifiable here. Paid half `N/A` per SN-DEC-019 (R3) |
| 3. Incomplete submission blocked | PASS | B.3 (checklist) and B.4 (disabled submit + 4 failing items) observed; submit refused until the checklist is green |
| 4. Instructor isolation | PARTIAL | A.7 (queue read) PASS; B.9 PASS — a foreign course answers `404` rather than a zero-row `ok`; C.12 PASS — the decision endpoint refuses `anon` and L with `403` (deviation D9). B.8's foreign-editor half was not re-run this sitting (opening another instructor's published course is 404 by the same adapter path B.9 proves at the write side); earnings half `N/A` until R3 |
| 5. Structural edit re-review | PASS | **The round trip ran end to end on 3 December 2026.** B.8 observed the under-review structural edit acceptance and the "judged by that review" banner; C.9 then ran the trigger — A1's `POST …/chapters` (`201`, chapter `de9ea221-…`) returned the published course to `submitted` + `pending` with `submitted_at 2026-12-03 12:33:23.813`, took it out of `/courses` (page and detail `404`), wrote the first `course.rereview_requested` audit row (0 → 1) and a reviewer notice (0 → 1), while the entitled learner's payload stayed `200` — and C.10's two halves held: M's approval left it `approved` but still unlisted, and the Course Manager's publish (`200` at 12:47:20) put it back on `/courses` with the detail `200` and the learner's payload `200` |
| 6. Revocation unlists, access kept | PASS | D.4 revoked A1 and recorded `coursesUnlisted: 1` with `entitlementsRetained: true`; D.5 shows the listing without the course and both public routes at `404`; D.6 shows L, enrolled beforehand, still opening the unlisted lesson with `200` and the course still on `/dashboard`. First half from D.4/D.5, second half from D.6. D.2 passed on 3 December 2026 as the moderator (a real instructor, `403`, nothing changed). D.11's reinstatement is a data correction after the run, not a criterion step; it was applied to the hosted database and re-verified on the deployment the same day (deviation D7 closed), so A1 reads `approved` again in this record |

---

## 9. WHAT THIS RUN WOULD AND WOULD NOT SETTLE

**It would settle:** the six §4 criteria as far as they exist in R2 (criterion 2's free half, criterion 4's courses and
students halves); the first hosted rows in `catalogue.course_moderation` and the first `course.rereview_requested` and
`instructor.revoked` audits from a real browser; and §3.5's and §3.6's rows for these four surfaces.

**It would not settle:** criterion 2's paid half (deferred to R3 by SN-DEC-019) or criterion 4's earnings half (R3); the 500-concurrent load row or any
§3.4 figure (this sheet measures behaviour, not latency); the bundle inspection in §3.2; and no step here is a
performance, accessibility-tool or CI measurement — an axe scan would have to be run and recorded on its own.

**Until it is run,** R2's evidence remains what the roadmap rows record: SQL suites and unit tests, with every surface
described from its markup rather than observed.
