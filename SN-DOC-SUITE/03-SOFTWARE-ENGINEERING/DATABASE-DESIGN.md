# Database Design — ednori

| Field | Value |
|---|---|
| Document ID | SN-DBD-001 |
| Title | Database Design |
| Version | 1.28 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 1 January 2027 |
| Related | SN-DDD-001, SN-SAD-001, SN-SEC-003, SN-SRS-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-FS-AI-001, SN-FS-AIC-001, SN-FS-STU-001, SN-FS-COM-001, SN-FS-OPP-001 |

---

## 1. PLATFORM AND CONVENTIONS

| Decision | Choice |
|---|---|
| Engine | PostgreSQL (Supabase managed) |
| Extensions | `pgcrypto` (UUIDs), `citext` (email), `pg_trgm` (search) |
| Primary keys | UUID v4 (`uuid_generate_v4()`) unless a natural key is safer |
| Naming | `snake_case` tables and columns, plural table names |
| Schemas | One schema per bounded context (`identity`, `catalogue`, `enrolment`, `instructor`, `payments`, `ledger`, `referral`, `assessment`, `certificates`, `reviews`, `notify`, `ads`, `admin`, `analytics`, `content`, `tools`, `library`, `ai`) |
| Timestamps | `created_at timestamptz not null default now()`; `updated_at` maintained by trigger |
| Money | `amount_minor bigint` + `currency char(3)`; never `float` |
| Booleans | `is_*` prefix, `not null default false` |
| Enums | PostgreSQL enum types per domain concept, versioned in migrations |
| Soft delete | `deleted_at timestamptz null` on user-facing entities |
| Audit | `admin.audit_log` append-only; `ledger.ledger_entries` append-only |
| RLS | Enabled on every table containing user data |

---

## 2. ENTITY RELATIONSHIP OVERVIEW

```mermaid
erDiagram
  ACCOUNTS ||--|| PROFILES : has
  ACCOUNTS ||--o{ ROLE_ASSIGNMENTS : holds
  ACCOUNTS ||--o| INSTRUCTOR_PROFILES : may_have
  ACCOUNTS ||--o{ REFERRAL_CODES : owns
  COURSES ||--o{ CHAPTERS : contains
  CHAPTERS ||--o{ LESSONS : contains
  CATEGORIES ||--o{ COURSES : classifies
  ACCOUNTS ||--o{ ENROLMENTS : enrolls
  COURSES ||--o{ ENROLMENTS : receives
  ENROLMENTS ||--o{ LESSON_PROGRESS : tracks
  ACCOUNTS ||--o{ ENTITLEMENTS : holds
  COURSES ||--o{ ENTITLEMENTS : grants
  ACCOUNTS ||--o{ ORDERS : places
  COURSES ||--o{ ORDERS : purchased_as
  ORDERS ||--o{ PAYMENTS : settled_by
  ORDERS ||--o{ LEDGER_ENTRIES : produces
  ACCOUNTS ||--o{ WITHDRAWALS : requests
  WITHDRAWALS ||--o{ LEDGER_ENTRIES : settles
  ACCOUNTS ||--o{ REFERRAL_ATTRIBUTIONS : referred
  REFERRAL_CODES ||--o{ REFERRAL_CLICKS : receives
  COURSES ||--o{ REVIEWS : receives
  ACCOUNTS ||--o{ CERTIFICATES : earns
  COURSES ||--o{ CERTIFICATES : issued_for
  COURSES ||--o{ ASSESSMENTS : contains
```

---

## 3. SCHEMA: identity

### 3.1 `identity.accounts`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | uuid | PK, default gen_random_uuid() | |
| email | citext | unique, not null | Normalised lowercase |
| password_hash | text | null | Null when provider manages credentials |
| status | account_status | not null default 'active' | active, suspended, deactivated |
| email_verified_at | timestamptz | null | |
| last_login_at | timestamptz | null | |
| created_at / updated_at | timestamptz | not null | |
| deleted_at | timestamptz | null | Soft delete |

Indexes: `unique(email)`, `idx_accounts_status(status)`.

### 3.2 `identity.profiles`

| Column | Type | Constraints |
|---|---|---|
| account_id | uuid | PK, FK → accounts(id) ON DELETE CASCADE |
| display_name | text | not null, 2–80 chars |
| bio | text | null, ≤ 1000 chars |
| avatar_path | text | null |
| locale | text | not null default 'en-NG' |
| country_code | char(2) | null, ISO 3166-1 alpha-2 uppercase (`identity_profiles_country_code_check`) |
| timezone | text | null, IANA time zone name (`identity_profiles_timezone_check`), P20-1 |

Country and time zone are recorded during onboarding beside date of birth and can be changed on the profile page through `identity.record_own_region(country, timezone)` (verified active account, format checks, audit `identity.region_recorded`, SN-DEC-057). Server-rendered dates use the profile time zone from the `sn_tz` cookie; stored instants stay UTC.

### 3.3 `identity.role_assignments`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK → accounts(id) |
| role | staff_role | not null | moderator, course_manager, admin, finance |
| granted_by | uuid | FK → accounts(id) |
| granted_at | timestamptz | not null |

Unique: `(account_id, role)`. Index: `idx_roles_role(role)`.

### 3.4 `identity.sessions`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK → accounts(id) |
| token_hash | text | unique, not null |
| user_agent | text | null |
| ip_hash | text | null (hashed, not raw) |
| expires_at | timestamptz | not null |
| revoked_at | timestamptz | null |

### 3.5 `identity.verification_tokens`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK |
| purpose | token_purpose | verify_email, reset_password |
| token_hash | text | unique |
| expires_at | timestamptz | not null |
| consumed_at | timestamptz | null |

### 3.6 `identity.device_bindings` (P20-1, SN-DEC-057)

| Column | Type | Constraints |
|---|---|---|
| account_id | uuid | PK, FK → accounts(id) ON DELETE CASCADE |
| device_hash | text | not null, unique (SHA-256 hex of the browser fingerprint) |
| user_agent | text | null, ≤ 300 chars |
| first_seen_at | timestamptz | not null default now() |
| last_seen_at | timestamptz | not null default now() |

Forced RLS with a select-own-row policy only; direct insert, update and delete are closed for clients. `identity.bind_device(hash, user_agent)` (authenticated) binds the account to a device, raising `device_in_use` when another account holds the hash, `device_mismatch` when the account holds another hash, `device_required` for a malformed hash and `email_unverified` for an unverified account; a repeat with the same hash only updates `last_seen_at`. `identity.admin_reset_device(account)` (Admin/Super Admin, audited `identity.device_reset`) clears a binding for lockout support.

---

## 4. SCHEMA: catalogue

### 4.1 `catalogue.categories`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| slug | text | unique, not null |
| name | text | not null |
| description | text | null |
| icon_key | text | null |
| accent_colour | text | null (design token key) |
| position | int | not null default 0 |
| is_active | boolean | not null default true |

### 4.2 `catalogue.courses`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | uuid | PK | |
| slug | text | unique, not null | |
| title | text | not null | 5–120 chars |
| subtitle | text | null | ≤ 160 |
| description | text | null | Markdown |
| outcomes | jsonb | not null default '[]' | Array of learning outcomes |
| requirements | jsonb | not null default '[]' | Prerequisites |
| category_id | uuid | FK → categories(id) | not null |
| owner_type | course_owner | not null | platform, instructor |
| owner_account_id | uuid | FK → accounts(id), null for platform | |
| instructor_profile_id | uuid | FK → instructor.instructor_profiles(id), null | |
| level | course_level | not null default 'beginner' | |
| language | text | not null default 'en' | |
| access_type | course_access | not null | free, free_referral, paid |
| price_minor | bigint | not null default 0 | 0 for free |
| currency | char(3) | not null default 'NGN' | |
| referral_threshold | int | null | Applies when access_type = free_referral |
| preview_chapter_count | int | not null default 0 | |
| navigation_mode | lesson_navigation | not null default 'free' | |
| lifecycle_state | course_lifecycle | not null default 'draft' | |
| moderation_state | moderation_state | not null default 'none' | |
| thumbnail_path | text | null | |
| promo_media_path | text | null | |
| published_at | timestamptz | null | |
| archived_at | timestamptz | null | |
| deleted_at | timestamptz | null | Never set for published courses |

Checks: `price_minor >= 0`; `access_type = 'paid'` implies `price_minor > 0`; `access_type = 'free'` implies
`price_minor = 0`.

Indexes: `unique(slug)`, `idx_courses_state(lifecycle_state, moderation_state)`,
`idx_courses_category(category_id)`, `idx_courses_owner(owner_account_id)`,
GIN trigram on `title`, `subtitle`.

### 4.3 `catalogue.chapters`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| course_id | uuid | FK → courses(id) ON DELETE CASCADE |
| title | text | not null |
| position | int | not null |
| is_preview | boolean | not null default false |
| created_at / updated_at | timestamptz | not null |

Unique: `(course_id, position)` deferred to allow reordering in one transaction.

### 4.4 `catalogue.lessons`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| chapter_id | uuid | FK → chapters(id) ON DELETE CASCADE |
| course_id | uuid | FK → courses(id) (denormalised for access checks) |
| title | text | not null |
| lesson_type | lesson_type | not null |
| position | int | not null |
| body_markdown | text | null |
| media_asset_id | text | null (streaming provider id) |
| image_path | text | null |
| resource_path | text | null |
| resource_name | text | null |
| duration_seconds | int | null |
| is_published | boolean | not null default true |
| created_at / updated_at | timestamptz | not null |

