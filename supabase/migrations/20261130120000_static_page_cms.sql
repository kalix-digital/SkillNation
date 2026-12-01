-- 0035 static page CMS (P10-6 slice B, SN-SPC-001 §5, SN-FR-150, SN-MOD-018).
--
-- The six policy and help pages were TypeScript records compiled into the application, so a
-- paragraph change meant a deployment. This migration moves them into the database with a draft and
-- a published state, a scheduled publication instant, an append-only version history and a
-- "Last updated" date that comes from the record itself (SN-MOD-001).
--
-- The stored model is the structured text the R1 records already carried, not HTML (SN-SPC-001 D1):
-- titles, descriptions, an intro, an ordered list of sections (heading, paragraphs, bullets) and
-- optional FAQ groups. Nothing here is interpreted as markup on render, so SN-MOD-018's "no arbitrary
-- scripts" holds by construction and no sanitiser joins the public render path.
--
-- Both tables are closed to clients. Every write goes through a guarded security-definer function
-- that takes its actor from `auth.uid()`, and `content.public_page` is the only function granted to
-- `anon` — it cannot return a draft or a page not yet due.

create schema if not exists content;

create table content.pages (
  slug text primary key,
  status text not null default 'draft',
  publish_at timestamptz not null default now(),
  version integer not null default 1,
  title text not null,
  description text not null,
  intro text,
  sections jsonb not null default '[]'::jsonb,
  faqs jsonb,
  last_updated date not null default current_date,
  updated_by uuid references identity.accounts (id) on delete set null,
  updated_at timestamptz not null default now(),
  -- The six pages the application routes already have. A new static page is a new route, so it is a
  -- code change with its own review, not a row an editor invents.
  constraint pages_slug_known
    check (slug in ('about', 'contact', 'help', 'terms', 'privacy', 'refunds')),
  constraint pages_status_valid check (status in ('draft', 'published')),
  constraint pages_version_positive check (version >= 1),
  constraint pages_title_length check (char_length(title) between 1 and 120),
  constraint pages_description_length check (char_length(description) between 1 and 320),
  constraint pages_intro_length check (intro is null or char_length(intro) <= 600),
  constraint pages_sections_array check (jsonb_typeof(sections) = 'array'),
  constraint pages_faqs_array check (faqs is null or jsonb_typeof(faqs) = 'array')
);

-- Append-only history (D4). A save appends the new state here in the same transaction; a rollback
-- copies an old version forward as a *new* version, so the history of a legal page is never rewritten.
create table content.page_versions (
  id uuid primary key default gen_random_uuid(),
  slug text not null references content.pages (slug) on delete cascade,
  version integer not null check (version >= 1),
  title text not null,
  description text not null,
  intro text,
  sections jsonb not null,
  faqs jsonb,
  last_updated date not null,
  -- Null only on the seeded version 1: a fresh database is migrated before any staff account exists.
  -- Every save afterwards records its own author (SN-SPC-001 S11, D11).
  saved_by uuid references identity.accounts (id) on delete set null,
  saved_at timestamptz not null default now(),
  -- Set when this version was published; a version saved as a draft carries null until it is.
  published_at timestamptz,
  unique (slug, version)
);

create index idx_page_versions_slug on content.page_versions (slug, version desc);

create trigger trg_pages_updated
  before update on content.pages
  for each row execute function identity.touch_updated_at();

-- Closed tables: RLS on with no policy, and the default privileges Supabase gives `authenticated`
-- removed explicitly, exactly as `media.assets` is closed.
alter table content.pages enable row level security;
alter table content.page_versions enable row level security;

revoke all on content.pages from public;
revoke all on content.pages from anon;
revoke all on content.pages from authenticated;

revoke all on content.page_versions from public;
revoke all on content.page_versions from anon;
revoke all on content.page_versions from authenticated;

-- ---------------------------------------------------------------- guards

-- Edit and publish a legal page: Administrator and Course Manager only (D7). A moderator reviews
-- courses, not policy text, so they are refused here rather than being trusted with it.
create or replace function content.require_editor()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

-- The row as the application reads it. Keys are camelCase to match the record shape the pages and
-- the console already use.
create or replace function content.page_json(p_row content.pages)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'slug', p_row.slug,
    'status', p_row.status,
    'version', p_row.version,
    'publishAt', p_row.publish_at,
    'title', p_row.title,
    'description', p_row.description,
    'intro', p_row.intro,
    'sections', p_row.sections,
    'faqs', p_row.faqs,
    'lastUpdated', p_row.last_updated,
    'updatedBy', p_row.updated_by,
    'updatedAt', p_row.updated_at
  );
