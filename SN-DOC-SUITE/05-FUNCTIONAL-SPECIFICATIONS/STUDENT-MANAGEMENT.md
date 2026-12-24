# Functional Specification — Student Management (SN-MOD-003)

| Field | Value |
|---|---|
| Document ID | SN-FS-SM-001 |
| Module ID | SN-MOD-003 |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Product Owner |
| Classification | Internal — Confidential |
| Date | 24 December 2026 |
| Related | SN-SRS-001, SN-FS-CM-001, SN-FS-MKT-001, SN-DBD-001 |

---

## 1. PURPOSE

Manage the learner's relationship with the platform: their profile as a learner, enrolments, learning activity,
progress summaries, purchase history and certificates. This module does not own course content (SN-MOD-004) or
access rights (entitlements live with enrolment, but the policy is defined in the course module).

---

## 2. ACTORS

| Actor | Access |
|---|---|
| Learner (authenticated, verified) | Own records only |
| Instructor | Aggregate progress of learners enrolled in owned courses (no contact details) |
| Administrator | All records, read and administrative actions |
| Support staff (future) | Read with reason and audit entry |

---

## 3. DATA OWNED

| Entity | Key fields |
|---|---|
| Learner profile | Account reference, display name, avatar, bio, locale, country code and IANA time zone (P20-1, SN-DEC-057) |
| Device binding | One device hash per active account, bound at login, verification and reset (identity, P20-1, SN-DEC-057) |
| Enrolment | Account, course, status, source, enrolled_at, last_activity_at |
| Lesson progress | Account, lesson, course, completed_at, position_seconds |
| Course progress projection | Account, course, completed_lessons, total_lessons, percent, completed_at |
| Purchase history view | Derived from orders (owned by payments) |
| Certificate list view | Derived from certificates (owned by certification) |

---

## 4. FUNCTIONAL REQUIREMENTS

| ID | Function | Detail | Release |
|---|---|---|---|
| SN-FS-SM-F01 | Learner dashboard | Lists active enrolments ordered by last activity with progress bars and a "Continue learning" card resolving the next incomplete lesson | R1 |
| SN-FS-SM-F02 | Enrol in free course | Creates enrolment and entitlement atomically for `access_type = free`; returns existing enrolment if present | R1 |
| SN-FS-SM-F03 | Enrolment detail | Shows chapters, per-lesson completion, current position, course completion state | R1 |
| SN-FS-SM-F04 | Mark lesson complete | Idempotent upsert; recomputes course progress; emits `LessonCompleted` | R1 |
| SN-FS-SM-F05 | Save playback position | Upserts `position_seconds`; throttled client writes (≤ 1 per 15 s) | R1 |
| SN-FS-SM-F06 | Resume learning | Resolves the most recent incomplete lesson across courses | R1 |
| SN-FS-SM-F07 | Profile management | Update display name, bio, avatar, locale, and country and time zone (P20-1, SN-DEC-057); avatar type/size validated. Country (full ISO list) and time zone (detected, editable) are asked during onboarding beside date of birth; dates shown to the learner use the profile time zone. One account runs on one device and one device carries one account; a second account on the same device or a second device on the same account is refused | R1 |
| SN-FS-SM-F08 | Learning history | Chronological list of lessons completed with course and date | R1 |
| SN-FS-SM-F09 | Purchase history | Order list with reference, amount, status, receipt link | R3 |
| SN-FS-SM-F10 | Referral summary | Referral code, clicks, registrations, qualified count, unlocks (delegated to SN-MOD-008) | R4 |
| SN-FS-SM-F11 | Certificate list | Issued certificates with verification links (delegated to SN-MOD-014) | R4 |
| SN-FS-SM-F12 | Account deactivation request | Requests deactivation; blocks login; retains financial records per policy | R1 |
| SN-FS-SM-F13 | Data export request | Exports profile, enrolments, progress and orders as a machine-readable file | R1 |

---

## 5. BUSINESS RULES

