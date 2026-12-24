-- P17-2 (SN-FS-COM-001, SN-FS-OPP-001, SN-LEG-006, SN-DBD-001 §15.1, §16; SN-API-001 §3.13).
--
-- Community schema and RLS: staff-managed interest groups, text posts and one-level comments,
-- one Helpful reaction, group follows, guideline acceptance, reports with three-reporter
-- auto-hide, moderation actions, restrictions, appeals and in-app notifications. Every table
-- enables and forces RLS, closes direct writes and is reached through guarded security-definer
-- functions. There is no cross-group post feed. `feature_community` is seeded false.

-- ---------------------------------------------------------------- settings and schema
insert into admin.settings (key, value)
values ('feature_community', 'false'::jsonb)
on conflict (key) do nothing;

create schema if not exists community;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema community to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema community to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema community to service_role';
  end if;
end $$;

-- ---------------------------------------------------------------- tables
create table community.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_categories_name_check check (char_length(btrim(name)) between 2 and 60),
  constraint community_categories_slug_check check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  constraint community_categories_sort_check check (sort_order between 0 and 100000)
);

create trigger trg_community_categories_updated
  before update on community.categories
  for each row execute function identity.touch_updated_at();

insert into community.categories (name, slug, sort_order, archived_at) values
  ('Study Groups', 'study-groups', 10, null),
  ('Career and Jobs', 'career-and-jobs', 20, null),
  ('Design and Creative', 'design-and-creative', 30, null),
  ('Technology and Coding', 'technology-and-coding', 40, null),
  ('Business and Entrepreneurship', 'business-and-entrepreneurship', 50, null),
  ('Writing and Languages', 'writing-and-languages', 60, null)
on conflict (slug) do nothing;

create table community.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category_id uuid not null references community.categories (id),
  description text not null,
  purpose text not null,
  rules text,
  state text not null default 'draft',
  created_by uuid references identity.accounts (id) on delete set null,
  updated_by uuid references identity.accounts (id) on delete set null,
  published_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_groups_slug_check check (slug ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$'),
  constraint community_groups_title_check check (char_length(btrim(title)) between 3 and 80),
  constraint community_groups_description_check check (char_length(btrim(description)) between 1 and 300),
  constraint community_groups_purpose_check check (char_length(btrim(purpose)) between 10 and 5000),
  constraint community_groups_rules_check check (rules is null or char_length(rules) <= 4000),
  constraint community_groups_state_check check (state in ('draft', 'published', 'archived')),
  constraint community_groups_state_times_check check (
    (state = 'published' and published_at is not null and archived_at is null)
    or (state = 'draft' and archived_at is null)
    or (state = 'archived' and archived_at is not null)
  )
);

create index idx_community_groups_state on community.groups (state, title);
create index idx_community_groups_category on community.groups (category_id, state);

create trigger trg_community_groups_updated
  before update on community.groups
  for each row execute function identity.touch_updated_at();

create table community.guidelines (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  title text not null,
  body_md text not null,
  is_current boolean not null default false,
  published_at timestamptz not null default now(),
  published_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint community_guidelines_version_check check (char_length(btrim(version)) between 1 and 40),
  constraint community_guidelines_title_check check (char_length(btrim(title)) between 3 and 120),
  constraint community_guidelines_body_check check (char_length(btrim(body_md)) between 20 and 20000)
);

create unique index community_guidelines_one_current_idx
  on community.guidelines (is_current) where is_current;

create table community.guideline_acceptances (
  account_id uuid not null references identity.accounts (id) on delete cascade,
  guidelines_id uuid not null references community.guidelines (id) on delete cascade,
  accepted_at timestamptz not null default now(),
  primary key (account_id, guidelines_id)
);

create table community.posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references community.groups (id) on delete cascade,
  author_id uuid not null references identity.accounts (id) on delete cascade,
  title text,
  body text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  hidden_at timestamptz,
  removed_at timestamptz,
  removed_reason text,
  constraint community_posts_title_check check (title is null or char_length(btrim(title)) between 3 and 120),
  constraint community_posts_body_check check (char_length(btrim(body)) between 10 and 5000),
  constraint community_posts_removed_check check (removed_at is null or removed_reason is not null)
);

create index idx_community_posts_group on community.posts (group_id, created_at desc, id desc);
create index idx_community_posts_author on community.posts (author_id, created_at desc);
create index idx_community_posts_duplicate on community.posts (author_id, created_at desc);

create table community.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references community.posts (id) on delete cascade,
  author_id uuid not null references identity.accounts (id) on delete cascade,
  parent_id uuid references community.comments (id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  hidden_at timestamptz,
  removed_at timestamptz,
  removed_reason text,
  constraint community_comments_body_check check (char_length(btrim(body)) between 1 and 2000),
  constraint community_comments_removed_check check (removed_at is null or removed_reason is not null)
);

create index idx_community_comments_post on community.comments (post_id, created_at asc, id asc);

create table community.reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references community.posts (id) on delete cascade,
  comment_id uuid references community.comments (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  kind text not null default 'helpful',
  created_at timestamptz not null default now(),
  constraint community_reactions_kind_check check (kind = 'helpful'),
  constraint community_reactions_target_check check ((post_id is not null) <> (comment_id is not null))
);

create unique index community_reactions_post_unique
  on community.reactions (account_id, post_id) where post_id is not null;
create unique index community_reactions_comment_unique
  on community.reactions (account_id, comment_id) where comment_id is not null;

create table community.follows (
  account_id uuid not null references identity.accounts (id) on delete cascade,
  group_id uuid not null references community.groups (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, group_id)
);

create index idx_community_follows_group on community.follows (group_id, created_at desc);

create table community.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references identity.accounts (id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  category text not null,
  detail text,
  state text not null default 'open',
  urgent boolean not null default false,
  resolved_by uuid references identity.accounts (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_reports_target_check check (target_type in ('post', 'comment')),
  constraint community_reports_category_check check (category in (
    'spam', 'scam_fraud', 'harassment_bullying', 'hate_speech', 'sexual_content',
    'violence_threats', 'misinformation', 'personal_data', 'copyright', 'other'
  )),
  constraint community_reports_detail_check check (detail is null or char_length(detail) <= 500),
  constraint community_reports_state_check check (state in ('open', 'actioned', 'dismissed'))
);

create unique index community_reports_open_unique
  on community.reports (reporter_id, target_type, target_id) where state = 'open';
create index idx_community_reports_target on community.reports (target_type, target_id, state);
create index idx_community_reports_queue on community.reports (state, urgent desc, created_at asc);

create trigger trg_community_reports_updated
  before update on community.reports
  for each row execute function identity.touch_updated_at();

create table community.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references community.reports (id) on delete set null,
  moderator_id uuid references identity.accounts (id) on delete set null,
  target_type text not null,
  target_id uuid not null,
  action text not null,
  reason_category text not null,
  note text not null,
  previous_state text,
  new_state text,
  created_at timestamptz not null default now(),
  ends_at timestamptz,
  constraint community_moderation_actions_target_check check (target_type in ('post', 'comment', 'account', 'report')),
  constraint community_moderation_actions_action_check check (action in ('hide', 'remove', 'restore', 'warn', 'mute', 'ban', 'resolve')),
  constraint community_moderation_actions_reason_check check (char_length(btrim(reason_category)) between 1 and 60),
  constraint community_moderation_actions_note_check check (char_length(btrim(note)) between 1 and 500)
);

create index idx_community_moderation_actions_target on community.moderation_actions (target_type, target_id, created_at desc);
create index idx_community_moderation_actions_report on community.moderation_actions (report_id, created_at desc);

create table community.restrictions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  kind text not null,
  reason text not null,
  moderation_action_id uuid references community.moderation_actions (id) on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references identity.accounts (id) on delete set null,
  ended_by uuid references identity.accounts (id) on delete set null,
  ended_at timestamptz,
  constraint community_restrictions_kind_check check (kind in ('mute', 'ban')),
  constraint community_restrictions_reason_check check (char_length(btrim(reason)) between 1 and 500),
  constraint community_restrictions_times_check check (
    (kind = 'mute' and ends_at is not null and ends_at > starts_at)
    or (kind = 'ban' and ends_at is null)
  )
);

create index idx_community_restrictions_account on community.restrictions (account_id, ended_at, ends_at);

create table community.appeals (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  moderation_action_id uuid not null references community.moderation_actions (id) on delete cascade,
  reason text not null,
  state text not null default 'open',
  decided_by uuid references identity.accounts (id) on delete set null,
  decided_at timestamptz,
  outcome_note text,
  created_at timestamptz not null default now(),
  constraint community_appeals_reason_check check (char_length(btrim(reason)) between 5 and 1000),
  constraint community_appeals_state_check check (state in ('open', 'upheld', 'overturned')),
  constraint community_appeals_unique unique (account_id, moderation_action_id)
);

create index idx_community_appeals_queue on community.appeals (state, created_at asc);

-- ---------------------------------------------------------------- append-only actions
create or replace function community.reject_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'community.% is append-only: % is not permitted', tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;

create trigger trg_community_moderation_actions_no_update
  before update on community.moderation_actions
  for each row execute function community.reject_mutation();

create trigger trg_community_moderation_actions_no_delete
  before delete on community.moderation_actions
  for each row execute function community.reject_mutation();