Unique: `(chapter_id, position)`. Index: `idx_lessons_course(course_id)`.

### 4.5 `catalogue.course_moderation`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| course_id | uuid | FK |
| reviewer_id | uuid | FK → accounts(id) |
| decision | moderation_decision | approve, reject, request_changes |
| reason | text | null (required for reject/request_changes) |
| created_at | timestamptz | not null |

---

## 5. SCHEMA: instructor

### 5.1 `instructor.instructor_profiles`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | unique, FK → accounts(id) |
| slug | text | unique |
| headline | text | null |
| biography | text | null |
| expertise | jsonb | not null default '[]' |
| portfolio_links | jsonb | not null default '[]' |
| identity_reference | text | null (document reference, not the document) |
| status | instructor_status | not null default 'pending' (pending, approved, rejected, revoked) |
| approved_at | timestamptz | null |
| approved_by | uuid | null |
| revoked_at | timestamptz | null |
| revocation_reason | text | null |

### 5.2 `instructor.applications`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK |
| revision | int | not null default 1 |
| payload | jsonb | not null |
| state | application_state | submitted, changes_requested, approved, rejected |
| reviewer_id | uuid | null |
| decision_reason | text | null |
| created_at / updated_at | timestamptz | not null |

Unique: one open application per account (`partial unique index where state in ('submitted','changes_requested')`).

### 5.3 `instructor.bank_accounts`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| instructor_profile_id | uuid | FK |
| bank_code | text | not null |
| bank_name | text | not null |
| account_number_enc | text | not null (encrypted at application layer) |
| account_number_last4 | char(4) | not null |
| account_name | text | not null |
| verified_at | timestamptz | null |
| is_default | boolean | not null default false |

---

## 6. SCHEMA: enrolment

### 6.1 `enrolment.enrolments`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK |
| course_id | uuid | FK |
| status | enrolment_status | active, completed, cancelled |
| source | enrolment_source | free, purchase, referral, admin_grant |
| enrolled_at | timestamptz | not null default now() |
| completed_at | timestamptz | null |
| last_activity_at | timestamptz | null |

Unique: `(account_id, course_id)` where status <> 'cancelled'.

### 6.2 `enrolment.entitlements`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK |
| course_id | uuid | FK |
| source | entitlement_source | free, purchase, referral, admin_grant |
| order_id | uuid | FK → payments.orders(id), null |
| granted_by | uuid | null |
| granted_at | timestamptz | not null default now() |
| expires_at | timestamptz | null |
| revoked_at | timestamptz | null |
| revocation_reason | text | null |

Unique: `(account_id, course_id)` where `revoked_at is null` (one active entitlement).

### 6.3 `enrolment.lesson_progress`

| Column | Type | Constraints |
|---|---|---|
| account_id | uuid | FK |
| lesson_id | uuid | FK → catalogue.lessons(id) |
| course_id | uuid | FK |
| completed_at | timestamptz | null |
| position_seconds | int | not null default 0 |
| updated_at | timestamptz | not null |

PK: `(account_id, lesson_id)`.

### 6.4 `enrolment.course_progress`

| Column | Type | Constraints |
|---|---|---|
| account_id | uuid | FK |
| course_id | uuid | FK |
| completed_lessons | int | not null default 0 |
| total_lessons | int | not null default 0 |
| percent | int | not null default 0 (0–100) |
| completed_at | timestamptz | null |

PK: `(account_id, course_id)`. Maintained as a derived projection; recomputable from `lesson_progress`.

---

## 7. SCHEMA: payments

### 7.1 `payments.orders`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| reference | text | unique, not null |
| account_id | uuid | FK |
| course_id | uuid | FK |
| amount_minor | bigint | not null, check > 0 |
| currency | char(3) | not null |
| commission_rate_bps | int | not null (snapshot at order time) |
| status | order_status | created, pending, paid, fulfilled, refunded, expired, abandoned |
| idempotency_key | text | null, unique per account |
| created_at / updated_at | timestamptz | not null |
| expires_at | timestamptz | not null |

### 7.2 `payments.payments`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| order_id | uuid | FK |
| provider | payment_provider | paystack, flutterwave |
| provider_reference | text | unique, not null |
| amount_minor | bigint | not null |
| currency | char(3) | not null |
| method | text | null (card, bank_transfer, ussd) |
| status | payment_status | initialised, pending, success, failed, refunded |
| verified_at | timestamptz | null |
| raw_response | jsonb | null (sanitised) |

### 7.3 `payments.provider_events`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| provider | payment_provider | not null |
| event_type | text | not null |
| provider_reference | text | null |
| payload | jsonb | not null |
| payload_hash | text | not null |
| signature_valid | boolean | not null |
| processed_at | timestamptz | null |
| outcome | text | null |
| received_at | timestamptz | not null default now() |

Unique: `(payload_hash, event_type)` to make replay detection trivial.

### 7.4 `payments.refunds`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| order_id | uuid | FK |
| payment_id | uuid | FK |
| amount_minor | bigint | not null |
| reason | text | null |
| requested_by | uuid | null |
| state | refund_state | requested, approved, rejected, processed |
| processed_at | timestamptz | null |
| provider_reference | text | null |

Check: cumulative refund amount per order ≤ paid amount (enforced by trigger).

---

## 8. SCHEMA: ledger

### 8.1 `ledger.accounts`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| kind | ledger_account_kind | platform_revenue, instructor_payable, learner_receivable, adjustments |
| owner_account_id | uuid | null (set for instructor_payable) |
| currency | char(3) | not null |

Unique: `(kind, owner_account_id, currency)`.

### 8.2 `ledger.entries` (append-only)

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK → ledger.accounts(id) |
| entry_type | ledger_entry_type | sale, commission, earning, refund, reversal, payout, adjustment, chargeback |
| direction | entry_direction | debit, credit |
| amount_minor | bigint | not null, check > 0 |
| currency | char(3) | not null |
| order_id | uuid | null |
| earning_id | uuid | null |
| withdrawal_id | uuid | null |
| reverses_entry_id | uuid | null |
| sequence | bigint | not null (monotonic identity) |
| description | text | not null |
| created_at | timestamptz | not null default now() |

Protection: `REVOKE UPDATE, DELETE` on the table from the application role; trigger raises on update/delete.

### 8.3 `ledger.earnings`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| instructor_profile_id | uuid | FK |
| order_id | uuid | FK |
| gross_minor | bigint | not null |
| commission_minor | bigint | not null |
| net_minor | bigint | not null |
| commission_rate_bps | int | not null |
| currency | char(3) | not null |
| state | earning_state | pending, available, withdrawn, reversed |
| available_at | timestamptz | null |
| created_at | timestamptz | not null |

Unique: `(order_id, instructor_profile_id)`. Check: `gross_minor = commission_minor + net_minor`.

### 8.4 `ledger.withdrawals`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| instructor_profile_id | uuid | FK |
| amount_minor | bigint | not null |
| currency | char(3) | not null |
| bank_account_id | uuid | FK |
| state | withdrawal_state | requested, approved, rejected, paid, failed |
| requested_at | timestamptz | not null |
| decided_by | uuid | null |
| decided_at | timestamptz | null |
| decision_reason | text | null |
| payout_reference | text | null |
| paid_at | timestamptz | null |

### 8.5 Balance view

```sql
create view ledger.account_balances as
select a.id as account_id,
       a.kind,
       a.owner_account_id,
       a.currency,
       coalesce(sum(case when e.direction = 'credit' then e.amount_minor
                         else -e.amount_minor end), 0) as balance_minor
from ledger.accounts a
left join ledger.entries e on e.account_id = a.id
group by a.id, a.kind, a.owner_account_id, a.currency;
```

Available instructor balance additionally excludes amounts reserved by withdrawals in `requested`/`approved`
state.

---

## 9. SCHEMA: referral

### 9.1 `referral.codes`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK, unique |
| code | text | unique, not null (8 chars, unambiguous alphabet) |
| created_at | timestamptz | not null |

### 9.2 `referral.clicks`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| code | text | not null |
| course_id | uuid | null |
| context | text | null |
| ip_hash | text | null |
| user_agent_hash | text | null |
| created_at | timestamptz | not null |

### 9.3 `referral.attributions`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| code | text | not null |
| referrer_account_id | uuid | FK |
| referred_account_id | uuid | FK, unique |
| course_id | uuid | null |
| state | qualification_state | pending, qualified, disqualified, revoked |
| qualified_at | timestamptz | null |
| disqualification_reason | text | null |
| created_at | timestamptz | not null |

### 9.4 `referral.unlocks`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| referrer_account_id | uuid | FK |
| course_id | uuid | FK |
| threshold | int | not null |
| qualified_count | int | not null |
| entitlement_id | uuid | FK → enrolment.entitlements(id) |
| created_at | timestamptz | not null |

Unique: `(referrer_account_id, course_id)`.

### 9.5 `referral.fraud_signals`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| attribution_id | uuid | FK |
| signal | text | not null |
| detail | jsonb | null |
| reviewed_by | uuid | null |
| created_at | timestamptz | not null |

---

## 10. SCHEMA: assessment, certificates, reviews

