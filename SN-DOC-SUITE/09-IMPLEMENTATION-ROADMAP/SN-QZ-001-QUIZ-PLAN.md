# Online Quiz — Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-QZ-001 |
| Title | Online Quiz — Implementation Plan |
| Version | 0.9 |
| Status | **Phases 1–4 delivered (web and mobile), review fixes and follow-up fixes applied.** Proctoring is built; automatic face matching remains open (see Phase 4 delivery and the review fixes). |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 2 January 2027 |
| Authority | [SN-API-001](../03-SOFTWARE-ENGINEERING/API-SPECIFICATION.md), [SN-SAD-001](../03-SOFTWARE-ENGINEERING/SAD.md), [SN-PRD-001](../01-PROJECT-FOUNDATION/PRD.md), SN-DEC-057 (one account = one device), SN-DEC-083 (account can move device) |
| Related | [SN-MOB-001](SN-MOB-001-MOBILE-APP-PLAN.md), [RESUME-STATE](RESUME-STATE.md), [AI-EXECUTION-ROADMAP](AI-EXECUTION-ROADMAP.md) |

---

## 1. Purpose

Add an online quiz to ednori with two scopes:

- **Course quiz**: attached to a course. Only enrolled students can take it.
- **Stand-alone quiz**: not attached to a course. Open by link. Only signed-in users can take it.

Both scopes share the same feature set. The only difference is who can take the quiz.

## 2. Agreed decisions

- Face photos are stored on the server in private storage.
- Proctoring is optional. Each instructor turns it on or off per quiz.
- Export formats: Word (.docx), Excel (.xlsx), PDF. The instructor picks one at export time.
- Stand-alone quiz access options (instructor picks any): open link only, access code, payment, or access code + payment.
- Only signed-in users can take a stand-alone quiz. No anonymous access.
- Course quiz takers are limited to enrolled students of that course.
- Behaviour and face data are kept for 30 days by default. An admin can change this retention window.
- Proctoring requires the student's consent before the quiz starts.

## 3. Data model (new tables)

**Phase 1 note (SN-DEC-085):** the repository already had `assessment.quizzes`, `assessment.questions`
and `assessment.attempts` (SN-DBD-001 §10), and certificate issuance reads them. Phase 1 extends the
existing `assessment` schema instead of adding the `quiz` schema listed below. The table and field names
map as follows: `quiz.quizzes` → `assessment.quizzes`, `quiz.questions` → `assessment.questions`,
`quiz.attempts` → `assessment.attempts` (answers stay in its `answers` jsonb), `pass_mark_percent` →
`pass_percent`. `quiz.links`, `quiz.answers`, `quiz.proctor_events`, `quiz.face_photos` and
`quiz.retention_settings` arrive with Phase 2 and Phase 4. The plan below is kept as the original design.

- `quiz.quizzes`: id, title, scope (course/standalone), course_id (nullable), owner_instructor_id, status, time_limit_minutes (nullable), pass_mark_percent, randomize_questions, randomize_options, proctoring_enabled, created_at, updated_at.
- `quiz.questions`: id, quiz_id, type (single/multi/truefalse/short), body, options (jsonb), correct_answer (jsonb), points, position.
- `quiz.links`: id, quiz_id, token, opens_at, closes_at, max_attempts, access_code (nullable), payment_required (bool), price (nullable), currency (nullable), created_by.
- `quiz.attempts`: id, quiz_id, link_id (nullable), student_id, started_at, submitted_at, status (in_progress/submitted/timed_out), score, total, answered_count, unanswered_count, duration_seconds.
- `quiz.answers`: id, attempt_id, question_id, answer (jsonb), is_correct (nullable), time_spent_seconds.
- `quiz.proctor_events`: id, attempt_id, event_type (no_face/different_face/multiple_faces/looked_away/app_background/app_switch/screen_minimized/screenshot), occurred_at, detail (jsonb).
- `quiz.face_photos`: id, attempt_id, kind (reference/capture), storage_path, captured_at, delete_after.
- `quiz.retention_settings`: key, value (admin-controlled retention days, default 30).