-- ---------------------------------------------------------------- RLS and table grants
alter table community.categories enable row level security;
alter table community.categories force row level security;
alter table community.groups enable row level security;
alter table community.groups force row level security;
alter table community.guidelines enable row level security;
alter table community.guidelines force row level security;
alter table community.guideline_acceptances enable row level security;
alter table community.guideline_acceptances force row level security;
alter table community.posts enable row level security;
alter table community.posts force row level security;
alter table community.comments enable row level security;
alter table community.comments force row level security;
alter table community.reactions enable row level security;
alter table community.reactions force row level security;
alter table community.follows enable row level security;
alter table community.follows force row level security;
alter table community.reports enable row level security;
alter table community.reports force row level security;
alter table community.moderation_actions enable row level security;
alter table community.moderation_actions force row level security;
alter table community.restrictions enable row level security;
alter table community.restrictions force row level security;
alter table community.appeals enable row level security;
alter table community.appeals force row level security;

revoke all on community.categories, community.groups, community.guidelines,
  community.guideline_acceptances, community.posts, community.comments, community.reactions,
  community.follows, community.reports, community.moderation_actions, community.restrictions,
  community.appeals
  from public, anon, authenticated;

grant select on community.categories, community.groups, community.guidelines to anon, authenticated;
grant select on community.guideline_acceptances to authenticated;
grant select on community.reports to authenticated;

create policy community_categories_public_read on community.categories
  for select to anon, authenticated using (archived_at is null);
create policy community_groups_public_read on community.groups
  for select to anon, authenticated using (state = 'published');
create policy community_guidelines_public_read on community.guidelines
  for select to anon, authenticated using (published_at is not null);
create policy community_acceptances_self_read on community.guideline_acceptances
  for select to authenticated using (account_id = auth.uid());
create policy community_reports_reporter_read on community.reports
  for select to authenticated using (reporter_id = auth.uid());

-- ---------------------------------------------------------------- internal helpers
create or replace function community.setting_bool(p_key text, p_default boolean)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::boolean from admin.settings where key = p_key),
    p_default
  );
$$;

create or replace function community.current_guidelines_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from community.guidelines where is_current limit 1;
$$;

create or replace function community.notify(
  p_account uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_link_path text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_account is null then
    return;
  end if;
  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (p_account, p_kind, left(p_title, 160), left(coalesce(p_body, ''), 600), left(p_link_path, 300));
end;
$$;

create or replace function community.check_rate(
  p_account uuid,
  p_action text,
  p_limit int,
  p_window_seconds int
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_epoch bigint := floor(extract(epoch from now()))::bigint;
  v_window timestamptz := to_timestamp(floor(v_epoch::numeric / p_window_seconds) * p_window_seconds);
  v_hits int;
  v_retry int;
begin
  insert into ops.rate_limit_counters as c (bucket, window_start, hits)
  values ('community:' || p_action || ':' || p_account::text, v_window, 1)
  on conflict (bucket, window_start) do update set hits = c.hits + 1
  returning c.hits into v_hits;
  if v_hits > p_limit then
    v_retry := greatest(
      1,
      ceil(extract(epoch from (v_window + make_interval(secs => p_window_seconds) - now())))::int
    );
    raise exception 'rate_limited:%', v_retry using errcode = 'P0001';
  end if;
end;
$$;

create or replace function community.require_account()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  perform 1 from identity.accounts a where a.id = v_uid and a.status = 'active';
  if not found then
    raise exception 'account_inactive' using errcode = 'P0001';
  end if;
  perform 1 from identity.accounts a where a.id = v_uid and a.email_verified_at is not null;
  if not found then
    raise exception 'email_verification_required' using errcode = 'P0001';
  end if;
  return v_uid;
end;
$$;

create or replace function community.require_member(p_account uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_account();
  v_age ai.account_age%rowtype;
  v_years int;
  v_rest community.restrictions%rowtype;
begin
  if p_account is null or p_account <> v_uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_age from ai.account_age where account_id = v_uid;
  if v_age.account_id is null or v_age.date_of_birth is null then
    raise exception 'age_verification_required' using errcode = 'P0001';
  end if;
  v_years := extract(year from age(current_date, v_age.date_of_birth))::int;
  if v_years < 18 then
    raise exception 'community_adults_only' using errcode = 'P0001';
  end if;

  select * into v_rest from community.restrictions r
  where r.account_id = v_uid and r.ended_at is null
    and (r.ends_at is null or r.ends_at > now())
  order by r.starts_at desc limit 1;
  if found then
    raise exception 'community_restricted:%',
      coalesce(to_char(v_rest.ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'permanent')
      using errcode = 'P0001';
  end if;
  return v_uid;
end;
$$;

create or replace function community.require_moderator()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if not identity.is_staff(array['community_moderator', 'admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function community.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if not identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function community.require_group_editor()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if not identity.is_staff(
    array['content_manager', 'admin', 'super_admin']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function community.require_guidelines(p_account uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_gid uuid := community.current_guidelines_id();
begin
  if v_gid is null then
    raise exception 'guidelines_unavailable' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from community.guideline_acceptances
    where account_id = p_account and guidelines_id = v_gid
  ) then
    raise exception 'guidelines_acceptance_required' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function community.validate_body(p_text text, p_min int, p_max int, p_label text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_text text := btrim(coalesce(p_text, ''));
begin
  if char_length(v_text) < p_min or char_length(v_text) > p_max then
    raise exception '% must be between % and % characters.', p_label, p_min, p_max using errcode = '22023';
  end if;
  if v_text ~ '<[A-Za-z!/][^>]*>' then
    raise exception 'Raw HTML is not allowed.' using errcode = '22023';
  end if;
  return v_text;
end;
$$;

-- ---------------------------------------------------------------- public read functions
create or replace function community.list_groups()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_categories jsonb;
  v_groups jsonb;
begin
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'slug', c.slug, 'sortOrder', c.sort_order
  ) order by c.sort_order, c.name), '[]'::jsonb)
  into v_categories
  from community.categories c
  where c.archived_at is null;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'slug', g.slug, 'title', g.title,
    'categoryId', g.category_id, 'categoryName', c.name,
    'description', g.description, 'purpose', g.purpose, 'rules', g.rules,
    'state', g.state, 'publishedAt', g.published_at,
    'memberCount', (select count(*)::int from community.follows f where f.group_id = g.id),
    'postCount', (select count(*)::int from community.posts p
                  where p.group_id = g.id and p.deleted_at is null
                    and p.hidden_at is null and p.removed_at is null)
  ) order by c.sort_order, g.title), '[]'::jsonb)
  into v_groups
  from community.groups g
  join community.categories c on c.id = g.category_id
  where g.state = 'published';

  return jsonb_build_object('categories', v_categories, 'groups', v_groups);
end;
$$;

create or replace function community.get_group(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_group jsonb;
begin
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  select jsonb_build_object(
    'id', g.id, 'slug', g.slug, 'title', g.title,
    'categoryId', g.category_id, 'categoryName', c.name,
    'description', g.description, 'purpose', g.purpose, 'rules', g.rules,
    'state', g.state, 'publishedAt', g.published_at,
    'memberCount', (select count(*)::int from community.follows f where f.group_id = g.id),
    'postCount', (select count(*)::int from community.posts p
                  where p.group_id = g.id and p.deleted_at is null
                    and p.hidden_at is null and p.removed_at is null),
    'currentGuidelinesVersion', (select version from community.guidelines where is_current limit 1)
  )
  into v_group
  from community.groups g
  join community.categories c on c.id = g.category_id
  where g.slug = p_slug and g.state = 'published';
  if v_group is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_group;
end;
$$;

create or replace function community.list_posts(
  p_group_id uuid,
  p_limit int default 20,
  p_before timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit int := greatest(1, least(coalesce(p_limit, 20), 50));
  v_posts jsonb;
begin
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  perform 1 from community.groups g where g.id = p_group_id and g.state = 'published';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select coalesce(jsonb_agg(row_json order by created_at desc, id desc), '[]'::jsonb)
  into v_posts
  from (
    select jsonb_build_object(
      'id', p.id, 'groupId', p.group_id, 'title', p.title, 'body', p.body,
      'authorId', p.author_id,
      'authorName', coalesce(pr.display_name, 'Deleted account'),
      'authorAvatar', pr.avatar_path,
      'isModerator', exists (
        select 1 from identity.role_assignments ra
        where ra.account_id = p.author_id and ra.role = 'community_moderator'
      ),
      'helpfulCount', (select count(*)::int from community.reactions r
                       where r.post_id = p.id and r.kind = 'helpful'),
      'commentCount', (select count(*)::int from community.comments c
                       where c.post_id = p.id and c.deleted_at is null
                         and c.hidden_at is null and c.removed_at is null),
      'edited', p.edited_at is not null,
      'createdAt', p.created_at, 'editedAt', p.edited_at
    ) as row_json, p.created_at, p.id
    from community.posts p
    left join identity.profiles pr on pr.account_id = p.author_id
    where p.group_id = p_group_id
      and p.deleted_at is null and p.hidden_at is null and p.removed_at is null
      and (p_before is null or p.created_at < p_before)
    order by p.created_at desc, p.id desc
    limit v_limit
  ) s;
  return v_posts;
end;
$$;

create or replace function community.get_post(p_post uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_post community.posts%rowtype;
  v_group community.groups%rowtype;
  v_viewer_is_author boolean := false;
  v_comments jsonb;
begin
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  select * into v_post from community.posts where id = p_post;
  if not found or v_post.deleted_at is not null or v_post.removed_at is not null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_group from community.groups where id = v_post.group_id and state = 'published';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_viewer_is_author := v_uid is not null and v_uid = v_post.author_id;
  if v_post.hidden_at is not null and not v_viewer_is_author then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_post.hidden_at is null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'postId', c.post_id, 'parentId', c.parent_id, 'body', c.body,
      'authorId', c.author_id,
      'authorName', coalesce(pr.display_name, 'Deleted account'),
      'authorAvatar', pr.avatar_path,
      'isModerator', exists (
        select 1 from identity.role_assignments ra
        where ra.account_id = c.author_id and ra.role = 'community_moderator'
      ),
      'helpfulCount', (select count(*)::int from community.reactions r
                       where r.comment_id = c.id and r.kind = 'helpful'),
      'createdAt', c.created_at
    ) order by c.created_at asc, c.id asc), '[]'::jsonb)
    into v_comments
    from community.comments c
    left join identity.profiles pr on pr.account_id = c.author_id
    where c.post_id = p_post and c.deleted_at is null
      and c.hidden_at is null and c.removed_at is null;
  else
    v_comments := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'id', v_post.id, 'groupId', v_post.group_id, 'groupSlug', v_group.slug,
    'groupTitle', v_group.title, 'title', v_post.title, 'body', v_post.body,
    'authorId', v_post.author_id,
    'authorName', (select coalesce(display_name, 'Deleted account') from identity.profiles where account_id = v_post.author_id),
    'authorAvatar', (select avatar_path from identity.profiles where account_id = v_post.author_id),
    'isModerator', exists (
      select 1 from identity.role_assignments ra
      where ra.account_id = v_post.author_id and ra.role = 'community_moderator'
    ),
    'helpfulCount', (select count(*)::int from community.reactions r
                     where r.post_id = v_post.id and r.kind = 'helpful'),
    'hidden', v_post.hidden_at is not null,
    'edited', v_post.edited_at is not null,
    'createdAt', v_post.created_at, 'editedAt', v_post.edited_at,
    'comments', v_comments
  );