### 10.1 `assessment.quizzes`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| chapter_id | uuid | FK |
| course_id | uuid | FK |
| title | text | not null |
| pass_percent | int | not null default 70 |
| attempt_limit | int | null |
| is_required | boolean | not null default false |
| scope | quiz_scope | not null default course (course, standalone) |
| status | text | not null default draft (draft, published, archived) |
| time_limit_minutes | int | null, 1–600 |
| randomize_questions | boolean | not null default false |
| randomize_options | boolean | not null default false |
| proctoring_enabled | boolean | not null default false (Phase 4; used by `assessment.student_attempt_proctoring` and the Phase 4 functions) |
| owner_account_id | uuid | null FK for stand-alone quizzes (Phase 2) |

`course_id` and `category_id` are nullable for stand-alone quizzes (`scope = 'standalone'`, `owner_account_id` set); `quizzes_scope_shape` requires a course and category for a course quiz and no course, with an owner, for a stand-alone quiz.

### 10.2 `assessment.questions`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| quiz_id | uuid | FK |
| prompt | text | not null |
| question_type | question_type | single_choice, multiple_choice, true_false, short_answer |
| options | jsonb | not null |
| correct_option_ids | jsonb | not null (never sent to client before submit) |
| explanation | text | null |
| points | int | not null default 1, 1–100 |
| position | int | not null |

### 10.3 `assessment.attempts`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| quiz_id | uuid | FK |
| account_id | uuid | FK |
| score_percent | int | not null |
| passed | boolean | not null |
| answers | jsonb | not null (object keyed by question id) |
| status | text | not null default submitted (in_progress, submitted, timed_out) |
| score_points | int | null |
| total_points | int | null |
| answered_count | int | not null default 0 |
| unanswered_count | int | not null default 0 |
| duration_seconds | int | null |
| link_id | uuid | null FK → `assessment.quiz_links` (Phase 2) |
| proctoring_consent_at | timestamptz | null (Phase 4; set when the learner agrees to proctoring) |
| started_at | timestamptz | not null |
| submitted_at | timestamptz | null (set when the attempt is graded) |

**P4 proctoring (SN-QZ-001 Phase 4, SN-DEC-089).** `assessment.proctor_events` (attempt_id, event_type, occurred_at, detail) and `assessment.face_photos` (attempt_id, kind reference/capture, storage_path, captured_at, delete_after) are closed to browser roles. `assessment.quiz_retention_settings` (single row, `retention_days` default 30) is admin-controlled. Security-definer functions: `student_attempt_proctoring`, `student_record_proctoring_consent`, `student_record_proctor_event`, `student_register_face_photo`, `instructor_proctoring_summary`, `instructor_proctor_photo`, `instructor_flag_face_mismatch`, `admin_get_quiz_retention`, `admin_set_quiz_retention`, and `purge_quiz_proctoring` (service role only). Photo bytes live in the private Supabase Storage bucket `quiz-proctoring` (`QUIZ_PROCTOR_BUCKET` overrides it).

**P4 follow-up fixes (SN-QZ-001, SN-DEC-091; migration `20270101120000_quiz_review_fixes_followup.sql`).** `delete_quiz` also refuses a quiz with orders (`quiz_has_orders`); `proctoring_due_photos()` lists due photos and `purge_quiz_proctoring(uuid[])` deletes only the named due photo rows plus all due events, so the job removes storage objects before rows; `attempt_past_limit` starts the time limit after consent (and the reference photo for mobile attempts) and a missing consent or reference never causes a time-limit timeout; `student_attempt_proctoring` returns `proctoringMode` and `referenceCapturedAt`.

**P4 review fixes (SN-QZ-001, SN-DEC-090; migration `20270101110000_quiz_review_fixes.sql`).** `grant usage on schema assessment to authenticated`; `assessment.attempts.proctoring_mode` (`web`/`mobile`) set by the start functions from the client; proctor events accept `tab_switch`, `window_blur` and `fullscreen_exit` for any in-progress attempt; `student_save_answer` and `student_submit_attempt` refuse a proctored attempt with `consent_required` (and `reference_photo_required` for `mobile`) before consent and the reference photo; retention is the later of the link close and the attempt end plus the current retention days (`proctoring_retention_base`), with `admin_set_quiz_retention` recomputing `face_photos.delete_after` and `purge_quiz_proctoring` using the current setting; `instructor_proctoring_summary` counts the web events and adds a `tab_switches` flag; `instructor_export_data(p_quiz, p_from, p_to)` adds the date range, per-attempt behaviour counts and risk flags; `delete_quiz(uuid)` removes a quiz with no attempts (`quiz_has_attempts` otherwise).

**P1 quiz (SN-QZ-001 Phase 1, SN-DEC-085).** The quiz tables stay closed to browser roles; reads and
writes go through security-definer functions in `assessment` (`save_quiz`, `save_question`,
`delete_question`, `instructor_*`, `student_*`). The existing certificate triggers on a passed attempt
are unchanged.

**P2 quiz (SN-QZ-001 Phase 2, SN-DEC-086).** Adds `assessment.quiz_links` (id, quiz_id, token unique,
opens_at, closes_at, max_attempts, access_code_hash MD5, payment_required, price_minor, currency,
revoked_at, created_by, timestamps; window and payment checks) and `assessment.quiz_link_access`
(link_id, account_id, code_verified_at) with forced RLS and no direct browser access;
`assessment.attempts.link_id` ties a stand-alone attempt to its link. Runs through
`save_standalone_quiz`, `instructor_list_quizzes`, `save_quiz_link`, `revoke_quiz_link`,
`instructor_list_quiz_links`, `quiz_link_for_student`, `student_verify_quiz_code`,
`student_start_link_attempt`, and the internal `attempt_past_limit` helper (quiz time limit or link
`closes_at`). `orders.orders.quiz_link_id` is the third product shape; `orders.create_quiz_order`
snapshots the link price with zero commission and `payments.fulfil_order` credits the platform
commission for the full amount.

### 10.4 `certificates.certificates`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| reference | text | unique, not null |
| account_id | uuid | FK |
| course_id | uuid | FK |
| course_title_snapshot | text | not null |
| learner_name_snapshot | text | not null |
| instructor_name_snapshot | text | null |
| issued_at | timestamptz | not null |
| document_path | text | null |
| revoked_at | timestamptz | null |
| revocation_reason | text | null |

Unique: `(account_id, course_id)`.

### 10.5 `reviews.reviews`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| course_id | uuid | FK |
| account_id | uuid | FK |
| rating | int | not null, check between 1 and 5 |
| body | text | null, ≤ 2000 chars |
| state | review_state | published, hidden, removed |
| removed_reason | text | null |
| created_at / updated_at | timestamptz | not null |

Unique: `(course_id, account_id)`.

---

## 11. SCHEMA: notify, ads, admin, analytics

### 11.1 `notify.notifications`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | FK |
| kind | text | not null |
| title | text | not null |
| body | text | null |
| link_path | text | null |
| read_at | timestamptz | null |
| created_at | timestamptz | not null |

Index: `(account_id, read_at desc)`.

### 11.2 `notify.email_deliveries`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| account_id | uuid | null |
| template | text | not null |
| recipient_hash | text | not null |
| status | delivery_status | queued, sent, delivered, bounced, failed |
| attempts | int | not null default 0 |
| last_error | text | null |
| provider_message_id | text | null |
| created_at / updated_at | timestamptz | not null |

### 11.3 `ads.placements`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| slot_key | text | unique, not null |
| provider | text | not null |
| provider_unit_id | text | null |
| is_enabled | boolean | not null default false |
| allowed_contexts | jsonb | not null default '["catalogue","free_lesson"]' |
| created_at / updated_at | timestamptz | not null |

### 11.4 `admin.settings`

| Column | Type | Constraints |
|---|---|---|
| key | text | PK |
| value | jsonb | not null |
| updated_by | uuid | null |
| updated_at | timestamptz | not null |

Seeded keys: `commission_rate_bps`, `min_price_minor`, `max_price_minor`, `referral_threshold`,
`settlement_days`, `min_withdrawal_minor`, `refund_window_days`, `refund_max_progress_percent`,
`feature_payments`, `feature_referrals`, `feature_ads`, `feature_certificates`.

### 11.5 `admin.audit_log` (append-only)

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| actor_account_id | uuid | null (system actions) |
| action | text | not null |
| target_type | text | not null |
| target_id | text | null |
| before | jsonb | null |
| after | jsonb | null |
| correlation_id | text | null |
| created_at | timestamptz | not null default now() |

Index: `(target_type, target_id)`, `(actor_account_id, created_at desc)`.

### 11.6 `analytics.daily_metrics`

| Column | Type | Constraints |
|---|---|---|
| day | date | PK part |
| metric | text | PK part |
| dimension | text | PK part (e.g. category, course_id, 'all') |
| value | numeric | not null |

---

## 12. SCHEMA: R5 PRODUCTIVITY (planned for P14-2, P14-5 and P14-6)

These tables are specified in P14-1 and are created by migrations in the build slices named in the heading. Exact
constraints are implemented in those migrations; this section is the design authority.

### 12.1 `catalogue.academies` and category link (P14-2)

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK, default gen_random_uuid() |
| slug | text | unique, not null; lowercase kebab-case, 2–60 chars, immutable after first publish |
| name | text | not null, unique case-insensitive, 2–80 chars |
| tagline | text | null, ≤ 120 chars |
| description | text | null, ≤ 2,000 chars (Markdown) |
| icon_key | text | null |
| accent_colour | text | null (design token key) |
| cover_image_path | text | null |
| position | int | not null default 0 |
| is_active | boolean | not null default false |
| created_at / updated_at | timestamptz | not null |