$$;

-- The section and FAQ rules in §5.4. They live in the database, so the console and any endpoint
-- cannot diverge from them, and a body that fails one is refused whole.
create or replace function content.check_sections(p_sections jsonb)
returns void
language plpgsql
immutable
as $$
declare
  v_section jsonb;
  v_heading text;
  v_paragraph text;
  v_bullet text;
  v_paragraphs int;
  v_bullets int;
begin
  if p_sections is null or jsonb_typeof(p_sections) <> 'array' then
    raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
  end if;

  if jsonb_array_length(p_sections) > 20 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
  end if;

  for v_section in select value from jsonb_array_elements(p_sections) loop
    if jsonb_typeof(v_section) <> 'object' then
      raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
    end if;

    v_heading := btrim(coalesce(v_section ->> 'heading', ''));
    if char_length(v_heading) > 120 then
      raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
    end if;

    v_paragraphs := 0;
    if v_section ? 'paragraphs' and jsonb_typeof(v_section -> 'paragraphs') <> 'null' then
      if jsonb_typeof(v_section -> 'paragraphs') <> 'array' then
        raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
      end if;
      v_paragraphs := jsonb_array_length(v_section -> 'paragraphs');
      if v_paragraphs > 12 then
        raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
      end if;
      for v_paragraph in select value from jsonb_array_elements_text(v_section -> 'paragraphs') loop
        if btrim(v_paragraph) = '' or char_length(v_paragraph) > 4000 then
          raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
        end if;
      end loop;
    end if;

    v_bullets := 0;
    if v_section ? 'bullets' and jsonb_typeof(v_section -> 'bullets') <> 'null' then
      if jsonb_typeof(v_section -> 'bullets') <> 'array' then
        raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
      end if;
      v_bullets := jsonb_array_length(v_section -> 'bullets');
      if v_bullets > 12 then
        raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
      end if;
      for v_bullet in select value from jsonb_array_elements_text(v_section -> 'bullets') loop
        if btrim(v_bullet) = '' or char_length(v_bullet) > 500 then
          raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
        end if;
      end loop;
    end if;

    -- An empty section draws nothing on the page, so it is a mistake rather than a heading.
    if v_heading = '' and v_paragraphs = 0 and v_bullets = 0 then
      raise exception 'validation_failed' using errcode = '22023', detail = 'sections';
    end if;
  end loop;
end;
$$;

create or replace function content.check_faqs(p_faqs jsonb)
returns void
language plpgsql
immutable
as $$
declare
  v_group jsonb;
  v_item jsonb;
  v_name text;
  v_question text;
  v_answer text;
begin
  if p_faqs is null then
    return;
  end if;

  if jsonb_typeof(p_faqs) <> 'array' then
    raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
  end if;

  if jsonb_array_length(p_faqs) > 10 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
  end if;

  for v_group in select value from jsonb_array_elements(p_faqs) loop
    if jsonb_typeof(v_group) <> 'object' then
      raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
    end if;

    v_name := btrim(coalesce(v_group ->> 'group', ''));
    if v_name = '' or char_length(v_name) > 120 then
      raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
    end if;

    if not (v_group ? 'items') or jsonb_typeof(v_group -> 'items') <> 'array' then
      raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
    end if;

    if jsonb_array_length(v_group -> 'items') > 20 then
      raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
    end if;

    for v_item in select value from jsonb_array_elements(v_group -> 'items') loop
      if jsonb_typeof(v_item) <> 'object' then
        raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
      end if;

      v_question := btrim(coalesce(v_item ->> 'question', ''));
      v_answer := btrim(coalesce(v_item ->> 'answer', ''));

      if char_length(v_question) < 1 or char_length(v_question) > 300 then
        raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
      end if;

      if char_length(v_answer) < 1 or char_length(v_answer) > 2000 then
        raise exception 'validation_failed' using errcode = '22023', detail = 'faqs';
      end if;
    end loop;
  end loop;
end;
$$;

-- ---------------------------------------------------------------- save (draft or publish)

