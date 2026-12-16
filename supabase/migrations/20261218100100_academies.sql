-- P14-2 (SN-FS-ACA-001, SN-FR-200…205, SN-BR-401…410, SN-API-120/121/130/131/132,
-- SN-DBD-001 §12.1).
--
-- Academies are the level above course categories:
--
--   catalogue.academies      seven seeded groups; closed writes through guarded functions below
--   catalogue.categories     gains academy_id (not null after the four existing categories map)
--   admin.settings           gains feature_academies, default false (public pages return 404 until
--                            an Administrator opens the academy hub)
--
-- Readers: anonymous and authenticated read active academies (staff read all, including inactive).
-- Writers: no direct insert/update/delete policy exists. Every mutation goes through a
-- security-definer function that takes its actor from auth.uid(), checks the staff role in the
-- database itself, and writes an audit entry in the same transaction (SN-BR-410).
--
-- The four existing categories map as approved in SN-FS-ACA-001 §5:
--   ui-ux-design → creative, web-development → technology, digital-marketing → business,
--   practical-learning → vocational. No course changes category and no URL changes.
-- The hosted database also holds `product-design` (created through the console before this
-- migration); it maps to `creative`, the design academy, so every category is assigned.

-- ---------------------------------------------------------------- feature flag
insert into admin.settings (key, value)
values ('feature_academies', 'false'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- academies
create table catalogue.academies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text,
  description text,
  icon_key text,
  accent_colour text,
  cover_image_path text,
  position int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academies_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint academies_slug_length check (char_length(slug) between 2 and 60),
  constraint academies_name_length check (char_length(name) between 2 and 80),
  constraint academies_tagline_length check (tagline is null or char_length(tagline) <= 120),
  constraint academies_description_length check (description is null or char_length(description) <= 2000)
);

create unique index academies_name_unique on catalogue.academies (lower(name));
create index idx_academies_active on catalogue.academies (is_active, position);

create trigger trg_academies_updated
  before update on catalogue.academies
  for each row execute function identity.touch_updated_at();

insert into catalogue.academies (slug, name, tagline, description, icon_key, accent_colour, position, is_active)
values
  ('academic', 'Academic Academy',
   'School, exam and study support.',
   'Build strong study habits and prepare for school and examinations with structured courses, study tools and practical guides.',
   'academic', 'category.yellow', 1, true),
  ('technology', 'Technology Academy',
   'Code, build and understand technology.',
   'Learn web development, software skills and the tools behind modern technology, from first steps to working projects.',
   'code', 'category.orange', 2, true),
  ('vocational', 'Vocational and Skills Academy',
   'Hands-on skills for real work.',
   'Practical, job-ready skills for trades, services and everyday work, taught through clear steps and real projects.',
   'spark', 'category.violet', 3, true),
  ('business', 'Business Academy',
   'Start, run and grow a business.',
   'Learn marketing, sales, money management and business planning for small businesses, entrepreneurs and teams.',
   'growth', 'category.blue', 4, true),
  ('creative', 'Creative Academy',
   'Design, create and tell stories.',
   'Explore design, branding, content creation and visual craft, with projects that build a portfolio you can show.',
   'palette', 'category.pink', 5, true),
  ('language', 'Language Academy',
   'Speak, read and connect.',
   'Learn languages through clear lessons, practice and everyday conversation for study, work and travel.',
   'chat', 'category.green', 6, true),
  ('islamic-education', 'Islamic Education Academy',
   'Quran, Arabic and Islamic studies.',
   'Study Quranic reading, Arabic, Islamic history, jurisprudence and general Islamic education with trusted, structured lessons.',
   'book', 'category.violet', 7, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- category mapping
alter table catalogue.categories
  add column academy_id uuid references catalogue.academies (id);

update catalogue.categories cat
set academy_id = a.id
from catalogue.academies a
where (cat.slug = 'ui-ux-design' and a.slug = 'creative')
   or (cat.slug = 'web-development' and a.slug = 'technology')
   or (cat.slug = 'digital-marketing' and a.slug = 'business')
   or (cat.slug = 'practical-learning' and a.slug = 'vocational')
   or (cat.slug = 'product-design' and a.slug = 'creative');

do $$
begin
  if exists (select 1 from catalogue.categories where academy_id is null) then
    raise exception 'academy mapping incomplete: every category must belong to an academy (SN-FS-ACA-001 §5)';
  end if;
end $$;

alter table catalogue.categories
  alter column academy_id set not null;

create index idx_categories_academy on catalogue.categories (academy_id, position);

-- ---------------------------------------------------------------- RLS and grants
alter table catalogue.academies enable row level security;
alter table catalogue.academies force row level security;

revoke all on catalogue.academies from public;
revoke all on catalogue.academies from anon;
revoke all on catalogue.academies from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant select on catalogue.academies to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on catalogue.academies to authenticated';
  end if;
end $$;

create policy academies_public_read on catalogue.academies
  for select using (is_active);

create policy academies_staff_read on catalogue.academies
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

-- Categories: the taxonomy is now also Content Manager work (SN-SEC-003 §4.1). Public read keeps
-- active categories; staff read and write include content_manager.
drop policy if exists categories_staff_read on catalogue.categories;
create policy categories_staff_read on catalogue.categories
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

drop policy if exists categories_manager_write on catalogue.categories;
create policy categories_manager_write on catalogue.categories
  for all using (identity.is_staff(
    array['admin', 'course_manager', 'content_manager']::identity.staff_role[]
  ))
  with check (identity.is_staff(
    array['admin', 'course_manager', 'content_manager']::identity.staff_role[]
  ));

-- Settings: Content Manager has settings.read (SN-SEC-003 §4.1), never settings.manage.
drop policy if exists settings_staff_read on admin.settings;
create policy settings_staff_read on admin.settings
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'finance', 'content_manager']::identity.staff_role[]
  ));