Changes to `catalogue.categories`: add `academy_id uuid not null references catalogue.academies(id)` after the
backfill of the four existing categories (ACADEMIES §5). Index: `idx_categories_academy(academy_id, position)`;
`idx_academies_active(is_active, position)`.

### 12.2 `tools.tools` (P14-3)

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| slug | text | unique, not null; matches the code component key |
| name | text | not null, 2–80 chars |
| summary | text | not null, ≤ 160 chars |
| description | text | not null, ≤ 4,000 chars |
| category_key | text | not null, check in (`education`, `business`, `documents`, `career`, `technology`, `practical`) |
| icon_key | text | null |
| related_category_slug | text | null; published course category used for real related courses |
| position | int | not null default 0 |
| is_active | boolean | not null default false |
| seo_title | text | null, ≤ 70 chars |
| seo_description | text | null, ≤ 160 chars |
| created_at / updated_at | timestamptz | not null |

No personal data columns exist. Index: `idx_tools_public(is_active, category_key, position)`. All 20 tools
from FREE-TOOLS §6 are seeded inactive; none is public until enabled after verification.

### 12.3 `library.categories` and `library.tags` (P14-5)

`library.categories` (shared with blog): id uuid PK; slug text unique not null; name text not null; description
text null; position int not null default 0; is_active boolean not null default true; created_at / updated_at.

`library.tags`: id uuid PK; slug text unique not null; name text not null (2–40 chars); is_active boolean not null
default true; created_at / updated_at.

Indexes: `idx_library_categories_active(is_active, position)`, `unique(tags.slug)`.

### 12.4 `library.resources` (P14-5)

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| slug | text | unique, not null; kebab-case, 3–100 chars |
| title | text | not null, 5–140 chars |
| summary | text | not null, 20–320 chars |
| description | text | not null, ≤ 10,000 chars (Markdown) |
| category_id | uuid | not null, FK → library.categories(id) |
| academy_id | uuid | null, FK → catalogue.academies(id) (used for browsing and related courses) |
| resource_type | text | not null, check in (`pdf`, `document`, `worksheet`, `guide`, `external_link`) |
| file_path | text | null, storage object key |
| file_name | text | null, display label ≤ 140 chars |
| file_size_bytes | bigint | null, check > 0 and ≤ 26,214,400 |
| mime_type | text | null; PDF, DOCX, PPTX, XLSX only |
| external_url | text | null; https only |
| cover_image_path | text | null |
| author_name | text | not null, 2–120 chars |
| source_name | text | not null, 2–160 chars |
| licence_name | text | not null, 2–80 chars |
| licence_url | text | null, https only |
| rights_basis | text | not null, check in (`platform_authored`, `licensed`, `public_domain`, `permission_granted`) |
| rights_note | text | null, ≤ 2,000 chars; required for `licensed` and `permission_granted` on publish |
| status | text | not null default `draft`, check in (`draft`, `published`, `archived`) |
| published_at | timestamptz | null |
| download_count | bigint | not null default 0; incremented only by the access function |
| rights_confirmed_by | uuid | null, FK → identity.accounts(id) |
| rights_confirmed_at | timestamptz | null |
| created_by / updated_by | uuid | null, FK → identity.accounts(id) |
| deleted_at | timestamptz | null |
| created_at / updated_at | timestamptz | not null |

Checks: exactly one of `file_path` or `external_url` is non-null (`resource_type = 'external_link'` requires
`external_url`; hosted types require `file_path`, `file_size_bytes` and `mime_type`). Publication requires
`rights_confirmed_at` non-null and, for `licensed`/`permission_granted`, a non-empty `rights_note`.
Indexes: `idx_library_public(status, published_at desc)`, `idx_library_category(category_id, status)`,
GIN trigram on `title` and `summary`.

### 12.5 `library.resource_tags` (P14-5)

resource_id uuid FK → library.resources(id) ON DELETE CASCADE; tag_id uuid FK → library.tags(id) ON DELETE
CASCADE; primary key (resource_id, tag_id). Index: `idx_resource_tags_tag(tag_id)`.

### 12.6 `content.blog_posts`, versions and tags (P14-6)

`content.blog_posts`: id uuid PK; slug text unique not null; title text not null (5–140 chars); excerpt text not
null (20–320 chars); cover_image_path text null; cover_image_alt text null; category_id uuid null FK →
library.categories(id); body_sections jsonb not null default '[]' (structured sections, no HTML); status text not
null default `draft` check in (`draft`, `published`, `archived`); publish_at timestamptz null; published_at
timestamptz null; author_display_name text null (required for publish); seo_title text null; seo_description text
null (≤ 160 chars); created_by / updated_by uuid null FK → identity.accounts(id); deleted_at timestamptz null;
created_at / updated_at timestamptz not null. Indexes: `idx_blog_public(status, published_at desc)`,
`idx_blog_schedule(status, publish_at)`, GIN trigram on `title` and `excerpt`.

`content.blog_post_versions`: id uuid PK; post_id uuid not null FK → content.blog_posts(id) ON DELETE CASCADE;
version int not null check ≥ 1; title, excerpt, cover_image_path, cover_image_alt, category_id, body_sections,
author_display_name, seo_title, seo_description snapshots; saved_by uuid null FK → identity.accounts(id); saved_at
timestamptz not null default now(); published_at timestamptz null; unique(post_id, version). Append-only.

`content.blog_post_tags`: post_id uuid FK → content.blog_posts(id) ON DELETE CASCADE; tag_id uuid FK →
library.tags(id) ON DELETE CASCADE; primary key (post_id, tag_id).

Blog content does not duplicate Library categories or tags; it references the active library taxonomy through the
Knowledge Library service, and no module writes the other module's tables.

---

## 13. SCHEMA: R6 AI (created by P15-2; credit package checkout in P15-5)

These tables are specified in P15-1 (SN-FS-AI-001, SN-FS-AIC-001, SN-ADR-027…029) and are created by migrations
in P15-2 (AI platform, migration `20261218110000_ai_platform.sql`), P15-3 (conversation and feedback functions,
migration `20261218120000_ai_conversations.sql`) and P15-5 (credit packages in the checkout,
migration `20261219100000_ai_credit_checkout.sql`).
Exact constraints are implemented in the migration; this section is the design authority. All tables live in schema `ai`, enable and force RLS, and
close direct writes to guarded security-definer functions with audit where staff action is involved.

### 13.1 Configuration and prompts

`ai.models`: id uuid PK; role text not null check in (`fast_text`, `reasoning_text`, `vision`, `image`); provider
text not null check in (`openai`, `gemini`); model_id text not null; display_name text not null; context_window int
not null; max_output_tokens int not null; input_usd_per_million numeric(12,4) not null; output_usd_per_million
numeric(12,4) not null; image_usd_per_unit numeric(12,4) null; is_enabled boolean not null default false;
created_at / updated_at timestamptz not null. Unique (role, provider, model_id).

`ai.presets`: id uuid PK; key text unique not null check in the thirteen keys in SN-FS-AI-001 §4.3; name text not
null; description text not null; icon_key text null; default_model_role text not null; active_prompt_id uuid null
FK -> ai.prompts(id); max_input_tokens int not null; max_output_tokens int not null; allowed_attachment_types
text[] not null default '{}'; min_age int not null default 13; is_enabled boolean not null default false;
position int not null default 0; created_at / updated_at timestamptz not null.

`ai.prompts`: id uuid PK; preset_id uuid not null FK -> ai.presets(id); name text not null; created_by uuid null FK
-> identity.accounts(id); created_at timestamptz not null.

`ai.prompt_versions`: id uuid PK; prompt_id uuid not null FK -> ai.prompts(id); version int not null check >= 1;
content text not null; change_note text not null; status text not null default `draft` check in (`draft`,
`published`, `archived`); test_record jsonb null; saved_by uuid null FK -> identity.accounts(id); saved_at timestamptz
not null default now(); published_at timestamptz null; unique(prompt_id, version). Append-only.

`ai.account_age`: account_id uuid PK FK -> identity.accounts(id) on delete cascade; date_of_birth date null;
guardian_consent_at timestamptz null; updated_at timestamptz not null. Stores the age gate data from
SN-FS-AI-001 §7.4 (SN-DEC-040); written only by the audited `ai.record_age_details` function.

`ai.settings` (single row or keys in `admin.settings`): `feature_ai` false by default; `ai.daily_spend_cap_usd`;
`ai.under18_daily_credits`; `ai.daily_free_credits` default 5; `ai.fx_ngn_per_usd`; `ai.margin_pct` default 50;
rate-limit limits. Use `admin.settings`
for feature flags and policy values (ADR-018); no new settings table is required.

### 13.2 Conversations and runs

`ai.conversations`: id uuid PK; account_id uuid not null FK -> identity.accounts(id) on delete cascade; preset_id uuid
not null FK -> ai.presets(id); title text not null (2-120 chars); last_message_at timestamptz null; created_at /
updated_at timestamptz not null; deleted_at timestamptz null. Index: `idx_ai_conversations_owner(account_id,
last_message_at desc)`.

