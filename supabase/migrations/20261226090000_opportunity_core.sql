-- P17-4 (SN-FS-OPP-001, SN-LEG-006, SN-DBD-001 §15.2, §16; SN-API-001 §3.13).
--
-- Opportunities schema and RLS: staff-curated, staff-verified listing board with categories,
-- listings (draft → verified → published → expired / unpublished → archived), verification
-- records, reports with three-reporter auto-hide, aggregate daily click counters and a
-- scheduled expiry job. Every table enables and forces RLS, closes direct writes and is reached
-- through guarded security-definer functions. Only an Administrator creates, verifies,
-- publishes, edits, unpublishes, restores or archives a listing; `community_moderator` handles
-- reports (hide, restore, dismiss, request removal). `feature_opportunities` is seeded false.

-- ---------------------------------------------------------------- settings and schema
insert into admin.settings (key, value)
values ('feature_opportunities', 'false'::jsonb)
on conflict (key) do nothing;

create schema if not exists opportunity;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema opportunity to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema opportunity to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema opportunity to service_role';
  end if;
end $$;

-- ---------------------------------------------------------------- tables
create table opportunity.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_categories_name_check check (char_length(btrim(name)) between 2 and 60),
  constraint opportunity_categories_slug_check check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  constraint opportunity_categories_sort_check check (sort_order between 0 and 100000)
);

create trigger trg_opportunity_categories_updated
  before update on opportunity.categories
  for each row execute function identity.touch_updated_at();

insert into opportunity.categories (name, slug, sort_order, archived_at) values
  ('Jobs', 'jobs', 10, null),
  ('Internships', 'internships', 20, null),
  ('Scholarships', 'scholarships', 30, null),
  ('Grants', 'grants', 40, null),
  ('Fellowships', 'fellowships', 50, null),
  ('Competitions', 'competitions', 60, null),
  ('Volunteering', 'volunteering', 70, null),
  ('Training', 'training', 80, null)
on conflict (slug) do nothing;

create table opportunity.listings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  organisation text not null,
  category_id uuid not null references opportunity.categories (id),
  type text not null,
  description text not null,
  location text,
  remote boolean not null default false,
  eligibility text,
  reward_text text,
  expires_at timestamptz not null,
  apply_url text,
  state text not null default 'draft',
  content_version int not null default 1,
  created_by uuid references identity.accounts (id) on delete set null,
  updated_by uuid references identity.accounts (id) on delete set null,
  published_at timestamptz,
  archived_at timestamptz,
  unpublished_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_listings_slug_check check (slug ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$'),
  constraint opportunity_listings_title_check check (char_length(btrim(title)) between 5 and 120),
  constraint opportunity_listings_org_check check (char_length(btrim(organisation)) between 2 and 120),
  constraint opportunity_listings_type_check check (type in (
    'full_time', 'part_time', 'internship', 'remote', 'contract', 'scholarship',
    'grant', 'fellowship', 'volunteer', 'competition', 'training'
  )),
  constraint opportunity_listings_description_check check (char_length(btrim(description)) between 50 and 8000),
  constraint opportunity_listings_location_check check (
    (remote and (location is null or char_length(btrim(location)) <= 120))
    or (not remote and location is not null and char_length(btrim(location)) between 2 and 120)
  ),
  constraint opportunity_listings_eligibility_check check (eligibility is null or char_length(eligibility) <= 1000),
  constraint opportunity_listings_reward_check check (reward_text is null or char_length(reward_text) <= 500),
  constraint opportunity_listings_apply_url_check check (
    apply_url is null or (apply_url ~ '^https://' and char_length(apply_url) <= 2000)
  ),
  constraint opportunity_listings_state_check check (state in (
    'draft', 'verified', 'published', 'expired', 'unpublished',
    'unpublished_pending_review', 'archived'
  )),
  constraint opportunity_listings_version_check check (content_version >= 1),
  constraint opportunity_listings_remove_check check (
    unpublished_reason is null or char_length(btrim(unpublished_reason)) between 3 and 500
  )
);

create index idx_opportunity_listings_state on opportunity.listings (state, published_at desc);
create index idx_opportunity_listings_public on opportunity.listings (published_at desc, id desc)
  where state = 'published';
create index idx_opportunity_listings_expiry on opportunity.listings (expires_at) where state = 'published';
create index idx_opportunity_listings_org on opportunity.listings (lower(organisation));

create trigger trg_opportunity_listings_updated
  before update on opportunity.listings
  for each row execute function identity.touch_updated_at();

create table opportunity.verifications (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references opportunity.listings (id) on delete cascade,
  content_version int not null,
  verified_by uuid references identity.accounts (id) on delete set null,
  method text not null,
  evidence_note text not null,
  verified_at timestamptz not null default now(),
  constraint opportunity_verifications_method_check check (method in (
    'organisation_website', 'official_announcement', 'direct_contact', 'other'
  )),
  constraint opportunity_verifications_note_check check (char_length(btrim(evidence_note)) between 10 and 1000),
  constraint opportunity_verifications_version_check check (content_version >= 1)
);

create index idx_opportunity_verifications_listing
  on opportunity.verifications (listing_id, content_version, verified_at desc);