## 4. API surface (planned)

Instructor (auth + instructor role):
- POST /api/v1/quizzes
- GET /api/v1/quizzes/{id}
- PATCH /api/v1/quizzes/{id}
- DELETE /api/v1/quizzes/{id}
- POST /api/v1/quizzes/{id}/questions
- PATCH /api/v1/quizzes/{id}/questions/{qid}
- DELETE /api/v1/quizzes/{id}/questions/{qid}
- POST /api/v1/quizzes/{id}/links
- PATCH /api/v1/quizzes/{id}/links/{lid}
- DELETE /api/v1/quizzes/{id}/links/{lid}
- GET /api/v1/quizzes/{id}/attempts
- GET /api/v1/quizzes/{id}/export?format=docx|xlsx|pdf

Student (signed in):
- GET /api/v1/quiz-links/{token} (validates window + access)
- POST /api/v1/quiz-links/{token}/verify-code
- POST /api/v1/quiz-links/{token}/start
- POST /api/v1/quiz-attempts/{id}/answer
- POST /api/v1/quiz-attempts/{id}/submit
- POST /api/v1/quiz-attempts/{id}/proctor-event
- POST /api/v1/quiz-attempts/{id}/face (upload)
- GET /api/v1/quiz-attempts/{id}/result

Admin:
- GET /api/v1/admin/quiz-retention
- PATCH /api/v1/admin/quiz-retention

## 5. Link timing rules

- A link has opens_at and closes_at.
- Before opens_at: the link is not valid. The page shows "This quiz is not open yet."
- After closes_at: the link is not valid. The page shows "This quiz is closed."
- If a student is in progress when closes_at arrives: the attempt auto-submits with answers given so far.
- The instructor can change opens_at, closes_at, revoke the link, or extend the window at any time.

## 6. Access code and payment rules

- Access code: the student enters it before starting. Wrong code blocks start.
- Payment: reuses the existing payment flow. The link shows price and currency. Start is blocked until payment succeeds.
- Instructor can require code only, payment only, both, or neither.
- Payment and access code are per link, not per quiz, so one quiz can have different links with different rules.

## 7. Export (docx, xlsx, pdf)

Each export contains:
- Quiz title, scope, instructor, date range, pass mark.
- Attendance: student name, email, started at, submitted at, duration, status.
- Score per student, percent, pass/fail.
- Per question: attempt count, correct count, unanswered count.
- Behaviour summary per student (only if proctoring was on): look-away count, app switches, face mismatches, risk flag.

The instructor chooses the format at export time.

## 8. Proctoring (optional, mobile first)

Before the quiz:
- The app shows a consent screen. The student must agree before the quiz opens.
- At start: capture one reference face photo and store it on the server.

During the quiz:
- Capture a face photo at a short interval (default 30 seconds). Store on the server.
- Compare the capture with the reference. Record a mismatch event on failure.
- Record behaviour events: no face seen, multiple faces, app went to background, app switched, screen minimized, screenshot taken, looked away.

After the quiz:
- The instructor sees a behaviour summary and risk flags per student.
- Raw photos stay in private storage. Only the instructor and approved reviewers can open them.
- Photos and proctor events are deleted after the retention window (default 30 days). Admin can change this.

Web quiz:
- No face proctoring. Basic checks only: tab switch, window blur, fullscreen exit.

## 9. Retention and admin

- Default retention: 30 days after the quiz window closes (or after attempt end, whichever is later).
- Admin can change the retention days in settings.
- A scheduled job deletes face photos and proctor events older than the retention window. Attempt scores and answers are kept (they are not biometric data).

## 10. Phased rollout