end;
$$;

-- ---------------------------------------------------------------- learner write functions
create or replace function community.accept_guidelines(p_version text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_guideline community.guidelines%rowtype;
  v_accepted_at timestamptz;
begin
  select * into v_guideline from community.guidelines where is_current limit 1;
  if not found then
    raise exception 'guidelines_unavailable' using errcode = 'P0001';
  end if;
  if v_guideline.version <> coalesce(p_version, '') then
    raise exception 'guideline_version_mismatch' using errcode = 'P0001';
  end if;
  perform community.check_rate(v_uid, 'guidelines', 10, 3600);
  insert into community.guideline_acceptances (account_id, guidelines_id)
  values (v_uid, v_guideline.id)
  on conflict (account_id, guidelines_id) do nothing;
  select accepted_at into v_accepted_at from community.guideline_acceptances
  where account_id = v_uid and guidelines_id = v_guideline.id;
  return jsonb_build_object(
    'guidelinesId', v_guideline.id, 'version', v_guideline.version, 'acceptedAt', v_accepted_at
  );
end;
$$;

create or replace function community.create_post(p_group_id uuid, p_title text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_group community.groups%rowtype;
  v_title text;
  v_body text;
  v_id uuid;
  v_created timestamptz;
  v_follower uuid;
begin
  perform community.require_guidelines(v_uid);
  select * into v_group from community.groups where id = p_group_id;
  if not found or v_group.state <> 'published' then
    raise exception 'group_not_published' using errcode = 'P0001';
  end if;
  if p_title is not null and btrim(p_title) <> '' then
    v_title := community.validate_body(p_title, 3, 120, 'Title');
  else
    v_title := null;
  end if;
  v_body := community.validate_body(p_body, 10, 5000, 'Post');
  perform community.check_rate(v_uid, 'post_10m', 5, 600);
  perform community.check_rate(v_uid, 'post_day', 20, 86400);
  if exists (
    select 1 from community.posts p
    where p.author_id = v_uid and p.body = v_body and p.deleted_at is null
      and p.created_at > now() - interval '10 minutes'
  ) then
    raise exception 'duplicate_post' using errcode = 'P0001';
  end if;

  insert into community.posts (group_id, author_id, title, body)
  values (p_group_id, v_uid, v_title, v_body)
  returning id, created_at into v_id, v_created;

  for v_follower in
    select f.account_id from community.follows f
    where f.group_id = p_group_id and f.account_id <> v_uid
  loop
    perform community.notify(
      v_follower, 'community_new_post',
      'New post in ' || v_group.title,
      coalesce(v_title, left(v_body, 120)),
      '/communities/' || v_group.slug || '/posts/' || v_id::text
    );
  end loop;

  return jsonb_build_object('id', v_id, 'groupId', p_group_id, 'createdAt', v_created);
end;
$$;

create or replace function community.edit_post(p_post uuid, p_title text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_post community.posts%rowtype;
  v_group community.groups%rowtype;
  v_title text;
  v_body text;
  v_edited_at timestamptz := now();
begin
  select * into v_post from community.posts where id = p_post for update;
  if not found or v_post.deleted_at is not null or v_post.removed_at is not null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_post.author_id <> v_uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_group from community.groups where id = v_post.group_id and state = 'published';
  if not found then
    raise exception 'group_not_published' using errcode = 'P0001';
  end if;
  perform community.require_guidelines(v_uid);
  if now() > v_post.created_at + interval '30 minutes' then
    raise exception 'edit_window_closed' using errcode = 'P0001';
  end if;
  if p_title is not null and btrim(p_title) <> '' then
    v_title := community.validate_body(p_title, 3, 120, 'Title');
  else
    v_title := null;
  end if;
  v_body := community.validate_body(p_body, 10, 5000, 'Post');
  update community.posts
  set title = v_title, body = v_body, edited_at = v_edited_at
  where id = p_post;
  return jsonb_build_object('id', p_post, 'editedAt', v_edited_at);
end;
$$;

create or replace function community.delete_post(p_post uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_post community.posts%rowtype;
  v_deleted_at timestamptz := now();
  v_reporter uuid;
begin
  select * into v_post from community.posts where id = p_post for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_post.author_id <> v_uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_post.deleted_at is null then
    update community.posts set deleted_at = v_deleted_at where id = p_post;
    for v_reporter in
      select distinct reporter_id from community.reports
      where target_type = 'post' and target_id = p_post and state = 'open'
    loop
      perform community.notify(
        v_reporter, 'community_report_outcome', 'Your report was resolved',
        'Outcome: dismissed. No details of action against the author are shared.',
        '/communities'
      );
    end loop;
    update community.reports
    set state = 'dismissed', resolved_at = now()
    where target_type = 'post' and target_id = p_post and state = 'open';
  end if;
  return jsonb_build_object('id', p_post, 'deletedAt', coalesce(v_post.deleted_at, v_deleted_at));
end;
$$;

create or replace function community.create_comment(
  p_post uuid,
  p_body text,
  p_parent_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_post community.posts%rowtype;
  v_group community.groups%rowtype;
  v_body text;
  v_parent community.comments%rowtype;
  v_parent_id uuid;
  v_parent_author uuid;
  v_id uuid;
  v_created timestamptz;
begin
  perform community.require_guidelines(v_uid);
  select * into v_post from community.posts where id = p_post;
  if not found or v_post.deleted_at is not null or v_post.hidden_at is not null
     or v_post.removed_at is not null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_group from community.groups where id = v_post.group_id and state = 'published';
  if not found then
    raise exception 'group_not_published' using errcode = 'P0001';
  end if;
  v_body := community.validate_body(p_body, 1, 2000, 'Comment');

  if p_parent_id is not null then
    select * into v_parent from community.comments c
    where c.id = p_parent_id and c.post_id = p_post
      and c.deleted_at is null and c.hidden_at is null and c.removed_at is null;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if v_parent.parent_id is not null then
      v_parent_id := v_parent.parent_id;
      select author_id into v_parent_author from community.comments where id = v_parent_id;
    else
      v_parent_id := v_parent.id;
      v_parent_author := v_parent.author_id;
    end if;
  end if;

  perform community.check_rate(v_uid, 'comment_10m', 15, 600);
  perform community.check_rate(v_uid, 'comment_day', 60, 86400);

  insert into community.comments (post_id, author_id, parent_id, body)
  values (p_post, v_uid, v_parent_id, v_body)
  returning id, created_at into v_id, v_created;

  if v_post.author_id <> v_uid then
    perform community.notify(
      v_post.author_id, 'community_reply', 'New reply to your post',
      left(v_body, 160), '/communities/' || v_group.slug || '/posts/' || p_post::text
    );
  end if;
  if v_parent_author is not null and v_parent_author <> v_uid and v_parent_author <> v_post.author_id then
    perform community.notify(
      v_parent_author, 'community_reply', 'New reply to your comment',
      left(v_body, 160), '/communities/' || v_group.slug || '/posts/' || p_post::text
    );
  end if;

  return jsonb_build_object('id', v_id, 'postId', p_post, 'parentId', v_parent_id, 'createdAt', v_created);
end;
$$;

create or replace function community.delete_comment(p_comment uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_comment community.comments%rowtype;
  v_deleted_at timestamptz := now();
  v_reporter uuid;
begin
  select * into v_comment from community.comments where id = p_comment for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_comment.author_id <> v_uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_comment.deleted_at is null then
    update community.comments set deleted_at = v_deleted_at where id = p_comment;
    for v_reporter in
      select distinct reporter_id from community.reports
      where target_type = 'comment' and target_id = p_comment and state = 'open'
    loop
      perform community.notify(
        v_reporter, 'community_report_outcome', 'Your report was resolved',
        'Outcome: dismissed. No details of action against the author are shared.',
        '/communities'
      );
    end loop;
    update community.reports
    set state = 'dismissed', resolved_at = now()
    where target_type = 'comment' and target_id = p_comment and state = 'open';
  end if;
  return jsonb_build_object('id', p_comment, 'deletedAt', coalesce(v_comment.deleted_at, v_deleted_at));
end;
$$;

create or replace function community.toggle_reaction(
  p_post_id uuid default null,
  p_comment_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_author uuid;
  v_active boolean;
  v_count int;
  v_existing uuid;
begin
  if (p_post_id is not null) = (p_comment_id is not null) then
    raise exception 'Choose one post or comment to mark Helpful.' using errcode = '22023';
  end if;
  perform community.require_guidelines(v_uid);
  perform community.check_rate(v_uid, 'reaction', 60, 600);

  if p_post_id is not null then
    select p.author_id into v_author
    from community.posts p
    join community.groups g on g.id = p.group_id
    where p.id = p_post_id and g.state = 'published'
      and p.deleted_at is null and p.hidden_at is null and p.removed_at is null;
    if v_author is null then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if v_author = v_uid then
      raise exception 'self_reaction' using errcode = 'P0001';
    end if;
    select id into v_existing from community.reactions
    where account_id = v_uid and post_id = p_post_id and kind = 'helpful';
    if v_existing is not null then
      delete from community.reactions where id = v_existing;
      v_active := false;
    else
      insert into community.reactions (post_id, account_id) values (p_post_id, v_uid);
      v_active := true;
    end if;
    select count(*)::int into v_count from community.reactions
    where post_id = p_post_id and kind = 'helpful';
  else
    select c.author_id into v_author
    from community.comments c
    join community.posts p on p.id = c.post_id
    join community.groups g on g.id = p.group_id
    where c.id = p_comment_id and g.state = 'published'
      and p.deleted_at is null and p.hidden_at is null and p.removed_at is null
      and c.deleted_at is null and c.hidden_at is null and c.removed_at is null;
    if v_author is null then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if v_author = v_uid then
      raise exception 'self_reaction' using errcode = 'P0001';
    end if;
    select id into v_existing from community.reactions
    where account_id = v_uid and comment_id = p_comment_id and kind = 'helpful';
    if v_existing is not null then
      delete from community.reactions where id = v_existing;
      v_active := false;
    else
      insert into community.reactions (comment_id, account_id) values (p_comment_id, v_uid);
      v_active := true;
    end if;
    select count(*)::int into v_count from community.reactions
    where comment_id = p_comment_id and kind = 'helpful';
  end if;

  return jsonb_build_object('active', v_active, 'count', v_count);
end;
$$;

create or replace function community.toggle_follow(p_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_member(auth.uid());
  v_following boolean;
  v_count int;
begin
  perform 1 from community.groups g where g.id = p_group_id and g.state = 'published';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform community.check_rate(v_uid, 'follow', 60, 600);
  if exists (select 1 from community.follows where account_id = v_uid and group_id = p_group_id) then
    delete from community.follows where account_id = v_uid and group_id = p_group_id;
    v_following := false;
  else
    insert into community.follows (account_id, group_id) values (v_uid, p_group_id);
    v_following := true;
  end if;
  select count(*)::int into v_count from community.follows where group_id = p_group_id;
  return jsonb_build_object('following', v_following, 'count', v_count);
end;
$$;

create or replace function community.report_item(
  p_target_type text,
  p_target_id uuid,
  p_category text,
  p_detail text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_account();
  v_detail text := nullif(btrim(coalesce(p_detail, '')), '');
  v_report uuid;
  v_author uuid;
  v_was_hidden boolean;
  v_count int;
  v_urgent boolean := false;
  v_hidden boolean := false;
  v_link_path text;
  v_group_slug text;
begin
  if p_target_type not in ('post', 'comment') then
    raise exception 'Target type must be post or comment.' using errcode = '22023';
  end if;
  if p_category is null or p_category not in (
    'spam', 'scam_fraud', 'harassment_bullying', 'hate_speech', 'sexual_content',
    'violence_threats', 'misinformation', 'personal_data', 'copyright', 'other'
  ) then
    raise exception 'Choose a valid report category.' using errcode = '22023';
  end if;
  if v_detail is not null and char_length(v_detail) > 500 then
    raise exception 'Report detail must be 500 characters or fewer.' using errcode = '22023';
  end if;

  if p_target_type = 'post' then
    select p.author_id, p.hidden_at is not null, g.slug
      into v_author, v_was_hidden, v_group_slug
    from community.posts p
    join community.groups g on g.id = p.group_id
    where p.id = p_target_id and g.state = 'published'
      and p.deleted_at is null and p.removed_at is null;
  else
    select c.author_id, c.hidden_at is not null, g.slug
      into v_author, v_was_hidden, v_group_slug
    from community.comments c
    join community.posts p on p.id = c.post_id
    join community.groups g on g.id = p.group_id
    where c.id = p_target_id and g.state = 'published'
      and p.deleted_at is null and p.removed_at is null and p.hidden_at is null
      and c.deleted_at is null and c.removed_at is null;
  end if;
  if v_author is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  perform community.check_rate(v_uid, 'report_day', 20, 86400);
  perform pg_advisory_xact_lock(hashtext('community:report:' || p_target_type || ':' || p_target_id::text));

  select id into v_report from community.reports
  where reporter_id = v_uid and target_type = p_target_type
    and target_id = p_target_id and state = 'open'
  for update;
  if v_report is not null then
    update community.reports set category = p_category, detail = v_detail where id = v_report;
  else
    insert into community.reports (reporter_id, target_type, target_id, category, detail)
    values (v_uid, p_target_type, p_target_id, p_category, v_detail)
    returning id into v_report;
  end if;

  select count(distinct r.reporter_id)::int into v_count
  from community.reports r
  where r.target_type = p_target_type and r.target_id = p_target_id and r.state = 'open';
  v_urgent := v_count >= 3;

  if v_urgent then
    update community.reports set urgent = true
    where target_type = p_target_type and target_id = p_target_id and state = 'open';
    if p_target_type = 'post' then
      update community.posts set hidden_at = coalesce(hidden_at, now())
      where id = p_target_id and hidden_at is null and deleted_at is null and removed_at is null;
      v_hidden := found;
    else
      update community.comments set hidden_at = coalesce(hidden_at, now())
      where id = p_target_id and hidden_at is null and deleted_at is null and removed_at is null;
      v_hidden := found;
    end if;
    if v_hidden and not coalesce(v_was_hidden, false) then
      insert into community.moderation_actions (
        report_id, moderator_id, target_type, target_id, action, reason_category, note,
        previous_state, new_state
      )
      values (
        v_report, null, p_target_type, p_target_id, 'hide',
        'auto_report_threshold',
        'Auto-hidden after reports from three different accounts',
        'visible', 'hidden_pending_review'
      );
      v_link_path := '/contact?topic=community-appeal&target=' || p_target_type || ':' || p_target_id::text;
      perform community.notify(
        v_author, 'community_item_hidden', 'Your item is hidden pending review',
        'Your item was hidden after reports from three different accounts. A moderator will review it. You can appeal through the Contact page.',
        v_link_path
      );
    end if;
  end if;

  return jsonb_build_object(
    'id', v_report, 'urgent', v_urgent,
    'hidden', coalesce(v_hidden, false) or coalesce(v_was_hidden, false)
  );
end;
$$;

-- ---------------------------------------------------------------- group and guideline management
create or replace function community.save_category(
  p_id uuid,
  p_name text,
  p_slug text,
  p_sort_order int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_group_editor();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_id uuid;
  v_before community.categories%rowtype;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 60 then
    raise exception 'Category name must be 2 to 60 characters.' using errcode = '22023';
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$' then
    raise exception 'Category slug must be 3 to 60 lowercase letters, digits and single hyphens.' using errcode = '22023';
  end if;
  if p_sort_order is null or p_sort_order < 0 or p_sort_order > 100000 then
    raise exception 'Sort order must be 0 to 100000.' using errcode = '22023';
  end if;
  if p_id is not null then
    select * into v_before from community.categories where id = p_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  if exists (
    select 1 from community.categories c
    where (c.slug = v_slug or c.name = v_name) and (p_id is null or c.id <> p_id)
  ) then
    raise exception 'conflict: another category uses that name or slug.' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into community.categories (name, slug, sort_order)
    values (v_name, v_slug, p_sort_order) returning id into v_id;
  else
    update community.categories set name = v_name, slug = v_slug, sort_order = p_sort_order
    where id = p_id returning id into v_id;
  end if;
  perform admin.record_audit(
    'community.category_saved', 'community_category', v_id::text,
    case when v_before.id is null then null else jsonb_build_object('name', v_before.name, 'slug', v_before.slug) end,
    jsonb_build_object('name', v_name, 'slug', v_slug, 'sortOrder', p_sort_order)
  );
  return jsonb_build_object('id', v_id, 'name', v_name, 'slug', v_slug, 'sortOrder', p_sort_order);
end;
$$;

create or replace function community.archive_category(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_group_editor();
  v_row community.categories%rowtype;
  v_archived_at timestamptz;
begin
  select * into v_row from community.categories where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_archived_at := coalesce(v_row.archived_at, now());
  update community.categories set archived_at = v_archived_at where id = p_id;
  perform admin.record_audit(
    'community.category_archived', 'community_category', p_id::text,
    jsonb_build_object('archivedAt', v_row.archived_at), jsonb_build_object('archivedAt', v_archived_at)
  );
  return jsonb_build_object('id', p_id, 'archivedAt', v_archived_at);
end;
$$;

create or replace function community.save_group(
  p_id uuid,
  p_slug text,
  p_title text,
  p_category_id uuid,
  p_description text,
  p_purpose text,
  p_rules text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_group_editor();
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_purpose text := btrim(coalesce(p_purpose, ''));
  v_rules text := nullif(btrim(coalesce(p_rules, '')), '');
  v_before community.groups%rowtype;
  v_id uuid;
  v_row community.groups%rowtype;
begin
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$' then
    raise exception 'Group slug must be 3 to 80 lowercase letters, digits and single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_title) < 3 or char_length(v_title) > 80 then
    raise exception 'Group title must be 3 to 80 characters.' using errcode = '22023';
  end if;
  if char_length(v_description) < 1 or char_length(v_description) > 300 then
    raise exception 'Group description must be 1 to 300 characters.' using errcode = '22023';
  end if;
  if char_length(v_purpose) < 10 or char_length(v_purpose) > 5000 then
    raise exception 'Group purpose must be 10 to 5000 characters.' using errcode = '22023';
  end if;
  if v_rules is not null and char_length(v_rules) > 4000 then
    raise exception 'Group rules must be 4000 characters or fewer.' using errcode = '22023';
  end if;
  if v_description ~ '<[A-Za-z!/][^>]*>' or v_purpose ~ '<[A-Za-z!/][^>]*>'
     or (v_rules is not null and v_rules ~ '<[A-Za-z!/][^>]*>') then
    raise exception 'Raw HTML is not allowed.' using errcode = '22023';
  end if;
  perform 1 from community.categories c where c.id = p_category_id;
  if not found then
    raise exception 'Choose an existing purpose category.' using errcode = '22023';
  end if;
  if p_id is not null then
    select * into v_before from community.groups where id = p_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if v_before.state = 'archived' then
      raise exception 'invalid_state: an archived group cannot be edited.' using errcode = '55000';
    end if;
  end if;
  if exists (
    select 1 from community.groups g
    where g.slug = v_slug and (p_id is null or g.id <> p_id)
  ) then
    raise exception 'conflict: another group uses that slug.' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into community.groups (
      slug, title, category_id, description, purpose, rules, state, created_by, updated_by
    ) values (
      v_slug, v_title, p_category_id, v_description, v_purpose, v_rules, 'draft', v_actor, v_actor
    ) returning id into v_id;
  else
    update community.groups
    set slug = v_slug, title = v_title, category_id = p_category_id,
        description = v_description, purpose = v_purpose, rules = v_rules, updated_by = v_actor
    where id = p_id returning id into v_id;
  end if;
  select * into v_row from community.groups where id = v_id;
  perform admin.record_audit(
    'community.group_saved', 'community_group', v_id::text,
    case when v_before.id is null then null else jsonb_build_object(
      'slug', v_before.slug, 'title', v_before.title, 'state', v_before.state,
      'categoryId', v_before.category_id
    ) end,
    jsonb_build_object(
      'slug', v_row.slug, 'title', v_row.title, 'state', v_row.state,
      'categoryId', v_row.category_id, 'created', v_before.id is null
    )
  );
  return jsonb_build_object(
    'id', v_row.id, 'slug', v_row.slug, 'title', v_row.title,
    'categoryId', v_row.category_id, 'description', v_row.description,
    'purpose', v_row.purpose, 'rules', v_row.rules, 'state', v_row.state,
    'publishedAt', v_row.published_at, 'createdAt', v_row.created_at, 'updatedAt', v_row.updated_at
  );
end;
$$;

create or replace function community.publish_group(p_group uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_admin();
  v_row community.groups%rowtype;
  v_published_at timestamptz;
begin
  select * into v_row from community.groups where id = p_group for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.state = 'archived' then
    raise exception 'invalid_state: an archived group cannot be published.' using errcode = '55000';
  end if;
  v_published_at := coalesce(v_row.published_at, now());
  update community.groups
  set state = 'published', published_at = v_published_at, archived_at = null, updated_by = v_actor
  where id = p_group;
  perform admin.record_audit(
    'community.group_published', 'community_group', p_group::text,
    jsonb_build_object('state', v_row.state), jsonb_build_object('state', 'published')
  );
  return jsonb_build_object('id', p_group, 'state', 'published', 'publishedAt', v_published_at);
end;
$$;

create or replace function community.archive_group(p_group uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_admin();
  v_row community.groups%rowtype;
  v_archived_at timestamptz;
begin
  select * into v_row from community.groups where id = p_group for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_archived_at := coalesce(v_row.archived_at, now());
  update community.groups
  set state = 'archived', archived_at = v_archived_at, updated_by = v_actor
  where id = p_group;
  perform admin.record_audit(
    'community.group_archived', 'community_group', p_group::text,
    jsonb_build_object('state', v_row.state), jsonb_build_object('state', 'archived')
  );
  return jsonb_build_object('id', p_group, 'state', 'archived', 'archivedAt', v_archived_at);
end;
$$;

create or replace function community.save_guidelines(p_version text, p_title text, p_body_md text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_admin();
  v_version text := btrim(coalesce(p_version, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body_md, ''));
  v_id uuid;
begin
  if char_length(v_version) < 1 or char_length(v_version) > 40 then
    raise exception 'Guidelines version must be 1 to 40 characters.' using errcode = '22023';
  end if;
  if char_length(v_title) < 3 or char_length(v_title) > 120 then
    raise exception 'Guidelines title must be 3 to 120 characters.' using errcode = '22023';
  end if;
  if char_length(v_body) < 20 or char_length(v_body) > 20000 then
    raise exception 'Guidelines body must be 20 to 20000 characters.' using errcode = '22023';
  end if;
  if exists (select 1 from community.guidelines where version = v_version) then
    raise exception 'conflict: that guidelines version already exists.' using errcode = 'P0001';
  end if;
  update community.guidelines set is_current = false where is_current;
  insert into community.guidelines (version, title, body_md, is_current, published_by)
  values (v_version, v_title, v_body, true, v_actor)
  returning id into v_id;
  perform admin.record_audit(
    'community.guidelines_published', 'community_guidelines', v_id::text,
    null, jsonb_build_object('version', v_version, 'title', v_title)
  );
  return jsonb_build_object('id', v_id, 'version', v_version, 'title', v_title, 'isCurrent', true);
end;
$$;

-- ---------------------------------------------------------------- moderation functions
create or replace function community.moderate_report(
  p_report uuid,
  p_action text,
  p_reason_category text,
  p_note text,
  p_mute_hours int default null,
  p_outcome text default null,
  p_confirmed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_moderator();
  v_report community.reports%rowtype;
  v_author uuid;
  v_prev text;
  v_new text;
  v_reason text := btrim(coalesce(p_reason_category, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_action_id uuid;
  v_ends_at timestamptz;
  v_restriction_id uuid;
  v_report_state text;
  v_appeal_path text;
  v_group_slug text;
begin
  select * into v_report from community.reports where id = p_report for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_report.reporter_id = v_actor then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from community.reports r
    where r.reporter_id = v_actor and r.target_type = v_report.target_type
      and r.target_id = v_report.target_id and r.state = 'open'
  ) then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;

  if v_report.target_type = 'post' then
    select p.author_id,
      case when p.deleted_at is not null then 'deleted'
           when p.removed_at is not null then 'removed'
           when p.hidden_at is not null then 'hidden_pending_review'
           else 'visible' end,
      g.slug
    into v_author, v_prev, v_group_slug
    from community.posts p join community.groups g on g.id = p.group_id
    where p.id = v_report.target_id;
  else
    select c.author_id,
      case when c.deleted_at is not null then 'deleted'
           when c.removed_at is not null then 'removed'
           when c.hidden_at is not null then 'hidden_pending_review'
           else 'visible' end,
      g.slug
    into v_author, v_prev, v_group_slug
    from community.comments c
    join community.posts p on p.id = c.post_id
    join community.groups g on g.id = p.group_id
    where c.id = v_report.target_id;
  end if;
  if v_author is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_author = v_actor then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;
  if p_action is null or p_action not in ('hide', 'remove', 'restore', 'warn', 'mute', 'ban', 'resolve') then
    raise exception 'Unknown moderation action.' using errcode = '22023';
  end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 60 then
    raise exception 'A reason category is required.' using errcode = '22023';
  end if;
  if char_length(v_note) < 1 or char_length(v_note) > 500 then
    raise exception 'A short internal note is required.' using errcode = '22023';
  end if;
  v_new := v_prev;

  if p_action = 'hide' then
    if v_report.target_type = 'post' then
      update community.posts set hidden_at = coalesce(hidden_at, now())
      where id = v_report.target_id and deleted_at is null and removed_at is null;
    else
      update community.comments set hidden_at = coalesce(hidden_at, now())
      where id = v_report.target_id and deleted_at is null and removed_at is null;
    end if;
    if not found then
      raise exception 'invalid_state: the item cannot be hidden.' using errcode = '55000';
    end if;
    v_new := 'hidden_pending_review';
  elsif p_action = 'remove' then
    if v_report.target_type = 'post' then
      update community.posts
      set removed_at = coalesce(removed_at, now()),
          removed_reason = left(v_reason || ': ' || v_note, 500)
      where id = v_report.target_id and deleted_at is null;
    else
      update community.comments
      set removed_at = coalesce(removed_at, now()),
          removed_reason = left(v_reason || ': ' || v_note, 500)
      where id = v_report.target_id and deleted_at is null;
    end if;
    if not found then
      raise exception 'invalid_state: the item cannot be removed.' using errcode = '55000';
    end if;
    v_new := 'removed';
  elsif p_action = 'restore' then
    if v_report.target_type = 'post' then
      update community.posts set hidden_at = null, removed_at = null, removed_reason = null
      where id = v_report.target_id;
    else
      update community.comments set hidden_at = null, removed_at = null, removed_reason = null
      where id = v_report.target_id;
    end if;
    v_new := 'visible';
  elsif p_action = 'warn' then
    v_new := 'warned';
  elsif p_action = 'mute' then
    if p_mute_hours is null or p_mute_hours not in (24, 168, 720) then
      raise exception 'A mute period of 24, 168 or 720 hours is required.' using errcode = '22023';
    end if;
    v_ends_at := now() + make_interval(hours => p_mute_hours);
    v_new := 'muted';
  elsif p_action = 'ban' then
    if not identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]) then
      if not coalesce(p_confirmed, false) or not exists (
        select 1 from community.moderation_actions ma
        where ma.report_id = p_report and ma.moderator_id is distinct from v_actor
          and ma.action in ('hide', 'remove', 'warn', 'mute')
      ) then
        raise exception 'second_review_required' using errcode = 'P0001';
      end if;
    end if;
    v_ends_at := null;
    v_new := 'banned';
  elsif p_action = 'resolve' then
    if p_outcome is null or p_outcome not in ('actioned', 'dismissed') then
      raise exception 'An outcome of actioned or dismissed is required.' using errcode = '22023';
    end if;
    update community.reports
    set state = p_outcome, resolved_by = v_actor, resolved_at = now()
    where id = p_report;
    v_prev := v_report.state;
    v_new := p_outcome;
  end if;

  insert into community.moderation_actions (
    report_id, moderator_id, target_type, target_id, action, reason_category, note,
    previous_state, new_state, ends_at
  ) values (
    p_report, v_actor,
    case when p_action in ('warn', 'mute', 'ban') then 'account'
         when p_action = 'resolve' then 'report'
         else v_report.target_type end,
    case when p_action in ('warn', 'mute', 'ban') then v_author
         when p_action = 'resolve' then p_report
         else v_report.target_id end,
    p_action, v_reason, v_note, v_prev, v_new, v_ends_at
  ) returning id into v_action_id;

  v_appeal_path := '/contact?topic=community-appeal&action=' || v_action_id::text;
  if p_action = 'hide' then
    perform community.notify(
      v_author, 'community_item_hidden', 'Your item is hidden pending review',
      'Reason: ' || v_reason || '. ' || v_note || '. You can appeal through the Contact page.',
      v_appeal_path
    );
  elsif p_action = 'remove' then
    perform community.notify(
      v_author, 'community_item_removed', 'Your item was removed',
      'Reason: ' || v_reason || '. ' || v_note || '. You can appeal through the Contact page.',
      v_appeal_path
    );
  elsif p_action = 'warn' then
    perform community.notify(
      v_author, 'community_warning', 'Community warning',
      'Reason: ' || v_reason || '. ' || v_note,
      '/communities'
    );
  elsif p_action = 'mute' then
    insert into community.restrictions (account_id, kind, reason, moderation_action_id, ends_at, created_by)
    values (v_author, 'mute', left(v_reason || ': ' || v_note, 500), v_action_id, v_ends_at, v_actor)
    returning id into v_restriction_id;
    perform community.notify(
      v_author, 'community_muted', 'You are muted in Community',
      'Reason: ' || v_reason || '. ' || v_note || '. Mute ends ' || to_char(v_ends_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI UTC') || '.',
      v_appeal_path
    );
  elsif p_action = 'ban' then
    insert into community.restrictions (account_id, kind, reason, moderation_action_id, ends_at, created_by)
    values (v_author, 'ban', left(v_reason || ': ' || v_note, 500), v_action_id, null, v_actor)
    returning id into v_restriction_id;
    perform community.notify(
      v_author, 'community_banned', 'You are banned from Community',
      'Reason: ' || v_reason || '. ' || v_note || '. An Administrator can restore Community access.',
      v_appeal_path
    );
  elsif p_action = 'restore' then
    update community.reports
    set state = 'dismissed', resolved_by = v_actor, resolved_at = now()
    where id = p_report and state = 'open';
    perform community.notify(
      v_report.reporter_id, 'community_report_outcome', 'Your report was resolved',
      'Outcome: dismissed. No details of action against the author are shared.',
      '/communities'
    );
  elsif p_action = 'resolve' then
    perform community.notify(
      v_report.reporter_id, 'community_report_outcome', 'Your report was resolved',
      'Outcome: ' || p_outcome || '. No details of action against the author are shared.',
      '/communities'
    );
  end if;

  select state into v_report_state from community.reports where id = p_report;
  perform admin.record_audit(
    'community.moderation_action', 'community_report', p_report::text,
    jsonb_build_object('reportState', v_report.state, 'previousState', v_prev),
    jsonb_build_object(
      'actionId', v_action_id, 'action', p_action, 'targetType', v_report.target_type,
      'targetId', v_report.target_id, 'reasonCategory', v_reason, 'note', v_note,
      'newState', v_new, 'endsAt', v_ends_at
    )
  );
  return jsonb_build_object(
    'actionId', v_action_id, 'action', p_action, 'reportState', v_report_state,
    'restrictionId', v_restriction_id
  );
end;
$$;

create or replace function community.warn_author(
  p_account uuid,
  p_reason_category text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_moderator();
  v_reason text := btrim(coalesce(p_reason_category, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_id uuid;
begin
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_account = v_actor then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 60 then
    raise exception 'A reason category is required.' using errcode = '22023';
  end if;
  if char_length(v_note) < 1 or char_length(v_note) > 500 then
    raise exception 'A short internal note is required.' using errcode = '22023';
  end if;
  insert into community.moderation_actions (
    moderator_id, target_type, target_id, action, reason_category, note, previous_state, new_state
  ) values (
    v_actor, 'account', p_account, 'warn', v_reason, v_note, 'active', 'warned'
  ) returning id into v_id;
  perform community.notify(
    p_account, 'community_warning', 'Community warning',
    'Reason: ' || v_reason || '. ' || v_note, '/communities'
  );
  perform admin.record_audit(
    'community.moderation_action', 'community_account', p_account::text,
    null, jsonb_build_object('actionId', v_id, 'action', 'warn', 'reasonCategory', v_reason, 'note', v_note)
  );
  return jsonb_build_object('actionId', v_id, 'action', 'warn');
end;
$$;

create or replace function community.mute_author(
  p_account uuid,
  p_hours int,
  p_reason_category text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_moderator();
  v_reason text := btrim(coalesce(p_reason_category, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_ends_at timestamptz;
  v_id uuid;
  v_restriction uuid;
begin
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_account = v_actor then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;
  if p_hours is null or p_hours not in (24, 168, 720) then
    raise exception 'A mute period of 24, 168 or 720 hours is required.' using errcode = '22023';
  end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 60 then
    raise exception 'A reason category is required.' using errcode = '22023';
  end if;
  if char_length(v_note) < 1 or char_length(v_note) > 500 then
    raise exception 'A short internal note is required.' using errcode = '22023';
  end if;
  v_ends_at := now() + make_interval(hours => p_hours);
  insert into community.moderation_actions (
    moderator_id, target_type, target_id, action, reason_category, note, previous_state, new_state, ends_at
  ) values (
    v_actor, 'account', p_account, 'mute', v_reason, v_note, 'active', 'muted', v_ends_at
  ) returning id into v_id;
  insert into community.restrictions (account_id, kind, reason, moderation_action_id, ends_at, created_by)
  values (p_account, 'mute', left(v_reason || ': ' || v_note, 500), v_id, v_ends_at, v_actor)
  returning id into v_restriction;
  perform community.notify(
    p_account, 'community_muted', 'You are muted in Community',
    'Reason: ' || v_reason || '. ' || v_note || '. Mute ends ' || to_char(v_ends_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI UTC') || '.',
    '/contact?topic=community-appeal&action=' || v_id::text
  );
  perform admin.record_audit(
    'community.moderation_action', 'community_account', p_account::text,
    null, jsonb_build_object('actionId', v_id, 'action', 'mute', 'hours', p_hours, 'endsAt', v_ends_at)
  );
  return jsonb_build_object('actionId', v_id, 'action', 'mute', 'restrictionId', v_restriction, 'endsAt', v_ends_at);
end;
$$;

create or replace function community.ban_author(
  p_account uuid,
  p_reason_category text,
  p_note text,
  p_confirmed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_moderator();
  v_reason text := btrim(coalesce(p_reason_category, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_id uuid;
  v_restriction uuid;
begin
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_account = v_actor then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;
  if not identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden: only an Administrator or second reviewer can ban an account.' using errcode = '42501';
  end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 60 then
    raise exception 'A reason category is required.' using errcode = '22023';
  end if;
  if char_length(v_note) < 1 or char_length(v_note) > 500 then
    raise exception 'A short internal note is required.' using errcode = '22023';
  end if;
  insert into community.moderation_actions (
    moderator_id, target_type, target_id, action, reason_category, note, previous_state, new_state, ends_at
  ) values (
    v_actor, 'account', p_account, 'ban', v_reason, v_note, 'active', 'banned', null
  ) returning id into v_id;
  insert into community.restrictions (account_id, kind, reason, moderation_action_id, ends_at, created_by)
  values (p_account, 'ban', left(v_reason || ': ' || v_note, 500), v_id, null, v_actor)
  returning id into v_restriction;
  perform community.notify(
    p_account, 'community_banned', 'You are banned from Community',
    'Reason: ' || v_reason || '. ' || v_note || '. An Administrator can restore Community access.',
    '/contact?topic=community-appeal&action=' || v_id::text
  );
  perform admin.record_audit(
    'community.moderation_action', 'community_account', p_account::text,
    null, jsonb_build_object('actionId', v_id, 'action', 'ban', 'confirmed', coalesce(p_confirmed, false))
  );
  return jsonb_build_object('actionId', v_id, 'action', 'ban', 'restrictionId', v_restriction);
end;
$$;

create or replace function community.restore_item(
  p_target_type text,
  p_target_id uuid,
  p_reason_category text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_moderator();
  v_reason text := btrim(coalesce(p_reason_category, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_author uuid;
  v_prev text;
  v_id uuid;
  v_reporter uuid;
begin
  if p_target_type not in ('post', 'comment') then
    raise exception 'Target type must be post or comment.' using errcode = '22023';
  end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 60 then
    raise exception 'A reason category is required.' using errcode = '22023';
  end if;
  if char_length(v_note) < 1 or char_length(v_note) > 500 then
    raise exception 'A short internal note is required.' using errcode = '22023';
  end if;
  if p_target_type = 'post' then
    select author_id,
      case when removed_at is not null then 'removed'
           when hidden_at is not null then 'hidden_pending_review'
           else 'visible' end
    into v_author, v_prev
    from community.posts where id = p_target_id for update;
  else
    select author_id,
      case when removed_at is not null then 'removed'
           when hidden_at is not null then 'hidden_pending_review'
           else 'visible' end
    into v_author, v_prev
    from community.comments where id = p_target_id for update;
  end if;
  if v_author is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_author = v_actor then
    raise exception 'self_moderation' using errcode = 'P0001';
  end if;
  if p_target_type = 'post' then
    update community.posts set hidden_at = null, removed_at = null, removed_reason = null
    where id = p_target_id;
  else
    update community.comments set hidden_at = null, removed_at = null, removed_reason = null
    where id = p_target_id;
  end if;
  insert into community.moderation_actions (
    moderator_id, target_type, target_id, action, reason_category, note, previous_state, new_state
  ) values (
    v_actor, p_target_type, p_target_id, 'restore', v_reason, v_note, v_prev, 'visible'
  ) returning id into v_id;
  for v_reporter in
    select distinct reporter_id from community.reports
    where target_type = p_target_type and target_id = p_target_id and state = 'open'
  loop
    perform community.notify(
      v_reporter, 'community_report_outcome', 'Your report was resolved',
      'Outcome: dismissed. No details of action against the author are shared.',
      '/communities'
    );
  end loop;
  update community.reports
  set state = 'dismissed', resolved_by = v_actor, resolved_at = now()
  where target_type = p_target_type and target_id = p_target_id and state = 'open';
  perform admin.record_audit(
    'community.moderation_action', 'community_item', p_target_id::text,
    jsonb_build_object('previousState', v_prev), jsonb_build_object('actionId', v_id, 'action', 'restore')
  );
  return jsonb_build_object('actionId', v_id, 'state', 'visible');
end;
$$;

create or replace function community.end_restriction(p_restriction uuid, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_admin();
  v_row community.restrictions%rowtype;
  v_ended_at timestamptz;
begin
  select * into v_row from community.restrictions where id = p_restriction for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_ended_at := coalesce(v_row.ended_at, now());
  update community.restrictions set ended_at = v_ended_at, ended_by = v_actor where id = p_restriction;
  perform admin.record_audit(
    'community.restriction_ended', 'community_restriction', p_restriction::text,
    jsonb_build_object('endedAt', v_row.ended_at), jsonb_build_object('endedAt', v_ended_at, 'note', left(coalesce(p_note, ''), 500))
  );
  return jsonb_build_object('id', p_restriction, 'endedAt', v_ended_at);
end;
$$;

-- ---------------------------------------------------------------- appeals
create or replace function community.create_appeal(p_action_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := community.require_account();
  v_action community.moderation_actions%rowtype;
  v_appellant uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_id uuid;
  v_admin uuid;
begin
  select * into v_action from community.moderation_actions where id = p_action_id;
  if not found or v_action.action not in ('remove', 'mute', 'ban') then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_action.target_type in ('post', 'comment') then
    if v_action.target_type = 'post' then
      select author_id into v_appellant from community.posts where id = v_action.target_id;
    else
      select author_id into v_appellant from community.comments where id = v_action.target_id;
    end if;
  else
    v_appellant := v_action.target_id;
  end if;
  if v_appellant is null or v_appellant <> v_uid then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if now() > v_action.created_at + interval '14 days' then
    raise exception 'appeal_window_closed' using errcode = 'P0001';
  end if;
  if char_length(v_reason) < 5 or char_length(v_reason) > 1000 then
    raise exception 'Appeal reason must be 5 to 1000 characters.' using errcode = '22023';
  end if;
  if exists (
    select 1 from community.appeals
    where account_id = v_uid and moderation_action_id = p_action_id
  ) then
    raise exception 'conflict: an appeal for this decision already exists.' using errcode = 'P0001';
  end if;
  insert into community.appeals (account_id, moderation_action_id, reason)
  values (v_uid, p_action_id, v_reason)
  returning id into v_id;
  for v_admin in
    select distinct ra.account_id
    from identity.role_assignments ra
    join identity.accounts a on a.id = ra.account_id
    where ra.role in ('admin', 'super_admin')
      and a.deleted_at is null
      and a.id <> coalesce(v_action.moderator_id, '00000000-0000-0000-0000-000000000000'::uuid)
  loop
    perform community.notify(
      v_admin, 'community_appeal_opened', 'New Community appeal',
      'An appeal is waiting for an Administrator who was not the original decision maker.',
      '/admin/community'
    );
  end loop;
  insert into admin.audit_log (actor_account_id, action, target_type, target_id, after)
  values (v_uid, 'community.appeal_created', 'community_appeal', v_id::text,
          jsonb_build_object('actionId', p_action_id));
  return jsonb_build_object('id', v_id, 'state', 'open');
end;
$$;

create or replace function community.appeal_decision(p_appeal uuid, p_outcome text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_admin();
  v_appeal community.appeals%rowtype;
  v_action community.moderation_actions%rowtype;
  v_note text := btrim(coalesce(p_note, ''));
begin
  select * into v_appeal from community.appeals where id = p_appeal for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_appeal.state <> 'open' then
    raise exception 'invalid_state: the appeal is already decided.' using errcode = '55000';
  end if;
  select * into v_action from community.moderation_actions where id = v_appeal.moderation_action_id;
  if v_action.moderator_id = v_actor then
    raise exception 'different_admin_required' using errcode = 'P0001';
  end if;
  if p_outcome is null or p_outcome not in ('upheld', 'overturned') then
    raise exception 'Outcome must be upheld or overturned.' using errcode = '22023';
  end if;
  if char_length(v_note) < 1 or char_length(v_note) > 500 then
    raise exception 'A short note is required.' using errcode = '22023';
  end if;

  if p_outcome = 'overturned' then
    if v_action.action = 'remove' and v_action.target_type in ('post', 'comment') then
      if v_action.target_type = 'post' then
        update community.posts set hidden_at = null, removed_at = null, removed_reason = null
        where id = v_action.target_id;
      else
        update community.comments set hidden_at = null, removed_at = null, removed_reason = null
        where id = v_action.target_id;
      end if;
    elsif v_action.action in ('mute', 'ban') then
      update community.restrictions
      set ended_at = now(), ended_by = v_actor
      where moderation_action_id = v_action.id and ended_at is null;
    end if;
  end if;

  update community.appeals
  set state = p_outcome, decided_by = v_actor, decided_at = now(), outcome_note = v_note
  where id = p_appeal;
  perform community.notify(
    v_appeal.account_id, 'community_appeal_outcome', 'Your Community appeal was decided',
    'Outcome: ' || p_outcome || '. ' || v_note,
    '/communities'
  );
  perform admin.record_audit(
    'community.appeal_decided', 'community_appeal', p_appeal::text,
    jsonb_build_object('state', 'open'),
    jsonb_build_object('state', p_outcome, 'note', v_note, 'actionId', v_action.id)
  );
  return jsonb_build_object('id', p_appeal, 'state', p_outcome);
end;
$$;

-- ---------------------------------------------------------------- staff overview
create or replace function community.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := community.require_moderator();
  v_reports jsonb;
  v_groups jsonb;
  v_categories jsonb;
  v_restrictions jsonb;
  v_appeals jsonb;
  v_guidelines jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'targetType', r.target_type, 'targetId', r.target_id,
    'category', r.category, 'detail', r.detail, 'state', r.state, 'urgent', r.urgent,
    'reporterId', r.reporter_id,
    'reporterName', (select display_name from identity.profiles where account_id = r.reporter_id),
    'createdAt', r.created_at, 'resolvedAt', r.resolved_at,
    'item', case when r.target_type = 'post' then (
      select jsonb_build_object(
        'title', p.title, 'body', left(p.body, 800), 'authorId', p.author_id,
        'authorName', (select display_name from identity.profiles where account_id = p.author_id),
        'groupId', p.group_id,
        'groupSlug', (select slug from community.groups where id = p.group_id),
        'hiddenAt', p.hidden_at, 'removedAt', p.removed_at, 'deletedAt', p.deleted_at
      ) from community.posts p where p.id = r.target_id
    ) else (
      select jsonb_build_object(
        'body', left(c.body, 800), 'authorId', c.author_id,
        'authorName', (select display_name from identity.profiles where account_id = c.author_id),
        'postId', c.post_id,
        'groupSlug', (select g.slug from community.groups g join community.posts p on p.group_id = g.id where p.id = c.post_id),
        'hiddenAt', c.hidden_at, 'removedAt', c.removed_at, 'deletedAt', c.deleted_at
      ) from community.comments c where c.id = r.target_id
    ) end
  ) order by r.state <> 'open', r.urgent desc, r.created_at desc), '[]'::jsonb)
  into v_reports
  from (
    select * from community.reports
    order by state <> 'open', urgent desc, created_at desc
    limit 200
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'slug', g.slug, 'title', g.title, 'categoryId', g.category_id,
    'categoryName', c.name, 'description', g.description, 'state', g.state,
    'publishedAt', g.published_at, 'archivedAt', g.archived_at,
    'memberCount', (select count(*)::int from community.follows f where f.group_id = g.id),
    'postCount', (select count(*)::int from community.posts p where p.group_id = g.id
                  and p.deleted_at is null and p.hidden_at is null and p.removed_at is null)
  ) order by g.state, g.title), '[]'::jsonb)
  into v_groups
  from community.groups g join community.categories c on c.id = g.category_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'slug', c.slug, 'sortOrder', c.sort_order, 'archivedAt', c.archived_at
  ) order by c.sort_order, c.name), '[]'::jsonb)
  into v_categories from community.categories c;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'accountId', r.account_id,
    'accountName', (select display_name from identity.profiles where account_id = r.account_id),
    'kind', r.kind, 'reason', r.reason, 'startsAt', r.starts_at, 'endsAt', r.ends_at,
    'endedAt', r.ended_at
  ) order by r.starts_at desc), '[]'::jsonb)
  into v_restrictions
  from (select * from community.restrictions order by starts_at desc limit 200) r;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'accountId', a.account_id,
    'accountName', (select display_name from identity.profiles where account_id = a.account_id),
    'moderationActionId', a.moderation_action_id, 'reason', a.reason, 'state', a.state,
    'createdAt', a.created_at
  ) order by a.created_at asc), '[]'::jsonb)
  into v_appeals
  from (select * from community.appeals order by created_at asc limit 200) a;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', gl.id, 'version', gl.version, 'title', gl.title, 'isCurrent', gl.is_current,
    'publishedAt', gl.published_at
  ) order by gl.published_at desc), '[]'::jsonb)
  into v_guidelines from community.guidelines gl;

  return jsonb_build_object(
    'featureEnabled', community.setting_bool('feature_community', false),
    'counts', jsonb_build_object(
      'openReports', (select count(*)::int from community.reports where state = 'open'),
      'urgentReports', (select count(*)::int from community.reports where state = 'open' and urgent),
      'publishedGroups', (select count(*)::int from community.groups where state = 'published'),
      'draftGroups', (select count(*)::int from community.groups where state = 'draft'),
      'activeRestrictions', (select count(*)::int from community.restrictions r
                             where r.ended_at is null and (r.ends_at is null or r.ends_at > now())),
      'openAppeals', (select count(*)::int from community.appeals where state = 'open')
    ),
    'groups', v_groups,
    'categories', v_categories,
    'reports', v_reports,
    'restrictions', v_restrictions,
    'appeals', v_appeals,
    'guidelines', v_guidelines,
    'viewerRole', case when identity.is_staff(array['admin', 'super_admin']::identity.staff_role[])
                       then 'admin' else 'community_moderator' end
  );
end;
$$;

-- ---------------------------------------------------------------- audit writer role list
-- Community moderators record their moderation actions through the shared audit writer.
create or replace function admin.record_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_before jsonb default null,
  p_after jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'finance', 'super_admin', 'content_manager', 'community_moderator']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
  values (v_actor, p_action, p_target_type, p_target_id, p_before, p_after)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- function grants
revoke all on function community.setting_bool(text, boolean) from public;
revoke all on function community.current_guidelines_id() from public;
revoke all on function community.notify(uuid, text, text, text, text) from public;
revoke all on function community.check_rate(uuid, text, int, int) from public;
revoke all on function community.require_account() from public;
revoke all on function community.require_member(uuid) from public;
revoke all on function community.require_moderator() from public;
revoke all on function community.require_admin() from public;
revoke all on function community.require_group_editor() from public;
revoke all on function community.require_guidelines(uuid) from public;
revoke all on function community.validate_body(text, int, int, text) from public;

revoke all on function community.list_groups() from public;
revoke all on function community.get_group(text) from public;
revoke all on function community.list_posts(uuid, int, timestamptz) from public;
revoke all on function community.get_post(uuid) from public;
revoke all on function community.accept_guidelines(text) from public;
revoke all on function community.create_post(uuid, text, text) from public;
revoke all on function community.edit_post(uuid, text, text) from public;
revoke all on function community.delete_post(uuid) from public;
revoke all on function community.create_comment(uuid, text, uuid) from public;
revoke all on function community.delete_comment(uuid) from public;
revoke all on function community.toggle_reaction(uuid, uuid) from public;
revoke all on function community.toggle_follow(uuid) from public;
revoke all on function community.report_item(text, uuid, text, text) from public;
revoke all on function community.save_category(uuid, text, text, int) from public;
revoke all on function community.archive_category(uuid) from public;
revoke all on function community.save_group(uuid, text, text, uuid, text, text, text) from public;
revoke all on function community.publish_group(uuid) from public;
revoke all on function community.archive_group(uuid) from public;
revoke all on function community.save_guidelines(text, text, text) from public;
revoke all on function community.moderate_report(uuid, text, text, text, int, text, boolean) from public;
revoke all on function community.warn_author(uuid, text, text) from public;
revoke all on function community.mute_author(uuid, int, text, text) from public;
revoke all on function community.ban_author(uuid, text, text, boolean) from public;
revoke all on function community.restore_item(text, uuid, text, text) from public;
revoke all on function community.end_restriction(uuid, text) from public;
revoke all on function community.create_appeal(uuid, text) from public;
revoke all on function community.appeal_decision(uuid, text, text) from public;
revoke all on function community.admin_overview() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function community.list_groups() to anon';
    execute 'grant execute on function community.get_group(text) to anon';
    execute 'grant execute on function community.list_posts(uuid, int, timestamptz) to anon';
    execute 'grant execute on function community.get_post(uuid) to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function community.list_groups() to authenticated';
    execute 'grant execute on function community.get_group(text) to authenticated';
    execute 'grant execute on function community.list_posts(uuid, int, timestamptz) to authenticated';
    execute 'grant execute on function community.get_post(uuid) to authenticated';
    execute 'grant execute on function community.accept_guidelines(text) to authenticated';
    execute 'grant execute on function community.create_post(uuid, text, text) to authenticated';
    execute 'grant execute on function community.edit_post(uuid, text, text) to authenticated';
    execute 'grant execute on function community.delete_post(uuid) to authenticated';
    execute 'grant execute on function community.create_comment(uuid, text, uuid) to authenticated';
    execute 'grant execute on function community.delete_comment(uuid) to authenticated';
    execute 'grant execute on function community.toggle_reaction(uuid, uuid) to authenticated';
    execute 'grant execute on function community.toggle_follow(uuid) to authenticated';
    execute 'grant execute on function community.report_item(text, uuid, text, text) to authenticated';
    execute 'grant execute on function community.save_category(uuid, text, text, int) to authenticated';
    execute 'grant execute on function community.archive_category(uuid) to authenticated';
    execute 'grant execute on function community.save_group(uuid, text, text, uuid, text, text, text) to authenticated';
    execute 'grant execute on function community.publish_group(uuid) to authenticated';
    execute 'grant execute on function community.archive_group(uuid) to authenticated';
    execute 'grant execute on function community.save_guidelines(text, text, text) to authenticated';
    execute 'grant execute on function community.moderate_report(uuid, text, text, text, int, text, boolean) to authenticated';
    execute 'grant execute on function community.warn_author(uuid, text, text) to authenticated';
    execute 'grant execute on function community.mute_author(uuid, int, text, text) to authenticated';
    execute 'grant execute on function community.ban_author(uuid, text, text, boolean) to authenticated';
    execute 'grant execute on function community.restore_item(text, uuid, text, text) to authenticated';
    execute 'grant execute on function community.end_restriction(uuid, text) to authenticated';
    execute 'grant execute on function community.create_appeal(uuid, text) to authenticated';
    execute 'grant execute on function community.appeal_decision(uuid, text, text) to authenticated';
    execute 'grant execute on function community.admin_overview() to authenticated';
  end if;
end $$;