create table opportunity.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references identity.accounts (id) on delete cascade,
  listing_id uuid not null references opportunity.listings (id) on delete cascade,
  category text not null,
  detail text,
  state text not null default 'open',
  resolved_by uuid references identity.accounts (id) on delete set null,
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_reports_category_check check (category in (
    'scam_fee_request', 'fake_misleading', 'expired', 'discrimination_harassment', 'spam', 'other'
  )),
  constraint opportunity_reports_detail_check check (detail is null or char_length(detail) <= 500),
  constraint opportunity_reports_state_check check (state in ('open', 'actioned', 'dismissed')),
  constraint opportunity_reports_note_check check (resolution_note is null or char_length(resolution_note) <= 500)
);

create unique index opportunity_reports_open_unique
  on opportunity.reports (reporter_id, listing_id) where state = 'open';
create index idx_opportunity_reports_listing on opportunity.reports (listing_id, state);
create index idx_opportunity_reports_queue on opportunity.reports (state, created_at asc);

create trigger trg_opportunity_reports_updated
  before update on opportunity.reports
  for each row execute function identity.touch_updated_at();

create table opportunity.clicks (
  listing_id uuid not null references opportunity.listings (id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (listing_id, day),
  constraint opportunity_clicks_count_check check (count >= 0)
);

-- ---------------------------------------------------------------- RLS and table grants
alter table opportunity.categories enable row level security;
alter table opportunity.categories force row level security;
alter table opportunity.listings enable row level security;
alter table opportunity.listings force row level security;
alter table opportunity.verifications enable row level security;
alter table opportunity.verifications force row level security;
alter table opportunity.reports enable row level security;
alter table opportunity.reports force row level security;
alter table opportunity.clicks enable row level security;
alter table opportunity.clicks force row level security;

revoke all on opportunity.categories, opportunity.listings, opportunity.verifications,
  opportunity.reports, opportunity.clicks
  from public, anon, authenticated;

grant select on opportunity.categories, opportunity.listings to anon, authenticated;

create policy opportunity_categories_public_read on opportunity.categories
  for select to anon, authenticated using (archived_at is null);
create policy opportunity_listings_public_read on opportunity.listings
  for select to anon, authenticated using (state = 'published' and expires_at > now());

-- ---------------------------------------------------------------- internal helpers
create or replace function opportunity.setting_bool(p_key text, p_default boolean)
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

create or replace function opportunity.notify(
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

create or replace function opportunity.check_rate(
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
  values ('opportunity:' || p_action || ':' || p_account::text, v_window, 1)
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

create or replace function opportunity.require_reporter()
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
  if not opportunity.setting_bool('feature_opportunities', false) then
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

create or replace function opportunity.require_moderator()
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
  if not opportunity.setting_bool('feature_opportunities', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if not identity.is_staff(array['community_moderator', 'admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function opportunity.require_admin()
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
  if not opportunity.setting_bool('feature_opportunities', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if not identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- Apply links: https only, no URL shorteners, no credentials in the URL (SN-FS-OPP-001 §3, §6).
create or replace function opportunity.valid_apply_url(p_url text)
returns boolean
language sql
immutable
as $$
  select p_url is not null
    and char_length(p_url) between 12 and 2000
    and p_url ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}([:/?#][^[:space:]]*)?$'
    and p_url !~* '^https://[^/]*@'
    and lower(substring(p_url from '^https://([^/:?#]+)')) not in (
      'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly',
      'cutt.ly', 'shorturl.at', 'rb.gy', 'tiny.cc', 'lnkd.in', 's.id', 'adf.ly', 'bit.do',
      'mcaf.ee', 'su.pr', 'twurl.nl', 'www.bit.ly', 'www.tinyurl.com'
    );
$$;

create or replace function opportunity.slugify(p_text text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(lower(btrim(coalesce(p_text, ''))), '[^a-z0-9]+', '-', 'g'));
$$;

-- ---------------------------------------------------------------- public reads
create or replace function opportunity.list_public(
  p_category text default null,
  p_type text default null,
  p_remote boolean default null,
  p_closing_soon boolean default false,
  p_cursor timestamptz default null,
  p_limit int default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit int := coalesce(p_limit, 20);
  v_category text := nullif(lower(btrim(coalesce(p_category, ''))), '');
  v_type text := nullif(lower(btrim(coalesce(p_type, ''))), '');
  v_rows jsonb;
  v_categories jsonb;
begin
  if not opportunity.setting_bool('feature_opportunities', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if v_limit < 1 or v_limit > 50 then
    raise exception 'limit must be between 1 and 50.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'slug', c.slug, 'sortOrder', c.sort_order
  ) order by c.sort_order, c.name), '[]'::jsonb)
  into v_categories
  from opportunity.categories c
  where c.archived_at is null;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'slug', l.slug,
    'title', l.title,
    'organisation', l.organisation,
    'categorySlug', l.category_slug,
    'categoryName', l.category_name,
    'type', l.type,
    'description', l.description,
    'location', l.location,
    'remote', l.remote,
    'rewardText', l.reward_text,
    'expiresAt', l.expires_at,
    'publishedAt', l.published_at,
    'closingSoon', l.expires_at <= now() + interval '14 days',
    'verifiedAt', (
      select max(v.verified_at) from opportunity.verifications v
      where v.listing_id = l.id and v.content_version = l.content_version
    )
  ) order by l.published_at desc, l.id desc), '[]'::jsonb)
  into v_rows
  from (
    select l.*, c.slug as category_slug, c.name as category_name
    from opportunity.listings l
    join opportunity.categories c on c.id = l.category_id
    where l.state = 'published'
      and l.expires_at > now()
      and (v_category is null or c.slug = v_category)
      and (v_type is null or l.type = v_type)
      and (p_remote is null or l.remote = p_remote)
      and (not coalesce(p_closing_soon, false) or l.expires_at <= now() + interval '14 days')
      and (p_cursor is null or l.published_at < p_cursor)
    order by l.published_at desc, l.id desc
    limit v_limit
  ) l;

  return jsonb_build_object(
    'categories', v_categories,
    'listings', v_rows,
    'counts', jsonb_build_object(
      'published', (select count(*)::int from opportunity.listings l where l.state = 'published' and l.expires_at > now()),
      'closingSoon', (select count(*)::int from opportunity.listings l where l.state = 'published' and l.expires_at > now() and l.expires_at <= now() + interval '14 days'),
      'remote', (select count(*)::int from opportunity.listings l where l.state = 'published' and l.expires_at > now() and l.remote)
    )
  );
end;
$$;

create or replace function opportunity.get_public(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_row opportunity.listings%rowtype;
  v_state text;
  v_verified_at timestamptz;
  v_category_name text;
  v_category_slug text;
begin
  if not opportunity.setting_bool('feature_opportunities', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  select * into v_row from opportunity.listings l where l.slug = v_slug;
  if not found or v_row.state not in ('published', 'expired') then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.state = 'published' and v_row.expires_at <= now() then
    v_state := 'expired';
  else
    v_state := v_row.state;
  end if;
  select c.name, c.slug into v_category_name, v_category_slug
  from opportunity.categories c where c.id = v_row.category_id;
  select max(v.verified_at) into v_verified_at
  from opportunity.verifications v
  where v.listing_id = v_row.id and v.content_version = v_row.content_version;
  return jsonb_build_object(
    'id', v_row.id,
    'slug', v_row.slug,
    'title', v_row.title,
    'organisation', v_row.organisation,
    'categorySlug', v_category_slug,
    'categoryName', v_category_name,
    'type', v_row.type,
    'description', v_row.description,
    'location', v_row.location,
    'remote', v_row.remote,
    'eligibility', v_row.eligibility,
    'rewardText', v_row.reward_text,
    'expiresAt', v_row.expires_at,
    'publishedAt', v_row.published_at,
    'verifiedAt', v_verified_at,
    'state', v_state,
    'applyUrl', case when v_state = 'published' then v_row.apply_url else null end,
    'closingSoon', v_state = 'published' and v_row.expires_at <= now() + interval '14 days'
  );
end;
$$;

-- ---------------------------------------------------------------- learner report and click counter
create or replace function opportunity.report_listing(
  p_listing uuid,
  p_category text,
  p_detail text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := opportunity.require_reporter();
  v_category text := lower(btrim(coalesce(p_category, '')));
  v_detail text := nullif(btrim(coalesce(p_detail, '')), '');
  v_listing opportunity.listings%rowtype;
  v_id uuid;
  v_reporters int;
  v_hidden boolean := false;
begin
  if p_listing is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_listing from opportunity.listings where id = p_listing for update;
  if not found or v_listing.state not in ('published', 'expired') then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_category not in (
    'scam_fee_request', 'fake_misleading', 'expired', 'discrimination_harassment', 'spam', 'other'
  ) then
    raise exception 'Choose a valid report category.' using errcode = '22023';
  end if;
  if v_detail is not null and char_length(v_detail) > 500 then
    raise exception 'Report detail must be 500 characters or fewer.' using errcode = '22023';
  end if;

  perform opportunity.check_rate(v_uid, 'report', 20, 86400);

  select r.id into v_id
  from opportunity.reports r
  where r.reporter_id = v_uid and r.listing_id = p_listing and r.state = 'open'
  for update;
  if found then
    update opportunity.reports
    set category = v_category, detail = v_detail
    where id = v_id;
  else
    insert into opportunity.reports (reporter_id, listing_id, category, detail)
    values (v_uid, p_listing, v_category, v_detail)
    returning id into v_id;
    insert into admin.audit_log (actor_account_id, action, target_type, target_id, after)
    values (v_uid, 'opportunity.report_created', 'opportunity_listing', p_listing::text,
            jsonb_build_object('reportId', v_id, 'category', v_category));
  end if;

  select count(distinct r.reporter_id) into v_reporters
  from opportunity.reports r
  where r.listing_id = p_listing and r.state = 'open';

  if v_reporters >= 3 and v_listing.state = 'published' then
    update opportunity.listings
    set state = 'unpublished_pending_review'
    where id = p_listing;
    v_hidden := true;
    insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
    values (null, 'opportunity.listing_auto_hidden', 'opportunity_listing', p_listing::text,
            jsonb_build_object('state', 'published', 'actor', 'system'),
            jsonb_build_object('state', 'unpublished_pending_review', 'reporters', v_reporters));
  end if;

  return jsonb_build_object('id', v_id, 'hidden', v_hidden);
end;
$$;

-- Aggregate daily click counter only: no account, email or IP is stored (SN-FS-OPP-001 §5.5).
create or replace function opportunity.record_click(p_listing uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ok boolean;
begin
  if not opportunity.setting_bool('feature_opportunities', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if p_listing is null then
    return jsonb_build_object('counted', false);
  end if;
  perform 1 from opportunity.listings l
  where l.id = p_listing and l.state = 'published' and l.expires_at > now();
  if not found then
    return jsonb_build_object('counted', false);
  end if;
  insert into opportunity.clicks as c (listing_id, day, count)
  values (p_listing, (now() at time zone 'UTC')::date, 1)
  on conflict (listing_id, day) do update set count = c.count + 1;
  v_ok := true;
  return jsonb_build_object('counted', v_ok);
end;
$$;

-- ---------------------------------------------------------------- Administrator writes
create or replace function opportunity.save_category(
  p_id uuid,
  p_name text,
  p_slug text,
  p_sort_order int
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_id uuid;
  v_before opportunity.categories%rowtype;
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
    select * into v_before from opportunity.categories where id = p_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  if exists (
    select 1 from opportunity.categories c
    where (c.slug = v_slug or c.name = v_name) and (p_id is null or c.id <> p_id)
  ) then
    raise exception 'conflict: another category uses that name or slug.' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into opportunity.categories (name, slug, sort_order)
    values (v_name, v_slug, p_sort_order) returning id into v_id;
  else
    update opportunity.categories set name = v_name, slug = v_slug, sort_order = p_sort_order
    where id = p_id returning id into v_id;
  end if;
  perform admin.record_audit(
    'opportunity.category_saved', 'opportunity_category', v_id::text,
    case when v_before.id is null then null else jsonb_build_object('name', v_before.name, 'slug', v_before.slug) end,
    jsonb_build_object('name', v_name, 'slug', v_slug, 'sortOrder', p_sort_order)
  );
  return jsonb_build_object('id', v_id, 'name', v_name, 'slug', v_slug, 'sortOrder', p_sort_order);
end;
$$;

create or replace function opportunity.archive_category(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_row opportunity.categories%rowtype;
  v_archived_at timestamptz;
begin
  select * into v_row from opportunity.categories where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.archived_at is null and exists (
    select 1 from opportunity.listings l
    where l.category_id = p_id and l.state in ('published', 'verified')
  ) then
    raise exception 'invalid_state: this category still has published or verified listings.' using errcode = '55000';
  end if;
  v_archived_at := coalesce(v_row.archived_at, now());
  update opportunity.categories set archived_at = v_archived_at where id = p_id;
  perform admin.record_audit(
    'opportunity.category_archived', 'opportunity_category', p_id::text,
    jsonb_build_object('archivedAt', v_row.archived_at), jsonb_build_object('archivedAt', v_archived_at)
  );
  return jsonb_build_object('id', p_id, 'archivedAt', v_archived_at);
end;
$$;

create or replace function opportunity.save_listing(
  p_id uuid,
  p_slug text,
  p_title text,
  p_organisation text,
  p_category_slug text,
  p_type text,
  p_description text,
  p_location text,
  p_remote boolean,
  p_eligibility text,
  p_reward_text text,
  p_expires_at timestamptz,
  p_apply_url text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_title text := btrim(coalesce(p_title, ''));
  v_org text := btrim(coalesce(p_organisation, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_type text := lower(btrim(coalesce(p_type, '')));
  v_location text := nullif(btrim(coalesce(p_location, '')), '');
  v_remote boolean := coalesce(p_remote, false);
  v_eligibility text := nullif(btrim(coalesce(p_eligibility, '')), '');
  v_reward text := nullif(btrim(coalesce(p_reward_text, '')), '');
  v_apply text := nullif(btrim(coalesce(p_apply_url, '')), '');
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_category opportunity.categories%rowtype;
  v_before opportunity.listings%rowtype;
  v_row opportunity.listings%rowtype;
  v_id uuid;
  v_version int;
  v_state text;
  v_material boolean := false;
begin
  if char_length(v_title) < 5 or char_length(v_title) > 120 then
    raise exception 'Title must be 5 to 120 characters.' using errcode = '22023';
  end if;
  if char_length(v_org) < 2 or char_length(v_org) > 120 then
    raise exception 'Organisation must be 2 to 120 characters.' using errcode = '22023';
  end if;
  if v_type not in (
    'full_time', 'part_time', 'internship', 'remote', 'contract', 'scholarship',
    'grant', 'fellowship', 'volunteer', 'competition', 'training'
  ) then
    raise exception 'Choose a valid opportunity type.' using errcode = '22023';
  end if;
  if char_length(v_description) < 50 or char_length(v_description) > 8000 then
    raise exception 'Description must be 50 to 8000 characters.' using errcode = '22023';
  end if;
  if v_remote and v_location is not null and char_length(v_location) > 120 then
    raise exception 'Location must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if not v_remote and (v_location is null or char_length(v_location) < 2 or char_length(v_location) > 120) then
    raise exception 'Location is required, 2 to 120 characters, unless the listing is remote.' using errcode = '22023';
  end if;
  if v_eligibility is not null and char_length(v_eligibility) > 1000 then
    raise exception 'Eligibility must be 1000 characters or fewer.' using errcode = '22023';
  end if;
  if v_reward is not null and char_length(v_reward) > 500 then
    raise exception 'Reward text must be 500 characters or fewer.' using errcode = '22023';
  end if;
  if p_expires_at is null then
    raise exception 'An expiry date is required.' using errcode = '22023';
  end if;
  if p_expires_at <= now() then
    raise exception 'The expiry date must be in the future.' using errcode = '22023';
  end if;
  if p_expires_at > now() + interval '180 days' then
    raise exception 'The expiry date must be at most 180 days ahead.' using errcode = '22023';
  end if;
  if v_apply is not null and not opportunity.valid_apply_url(v_apply) then
    raise exception 'The apply link must be a full https:// address on the organisation site. URL shorteners are not accepted.' using errcode = '22023';
  end if;

  select * into v_category from opportunity.categories c where c.slug = lower(btrim(coalesce(p_category_slug, '')));
  if not found or v_category.archived_at is not null then
    raise exception 'Choose an active category.' using errcode = '22023';
  end if;

  if v_slug = '' then
    v_slug := opportunity.slugify(v_title);
    if char_length(v_slug) < 3 then v_slug := 'listing'; end if;
    v_slug := left(v_slug, 72);
    v_slug := trim(both '-' from v_slug);
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$' then
    raise exception 'Slug must be 3 to 80 lowercase letters, digits and single hyphens.' using errcode = '22023';
  end if;

  if p_id is not null then
    select * into v_before from opportunity.listings where id = p_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    if v_before.state = 'archived' then
      raise exception 'invalid_state: an archived listing cannot be edited.' using errcode = '55000';
    end if;
  end if;

  if exists (
    select 1 from opportunity.listings l
    where l.slug = v_slug and (p_id is null or l.id <> p_id)
  ) then
    raise exception 'conflict: another listing uses that slug.' using errcode = 'P0001';
  end if;

  if p_id is null then
    v_version := 1;
    v_state := 'draft';
    insert into opportunity.listings (
      slug, title, organisation, category_id, type, description, location, remote,
      eligibility, reward_text, expires_at, apply_url, state, content_version, created_by, updated_by
    ) values (
      v_slug, v_title, v_org, v_category.id, v_type, v_description, v_location, v_remote,
      v_eligibility, v_reward, p_expires_at, v_apply, v_state, v_version, v_actor, v_actor
    ) returning * into v_row;
  else
    v_material := v_before.title is distinct from v_title
      or v_before.organisation is distinct from v_org
      or v_before.apply_url is distinct from v_apply
      or v_before.expires_at is distinct from p_expires_at
      or v_before.description is distinct from v_description;
    v_version := v_before.content_version + case when v_material then 1 else 0 end;
    v_state := v_before.state;
    if v_material and v_before.state in ('published', 'expired') then
      v_state := 'verified';
    end if;
    update opportunity.listings set
      slug = v_slug,
      title = v_title,
      organisation = v_org,
      category_id = v_category.id,
      type = v_type,
      description = v_description,
      location = v_location,
      remote = v_remote,
      eligibility = v_eligibility,
      reward_text = v_reward,
      expires_at = p_expires_at,
      apply_url = v_apply,
      state = v_state,
      content_version = v_version,
      published_at = case when v_state <> 'published' then null else published_at end,
      updated_by = v_actor
    where id = p_id
    returning * into v_row;
  end if;

  perform admin.record_audit(
    'opportunity.listing_saved', 'opportunity_listing', v_row.id::text,
    case when v_before.id is null then null
         else jsonb_build_object('state', v_before.state, 'contentVersion', v_before.content_version) end,
    jsonb_build_object('state', v_row.state, 'contentVersion', v_row.content_version,
                       'materialChange', v_material, 'expiresAt', v_row.expires_at)
  );
  return jsonb_build_object('id', v_row.id, 'slug', v_row.slug, 'state', v_row.state,
                            'contentVersion', v_row.content_version);
end;
$$;

create or replace function opportunity.save_verification(
  p_listing uuid,
  p_method text,
  p_evidence text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_method text := lower(btrim(coalesce(p_method, '')));
  v_evidence text := btrim(coalesce(p_evidence, ''));
  v_listing opportunity.listings%rowtype;
  v_id uuid;
  v_state text;
begin
  select * into v_listing from opportunity.listings where id = p_listing for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_listing.state = 'archived' then
    raise exception 'invalid_state: an archived listing cannot be verified.' using errcode = '55000';
  end if;
  if v_method not in ('organisation_website', 'official_announcement', 'direct_contact', 'other') then
    raise exception 'Choose a valid verification method.' using errcode = '22023';
  end if;
  if char_length(v_evidence) < 10 or char_length(v_evidence) > 1000 then
    raise exception 'The evidence note must be 10 to 1000 characters.' using errcode = '22023';
  end if;

  insert into opportunity.verifications (listing_id, content_version, verified_by, method, evidence_note)
  values (p_listing, v_listing.content_version, v_actor, v_method, v_evidence)
  returning id into v_id;

  v_state := case when v_listing.state = 'draft' then 'verified' else v_listing.state end;
  if v_state <> v_listing.state then
    update opportunity.listings set state = v_state, updated_by = v_actor where id = p_listing;
  end if;

  perform admin.record_audit(
    'opportunity.listing_verified', 'opportunity_listing', p_listing::text,
    jsonb_build_object('state', v_listing.state),
    jsonb_build_object('state', v_state, 'validationId', v_id, 'method', v_method,
                       'contentVersion', v_listing.content_version)
  );
  return jsonb_build_object('id', v_id, 'state', v_state, 'contentVersion', v_listing.content_version);
end;
$$;

create or replace function opportunity.publish_listing(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_row opportunity.listings%rowtype;
begin
  select * into v_row from opportunity.listings where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.state not in ('verified', 'unpublished', 'unpublished_pending_review') then
    raise exception 'invalid_state: only a verified, unpublished or auto-hidden listing can be published.' using errcode = '55000';
  end if;
  if v_row.apply_url is null or not opportunity.valid_apply_url(v_row.apply_url) then
    raise exception 'invalid_state: a valid https apply link is required before publishing.' using errcode = '55000';
  end if;
  if v_row.expires_at <= now() then
    raise exception 'invalid_state: the expiry date must be in the future before publishing.' using errcode = '55000';
  end if;
  if v_row.expires_at > now() + interval '180 days' then
    raise exception 'invalid_state: the expiry date must be at most 180 days ahead.' using errcode = '55000';
  end if;
  if not exists (
    select 1 from opportunity.verifications v
    where v.listing_id = p_id and v.content_version = v_row.content_version
  ) then
    raise exception 'verification_required' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from opportunity.listings l
    where lower(l.organisation) = lower(v_row.organisation)
      and l.id <> p_id
      and l.state = 'unpublished_pending_review'
  ) then
    raise exception 'organisation_under_review' using errcode = 'P0001';
  end if;

  update opportunity.listings
  set state = 'published', published_at = now(), unpublished_reason = null, archived_at = null, updated_by = v_actor
  where id = p_id
  returning * into v_row;

  perform admin.record_audit(
    'opportunity.listing_published', 'opportunity_listing', p_id::text,
    jsonb_build_object('state', 'verified'),
    jsonb_build_object('state', 'published', 'contentVersion', v_row.content_version)
  );
  return jsonb_build_object('id', p_id, 'state', 'published', 'publishedAt', v_row.published_at);
end;
$$;

create or replace function opportunity.unpublish_listing(p_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_row opportunity.listings%rowtype;
begin
  select * into v_row from opportunity.listings where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.state not in ('published', 'unpublished_pending_review') then
    raise exception 'invalid_state: only a published or auto-hidden listing can be unpublished.' using errcode = '55000';
  end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'A reason of 3 to 500 characters is required.' using errcode = '22023';
  end if;
  update opportunity.listings
  set state = 'unpublished', unpublished_reason = v_reason, published_at = null, updated_by = v_actor
  where id = p_id;
  perform admin.record_audit(
    'opportunity.listing_unpublished', 'opportunity_listing', p_id::text,
    jsonb_build_object('state', v_row.state),
    jsonb_build_object('state', 'unpublished', 'reason', v_reason)
  );
  return jsonb_build_object('id', p_id, 'state', 'unpublished');
end;
$$;

create or replace function opportunity.archive_listing(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_admin();
  v_row opportunity.listings%rowtype;
  v_archived_at timestamptz;
begin
  select * into v_row from opportunity.listings where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.state = 'archived' then
    raise exception 'invalid_state: the listing is already archived.' using errcode = '55000';
  end if;
  v_archived_at := now();
  update opportunity.listings
  set state = 'archived', archived_at = v_archived_at, published_at = null, updated_by = v_actor
  where id = p_id;
  perform admin.record_audit(
    'opportunity.listing_archived', 'opportunity_listing', p_id::text,
    jsonb_build_object('state', v_row.state),
    jsonb_build_object('state', 'archived')
  );
  return jsonb_build_object('id', p_id, 'state', 'archived', 'archivedAt', v_archived_at);
end;
$$;

-- Report handling (SN-FS-OPP-001 §2, §4.6, §6.3): community_moderator and Administrators hide,
-- restore or dismiss; final removal and edits need an Administrator. Reporters get an outcome
-- notice only, never the reporter list or the reviewer's notes.
create or replace function opportunity.moderate_report(
  p_report uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_moderator();
  v_is_admin boolean := identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]);
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_report opportunity.reports%rowtype;
  v_listing opportunity.listings%rowtype;
  v_reporter uuid;
  v_new_state text;
  v_report_state text;
begin
  select * into v_report from opportunity.reports where id = p_report for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_listing from opportunity.listings where id = v_report.listing_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_action not in ('hide', 'restore', 'dismiss', 'remove') then
    raise exception 'Choose a valid report action.' using errcode = '22023';
  end if;
  if v_action = 'remove' and not v_is_admin then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_action in ('remove', 'hide') and (v_note is null or char_length(v_note) < 3 or char_length(v_note) > 500) then
    raise exception 'A reason of 3 to 500 characters is required.' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'The note must be 500 characters or fewer.' using errcode = '22023';
  end if;

  v_new_state := v_listing.state;
  v_report_state := v_report.state;
  if v_action = 'hide' then
    v_new_state := 'unpublished_pending_review';
    v_report_state := 'actioned';
  elsif v_action = 'restore' then
    if v_listing.state = 'unpublished_pending_review' then
      if v_listing.expires_at <= now() then
        v_new_state := 'expired';
      elsif exists (
        select 1 from opportunity.verifications v
        where v.listing_id = v_listing.id and v.content_version = v_listing.content_version
      ) then
        v_new_state := 'published';
      else
        v_new_state := 'verified';
      end if;
    end if;
    v_report_state := 'actioned';
  elsif v_action = 'dismiss' then
    v_report_state := 'dismissed';
  elsif v_action = 'remove' then
    v_new_state := 'unpublished';
    v_report_state := 'actioned';
  end if;

  if v_new_state <> v_listing.state then
    update opportunity.listings
    set state = v_new_state,
        published_at = case when v_new_state = 'published' then coalesce(published_at, now()) else null end,
        unpublished_reason = case when v_action = 'remove' then v_note else unpublished_reason end
    where id = v_listing.id;
  end if;

  if v_report_state <> 'open' or v_new_state <> v_listing.state then
    update opportunity.reports
    set state = v_report_state, resolved_by = v_actor, resolved_at = now(), resolution_note = v_note
    where id = p_report;
    perform admin.record_audit(
      'opportunity.report_moderated', 'opportunity_report', p_report::text,
      jsonb_build_object('reportState', v_report.state, 'listingState', v_listing.state),
      jsonb_build_object('action', v_action, 'reportState', v_report_state, 'listingState', v_new_state, 'note', v_note)
    );
    perform opportunity.notify(
      v_report.reporter_id, 'opportunity_report_outcome', 'Your opportunity report was reviewed',
      'Staff reviewed the listing you reported. Thank you for helping keep learners safe.',
      '/opportunities'
    );
  end if;

  return jsonb_build_object('id', p_report, 'state', v_report_state, 'listingState', v_new_state);
end;
$$;

-- ---------------------------------------------------------------- scheduled expiry job
-- Idempotent: moves every published listing with expires_at <= now() to expired and writes an
-- audit row with actor "system". Public reads re-check expires_at on every request, so a stale
-- apply link is never served between runs. Run at least every 15 minutes (SN-FS-OPP-001 §5).
create or replace function opportunity.expire_due()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row opportunity.listings%rowtype;
  v_count int := 0;
begin
  for v_row in
    select * from opportunity.listings l
    where l.state = 'published' and l.expires_at <= now()
    for update
  loop
    update opportunity.listings
    set state = 'expired', published_at = null
    where id = v_row.id;
    insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
    values (null, 'opportunity.listing_expired', 'opportunity_listing', v_row.id::text,
            jsonb_build_object('state', 'published', 'expiresAt', v_row.expires_at),
            jsonb_build_object('state', 'expired', 'actor', 'system'));
    v_count := v_count + 1;
  end loop;
  return jsonb_build_object('expired', v_count);
end;
$$;

-- ---------------------------------------------------------------- staff overview
create or replace function opportunity.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := opportunity.require_moderator();
  v_is_admin boolean := identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]);
  v_categories jsonb;
  v_listings jsonb;
  v_reports jsonb;
  v_audit jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'slug', c.slug, 'sortOrder', c.sort_order, 'archivedAt', c.archived_at
  ) order by c.archived_at nulls first, c.sort_order, c.name), '[]'::jsonb)
  into v_categories
  from opportunity.categories c;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'slug', l.slug, 'title', l.title, 'organisation', l.organisation,
    'categoryId', l.category_id, 'categorySlug', c.slug, 'categoryName', c.name,
    'type', l.type, 'description', l.description, 'location', l.location, 'remote', l.remote,
    'eligibility', l.eligibility, 'rewardText', l.reward_text, 'expiresAt', l.expires_at,
    'applyUrl', l.apply_url, 'state', l.state, 'contentVersion', l.content_version,
    'publishedAt', l.published_at, 'archivedAt', l.archived_at,
    'unpublishedReason', l.unpublished_reason,
    'openReports', (select count(*)::int from opportunity.reports r where r.listing_id = l.id and r.state = 'open'),
    'clickCount', coalesce((select sum(k.count)::int from opportunity.clicks k where k.listing_id = l.id), 0),
    'latestVerification', (
      select jsonb_build_object('method', v.method, 'evidenceNote', v.evidence_note,
                                'verifiedAt', v.verified_at, 'contentVersion', v.content_version,
                                'verifiedByName', p.display_name)
      from opportunity.verifications v
      left join identity.profiles p on p.account_id = v.verified_by
      where v.listing_id = l.id
      order by v.verified_at desc limit 1
    )
  ) order by l.updated_at desc, l.id desc), '[]'::jsonb)
  into v_listings
  from opportunity.listings l
  join opportunity.categories c on c.id = l.category_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'listingId', r.listing_id, 'listingTitle', l.title, 'listingSlug', l.slug,
    'listingState', l.state, 'category', r.category, 'detail', r.detail, 'state', r.state,
    'reporterId', r.reporter_id, 'reporterName', p.display_name, 'createdAt', r.created_at,
    'resolvedAt', r.resolved_at, 'resolutionNote', r.resolution_note
  ) order by case when r.state = 'open' then 0 else 1 end,
             (select count(*) from opportunity.reports x where x.listing_id = r.listing_id and x.state = 'open') desc,
             r.created_at asc), '[]'::jsonb)
  into v_reports
  from opportunity.reports r
  join opportunity.listings l on l.id = r.listing_id
  left join identity.profiles p on p.account_id = r.reporter_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'action', a.action, 'targetType', a.target_type, 'targetId', a.target_id,
    'actorName', p.display_name, 'actorId', a.actor_account_id, 'createdAt', a.created_at,
    'after', a.after
  ) order by a.created_at desc), '[]'::jsonb)
  into v_audit
  from (
    select * from admin.audit_log
    where target_type in ('opportunity_listing', 'opportunity_report', 'opportunity_category')
    order by created_at desc limit 30
  ) a
  left join identity.profiles p on p.account_id = a.actor_account_id;

  return jsonb_build_object(
    'featureEnabled', opportunity.setting_bool('feature_opportunities', false),
    'viewerRole', case when v_is_admin then 'admin' else 'community_moderator' end,
    'counts', jsonb_build_object(
      'openReports', (select count(*)::int from opportunity.reports where state = 'open'),
      'published', (select count(*)::int from opportunity.listings where state = 'published'),
      'verified', (select count(*)::int from opportunity.listings where state = 'verified'),
      'draft', (select count(*)::int from opportunity.listings where state = 'draft'),
      'unpublished', (select count(*)::int from opportunity.listings where state = 'unpublished'),
      'pendingReview', (select count(*)::int from opportunity.listings where state = 'unpublished_pending_review'),
      'expired', (select count(*)::int from opportunity.listings where state = 'expired'),
      'archived', (select count(*)::int from opportunity.listings where state = 'archived')
    ),
    'categories', v_categories,
    'listings', v_listings,
    'reports', v_reports,
    'audit', v_audit
  );
end;
$$;

-- ---------------------------------------------------------------- function grants
revoke all on function opportunity.setting_bool(text, boolean) from public;
revoke all on function opportunity.notify(uuid, text, text, text, text) from public;
revoke all on function opportunity.check_rate(uuid, text, int, int) from public;
revoke all on function opportunity.require_reporter() from public;
revoke all on function opportunity.require_moderator() from public;
revoke all on function opportunity.require_admin() from public;
revoke all on function opportunity.list_public(text, text, boolean, boolean, timestamptz, int) from public;
revoke all on function opportunity.get_public(text) from public;
revoke all on function opportunity.report_listing(uuid, text, text) from public;
revoke all on function opportunity.record_click(uuid) from public;
revoke all on function opportunity.save_category(uuid, text, text, int) from public;
revoke all on function opportunity.archive_category(uuid) from public;
revoke all on function opportunity.save_listing(uuid, text, text, text, text, text, text, text, boolean, text, text, timestamptz, text) from public;
revoke all on function opportunity.save_verification(uuid, text, text) from public;
revoke all on function opportunity.publish_listing(uuid) from public;
revoke all on function opportunity.unpublish_listing(uuid, text) from public;
revoke all on function opportunity.archive_listing(uuid) from public;
revoke all on function opportunity.moderate_report(uuid, text, text) from public;
revoke all on function opportunity.expire_due() from public;
revoke all on function opportunity.admin_overview() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function opportunity.list_public(text, text, boolean, boolean, timestamptz, int) to anon';
    execute 'grant execute on function opportunity.get_public(text) to anon';
    execute 'grant execute on function opportunity.record_click(uuid) to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function opportunity.list_public(text, text, boolean, boolean, timestamptz, int) to authenticated';
    execute 'grant execute on function opportunity.get_public(text) to authenticated';
    execute 'grant execute on function opportunity.record_click(uuid) to authenticated';
    execute 'grant execute on function opportunity.report_listing(uuid, text, text) to authenticated';
    execute 'grant execute on function opportunity.save_category(uuid, text, text, int) to authenticated';
    execute 'grant execute on function opportunity.archive_category(uuid) to authenticated';
    execute 'grant execute on function opportunity.save_listing(uuid, text, text, text, text, text, text, text, boolean, text, text, timestamptz, text) to authenticated';
    execute 'grant execute on function opportunity.save_verification(uuid, text, text) to authenticated';
    execute 'grant execute on function opportunity.publish_listing(uuid) to authenticated';
    execute 'grant execute on function opportunity.unpublish_listing(uuid, text) to authenticated';
    execute 'grant execute on function opportunity.archive_listing(uuid) to authenticated';
    execute 'grant execute on function opportunity.moderate_report(uuid, text, text) to authenticated';
    execute 'grant execute on function opportunity.admin_overview() to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function opportunity.expire_due() to service_role';
  end if;
end $$;