`ai.messages`: id uuid PK; conversation_id uuid not null FK -> ai.conversations(id) on delete cascade; role text not
null check in (`user`, `assistant`, `system`); content text not null; run_id uuid null; token_count int null;
is_flagged boolean not null default false; created_at timestamptz not null. System prompts are stored as prompt
versions, not duplicated here. Index: `idx_ai_messages_conversation(conversation_id, created_at)`.

`ai.runs`: id uuid PK; account_id uuid not null FK -> identity.accounts(id); conversation_id uuid null FK ->
ai.conversations(id) on delete set null; preset_id uuid not null FK -> ai.presets(id); prompt_version_id uuid null FK
-> ai.prompt_versions(id); model_id uuid not null FK -> ai.models(id); status text not null check in (`reserved`,
`running`, `completed`, `refused`, `failed`, `cancelled`); input_tokens int null; output_tokens int null; image_units
int null; latency_ms int null; provider_cost_usd_micros bigint null; credit_hold int null; credit_charged int null;
fx_ngn_per_usd numeric(12,4) null; margin_pct numeric(5,2) null; provider_request_id text null; error_code text null;
correlation_id uuid not null; started_at timestamptz not null; completed_at timestamptz null. No prompt or response
body in this table. Index: `idx_ai_runs_account(account_id, started_at desc)`,
`idx_ai_runs_day(started_at)`, `idx_ai_runs_preset(preset_id, started_at desc)`.

`ai.usage_daily`: day date; model_id uuid; preset_id uuid; runs int; input_tokens bigint; output_tokens bigint;
image_units bigint; provider_cost_usd_micros bigint; credits_charged bigint; primary key (day, model_id, preset_id).
Refreshed by a daily job from `ai.runs` and credit entries.

`ai.feedback`: id uuid PK; run_id uuid not null FK -> ai.runs(id); account_id uuid not null FK -> identity.accounts(id);
rating text not null check in (`up`, `down`); comment text null (<= 1000 chars); created_at timestamptz not null;
unique(run_id, account_id).

`ai.reports`: id uuid PK; run_id uuid not null FK -> ai.runs(id); account_id uuid not null FK ->
identity.accounts(id); category text not null; note text null; status text not null default `open` check in (`open`,
`reviewed`, `actioned`, `dismissed`); reviewed_by uuid null; reviewed_at timestamptz null; resolution_note text null;
created_at / updated_at timestamptz not null.

`ai.safety_events`: id uuid PK; run_id uuid null FK -> ai.runs(id); account_id uuid null; stage text not null check in
(`input`, `output`); category text not null; action text not null check in (`blocked`, `limited`, `flagged`);
created_at timestamptz not null. No message body; retention 12 months.

`ai.provider_events`: id uuid PK; run_id uuid null; provider text not null; event_type text not null; request_id text
null; payload_summary jsonb null (no prompt/response body); created_at timestamptz not null.

### 13.3 AI credit ledger (P15-2, P15-5)

`ai.credit_accounts`: account_id uuid PK FK -> identity.accounts(id); created_at timestamptz not null. No balance
column.

`ai.credit_lots`: id uuid PK; account_id uuid not null FK -> ai.credit_accounts(account_id); source text not null check
in (`purchase`, `promotional`, `adjustment`, `daily_free`); source_reference text null; granted_at timestamptz not null;
expires_at timestamptz not null (granted_at + interval '12 months', or for `daily_free`
date_trunc('day', granted_at, 'UTC') + interval '1 day'); granted_credits int not null check (> 0);
remaining_credits int not null check (>= 0 and <= granted_credits); status text not null default `active` check in
(`active`, `expired`, `reversed`); created_at timestamptz not null. Index:
`idx_ai_credit_lots_spend(account_id, status, expires_at)`.

`ai.credit_entries` (append-only): id uuid PK; account_id uuid not null FK -> ai.credit_accounts(account_id);
lot_id uuid null FK -> ai.credit_lots(id); kind text not null check in (`purchase`, `promotional`, `adjustment_credit`,
`daily_free`, `hold`, `capture`, `release`, `expiry`, `refund_reversal`); amount_credits int not null check (> 0); idempotency_key
text not null; run_id uuid null FK -> ai.runs(id); order_id uuid null FK -> orders.orders(id); actor_id uuid null FK ->
identity.accounts(id); reason text null; created_at timestamptz not null default now(); unique(idempotency_key, kind).
No update or delete grants; corrections are new entries.

`ai.credit_holds`: id uuid PK; account_id uuid not null; run_id uuid not null unique FK -> ai.runs(id); amount_credits
int not null check (> 0); state text not null check in (`held`, `captured`, `released`); created_at timestamptz not
null; settled_at timestamptz null. Holds are a short-lived reservation view; the authoritative record is the
matching hold/capture/release entries.

`ai.credit_packages`: id uuid PK; name text not null; credits int not null check (> 0); price_minor bigint not null
check (> 0); currency char(3) not null default 'NGN'; is_active boolean not null default false; position int not
null default 0; created_at / updated_at timestamptz not null.

`ai.credit_rate_card`: id uuid PK; model_id uuid not null FK -> ai.models(id); effective_from timestamptz not null;
input_credits_per_1k numeric(12,4) not null; output_credits_per_1k numeric(12,4) not null; image_credits_per_unit
numeric(12,4) null; margin_pct numeric(5,2) not null; fx_ngn_per_usd numeric(12,4) not null; set_by uuid null FK ->
identity.accounts(id); created_at timestamptz not null; unique(model_id, effective_from).

Credit balance view: sum of `credit_lots.remaining_credits` where status = `active` and `expires_at > now()` minus
active holds. Financial credit entries follow the 7-year retention; the purchase order reuses `orders.orders`
with a credit package line, so the existing checkout, webhook verification, receipt and ledger rules apply.

**P15-5 credit checkout (migration `20261219100000_ai_credit_checkout.sql`).** The three default packages are
activated. `orders.orders` gains nullable `credit_package_id` (FK -> ai.credit_packages), `credit_credits` and
`credit_package_name`; `course_id` becomes nullable and `orders_product_shape` requires exactly one product
(course or credit snapshot), with `orders_credit_no_commission` forcing `commission_bps = 0` on a credit order.
`orders.create_credit_order(p_package, p_idempotency_key, p_correlation)` snapshots the package price, currency,
credits and name and returns the existing live order for a repeated key. In `payments.fulfil_order`, a credit
order writes one `purchase` lot (12-month expiry), an order-linked `purchase` entry (idempotency key
`order:<id>`), the platform `commission` ledger credit equal to the paid amount and the learner's receipt
notice; failure, mismatch and replay grant nothing. `payments.process_refund` marks the purchase lot
`reversed`, records only the remaining credits as `refund_reversal` (idempotency key `refund:<refund id>`)
and reverses the platform commission; paid-out money is never created by credits. Staff reads for Admin,
Finance and Super Admin are `ai.staff_credit_accounts(limit)`, `ai.staff_credit_entries(limit)` and
`ai.staff_usage_summary(limit)`; package sales aggregate `orders.orders` through `orders_staff_read`.
No transfer, cash-out or credit-to-cash function or column exists.

**P15-7 daily free credits (migration `20261223110000_ai_daily_free_credits.sql`).** Adds the setting
`ai.daily_free_credits` default `5`, the `daily_free` lot source and entry kind, and the expiry rule above for
daily free lots (end of the UTC day of grant). `ai.grant_daily_free_credits(account)` (internal, security
definer) writes one lot and one entry keyed `daily_free:<account>:<UTC date>` under the account credit lock, so
a repeat call on the same day returns the same lot; `ai.claim_daily_free_credits()` is the owner function granted
to `authenticated`. `ai.begin_run` and `studio.place_job_hold` call the grant before the hold check, and the
credit reads claim it first. `ai.set_control` accepts `ai.daily_free_credits` as a whole number 0–1000 with
audit. The existing daily expiry job (`ai.expire_due_lots`) expires an unused daily lot at its day end.

**P15-8 time-based AI credit billing (migration `20261224100000_ai_time_credits.sql`).** 1 credit = 1 second of AI
answer time. `ai.complete_run` now sets `credit_charged = greatest(1, ceil(latency_ms / 1000))` instead of using
tokens or the rate card; token counts, provider cost in USD micros, FX and margin are still recorded for cost and
margin reports. `ai.run_estimate` returns `holdSeconds` from the new audited setting `ai.hold_seconds` (default 60,
whole number 1–3600). `ai.daily_free_credits` default becomes 300 (5 minutes) and the control range becomes
0–86400; the daily free grant no longer needs a migration for each new amount because the Administrator edits the
control. `ai.set_control` accepts `ai.hold_seconds` and the wider daily free range with audit. The shipped default
`ai.daily_free_credits = 5` is moved to `300` by the migration.



**P15-6 cost dashboard reads (migration `20261220100000_ai_cost_dashboard.sql`, applied to the hosted database on 20 December 2026).** Two guarded staff
reads for Admin, Finance and Super Admin: `ai.staff_cost_daily(limit)` aggregates completed `ai.runs` by UTC
day (runs, provider cost in USD micros and in naira kobo at each run's recorded `fx_ngn_per_usd`, credits
charged, credit revenue at 100 kobo per credit, margin and the count of negative-margin runs);
`ai.staff_negative_margin_runs(limit)` lists completed runs where
`credit_charged * 1000000 < provider_cost_usd_micros * fx_ngn_per_usd` with run id, time, model, preset,
credits, cost, FX and margin. Failed and refused runs are excluded; neither read returns message text, prompt
text or account contact details; `anon` and an authenticated caller without a reader role are refused.