- Phase 1 (web): data model + course quiz create/edit + student take quiz + score + export (docx/xlsx/pdf). **DONE 1 January 2027** — migration `20270101090000_quiz_phase1.sql`, `modules/quiz`, API routes, instructor editor, learner quiz screens, docx/xlsx/pdf export and unit tests.
- Phase 2 (web): stand-alone quiz + timed link + access code + payment + attendance report. **DONE 1 January 2027** — migration `20270101093000_quiz_phase2.sql`, stand-alone authoring and share links, access code, payment through the order flow, auto-submit when a link closes, and the quiz export as the attendance report.
- Phase 3 (mobile): take quiz in the app. **DONE 1 January 2027** — course quiz entry on the mobile course page, quiz start screen and attempt runner with answer saving, timer auto-submit, result review (SN-DEC-087).
- Phase 4 (mobile): proctoring (consent, face capture, compare, behaviour events, instructor review). **BUILT 1 January 2027** — migration `20270101100000_quiz_phase4.sql`, proctoring API routes, mobile consent + camera capture + behaviour events, instructor proctoring review page and retention purge job (SN-DEC-089). No automatic face-matching provider: mismatch is a manual reviewer flag. Not applied/run (no database or device here).

### Phase 1 delivery (1 January 2027)

- Data model: migration `supabase/migrations/20270101090000_quiz_phase1.sql` extends `assessment` with
  quiz scope/status/time limit/randomisation/proctoring switch, `short_answer` question type and points,
  and in-progress attempts with score and duration columns. Security-definer functions cover instructor
  authoring (`save_quiz`, `save_question`, `delete_question`, `instructor_get_quiz`,
  `instructor_course_quiz`, `instructor_list_attempts`, `instructor_export_data`) and learner attempts
  (`student_course_quiz`, `student_start_attempt`, `student_get_attempt`, `student_save_answer`,
  `student_submit_attempt`, `student_list_my_attempts`). Direct table access stays closed.
- Instructor editor: `/instructor/courses/[courseId]/quiz` with quiz settings, question add/edit/delete,
  submitted attempts and Word/Excel/PDF export links.
- Learner screens: `/learn/[courseId]/quiz` and `/learn/[courseId]/quiz/[attemptId]`, with a link from
  the course lesson page. `/my-quiz-results` now lists real submitted attempts.
- API (§3.14 in SN-API-001): `POST /api/v1/quizzes`, `GET/PATCH /api/v1/quizzes/{id}`,
  `POST /api/v1/quizzes/{id}/questions`, `PATCH/DELETE /api/v1/quizzes/{id}/questions/{qid}`,
  `GET /api/v1/quizzes/{id}/attempts`, `GET /api/v1/quizzes/{id}/export?format=docx|xlsx|pdf`,
  `GET /api/v1/learn/{courseId}/quiz`, `POST /api/v1/learn/{courseId}/quiz/attempts`,
  `GET /api/v1/quiz-attempts/{id}`, `POST /api/v1/quiz-attempts/{id}/answer`,
  `POST /api/v1/quiz-attempts/{id}/submit`, `GET /api/v1/me/quiz-results`.
- Export: `lib/quiz/export.ts` builds `.docx` and `.xlsx` as ZIP containers and `.pdf` as a minimal
  single-font PDF, with no new dependency. The file carries the quiz header, the attempt table and
  per-question statistics.
- Evidence: `npm run typecheck` **0**; focused vitest `tests/unit/quiz` **16/16**;
  `npm run test:coverage` exit **0**; `npm run build` exit **0**. SQL suite
  `supabase/tests/quiz_phase1.sql` is written and wired into `verify_local.py` but was not run here
  (no PostgreSQL in this workspace). The migration is not applied to the hosted database, nothing is
  deployed and no browser view was taken.

### Phase 2 delivery (1 January 2027)

- Data model: migration `supabase/migrations/20270101093000_quiz_phase2.sql` (SN-DEC-086).
  `assessment.quizzes.course_id` and `category_id` are nullable for stand-alone quizzes
  (`scope = 'standalone'`, `owner_account_id`). New closed tables `assessment.quiz_links` (token,
  opening and closing time, attempt cap, MD5 access-code hash, optional price and currency,
  revocation) and `assessment.quiz_link_access`; `assessment.attempts.link_id` ties an attempt to its
  link. Security-definer functions: `save_standalone_quiz`, `instructor_list_quizzes`,
  `save_quiz_link`, `revoke_quiz_link`, `instructor_list_quiz_links`, `quiz_link_for_student`,
  `student_verify_quiz_code`, `student_start_link_attempt`, and the internal `attempt_past_limit`.