-- One save = one new version (D4). `p_publish = false` leaves the row a draft, so an unpublished
-- edit is invisible to the public; `p_publish = true` publishes it now and stamps `last_updated` from
-- the transaction's own calendar date, never from the client (D10).
create or replace function content.save_page(
  p_slug text,
  p_title text,
  p_description text,
  p_intro text,
  p_sections jsonb,
  p_faqs jsonb,
  p_publish boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_editor();
  v_slug text := btrim(coalesce(p_slug, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_intro text := nullif(btrim(coalesce(p_intro, '')), '');
  v_sections jsonb := coalesce(p_sections, '[]'::jsonb);
  v_faqs jsonb;
  v_row content.pages;
  v_before jsonb;
  v_version integer;
  v_publish boolean := coalesce(p_publish, false);
begin
  if v_slug not in ('about', 'contact', 'help', 'terms', 'privacy', 'refunds') then
    raise exception 'invalid_state' using errcode = '22023', detail = 'slug';
  end if;

  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'title';
  end if;

  if char_length(v_description) < 1 or char_length(v_description) > 320 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'description';
  end if;

  if v_intro is not null and char_length(v_intro) > 600 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'intro';
  end if;

  perform content.check_sections(v_sections);
  perform content.check_faqs(p_faqs);
  v_faqs := p_faqs;

  select * into v_row from content.pages where slug = v_slug for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_before := content.page_json(v_row);
  v_version := v_row.version + 1;

  update content.pages
  set status = case when v_publish then 'published' else 'draft' end,
      publish_at = case when v_publish then now() else v_row.publish_at end,
      version = v_version,
      title = v_title,
      description = v_description,
      intro = v_intro,
      sections = v_sections,
      faqs = v_faqs,
      -- A draft's text is not what the public reads, so the published "Last updated" does not move
      -- until the edit is actually published.
      last_updated = case when v_publish then now()::date else v_row.last_updated end,
      updated_by = v_actor
  where slug = v_slug
  returning * into v_row;

  insert into content.page_versions
    (slug, version, title, description, intro, sections, faqs, last_updated, saved_by, published_at)
  values
    (v_slug, v_version, v_title, v_description, v_intro, v_sections, v_faqs,
     v_row.last_updated, v_actor, case when v_publish then v_row.publish_at end);

  perform admin.record_audit(
    case when v_publish then 'content.page_published' else 'content.page_drafted' end,
    'content.page',
    v_slug,
    v_before,
    content.page_json(v_row)
  );

  return content.page_json(v_row);
end;
$$;

-- ---------------------------------------------------------------- publish / reschedule

-- Moves a draft to published, or reschedules an already published page. A future instant is simply
-- not due yet, so scheduled publication needs no cron job (D3).
create or replace function content.publish_page(
  p_slug text,
  p_publish_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_editor();
  v_slug text := btrim(coalesce(p_slug, ''));
  v_row content.pages;
  v_before jsonb;
begin
  select * into v_row from content.pages where slug = v_slug for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_before := content.page_json(v_row);

  update content.pages
  set status = 'published',
      publish_at = coalesce(p_publish_at, now()),
      last_updated = now()::date,
      updated_by = v_actor
  where slug = v_slug
  returning * into v_row;

  -- Only the publication instant of the current version is filled in; its text is never rewritten.
  update content.page_versions
  set published_at = v_row.publish_at
  where slug = v_slug and version = v_row.version and published_at is null;

  perform admin.record_audit(
    'content.page_published',
    'content.page',
    v_slug,
    v_before,
    content.page_json(v_row)
  );

  return content.page_json(v_row);
end;
$$;

-- ---------------------------------------------------------------- revert

-- Republishing an old version appends it as a new one (D4), so the history keeps every save and the
-- live page always has a version number that matches what is served.
create or replace function content.revert_page(
  p_slug text,
  p_version integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_editor();
  v_slug text := btrim(coalesce(p_slug, ''));
  v_row content.pages;
  v_source content.page_versions;
  v_before jsonb;
  v_version integer;
begin
  select * into v_row from content.pages where slug = v_slug for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select * into v_source
  from content.page_versions
  where slug = v_slug and version = p_version;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_before := content.page_json(v_row);
  v_version := v_row.version + 1;

  update content.pages
  set status = 'published',
      publish_at = now(),
      version = v_version,
      title = v_source.title,
      description = v_source.description,
      intro = v_source.intro,
      sections = v_source.sections,
      faqs = v_source.faqs,
      last_updated = now()::date,
      updated_by = v_actor
  where slug = v_slug
  returning * into v_row;

  insert into content.page_versions
    (slug, version, title, description, intro, sections, faqs, last_updated, saved_by, published_at)
  values
    (v_slug, v_version, v_source.title, v_source.description, v_source.intro,
     v_source.sections, v_source.faqs, v_row.last_updated, v_actor, now());

  perform admin.record_audit(
    'content.page_reverted',
    'content.page',
    v_slug,
    v_before,
    content.page_json(v_row) || jsonb_build_object('revertedFrom', p_version)
  );

  return content.page_json(v_row);
end;
$$;

-- ---------------------------------------------------------------- public read

-- The only function `anon` may call, and it can only return a published page whose publication
-- instant has passed. A draft, a future schedule and an unknown slug are all `P0002`, so the answer
-- cannot be used to probe what staff are editing.
create or replace function content.public_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_row content.pages;
begin
  select * into v_row
  from content.pages
  where slug = btrim(coalesce(p_slug, ''))
    and status = 'published'
    and publish_at <= now();

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'slug', v_row.slug,
    'version', v_row.version,
    'title', v_row.title,
    'description', v_row.description,
    'intro', v_row.intro,
    'sections', v_row.sections,
    'faqs', v_row.faqs,
    'lastUpdated', v_row.last_updated
  );
end;
$$;

-- ---------------------------------------------------------------- history

create or replace function content.page_history(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_editor();
  v_slug text := btrim(coalesce(p_slug, ''));
  v_result jsonb;
begin
  if not exists (select 1 from content.pages where slug = v_slug) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', v.id,
        'slug', v.slug,
        'version', v.version,
        'title', v.title,
        'description', v.description,
        'intro', v.intro,
        'sections', v.sections,
        'faqs', v.faqs,
        'lastUpdated', v.last_updated,
        'savedBy', v.saved_by,
        'savedAt', v.saved_at,
        'publishedAt', v.published_at
      )
      order by v.version desc
    ),
    '[]'::jsonb
  )
  into v_result
  from content.page_versions v
  where v.slug = v_slug;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------- grants

revoke all on function content.require_editor() from public;
revoke all on function content.require_editor() from anon;
revoke all on function content.require_editor() from authenticated;

revoke all on function content.page_json(content.pages) from public;
revoke all on function content.page_json(content.pages) from anon;
revoke all on function content.page_json(content.pages) from authenticated;

revoke all on function content.check_sections(jsonb) from public;
revoke all on function content.check_sections(jsonb) from anon;
revoke all on function content.check_sections(jsonb) from authenticated;

revoke all on function content.check_faqs(jsonb) from public;
revoke all on function content.check_faqs(jsonb) from anon;
revoke all on function content.check_faqs(jsonb) from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema content to authenticated';
    execute 'grant execute on function content.save_page(text, text, text, text, jsonb, jsonb, boolean) to authenticated';
    execute 'grant execute on function content.publish_page(text, timestamptz) to authenticated';
    execute 'grant execute on function content.revert_page(text, integer) to authenticated';
    execute 'grant execute on function content.page_history(text) to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema content to anon';
    execute 'grant execute on function content.public_page(text) to anon';
    execute 'revoke all on function content.save_page(text, text, text, text, jsonb, jsonb, boolean) from anon';
    execute 'revoke all on function content.publish_page(text, timestamptz) from anon';
    execute 'revoke all on function content.revert_page(text, integer) from anon';
    execute 'revoke all on function content.page_history(text) from anon';
  end if;
end $$;

-- ---------------------------------------------------------------- seed (D9)

-- The six pages enter published at version 1 with the exact text `lib/content/static-pages.ts` held,
-- so the public pages look identical the moment slice E reads from here. The module survives slice B
-- as the seed source and is deleted in slice E.
insert into content.pages
  (slug, status, publish_at, version, title, description, intro, sections, faqs, last_updated)
values
(
  'about',
  'published', '2026-11-16T00:00:00Z', 1,
  'About SkillNation',
  $d$Learn about SkillNation’s mission to help people build practical skills and give instructors a fair way to teach and earn.$d$,
  $d$SkillNation is a digital learning ecosystem built to make practical, high-quality learning accessible while giving knowledgeable people a place to teach and earn.$d$,
  $j$[
    {
      "heading": "Our mission",
      "paragraphs": [
        "We help learners invest in knowledge and their future through focused courses in UI/UX design, web development, digital marketing and practical skills.",
        "We believe learning should lead to real capability: clear lessons, honest outcomes and progress you can return to at any time."
      ]
    },
    {
      "heading": "Our story",
      "paragraphs": [
        "SkillNation is built by Kalix Digital Solutions to connect motivated learners with instructors who have real experience to share.",
        "We are starting with a curated catalogue and growing into a marketplace where teaching quality, learner trust and fair earnings go together."
      ]
    },
    {
      "heading": "Teach on SkillNation",
      "paragraphs": [
        "If you have expertise and a course idea that helps people do real work, we want to hear from you. Instructor applications open as the marketplace rolls out."
      ]
    }
  ]$j$::jsonb,
  null,
  '2026-11-16'
),
(
  'contact',
  'published', '2026-11-16T00:00:00Z', 1,
  'Contact support',
  $d$Get help from the SkillNation team. Send us a message and we will get back to you.$d$,
  $d$Need help with your account, learning or a course? Send us a message and we’ll respond as soon as we can.$d$,
  $j$[
    {
      "heading": "Before you write",
      "paragraphs": [
        "Check the Help centre for quick answers about learning, payments, teaching and your account.",
        "Please don’t include passwords or sensitive payment details in your message."
      ]
    }
  ]$j$::jsonb,
  null,
  '2026-11-16'
),
(
  'help',
  'published', '2026-11-16T00:00:00Z', 1,
  'Help centre',
  $d$Find answers about learning, payments, teaching and your SkillNation account.$d$,
  $d$Answers to common questions about learning on SkillNation, payments, teaching and managing your account.$d$,
  '[]'::jsonb,
  $j$[
    {
      "group": "Learning",
      "items": [
        {
          "question": "How do I enrol in a course?",
          "answer": "Open a course page and choose the enrol or start option. Free courses can be started right away once you are signed in; paid courses require a completed purchase when payments are available."
        },
        {
          "question": "Will my progress be saved?",
          "answer": "Yes. Your lesson completion and playback position are saved to your account so you can continue where you left off."
        },
        {
          "question": "Why can’t I open a lesson?",
          "answer": "Some lessons are only available when you are signed in and enrolled or entitled to the course. Make sure you are logged in and have access to that course."
        }
      ]
    },
    {
      "group": "Payments",
      "items": [
        {
          "question": "What payment methods are supported?",
          "answer": "Paid purchases and receipts are being rolled out with the payments release. Free courses are available without payment."
        },
        {
          "question": "Where can I find a receipt?",
          "answer": "When purchases are enabled, your order history and receipts will be available from your account purchases area."
        }
      ]
    },
    {
      "group": "Teaching",
      "items": [
        {
          "question": "How do I become an instructor?",
          "answer": "Instructor applications and course authoring open with the instructor marketplace release. You’ll be able to apply, get reviewed and publish courses from your instructor area."
        },
        {
          "question": "Who owns the courses I create?",
          "answer": "Course ownership and publishing terms are set out in the instructor agreement provided during onboarding."
        }
      ]
    },
    {
      "group": "Account",
      "items": [
        {
          "question": "How do I reset my password?",
          "answer": "Use the “Forgot password” link on the sign-in page. We’ll send a reset link if an account exists for that email address."
        },
        {
          "question": "How do I update my profile or export my data?",
          "answer": "Go to Profile and settings to update your display name, bio and language, change your password, request a copy of your data, or deactivate your account."
        },
        {
          "question": "What happens if I deactivate my account?",
          "answer": "Deactivating your account signs you out and prevents sign-in. Your learning and account records are retained in line with platform policy."
        }
      ]
    }
  ]$j$::jsonb,
  '2026-11-16'
),
(
  'terms',
  'published', '2026-11-16T00:00:00Z', 1,
  'Terms of service',
  'The terms that govern your use of SkillNation.',
  $d$These terms explain the rules for using SkillNation. By using the platform you agree to them. Please read them carefully.$d$,
  $j$[
    {
      "heading": "Using SkillNation",
      "paragraphs": [
        "You must provide accurate information when creating an account and keep your sign-in details secure. You are responsible for activity that happens through your account.",
        "You may use SkillNation for personal learning and, where applicable, for teaching under the instructor terms. You must not misuse the platform, attempt to access content or data you are not entitled to, or interfere with other users."
      ]
    },
    {
      "heading": "Courses and content",
      "paragraphs": [
        "Course content is provided for your personal learning unless stated otherwise. You may not copy, redistribute or resell course materials without permission.",
        "We may update, unpublish or remove content that does not meet platform standards or legal requirements. Access to paid content is governed by your entitlement and the applicable refund policy."
      ]
    },
    {
      "heading": "Accounts and access",
      "paragraphs": [
        "We may suspend or restrict accounts that breach these terms or pose a risk to users or the platform. You may request deactivation of your account from your profile settings."
      ]
    },
    {
      "heading": "Liability and changes",
      "paragraphs": [
        "SkillNation is provided on an “as available” basis. To the extent permitted by law, we are not liable for indirect losses arising from use of the platform.",
        "We may update these terms from time to time. Material changes will be communicated through the platform or by email where appropriate. Continued use after changes take effect means you accept the updated terms."
      ]
    },
    {
      "heading": "Contact",
      "paragraphs": [
        "If you have questions about these terms, please contact us through the Contact page."
      ]
    }
  ]$j$::jsonb,
  null,
  '2026-11-16'
),
(
  'privacy',
  'published', '2026-11-16T00:00:00Z', 1,
  'Privacy policy',
  'How SkillNation collects, uses and protects your personal information.',
  $d$This policy explains what personal information we collect, how we use it, and the choices you have. We aim to collect only what we need to provide and improve SkillNation.$d$,
  $j$[
    {
      "heading": "Information we collect",
      "paragraphs": [
        "We collect information you provide, such as your name, email address, profile details and messages you send to support.",
        "We collect learning and usage information needed to run the service, such as enrolments, progress and activity related to your account."
      ]
    },
    {
      "heading": "How we use information",
      "paragraphs": [
        "We use your information to provide and secure your account, deliver courses and progress tracking, communicate important notices, respond to support requests and improve the platform.",
        "We do not sell your personal information. We share information only with service providers who help us operate SkillNation, or when required by law."
      ]
    },
    {
      "heading": "Your choices and rights",
      "paragraphs": [
        "You can update your profile information and request an export of your data from your account settings. You may also request deactivation of your account; some records may be retained as required by law or for legitimate business purposes, as described in our policies."
      ]
    },
    {
      "heading": "Security and retention",
      "paragraphs": [
        "We take reasonable steps to protect your information. No system is completely secure, so we encourage you to use a strong password and keep it private.",
        "We keep information for as long as needed to provide the service and meet legal or operational obligations."
      ]
    },
    {
      "heading": "Contact",
      "paragraphs": [
        "If you have questions about privacy, please contact us through the Contact page."
      ]
    }
  ]$j$::jsonb,
  null,
  '2026-11-16'
),
(
  'refunds',
  'published', '2026-11-16T00:00:00Z', 1,
  'Refund policy',
  'How refunds work for purchases on SkillNation.',
  $d$This policy explains when refunds may be available for paid courses and how requests are handled. It applies alongside our Terms of service.$d$,
  $j$[
    {
      "heading": "Eligibility",
      "paragraphs": [
        "Refund eligibility depends on the course purchase terms shown at checkout and the applicable platform rules in effect at the time of purchase.",
        "Where a refund window applies, requests made within that window and within the permitted level of course consumption may be considered. Purchases outside the stated conditions may not be eligible."
      ]
    },
    {
      "heading": "How to request a refund",
      "paragraphs": [
        "When purchases are enabled, you can request a refund from your order or purchase history where the option is available, or contact support with your order reference.",
        "We may ask for information needed to verify the purchase and assess the request."
      ]
    },
    {
      "heading": "Processing and outcomes",
      "paragraphs": [
        "Approved refunds are returned to the original payment method where possible. Processing times depend on the payment provider and your bank.",
        "If a refund is granted, access to the refunded course entitlement may be revoked in line with the purchase terms, while records required for accounting and compliance are retained."
      ]
    },
    {
      "heading": "Free courses",
      "paragraphs": [
        "Free courses do not involve a payment, so refunds do not apply. You can stop learning or unenrol according to the options available in your account."
      ]
    },
    {
      "heading": "Contact",
      "paragraphs": [
        "If you have questions about a refund, please contact us through the Contact page with your order details."
      ]
    }
  ]$j$::jsonb,
  null,
  '2026-11-16'
);

-- Version 1 of every page, so the history starts at the text that is live.
insert into content.page_versions
  (slug, version, title, description, intro, sections, faqs, last_updated, saved_by, published_at)
select p.slug, p.version, p.title, p.description, p.intro, p.sections, p.faqs,
       p.last_updated, null, p.publish_at
from content.pages p;