**P15-6 follow-up (migrations `20261220110000_support_agent_role.sql` and `20261220120000_ai_spend_alerts_support.sql`, applied to the hosted database on 20 December 2026; hosted ledger 80, latest `20261220120000`).**
`identity.staff_role` gains `support_agent` (no other guard admits it). `ai.require_support()` admits Support
Agent, Admin and Super Admin. `ai.support_diagnostics(account, ticket, include_content)` returns account
identity/status, balance, held credits, live lots, the latest 20 credit entries and the latest 20 runs; the
latest 50 messages are returned only when `include_content` is true. Every read inserts one `admin.audit_log`
row (`ai.support_diagnostics`, actor, account, ticket, counts); a content view inserts one
`ai.support_content_viewed` row (ticket, message count). It performs no write. `ai.evaluate_spend_alert(day,
spend_micros, cap_micros)` compares completed provider spend with `ai.daily_spend_cap_usd` and, at 70% and 90%
once per UTC day per threshold, writes one `admin.audit_log` row (`ai.spend_alert`, target `YYYY-MM-DD:<threshold>`)
plus one `notify.notifications` row and one queued `notify.email_deliveries` row (`ai_spend_alert@1`) for each
active Admin, Finance and Super Admin account. `ai.check_spend_alerts()` computes today's spend and calls it; an
after-update trigger on `ai.runs` calls the check when a run records completed provider cost.

### 13.4 Conversation and feedback functions (P15-3)

Migration `20261218120000_ai_conversations.sql` adds security-definer functions that take the caller from `auth.uid()`:
`ai.create_conversation(p_preset_key, p_title)` (feature flag, verified active account and an enabled preset required),
`ai.rename_conversation(id, title)`, `ai.delete_conversation(id)` (deletes message bodies, cancels held runs on the
conversation with full release, and sets `deleted_at` as a tombstone), `ai.save_message(conversation, run, role,
content, token_count, is_flagged)` (user or assistant only; the run must belong to the owner and conversation; touches
`last_message_at`), `ai.record_safety_event(run, stage, category, action)` (minimal fields, no message body),
`ai.save_feedback(run, rating, comment)` (one row per run and learner, updated on a second vote),
`ai.create_report(run, category, note)`, and the owner reads `ai.list_my_conversations(limit, before_at, before_id)`, `ai.my_conversation(id)`,
`ai.conversation_history(id, limit)` and `ai.run_estimate(conversation, input_tokens)` (model prices, preset limits,
FX, margin and rate card; never prompt text). Owner selects keep the P15-2 RLS policies; these functions are
executable by `authenticated` only.

---

## 14. SCHEMA: R7 AI DESIGN STUDIO (built in P16-2)

The `studio` schema is defined by SN-DSS-001 §9 and SN-FS-STU-001. Migration `20261220130000_studio_core.sql`
(P16-2) creates the schema, all tables below and the guarded security-definer functions; every table has RLS
enabled and forced and direct writes are closed. `feature_studio` is seeded `false`.

Owner functions (executable by `authenticated`): `studio.create_project`, `studio.list_my_projects`,
`studio.get_project`, `studio.rename_project`, `studio.delete_project`, `studio.save_version`,
`studio.restore_version`, `studio.list_versions`, `studio.get_version`, `studio.create_asset`,
`studio.list_assets`, `studio.delete_asset`, `studio.create_job`, `studio.place_job_hold`,
`studio.capture_job_hold`, `studio.release_job_hold`, `studio.list_pricing`, `studio.save_pricing` (Admin only,
audited `studio.pricing_updated`), `studio.list_published_templates` (also `anon`),
`studio.get_published_template` and `studio.use_template` (P16-8, owner 18+; the second copies a published
template into a new project as version 1), `studio.admin_list_templates` and `studio.save_template` (P16-8,
Admin only, audited `studio.template_saved`), `studio.admin_studio_overview` and `studio.admin_list_pricing`
(P16-8, Admin/Finance/Super Admin read), `studio.set_feature_studio` (P16-8, Admin only, audited
`studio.feature_flag_updated`) and `studio.set_font_enabled` (P16-8, Admin only, licence evidence required,
audited `studio.font_updated`). Internal helpers
`studio.require_user`, `studio.require_admin`, `studio.validate_document` and `studio.reject_mutation` are not
executable by `anon` or `authenticated`.

**Credit hold linkage (P16-2):** `ai.credit_holds` gains a nullable `studio_job_id` and `run_id` becomes nullable;
constraint `ai_credit_holds_target_check` requires exactly one of the two. Studio holds, captures and releases use
the shared `ai.credit_entries` ledger (`idempotency_key` `studio:<jobId>` and `studio:<jobId>:lot:<lotId>`), so
`ai.credit_balance` counts Studio holds with no second ledger.

**Studio pricing seed (P16-2):** the six operations are seeded inactive at zero cost (SN-DEC-046); prices are set
only through the audited Admin function and apply to future holds. `studio.project_versions` is append-only by
trigger; every save and restore writes a new version. Assets are stored privately under
`{accountId}/{projectId}/{assetId}/{sha256}.{ext}`; the upload pipeline verifies the file signature, pixel and
size limits, strips EXIF/XMP and PNG text metadata, and records rights attestation.

`studio.projects`: id uuid PK; account_id uuid not null FK -> identity.accounts(id); title text not null (1–120);
mode text not null check in (`create`, `analyse`, `edit`, `reference`, `consult`); design_type text null;
current_version_id uuid null; status text not null default `active` check in (`active`, `deleted`); created_at /
updated_at timestamptz not null; deleted_at timestamptz null. Index `(account_id, updated_at desc)`.

`studio.project_versions`: id uuid PK; project_id uuid not null FK -> studio.projects(id); version int not null;
document jsonb not null (schema v1, no binary bodies; max 2 MB); document_hash text not null; note text null;
created_by uuid null; created_at timestamptz not null; unique(project_id, version). Append-only.

`studio.assets`: id uuid PK; project_id uuid null FK; account_id uuid not null; kind text not null check in (`upload`,
`reference`, `generated`, `mask`, `export`); storage_path text not null; sha256 text not null; mime text not null;
width int null; height int null; bytes bigint not null; source text null (`user`, `ai`, `worker`); rights_attested_at
timestamptz null; created_at timestamptz not null; deleted_at timestamptz null.

`studio.jobs`: id uuid PK; project_id uuid not null; account_id uuid not null; kind text not null check in (`generate`,
`analyze`, `edit`, `export`, `render_check`, `purge`); status text not null default `queued` check in (`queued`,
`dispatched`, `running`, `succeeded`, `failed`, `cancelled`, `expired`); idempotency_key text not null; payload jsonb
not null (no bytes, no secrets); attempts int not null default 0; max_attempts int not null default 2;
credit_hold_id uuid null; provider_run_id uuid null; error_code text null; result jsonb null (quality report and
clarifying questions, object max 64 KB; P16-4); result_version_id uuid null FK -> studio.project_versions(id)
(P16-4); created_at / updated_at timestamptz not null; expires_at timestamptz null. Unique(account_id,
idempotency_key). P16-5 migration `20261221092000_studio_modes25.sql` adds the owner-guarded
`studio.analysis_model()` (stable security definer): it returns the enabled `vision` model, else the enabled
`fast_text` model, with id, provider, modelId, displayName, maxOutputTokens and role only (no prices or keys).
Mode 2/5 reports are stored in `studio.jobs.result.report` (max 64 KB) with `result_version_id` null. P16-7 migration
`20261222090000_studio_mode3.sql` adds owner-guarded security-definer `studio.list_regions(uuid)` (stable) and
`studio.save_regions(uuid, jsonb)`: it validates up to 100 element class rows and normalised rect/polygon regions
(0–1 coordinates) whose element and assets belong to the project, replaces the project's `studio.protected_regions` rows
in one transaction and sets `confirmed_by` to the owner. No table or column changed.

`studio.protected_regions`: id uuid PK; project_id uuid not null; asset_id uuid null; element_id uuid null;
class text not null check in (`editable`, `protected`, `optional`); shape text not null check in (`rect`, `polygon`);
geometry jsonb not null (normalised 0–1 coordinates); mask_asset_id uuid null; confirmed_by uuid null;
created_at timestamptz not null.

`studio.exports`: id uuid PK; project_id uuid not null; version_id uuid not null; format text not null check in (`png`,
`jpg`, `pdf`); scale int not null check in (1, 2, 3); storage_path text null; width int null; height int null;
bytes bigint null; status text not null check in (`queued`, `running`, `ready`, `failed`, `expired`); expires_at
timestamptz not null; created_at timestamptz not null.

`studio.templates`: id uuid PK; title text not null; slug text unique not null; category text not null; preview_asset_id
uuid null; document jsonb not null; status text not null default `draft` check in (`draft`, `published`, `archived`);
position int not null default 0; created_by / updated_by uuid null; created_at / updated_at timestamptz not null.

`studio.fonts`: id text PK; family text not null; weight int not null; style text not null; scripts text[] not null;
file_path text not null; licence text not null check in (`OFL-1.1`, `Apache-2.0`); licence_source_url text not null;
version text not null; is_enabled boolean not null default false; created_at / updated_at timestamptz not null.
P16-3 migration `20261221090000_studio_fonts.sql` seeds six enabled OFL-1.1 font rows
(`inter-400`, `inter-600`, `inter-700`, `noto-sans-arabic-400`, `noto-sans-arabic-700`, `noto-naskh-arabic-700`),
all with licence source URLs and repository paths under `/fonts/studio/`; clients read enabled rows only.