- Timing: before `opens_at` the link reports `not_open_yet` and start answers `quiz_not_open`; at or
  after `closes_at` it reports `closed` and start answers `quiz_closed`. An attempt in progress when
  the link closes is graded as `timed_out` on the next read or answer, using the answers given so far.
- Access code: checked by `student_verify_quiz_code` or inline at start. Only the MD5 hash is stored;
  a verified account is remembered per link in `assessment.quiz_link_access`.
- Payment: `orders.orders.quiz_link_id` is the third product shape (course, AI credits, quiz link).
  `orders.create_quiz_order` copies the link price and currency with zero commission;
  `payments.fulfil_order` records the platform commission credit for the full amount, settles the
  order and notifies the learner. Replays, failures and amount mismatches grant nothing. The learner
  pays through the existing `/checkout/{reference}` flow.
- Attendance report: the quiz export (Word, Excel, PDF) lists each attempt's student name, email,
  start, submit, duration and status, plus per-question counts, for course and stand-alone quizzes.
- API (§3.14 in SN-API-001, SN-API-224…230): `GET/POST /api/v1/quizzes/{quizId}/links`,
  `PATCH/DELETE /api/v1/quizzes/{quizId}/links/{linkId}`, `GET /api/v1/quiz-links/{token}`,
  `POST /api/v1/quiz-links/{token}/verify-code`, `POST /api/v1/quiz-links/{token}/start`,
  `POST /api/v1/quiz-links/{token}/order`, and stand-alone quiz save through `POST /api/v1/quizzes`
  with `scope: "standalone"` (SN-API-230).
- Screens: `/instructor/quizzes` list, `/instructor/quizzes/new`, `/instructor/quizzes/[quizId]`
  editor with a share-link manager (window, attempt cap, access code, payment), a Quizzes link on
  the instructor overview, learner link page `/quiz/[token]` (window, code entry, pay, start/resume)
  and attempt page `/quiz/[token]/attempt/[attemptId]`. Checkout, purchases and receipts label quiz
  orders.
- Evidence: `npm run typecheck` **0**; focused vitest `tests/unit/quiz` and `tests/unit/orders`;
  `npm run build`. SQL suite `supabase/tests/quiz_phase2.sql` is written and wired into
  `verify_local.py` but was not run here (no PostgreSQL in this workspace). The migrations are not
  applied to the hosted database, nothing is deployed and no browser view was taken.
- Open: a quiz-link order is platform revenue with zero commission (no instructor payout); the plan's
  open item on whether quiz payments should later pay the instructor stays open.

### Phase 3 delivery (1 January 2027)

- Mobile API client (`apps/mobile/lib/api.ts`): `getCourseQuiz`, `startCourseQuizAttempt`,
  `getQuizAttempt`, `saveQuizAnswer`, `submitQuizAttempt`, `listMyQuizResults`, using the existing
  web routes SN-API-218…223 with the Bearer token session.
