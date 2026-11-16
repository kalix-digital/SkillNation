-- 0004 catalogue: categories, courses, chapters, lessons, moderation decisions

create table catalogue.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  icon_key text,
  accent_colour text,
  position int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_categories_updated
  before update on catalogue.categories
  for each row execute function identity.touch_updated_at();

create table catalogue.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 5 and 120),
  subtitle text check (subtitle is null or char_length(subtitle) <= 160),
  description text,
  outcomes jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  category_id uuid not null references catalogue.categories (id),
  owner_type catalogue.course_owner not null,
  owner_account_id uuid references identity.accounts (id),
  instructor_profile_id uuid references instructor.instructor_profiles (id),
  level catalogue.course_level not null default 'beginner',
  language text not null default 'en',
  access_type catalogue.course_access not null,
  price_minor bigint not null default 0,
  currency char(3) not null default 'NGN',
  referral_threshold int,
  preview_chapter_count int not null default 0 check (preview_chapter_count >= 0),
  navigation_mode catalogue.lesson_navigation not null default 'free',
  lifecycle_state catalogue.course_lifecycle not null default 'draft',
  moderation_state catalogue.moderation_state not null default 'none',
  thumbnail_path text,
  promo_media_path text,
  published_at timestamptz,
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint courses_price_non_negative check (price_minor >= 0),
  constraint courses_paid_needs_price check (access_type <> 'paid' or price_minor > 0),
  constraint courses_free_has_no_price check (access_type = 'paid' or price_minor = 0),
  constraint courses_instructor_has_owner
    check (owner_type = 'platform' or owner_account_id is not null),
  constraint courses_platform_has_no_owner
    check (owner_type = 'instructor' or owner_account_id is null)
);

create index idx_courses_state on catalogue.courses (lifecycle_state, moderation_state, published_at desc);
create index idx_courses_category on catalogue.courses (category_id, lifecycle_state);
create index idx_courses_owner on catalogue.courses (owner_account_id);
-- Trigram search indexes are created in 0009, after the seed, to keep the heavy index build off
-- the table creation path.

create trigger trg_courses_updated
  before update on catalogue.courses
  for each row execute function identity.touch_updated_at();

create table catalogue.chapters (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  title text not null,
  position int not null check (position >= 0),
  is_preview boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Deferred so a whole chapter list can be reordered inside one transaction.
  constraint chapters_position_unique unique (course_id, position) deferrable initially deferred
);

create index idx_chapters_course on catalogue.chapters (course_id, position);

create trigger trg_chapters_updated
  before update on catalogue.chapters
  for each row execute function identity.touch_updated_at();

create table catalogue.lessons (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references catalogue.chapters (id) on delete cascade,
  -- Denormalised for access checks without a chapter join (SN-DBD-001 s4.4).
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  title text not null,
  lesson_type catalogue.lesson_type not null,
  position int not null check (position >= 0),
  body_markdown text,
  -- Protected streaming asset id (ADR-009). Free/preview lessons store a YouTube id instead.
  media_asset_id text,
  media_source text check (media_source in ('youtube', 'protected')),
  image_path text,
  resource_path text,
  resource_name text,
  duration_seconds int check (duration_seconds is null or duration_seconds >= 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lessons_position_unique unique (chapter_id, position) deferrable initially deferred,
  constraint lessons_media_source_needs_asset
    check ((media_source is null) = (media_asset_id is null))
);

create index idx_lessons_course on catalogue.lessons (course_id);

create trigger trg_lessons_updated
  before update on catalogue.lessons
  for each row execute function identity.touch_updated_at();

create table catalogue.course_moderation (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  reviewer_id uuid not null references identity.accounts (id),
  decision catalogue.moderation_decision not null,
  reason text,
  created_at timestamptz not null default now(),
  constraint course_moderation_reason_required
    check (decision = 'approve' or (reason is not null and char_length(reason) > 0))
);

create index idx_course_moderation_course on catalogue.course_moderation (course_id, created_at desc);