`studio.pricing`: operation text PK check in (`create`, `analyse`, `edit`, `reference`, `consult`, `export`);
credit_cost int not null check >= 0; is_active boolean not null default true; updated_by uuid null; updated_at
timestamptz not null; every change audited.

`studio.project_reports`: id uuid PK; project_id uuid not null; reporter_account_id uuid not null; category text not
null; note text null (<= 1000); status text not null default `open` check in (`open`, `reviewed`, `actioned`,
`dismissed`); reviewed_by uuid null; reviewed_at timestamptz null; resolution_note text null; created_at / updated_at
timestamptz not null. No public Studio gallery exists in R7.

Storage: private buckets `studio-assets` and `studio-exports` (SN-DSS-001 §8), objects keyed by owner/project/asset/hash.
Settings: `feature_studio` false by default in `admin.settings`. Credits use the existing `ai.credit_*` ledger and
provider runs use `ai.runs`.

---

P16-8 migration `20261223090000_studio_templates_admin.sql` adds the template and admin functions listed
above; no table or column changes were needed. `studio.templates` stays read-only to clients (published rows
public, admin rows via staff policy) and every template write goes through the audited `studio.save_template`
function. `studio.admin_studio_overview()` returns the flag, fonts, prices, queue counts, ten latest failed
jobs and usage totals (credits held, captured and released from the shared `ai.credit_*` ledger by Studio job
id); provider cost and margin are `null` with a limit note because Studio jobs do not yet write `ai.runs` rows.

## 15. SCHEMA: R8 COMMUNITY AND OPPORTUNITIES (`community` built in P17-2; `opportunity` built in P17-4)

The `community` schema is built in P17-2 by `20261224110000_community_moderator_role.sql` (adds the
`community_moderator` staff role) and `20261224120000_community_core.sql` from SN-FS-COM-001 and SN-LEG-006. The
`opportunity` schema is built in P17-4 by `20261226090000_opportunity_core.sql`. Both specs remain Draft pending
Product Owner approval; P17-2 and P17-4 were started on the owner's direction on 23 and 25 December 2026. Both
schemas use RLS enabled and forced on every table, closed direct writes for every client role, owner reads and
writes through guarded security-definer functions, staff writes through audited security-definer functions, and
the seeded settings `feature_community = false` (seeded by P17-2) and `feature_opportunities = false` (P17-4).

### 15.1 `community` schema (SN-MOD-027, built in P17-2)

| Table | Key columns | Notes |
|---|---|---|
| `community.categories` | id, name, slug, sort_order, archived_at, created_at, updated_at | Six purpose categories seeded active; staff-managed; no client writes |
| `community.groups` | id, slug, title, category_id, description, purpose, rules, state (draft/published/archived), created_by, updated_by, published_at, archived_at, created_at, updated_at | Staff create/edit; Administrator publishes or archives; published groups are public |
| `community.guidelines` | id, version, title, body_md, is_current, published_at, published_by, created_at | Published versions; one current version by partial unique index; no client writes |
| `community.guideline_acceptances` | account_id, guidelines_id, accepted_at | One row per account per version; required before the next write after a new current version |
| `community.posts` | id, group_id, author_id, title, body, created_at, edited_at, deleted_at, hidden_at, removed_at, removed_reason | Group-scoped; no cross-group feed query; 30-minute edit window; soft delete and removal timestamps; body 10–5,000 characters; no raw HTML |
| `community.comments` | id, post_id, author_id, parent_id, body, created_at, deleted_at, hidden_at, removed_at, removed_reason | One-level replies; replies to replies attach to the top-level parent; parent must be on the same post; no raw HTML |
| `community.reactions` | id, post_id, comment_id, account_id, kind ('helpful'), created_at | Exactly one of post or comment; unique per account and target; no self-reaction; toggle only |
| `community.follows` | account_id, group_id, created_at | Group follows only; no people-following in R8; unique per account and group |
| `community.reports` | id, reporter_id, target_type (post/comment), target_id, category, detail, state (open/actioned/dismissed), urgent, resolved_by, resolved_at, created_at, updated_at | One open report per account per target (partial unique index); staff-only reporter identity; third distinct open reporter auto-hides the item and marks reports urgent; any verified account including under-18 may report |
| `community.moderation_actions` | id, report_id, moderator_id, target_type (post/comment/account/report), target_id, action (hide/remove/restore/warn/mute/ban/resolve), reason_category, note, previous_state, new_state, created_at, ends_at | Append-only (update and delete refused by trigger); `moderator_id` is null for the automatic three-reporter hide; every action mirrors a row in `admin.audit_log` |
| `community.restrictions` | id, account_id, kind (mute/ban), reason, moderation_action_id, starts_at, ends_at, created_by, ended_by, ended_at | Mute (24 h, 7 days or 30 days) and indefinite ban records; account and course access unchanged; ended by appeal or Administrator |
| `community.appeals` | id, account_id, moderation_action_id, reason, state (open/upheld/overturned), decided_by, decided_at, outcome_note, created_at | One appeal per learner per action within 14 days; decided by an Administrator who is not the original decision maker |

### 15.2 `opportunity` schema (SN-MOD-028)

| Table | Key columns | Notes |
|---|---|---|
| `opportunity.categories` | id, name, slug, sort_order, archived_at | Staff-managed categories |
| `opportunity.listings` | id, slug, title, organisation, category_id, type, description, location, remote, eligibility, reward_text, expires_at, apply_url, state (draft/verified/published/expired/unpublished/archived), content_version, created_by, published_at, archived_at, unpublished_reason | Admin-first publishing; expired listings leave the public list and lose the apply link |
| `opportunity.verifications` | id, listing_id, content_version, verified_by, method, evidence_note, verified_at | Required for the current content version before publish |
| `opportunity.reports` | id, reporter_id, listing_id, category, detail, state (open/actioned/dismissed), resolved_by, resolved_at, resolution_note, created_at, updated_at | One open report per account per listing; auto-hide at three distinct reporters; reporter identity is staff-only |
| `opportunity.clicks` | listing_id, day (date), count | Aggregate daily counter only; no account, email or IP |

### 15.3 Functions and jobs (`community` and `opportunity` built)

Public read functions (executable by `anon` and `authenticated`, gated by `feature_community`):
`community.list_groups()`, `community.get_group(text)`, `community.list_posts(uuid, int, timestamptz)`, and
`community.get_post(uuid)`. Reads return only published groups and visible rows; `list_posts` always requires one
group ID and no cross-group or global feed function exists. `get_post` shows a hidden item only to its author.
P17-3 adds `community.viewer_state(uuid, uuid)` in `20261225100000_community_viewer_state.sql`: executable by
`authenticated` only (no `anon` grant), gated by `feature_community`, and it returns only the caller's own
follow, guideline acceptance, reacted post and reacted comment IDs for one group and post. It is read-only and
writes no audit row. The migration was applied to the hosted database on 25 December 2026 at the owner's instruction (hosted ledger 95, latest `20261225100000`); the code is not deployed yet and `feature_community` stays false.

Owner/learner functions (executable by `authenticated`): `community.accept_guidelines(text)`,
`community.create_post(uuid, text, text)`, `community.edit_post(uuid, text, text)`,
`community.delete_post(uuid)`, `community.create_comment(uuid, text, uuid)`, `community.delete_comment(uuid)`,
`community.toggle_reaction(uuid, uuid)`, `community.toggle_follow(uuid)`, `community.report_item(text, uuid, text, text)`,
and `community.create_appeal(uuid, text)`. Writes require the feature flag, active verified account, 18+ age from
`ai.account_age`, no active restriction and current guideline acceptance. `report_item` requires the flag and a
verified account of any age. Rate limits use `ops.rate_limit_counters` and raise `rate_limited:<retry seconds>`.

Moderator/Administrator functions: `community.moderate_report(uuid, text, text, text, int, text, boolean)`,
`community.warn_author(uuid, text, text)`, `community.mute_author(uuid, int, text, text)`,
`community.ban_author(uuid, text, text, boolean)` (Administrator, or second-reviewer confirmation through a report),
`community.restore_item(text, uuid, text, text)`, `community.end_restriction(uuid, text)` (Administrator),
`community.appeal_decision(uuid, text, text)` (Administrator not the original decision maker),
`community.save_category(uuid, text, text, int)` and `community.archive_category(uuid)` (Content Manager or
Administrator), `community.save_group(uuid, text, text, uuid, text, text, text)` and
`community.archive_group(uuid)` (Content Manager or Administrator), `community.publish_group(uuid)` (Administrator),
`community.save_guidelines(text, text, text)` (Administrator), and `community.admin_overview()` (moderators and
Administrators). Moderators cannot act on their own content or on a report they filed. Every moderation,
category, group, guideline and appeal action writes `admin.audit_log`; `admin.record_audit` accepts
`community_moderator`.

Helpers: `community.require_account()` checks the flag, active account and verified email;
`community.require_member(uuid)` also checks 18+ from `ai.account_age` (no second age form) and no active
restriction; `community.require_moderator()` requires `community_moderator`, `admin` or `super_admin`;
`community.require_admin()` requires `admin` or `super_admin`; `community.require_group_editor()` requires
`content_manager`, `admin` or `super_admin`. Internal helpers (`setting_bool`, `current_guidelines_id`, `notify`,
`check_rate`, `require_guidelines`, `validate_body`) have no client execute grant.