- Screens: the course detail shows a Course quiz card for a signed-in learner when a quiz is
  published (title, pass mark, attempts used, best score, Start or Resume). The quiz start screen
  `/quiz/[courseId]` shows the summary and starts or resumes an attempt. The runner
  `/quiz/[courseId]/attempt/[attemptId]` shows the questions (single choice, multiple choice,
  true/false, short answer), saves answers as they change, counts down the quiz time limit and
  submits when time runs out, then shows the score, pass state and per-question review with the
  correct answers and explanations. Option shuffling is deterministic per attempt, matching the web
  runner.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck`
  **0**. No device or emulator run and no visual check; no migration, API or deployment change.
- Stand-alone quiz links in the app (SN-DEC-088, 1 January 2027): the mobile app now opens a
  stand-alone link by token or pasted link from the dashboard (`/quiz-link/[token]`) and takes the
  attempt in the app (`/quiz-link/[token]/attempt/[attemptId]`, same runner as the course quiz). A
  required access code is entered in the app. A required payment hands off to the web page
  `/quiz/[token]` (link opened in the browser) because the checkout stays on the web; after paying,
  the learner refreshes and starts in the app. Proctoring stays in Phase 4.

## 11. Open items

- Face match: on device or on server? (Server is more reliable but costs more and sends biometric data off device.)
- Exact photo capture interval and resolution (balance accuracy vs battery/data).
- Whether an instructor can review raw photos or only summaries.
- Payment provider reuse: confirm it fits the existing ledger rules.

## 12. Notes

- No code is written yet. This document is planning only.
- Specs win. If the suite is silent on a point, record a decision instead of inventing behaviour.
EOF
echo done

### Follow-up review fixes (2 January 2027, SN-DEC-091)

- Editor follow-up (2 January 2027): the instructor quiz editor now has a **Delete quiz** action that
  calls `DELETE /api/v1/quizzes/{id}` after a confirmation and goes back to the quiz list (stand-alone)
  or the course quiz page (course quiz); the server still refuses a quiz with attempts
  (`quiz_has_attempts`) or orders (`quiz_has_orders`) and the editor shows that message. The export
  card has optional **From date** and **To date** inputs that pass `from`/`to` to the export route;
  each day is sent as the full local day (start of the first day, end of the last day), and the
  links are hidden when the end date is before the start date. No API, SQL or migration change.

- Migration `supabase/migrations/20270101120000_quiz_review_fixes_followup.sql`:
  - `delete_quiz` also refuses a quiz with orders (`quiz_has_orders`), so deleting links cannot break
    `orders.quiz_link_id` (which restricts); the API maps it to `409`.
  - Retention removes storage objects first: `proctoring_due_photos()` lists due photos and
    `purge_quiz_proctoring(uuid[])` deletes only the named due photo rows plus all due events. The
    job passes the ids whose storage objects were removed; a failed storage call keeps the rows for
    the next run and answers `503`.
  - The quiz time limit starts after consent, and after the reference photo for mobile attempts
    (`attempt_past_limit`). Consent and reference time no longer count against the quiz limit.
    Both runners wait for the same ready point and fire the time-up submit once.
  - The web runner refuses to continue a `mobile`-mode attempt. The mobile runner applies face
    proctoring only to `mobile`-mode attempts and blocks on a missing proctoring status.
  - The mobile app retries a face capture at lower quality (0.5, 0.25, 0.1) when the route refuses
    the photo for being over 1.5 MB.
- SQL suites extended for the order refusal, the time-limit start, the due photo list and the
  selective purge.
- Evidence: fresh local Postgres with every migration (2 contrib skips), `rls_smoke.sql`,
  `instructor_application.sql` and the three quiz suites **ALL OK**; `npm run typecheck` **0**;
  `npm run typecheck:shared` **0**; `npm run typecheck:mobile` **0**; `npx vitest run tests/unit/quiz
  tests/unit/orders` 75 passed. Migrations are not applied to the hosted database; nothing is
  deployed and no browser or device view was taken.

### Review fixes (1 January 2027, SN-DEC-090)

- Migration `supabase/migrations/20270101110000_quiz_review_fixes.sql`:
  - `grant usage on schema assessment to authenticated` (the certificate migration had revoked it from
    public, so every quiz function call from the app failed with "permission denied for schema
    assessment").
  - `attempts.proctoring_mode` (`mobile` face proctoring, `web` basic checks) recorded from the
    client header by the start functions. Proctored attempts must record consent before an answer or
    submit is accepted; mobile attempts must also have the reference photo. The refusal codes are
    `consent_required` and `reference_photo_required`.
  - Web basic checks: the new events `tab_switch`, `window_blur` and `fullscreen_exit` are accepted
    for any in-progress attempt. The web runner shows a consent screen for a proctored quiz, records
    these events after consent and offers an Enter fullscreen button; the instructor review counts
    them and flags heavy tab switching.
  - Retention follows s9: the deadline is the later of the quiz window close and the attempt end,
    plus the retention days. A purge computes it from the current setting so an admin change also
    applies to records already held, and the admin set recomputes `delete_after`.
  - `instructor_export_data(p_quiz, p_from, p_to)` takes an optional date range and returns per-attempt
    behaviour counts (look-away, app switches, face mismatches, tab switches, window blurs, fullscreen
    exits, and the remaining counts) and risk flags. Word, Excel and PDF exports include the date
    range and the behaviour columns when `behaviourAvailable` is true (proctoring on or events
    present).
  - `delete_quiz(p_quiz)` backs `DELETE /api/v1/quizzes/{quizId}`; a quiz with attempts is refused
    with `quiz_has_attempts` (answers and results are kept).
- SQL suites `quiz_phase1.sql`, `quiz_phase2.sql` and `quiz_phase4.sql` repaired so they run with no
  patches on a fresh local database (assertion order, role switches, purge base), and extended for the
  new gates, behaviour export, date range and delete.
- App: export route accepts `from` and `to`; admin page `/admin/quiz-retention` with a nav entry; daily
  GitHub workflow `.github/workflows/quiz-retention-worker.yml` calls the retention job; mobile
  screenshot detection with `expo-screen-capture` (`addScreenshotListener`); web timer auto-submit no
  longer uses a stale answers closure.
- Evidence: local Postgres with every migration, `rls_smoke.sql`, `instructor_application.sql` and the
  three quiz suites **ALL OK**; `npm run typecheck` 0; `npm run typecheck:shared` 0;
  `npm run typecheck:mobile` 0; `npm run build` 0; `npx vitest run tests/unit/quiz tests/unit/orders`
  75 passed. Migrations are not applied to the hosted database; nothing is deployed and no browser or
  device view was taken.

### Phase 4 delivery (1 January 2027)

- Migration `supabase/migrations/20270101100000_quiz_phase4.sql`: `assessment.proctor_events`,
  `assessment.face_photos`, `assessment.quiz_retention_settings` (default 30 days) and
  `attempts.proctoring_consent_at`; security-definer functions for learner consent, events, photo
  registration and status, instructor review, manual mismatch flag, admin retention and
  `purge_quiz_proctoring`. SQL suite `supabase/tests/quiz_phase4.sql` is wired into
  `verify_local.py` (not run here: no PostgreSQL).
- API: `GET/POST /api/v1/quiz-attempts/{id}/proctoring`, `/proctoring-consent`, `/proctor-event`,
  `/face`, `GET /api/v1/quizzes/{id}/proctoring`,
  `GET /api/v1/proctoring-photos/{photoId}`,
  `POST /api/v1/quiz-attempts/{id}/flag-mismatch`, `GET/PATCH /api/v1/admin/quiz-retention` and the
  internal job `GET/POST /api/internal/jobs/quiz-retention` (SN-API-001 §3.14).
- Photo storage: private Supabase Storage bucket, `QUIZ_PROCTOR_BUCKET` (default `quiz-proctoring`).
  The bucket must exist and be private before uploads work; without `NEXT_PUBLIC_SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY` the upload route answers `503`.
- Mobile: the shared quiz runner shows a consent screen before the questions of a proctored attempt,
  captures the reference photo with `expo-camera` (front camera) before the quiz opens, captures a
  photo every 30 seconds while answering, and records `app_background`, `screen_minimized` and
  `app_switch` events from `AppState`. `screenshot` is accepted by the API but the app does not
  detect screenshots (no listener installed). The camera permission text is set in the `expo-camera`
  plugin in `apps/mobile/app.json`.
- Instructor review: `/instructor/quizzes/[quizId]/proctoring` (linked from the quiz editor) shows
  per-attempt behaviour counts, risk flags, the event list and signed-URL face photos, with a
  "Mark face mismatch" action.
- Automatic face comparison stays open: no face-matching provider is configured; the instructor
  compares photos and marks a mismatch. The export behaviour columns and date range were added by the
  review fixes above (SN-DEC-090); mobile screenshot detection now uses `expo-screen-capture`.
- Verified: `npm run typecheck:mobile` **0**; `npm run typecheck:shared` **0**; `npm run typecheck`
  **0**; `npx vitest run tests/unit/quiz` 27 passed. No device or emulator run and no visual check;
  migration not applied, SQL suite not run.