-- Audit writer: allow the new Content Manager role to record its own actions through the same
-- guarded path every other staff role uses (SN-BR-410). Function body is unchanged except the role
-- list; signature and defaults stay identical so existing callers are unaffected.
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
    array['admin', 'course_manager', 'moderator', 'finance', 'super_admin', 'content_manager']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
  values (v_actor, p_action, p_target_type, p_target_id, p_before, p_after)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function admin.record_audit(text, text, text, jsonb, jsonb) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function admin.record_audit(text, text, text, jsonb, jsonb) to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- guarded writers
create or replace function catalogue.require_academy_manager()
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

  if not identity.is_staff(
    array['admin', 'course_manager', 'content_manager']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

revoke all on function catalogue.require_academy_manager() from public;
revoke all on function catalogue.require_academy_manager() from anon, authenticated;

create or replace function catalogue.create_academy(
  p_slug text,
  p_name text,
  p_tagline text default null,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_name text := trim(coalesce(p_name, ''));
  v_tagline text := nullif(trim(coalesce(p_tagline, '')), '');
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_next int;
  v_id uuid;
begin
  perform catalogue.require_academy_manager();

  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 2 and 60 then
    raise exception 'Slug must be 2–60 lowercase letters, numbers or single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception 'Name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_tagline is not null and char_length(v_tagline) > 120 then
    raise exception 'Tagline must be at most 120 characters.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 2000 then
    raise exception 'Description must be at most 2000 characters.' using errcode = '22023';
  end if;

  select coalesce(max(position), 0) + 1 into v_next from catalogue.academies;

  insert into catalogue.academies (slug, name, tagline, description, position, is_active)
  values (v_slug, v_name, v_tagline, v_description, v_next, true)
  returning id into v_id;

  perform admin.record_audit(
    'academy.created',
    'academy',
    v_id::text,
    null,
    jsonb_build_object('slug', v_slug, 'name', v_name, 'tagline', v_tagline)
  );

  return v_id;
end;
$$;

revoke all on function catalogue.create_academy(text, text, text, text) from public;
revoke all on function catalogue.create_academy(text, text, text, text) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.create_academy(text, text, text, text) to authenticated';
  end if;
end $$;

create or replace function catalogue.update_academy(
  p_id uuid,
  p_name text,
  p_tagline text,
  p_description text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before catalogue.academies%rowtype;
  v_name text := trim(coalesce(p_name, ''));
  v_tagline text := nullif(trim(coalesce(p_tagline, '')), '');
  v_description text := nullif(trim(coalesce(p_description, '')), '');
begin
  perform catalogue.require_academy_manager();

  select * into v_before from catalogue.academies where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if char_length(v_name) not between 2 and 80 then
    raise exception 'Name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_tagline is not null and char_length(v_tagline) > 120 then
    raise exception 'Tagline must be at most 120 characters.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 2000 then
    raise exception 'Description must be at most 2000 characters.' using errcode = '22023';
  end if;

  update catalogue.academies
  set name = v_name,
      tagline = v_tagline,
      description = v_description
  where id = p_id;

  perform admin.record_audit(
    'academy.updated',
    'academy',
    p_id::text,
    jsonb_build_object('name', v_before.name, 'tagline', v_before.tagline, 'description', v_before.description),
    jsonb_build_object('name', v_name, 'tagline', v_tagline, 'description', v_description)
  );
end;
$$;

revoke all on function catalogue.update_academy(uuid, text, text, text) from public;
revoke all on function catalogue.update_academy(uuid, text, text, text) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.update_academy(uuid, text, text, text) to authenticated';
  end if;
end $$;

create or replace function catalogue.set_academy_active(p_id uuid, p_is_active boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before boolean;
begin
  perform catalogue.require_academy_manager();

  if p_is_active is null then
    raise exception 'is_active is required.' using errcode = '22023';
  end if;

  select is_active into v_before from catalogue.academies where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update catalogue.academies set is_active = p_is_active where id = p_id;

  perform admin.record_audit(
    'academy.active_changed',
    'academy',
    p_id::text,
    jsonb_build_object('is_active', v_before),
    jsonb_build_object('is_active', p_is_active)
  );
end;
$$;

revoke all on function catalogue.set_academy_active(uuid, boolean) from public;
revoke all on function catalogue.set_academy_active(uuid, boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.set_academy_active(uuid, boolean) to authenticated';
  end if;
end $$;

create or replace function catalogue.reorder_academies(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total int;
  v_given int;
  v_distinct int;
  v_id uuid;
  v_pos int;
begin
  perform catalogue.require_academy_manager();

  if p_ids is null then
    raise exception 'A complete ordered list of academies is required.' using errcode = '22023';
  end if;

  select count(*)::int into v_total from catalogue.academies;
  select coalesce(array_length(p_ids, 1), 0) into v_given;
  select count(distinct x)::int into v_distinct from unnest(p_ids) as x;

  if v_given <> v_total or v_distinct <> v_total then
    raise exception 'The reorder list must name every academy exactly once.' using errcode = '22023';
  end if;

  if exists (
    select 1 from unnest(p_ids) as x
    where not exists (select 1 from catalogue.academies a where a.id = x)
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  for v_id, v_pos in select x.id, x.ord::int
    from unnest(p_ids) with ordinality as x(id, ord)
  loop
    update catalogue.academies set position = v_pos where id = v_id;
  end loop;

  perform admin.record_audit(
    'academy.reordered',
    'academy',
    null,
    null,
    jsonb_build_object('ids', to_jsonb(p_ids))
  );
end;
$$;

revoke all on function catalogue.reorder_academies(uuid[]) from public;
revoke all on function catalogue.reorder_academies(uuid[]) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.reorder_academies(uuid[]) to authenticated';
  end if;
end $$;

create or replace function catalogue.assign_category_academy(p_category_id uuid, p_academy_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before uuid;
begin
  perform catalogue.require_academy_manager();

  select academy_id into v_before from catalogue.categories where id = p_category_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if not exists (select 1 from catalogue.academies where id = p_academy_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update catalogue.categories set academy_id = p_academy_id where id = p_category_id;

  perform admin.record_audit(
    'category.academy_changed',
    'category',
    p_category_id::text,
    jsonb_build_object('academy_id', v_before),
    jsonb_build_object('academy_id', p_academy_id)
  );
end;
$$;

revoke all on function catalogue.assign_category_academy(uuid, uuid) from public;
revoke all on function catalogue.assign_category_academy(uuid, uuid) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.assign_category_academy(uuid, uuid) to authenticated';
  end if;
end $$;

create or replace function catalogue.set_academy_visibility(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_before boolean := false;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(
    array['admin']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_enabled is null then
    raise exception 'enabled is required.' using errcode = '22023';
  end if;

  select coalesce(orders.setting_bool('feature_academies', false), false) into v_before;

  insert into admin.settings (key, value, updated_by)
  values ('feature_academies', to_jsonb(p_enabled), v_actor)
  on conflict (key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();

  perform admin.record_audit(
    'setting.academies_visibility',
    'setting',
    'feature_academies',
    jsonb_build_object('enabled', v_before),
    jsonb_build_object('enabled', p_enabled)
  );
end;
$$;

revoke all on function catalogue.set_academy_visibility(boolean) from public;
revoke all on function catalogue.set_academy_visibility(boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.set_academy_visibility(boolean) to authenticated';
  end if;
end $$;