Opportunity functions and jobs (built in P17-4 by `20261226090000_opportunity_core.sql`, applied to the hosted
database on 25 December 2026): public reads `opportunity.list_public(text, text, boolean, boolean, timestamptz,
int)` (filters, cursor on `published_at`, real counts, active categories) and `opportunity.get_public(text)` (a
past-expiry listing returns state `expired` and `applyUrl` null on every read), `opportunity.report_listing(uuid,
text, text)` (verified account of any age, one open report per account, 20 per UTC day, three-reporter
auto-hide), `opportunity.record_click(uuid)` (aggregate daily increment only, false for expired listings),
Administrator-only `opportunity.save_listing(uuid, text, text, text, text, text, text, text, boolean, text, text,
timestamptz, text)` (a material edit of a published or expired listing bumps `content_version` and returns it to
`verified`), `opportunity.save_verification(uuid, text, text)`, `opportunity.publish_listing(uuid)` (requires a
verification for the current content version, a valid https apply link, a future expiry at most 180 days ahead
and no other hidden listing from the same organisation under review), `opportunity.unpublish_listing(uuid,
text)`, `opportunity.archive_listing(uuid)`, `opportunity.save_category(uuid, text, text, int)`,
`opportunity.archive_category(uuid)`, moderator/Administrator `opportunity.moderate_report(uuid, text, text)`
(`dismiss`, `hide`, `restore`; `remove` is Administrator-only), `opportunity.expire_due()` (idempotent scheduled
job, execute for `service_role` only, moves due listings to `expired` and writes an audit row with actor
`system`), and `opportunity.admin_overview()` (reports, listings by state, verification records, click totals,
categories and recent audit rows).

Retention jobs added in P17-5 by `20261226100000_r8_retention_purge.sql` (applied to the hosted database
on 25 December 2026, ledger 97, latest `20261226100000`; execute for `service_role` only, no HTTP route): `community.purge_due()` deletes soft-deleted or removed posts and
comments after 90 days, reports and moderation actions after 24 months, and guideline acceptances accepted more
than 12 months earlier for accounts that are not active; `opportunity.purge_due()` deletes expired, archived or
unpublished listings 24 months past `expires_at`, `archived_at` or the last update (with their verifications,
reports and clicks) and reports older than 24 months. The append-only trigger on `community.moderation_actions`
allows delete only inside `community.purge_due()` through the transaction-local setting `community.purge`.

Helpers: `community.require_member(uuid)` checks `feature_community`, active account, verified email, not
restricted and 18+ from `ai.account_age` (the existing audited record; no second age intake form);
`community.require_moderator(uuid)` requires a `community_moderator`, `admin` or `super_admin` role assignment;
`opportunity.require_admin(uuid)` requires `admin` or `super_admin`. All rate limits in SN-FS-COM-001 §9 and
SN-FS-OPP-001 §8 are enforced inside these functions with `admin.rate_limits` counters.

### 15.4 Retention

Removed or soft-deleted Community content is purged 90 days after removal; reports and moderation actions are
kept 24 months then purged or anonymised; guideline acceptances are kept while the account is active and 12
months after deletion. Opportunity listings, verifications and reports are kept 24 months after expiry or
archive then purged; click counters stay aggregate. The `community.purge_due()` and `opportunity.purge_due()` jobs
(P17-5, applied to the hosted database on 25 December 2026, ledger 97) enforce these rules; the Privacy Policy wording (SN-LEG-002 v1.5) covers
both schemas. Account deletion does not yet anonymise Community posts because no account deletion flow exists
(SN-ACC-006 §7, open gap).

## 16. ROW LEVEL SECURITY SUMMARY

| Table | Anonymous | Own rows | Staff |
|---|---|---|---|
| accounts | none | select/update own | select all (admin) |
| profiles | select public fields via view | update own | select all |
| role_assignments | none | select own | manage (admin) |
| courses | select where published | instructor select own | manage (course_manager, admin) |
| academies / categories | select active academies and categories | none | manage (academy.manage) |
| tools.tools | select active rows | none | manage (tool.manage) |
| library categories/tags/resources | select active categories/tags and published resources | none | manage (library.manage) |
| content.blog_posts/versions | select published, due posts | none | manage (blog.manage); versions append-only |
| ai.conversations / messages | none | select/insert/update/delete own | safety report review (moderator) and audited support read only |
| ai.prompt_versions / models / presets | none | none | admin manage (ai.manage); published preset metadata readable via API |
| ai.runs / feedback / reports | none | select own runs/feedback; insert own feedback/report | admin/finance read runs and costs; moderator read reports; no message body in runs |
| ai.safety_events / provider_events | none | none | admin/moderator read via report; service writes only |
| ai.credit_accounts / lots / entries / holds | none | select own ledger, lots and balance | finance/admin select all; credit writes only by guarded functions |
| ai.credit_packages / rate_card | select active packages via API | none | admin manage; finance read |
| studio.projects / versions / assets / jobs / exports / protected_regions | none | select own via API; writes only through guarded functions | admin manage templates/fonts/prices; support read audited; moderator report review |
| studio.templates / fonts / pricing | published templates and approved fonts via API | none | admin manage with audit; finance read pricing and cost |
| chapters / lessons | none (metadata via course projection) | via entitlement | manage |
| enrolments / entitlements | none | select own | select all |
| lesson_progress / course_progress | none | select/insert own | select |
| orders / payments | none | select own | select all (finance/admin) |
| ledger entries | none | select own account | select all (finance) |
| withdrawals | none | select/insert own | select/decide (finance) |
| referral codes/clicks | insert click via API role | select own | select |
| attributions | none | select own | select |
| reviews | select published | insert/update own | moderate |
| certificates | select via verification view only | select own | select |
| notifications | none | select/update own | insert via service |
| settings / audit_log | none | none | select (admin), insert via service |
| community categories/groups/guidelines | select active categories, published groups and guidelines | none | manage (Content Manager edits categories/groups; Administrator publishes/archives, saves guidelines) |
| community posts/comments/reactions/follows/guideline acceptances | none (public rows only through the guarded read functions) | own guideline acceptance rows; own reads and all writes through guarded functions | moderate (community_moderator, Administrator) |
| community reports/moderation_actions/restrictions/appeals | none | own report rows visible to reporter; reads and actions through guarded functions | select/act (community_moderator, Administrator); appeals and restrictions ended by Administrator |
| opportunity listings | select published and unexpired | none | manage (Administrator); moderator reports only |
| opportunity verification/reports/clicks | none | none | select (Administrator, community_moderator reports); aggregate clicks (staff) |

Rules:

1. RLS is enabled and forced on every table above.
2. Policies use the authenticated account ID from the session JWT.
3. Service-role access is used only by trusted server code and is never issued to a client.
4. Every policy is covered by an automated test in the security suite.

---

## 17. INDEXES AND PERFORMANCE

| Query | Index |
|---|---|
| Published catalogue listing | `(lifecycle_state, moderation_state, published_at desc)` |
| Category filter | `(category_id, lifecycle_state)` |
| Course search | GIN trigram on `title`, `subtitle`, `description` |
| Learner dashboard | `(account_id, last_activity_at desc)` on enrolments |
| Lesson access check | `(account_id, course_id)` on entitlements |
| Progress aggregation | `(account_id, course_id)` on lesson_progress |
| Order lookup | `unique(reference)`, `unique(provider_reference)` |
| Ledger balance | `(account_id, direction)` on entries; view aggregation |
| Earnings by state | `(instructor_profile_id, state)` |
| Audit search | `(target_type, target_id)`, `(created_at desc)` |

Query budgets: catalogue p95 ≤ 100 ms database time; lesson payload p95 ≤ 50 ms; balance query p95 ≤ 150 ms.
Any query exceeding budget in staging requires an index review.

---

## 18. MIGRATIONS

1. Migrations are versioned, forward-only, and reviewed like code.
2. Destructive changes require a two-step migration (add new → backfill → switch reads → drop later).
3. Every migration includes a rollback note in the PR description.
4. Seed data for settings and categories ships as idempotent migrations.
5. Production migrations run through the deployment pipeline, never by hand.
6. Ledger and audit tables are never altered destructively; new columns must be nullable or defaulted.

---

## 19. BACKUP AND RETENTION

| Data | Retention | Backup |
|---|---|---|
| Financial and audit records | ≥ 7 years | Daily automated, PITR enabled |
| Learning progress | 3 years after last activity | Daily |
| Personal data | Until deletion request or inactivity policy | Daily |
| Provider event payloads | 2 years | Daily, sanitised |
| Media assets | Life of course + 1 year | Provider redundancy |
| AI conversations and messages | 12 months after last activity, or deletion by owner | Daily (with database) |
| AI usage runs and daily cost aggregates | 24 months | Daily |
| AI credit ledger entries | 7 years (financial) | Daily + PITR |
| AI safety events and provider events | 12 months | Daily |
| AI feedback and reports | 24 months | Daily |

Restore drills are scheduled twice a year and recorded in
[BACKUP-AND-RECOVERY](../07-DEVOPS-AND-DEPLOYMENT/BACKUP-AND-RECOVERY.md).

---

## 20. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Finance Controller (ledger schema) | | |