| ID | Rule |
|---|---|
| SN-BR-101 | A learner may hold at most one active enrolment per course |
| SN-BR-102 | Enrolment does not grant access to gated content; entitlement does |
| SN-BR-103 | Progress counts only published lessons that existed at the time of computation |
| SN-BR-104 | Completed lessons remain completed if a course is later restructured, unless the lesson is removed |
| SN-BR-105 | Deactivating an account does not delete ledger, order or certificate records |
| SN-BR-106 | A suspended account cannot enrol, learn or purchase but retains its data |
| SN-BR-107 | Learners cannot see other learners' progress, identity or activity |
| SN-BR-108 | Instructors see only aggregate progress for their own courses, never learner emails |

---

## 6. STATES

### 6.1 Enrolment

| State | Entry | Exit |
|---|---|---|
| active | On enrolment creation | Completed or cancelled |
| completed | All eligible lessons complete and completion policy satisfied | Reopened if new required lessons are added |
| cancelled | Administrative action or deactivation | Never |

### 6.2 Course progress

`percent = floor(completed_lessons / total_lessons × 100)`, `0` when `total_lessons = 0`.

---

## 7. VALIDATION AND ERRORS

| Condition | Response |
|---|---|
| Enrol in paid course without purchase | `403 entitlement_required` |
| Enrol twice | `200` with existing enrolment (idempotent) |
| Enrol in unpublished course | `409 course_not_published` |
| Complete a lesson not entitled | `403 entitlement_required` |
| Progress for a deleted lesson | Ignored; recomputed |
| Avatar over 2 MB or wrong type | `422 validation_failed` |
| Export requested twice within 24 h | `429` with retry time |

---

## 8. PERMISSIONS

| Action | Learner | Instructor | Admin |
|---|---|---|---|
| Read own dashboard | ✔ | ✔ | ✔ |
| Read own enrolment detail | ✔ | ✔ | ✔ |
| Read another learner's progress | ✖ | aggregate only (own courses) | ✔ |
| Update own profile | ✔ | ✔ | ✔ |
| Deactivate own account | ✔ | ✔ | ✔ |
| Cancel another enrolment | ✖ | ✖ | ✔ |

---

## 9. INTERFACE MAPPING

| Function | Endpoint |
|---|---|
| Dashboard | `GET /api/v1/me/enrolments` |
| Enrol | `POST /api/v1/courses/{slug}/enrol` |
| Enrolment detail | `GET /api/v1/me/enrolments/{courseId}` |
| Complete lesson | `POST /api/v1/learn/{courseId}/lessons/{lessonId}/complete` |
| Save position | `POST /api/v1/learn/{courseId}/lessons/{lessonId}/position` |
| Profile | `PATCH /api/v1/me` |
| Purchases | `GET /api/v1/me/orders` |

---

## 10. EVENTS EMITTED

| Event | Consumers |
|---|---|
| `LearnerEnrolled` | Notification, Analytics |
| `LessonCompleted` | Analytics, Certification |
| `CourseProgressUpdated` | Analytics |
| `CourseCompleted` | Certification, Notification |
| `ProfileUpdated` | Analytics (dimension refresh) |

---

## 11. NON-FUNCTIONAL NOTES

- Dashboard query must return in ≤ 300 ms for a learner with 50 enrolments (index on `(account_id, last_activity_at)`).
- Progress recomputation is incremental: update the projection on each completion rather than recomputing all.
- Position writes are cheap upserts and must not trigger full progress recomputation.

---

## 12. ACCEPTANCE CRITERIA

1. A learner enrols in a free course and sees the course in the dashboard immediately.
2. Marking a lesson complete updates the progress bar to the correct percentage without a page reload.
3. Returning after 24 hours resumes at the last lesson and playback position.
4. A suspended learner is refused enrolment with a clear message.
5. Instructor analytics show completion counts but never learner contact details.

---

## 13. DECISION STATUS — ALL APPROVED 15 NOVEMBER 2026

> Approved: purchased courses confer **lifetime access** by default; on refund, **progress is retained** while the
> entitlement is revoked; instructor-to-student messaging **deferred**. Source: SN-DEC-REG-001 v2.0.

| Ref | Question | Impact |
|---|---|---|
| E2 | Permanent access to purchased courses | Entitlement expiry field |
| D5 | Refund → progress retention | Whether progress is kept on revocation |
| G5 | Instructor-to-student messaging | Future communication surface |

---

## 14. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
