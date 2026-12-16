# Database Design — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-DBD-001 |
| Title | Database Design |
| Version | 1.1 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 18 December 2026 |
| Related | SN-DDD-001, SN-SAD-001, SN-SEC-003, SN-SRS-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001 |

---

## 1. PLATFORM AND CONVENTIONS

| Decision | Choice |
|---|---|
| Engine | PostgreSQL (Supabase managed) |
| Extensions | `pgcrypto` (UUIDs), `citext` (email), `pg_trgm` (search) |
| Primary keys | UUID v4 (`uuid_generate_v4()`) unless a natural key is safer |
| Naming | `snake_case` tables and columns, plural table names |
| Schemas | One schema per bounded context (`identity`, `catalogue`, `enrolment`, `instructor`, `payments`, `ledger`, `referral`, `assessment`, `certificates`, `reviews`, `notify`, `ads`, `admin`, `analytics`, `content`, `tools`, `library`) |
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
| country_code | char(2) | null |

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

### 10.2 `assessment.questions`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| quiz_id | uuid | FK |
| prompt | text | not null |
| question_type | question_type | single_choice, multiple_choice, true_false |
| options | jsonb | not null |
| correct_option_ids | jsonb | not null (never sent to client) |
| explanation | text | null |
| position | int | not null |

### 10.3 `assessment.attempts`

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| quiz_id | uuid | FK |
| account_id | uuid | FK |
| score_percent | int | not null |
| passed | boolean | not null |
| answers | jsonb | not null |
| started_at | timestamptz | not null |
| submitted_at | timestamptz | not null |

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

## 13. ROW LEVEL SECURITY SUMMARY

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

Rules:

1. RLS is enabled and forced on every table above.
2. Policies use the authenticated account ID from the session JWT.
3. Service-role access is used only by trusted server code and is never issued to a client.
4. Every policy is covered by an automated test in the security suite.

---

## 14. INDEXES AND PERFORMANCE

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

## 15. MIGRATIONS

1. Migrations are versioned, forward-only, and reviewed like code.
2. Destructive changes require a two-step migration (add new → backfill → switch reads → drop later).
3. Every migration includes a rollback note in the PR description.
4. Seed data for settings and categories ships as idempotent migrations.
5. Production migrations run through the deployment pipeline, never by hand.
6. Ledger and audit tables are never altered destructively; new columns must be nullable or defaulted.

---

## 16. BACKUP AND RETENTION

| Data | Retention | Backup |
|---|---|---|
| Financial and audit records | ≥ 7 years | Daily automated, PITR enabled |
| Learning progress | 3 years after last activity | Daily |
| Personal data | Until deletion request or inactivity policy | Daily |
| Provider event payloads | 2 years | Daily, sanitised |
| Media assets | Life of course + 1 year | Provider redundancy |

Restore drills are scheduled twice a year and recorded in
[BACKUP-AND-RECOVERY](../07-DEVOPS-AND-DEPLOYMENT/BACKUP-AND-RECOVERY.md).

---

## 17. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
| | Finance Controller (ledger schema) | | |
