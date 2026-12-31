# Online Quiz — Implementation Plan

| Field | Value |
|---|---|
| Document ID | SN-QZ-001 |
| Title | Online Quiz — Implementation Plan |
| Version | 0.1 |
| Status | **DRAFT — planning only.** No code written yet. Awaiting Product Owner confirmation before Phase 1. |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 31 December 2026 |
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

- Phase 1 (web): data model + course quiz create/edit + student take quiz + score + export (docx/xlsx/pdf).
- Phase 2 (web): stand-alone quiz + timed link + access code + payment + attendance report.
- Phase 3 (mobile): take quiz in the app.
- Phase 4 (mobile): proctoring (consent, face capture, compare, behaviour events, instructor review).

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