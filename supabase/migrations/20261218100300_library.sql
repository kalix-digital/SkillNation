-- P14-5 (SN-FS-LIB-001, SN-FR-225…235, SN-BR-421…430, SN-API-124/125/126/134/135/136/137,
-- SN-DBD-001 §12.3–12.5).
--
-- Knowledge Library: free licensed or SkillNation-authored resources only. Categories and tags are
-- the shared content taxonomy (blog uses the same tables in P14-6). Resources store metadata and a
-- private storage object path or an https external link; files live in the private media bucket
-- and leave the server only as short-lived signed URLs.
--
-- Readers: anonymous reads active categories/tags, published resources and their tag links only.
-- Staff read all rows (Content Manager and Administrator manage; Course Manager and Moderator have
-- a read-only admin list). Writers: no direct insert/update/delete grants or policies. Every write,
-- publish, archive, restore, takedown and the hub flag go through guarded security-definer
-- functions that take the actor from auth.uid(), check library.manage in the database and write an
-- audit entry in the same transaction (SN-BR-423, SN-BR-429).
--
-- Download counts are incremented only by library.record_access(slug), which checks the public
-- flag and published state and records no identity (SN-BR-425, SN-BR-426).

-- ---------------------------------------------------------------- feature flag
insert into admin.settings (key, value)
values ('feature_library', 'false'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- schema and tables
create schema if not exists library;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema library to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema library to authenticated';
  end if;
end $$;

create table library.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  position int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint library_categories_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 60
  ),
  constraint library_categories_name_length check (char_length(btrim(name)) between 2 and 80),
  constraint library_categories_description_length check (description is null or char_length(description) <= 500),
  constraint library_categories_position_check check (position >= 0)
);

create unique index library_categories_name_unique on library.categories (lower(name));
create index idx_library_categories_active on library.categories (is_active, position);

create trigger trg_library_categories_updated
  before update on library.categories
  for each row execute function identity.touch_updated_at();

create table library.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint library_tags_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 60
  ),
  constraint library_tags_name_length check (char_length(btrim(name)) between 2 and 40)
);

create index idx_library_tags_active on library.tags (is_active, name);

create trigger trg_library_tags_updated
  before update on library.tags
  for each row execute function identity.touch_updated_at();

create table library.resources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  description text not null,
  category_id uuid not null references library.categories (id),
  academy_id uuid references catalogue.academies (id),
  resource_type text not null,
  file_path text,
  file_name text,
  file_size_bytes bigint,
  mime_type text,
  external_url text,
  cover_image_path text,
  author_name text not null,
  source_name text not null,
  licence_name text not null,
  licence_url text,
  rights_basis text not null,
  rights_note text,
  status text not null default 'draft',
  published_at timestamptz,
  download_count bigint not null default 0,
  rights_confirmed_by uuid references identity.accounts (id),
  rights_confirmed_at timestamptz,
  created_by uuid references identity.accounts (id),
  updated_by uuid references identity.accounts (id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint library_resources_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 100
  ),
  constraint library_resources_title_length check (char_length(btrim(title)) between 5 and 140),
  constraint library_resources_summary_length check (char_length(btrim(summary)) between 20 and 320),
  constraint library_resources_description_length check (char_length(description) <= 10000),
  constraint library_resources_type_check check (
    resource_type in ('pdf', 'document', 'worksheet', 'guide', 'external_link')
  ),
  constraint library_resources_file_size_check check (
    file_size_bytes is null or (file_size_bytes > 0 and file_size_bytes <= 26214400)
  ),
  constraint library_resources_mime_check check (
    mime_type is null or mime_type in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
  ),
  constraint library_resources_access_shape check (
    (resource_type = 'external_link'
      and external_url is not null and file_path is null and file_size_bytes is null and mime_type is null)
    or
    (resource_type <> 'external_link'
      and external_url is null and file_path is not null and file_size_bytes is not null and mime_type is not null)
  ),
  constraint library_resources_external_url_check check (
    external_url is null or (external_url ~ '^https://[^[:space:]]+$' and char_length(external_url) <= 2000)
  ),
  constraint library_resources_licence_url_check check (
    licence_url is null or (licence_url ~ '^https://[^[:space:]]+$' and char_length(licence_url) <= 2000)
  ),
  constraint library_resources_file_path_check check (
    file_path is null or (file_path ~ '^library/files/[A-Za-z0-9._/-]+$' and file_path not like '%..%')
  ),
  constraint library_resources_cover_path_check check (
    cover_image_path is null or (cover_image_path ~ '^library/covers/[A-Za-z0-9._/-]+$' and cover_image_path not like '%..%')
  ),
  constraint library_resources_file_name_check check (
    file_name is null or char_length(file_name) <= 140
  ),
  constraint library_resources_author_length check (char_length(btrim(author_name)) between 2 and 120),
  constraint library_resources_source_length check (char_length(btrim(source_name)) between 2 and 160),
  constraint library_resources_licence_name_length check (char_length(btrim(licence_name)) between 2 and 80),
  constraint library_resources_rights_basis_check check (
    rights_basis in ('platform_authored', 'licensed', 'public_domain', 'permission_granted')
  ),
  constraint library_resources_rights_note_length check (rights_note is null or char_length(rights_note) <= 2000),
  constraint library_resources_status_check check (status in ('draft', 'published', 'archived')),
  constraint library_resources_download_count_check check (download_count >= 0),
  constraint library_resources_publish_rights_check check (
    status <> 'published'
    or (
      rights_confirmed_at is not null
      and rights_confirmed_by is not null
      and char_length(btrim(author_name)) between 2 and 120
      and char_length(btrim(source_name)) between 2 and 160
      and char_length(btrim(licence_name)) between 2 and 80
      and (
        rights_basis not in ('licensed', 'permission_granted')
        or (rights_note is not null and char_length(btrim(rights_note)) > 0)
      )
    )
  )
);

create index idx_library_public on library.resources (status, published_at desc);
create index idx_library_category on library.resources (category_id, status);
create index idx_library_academy on library.resources (academy_id, status);

create trigger trg_library_resources_updated
  before update on library.resources
  for each row execute function identity.touch_updated_at();

-- Trigram indexes are optional locally because the bundled PostgreSQL has no contrib extensions.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_trgm') then
    execute 'create index idx_library_resources_title_trgm on library.resources using gin (title gin_trgm_ops)';
    execute 'create index idx_library_resources_summary_trgm on library.resources using gin (summary gin_trgm_ops)';
  end if;
end $$;

create table library.resource_tags (
  resource_id uuid not null references library.resources (id) on delete cascade,
  tag_id uuid not null references library.tags (id) on delete cascade,
  primary key (resource_id, tag_id)
);

create index idx_resource_tags_tag on library.resource_tags (tag_id);

-- ---------------------------------------------------------------- RLS and grants
alter table library.categories enable row level security;
alter table library.categories force row level security;
alter table library.tags enable row level security;
alter table library.tags force row level security;
alter table library.resources enable row level security;
alter table library.resources force row level security;
alter table library.resource_tags enable row level security;
alter table library.resource_tags force row level security;

revoke all on library.categories from public;
revoke all on library.categories from anon;
revoke all on library.categories from authenticated;
revoke all on library.tags from public;
revoke all on library.tags from anon;
revoke all on library.tags from authenticated;
revoke all on library.resources from public;
revoke all on library.resources from anon;
revoke all on library.resources from authenticated;
revoke all on library.resource_tags from public;
revoke all on library.resource_tags from anon;
revoke all on library.resource_tags from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant select on library.categories, library.tags, library.resources, library.resource_tags to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on library.categories, library.tags, library.resources, library.resource_tags to authenticated';
  end if;
end $$;

create policy library_categories_public_read on library.categories
  for select using (is_active);

create policy library_categories_staff_read on library.categories
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

create policy library_tags_public_read on library.tags
  for select using (is_active);

create policy library_tags_staff_read on library.tags
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

create policy library_resources_public_read on library.resources
  for select using (status = 'published' and deleted_at is null);

create policy library_resources_staff_read on library.resources
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

create policy library_resource_tags_public_read on library.resource_tags
  for select using (exists (
    select 1 from library.resources r
    where r.id = resource_id and r.status = 'published' and r.deleted_at is null
  ));

create policy library_resource_tags_staff_read on library.resource_tags
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

-- ---------------------------------------------------------------- guarded writer helpers
create or replace function library.require_manager()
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
    array['admin', 'content_manager']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

revoke all on function library.require_manager() from public;
revoke all on function library.require_manager() from anon, authenticated;

create or replace function library.replace_resource_tags(p_resource_id uuid, p_tag_slugs text[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text;
  v_tag_id uuid;
begin
  delete from library.resource_tags where resource_id = p_resource_id;

  if p_tag_slugs is null then
    return;
  end if;

  foreach v_slug in array p_tag_slugs loop
    v_slug := lower(btrim(coalesce(v_slug, '')));
    if v_slug = '' then
      continue;
    end if;
    select id into v_tag_id from library.tags where slug = v_slug;
    if v_tag_id is null then
      raise exception 'Choose valid tags: %', v_slug using errcode = '22023';
    end if;
    insert into library.resource_tags (resource_id, tag_id)
    values (p_resource_id, v_tag_id)
    on conflict do nothing;
  end loop;
end;
$$;

revoke all on function library.replace_resource_tags(uuid, text[]) from public;
revoke all on function library.replace_resource_tags(uuid, text[]) from anon, authenticated;

-- ---------------------------------------------------------------- categories and tags
create or replace function library.create_category(
  p_slug text,
  p_name text,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_next int;
  v_id uuid;
begin
  perform library.require_manager();

  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 2 and 60 then
    raise exception 'Slug must be 2–60 lowercase letters, numbers or single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception 'Name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 500 then
    raise exception 'Description must be at most 500 characters.' using errcode = '22023';
  end if;

  select coalesce(max(position), 0) + 1 into v_next from library.categories;

  insert into library.categories (slug, name, description, position, is_active)
  values (v_slug, v_name, v_description, v_next, true)
  returning id into v_id;

  perform admin.record_audit(
    'library.category_created',
    'library_category',
    v_id::text,
    null,
    jsonb_build_object('slug', v_slug, 'name', v_name, 'description', v_description)
  );

  return v_id;
end;
$$;

revoke all on function library.create_category(text, text, text) from public;
revoke all on function library.create_category(text, text, text) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.create_category(text, text, text) to authenticated';
  end if;
end $$;

create or replace function library.update_category(
  p_id uuid,
  p_name text,
  p_description text,
  p_position int,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before library.categories%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
begin
  perform library.require_manager();

  select * into v_before from library.categories where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if char_length(v_name) not between 2 and 80 then
    raise exception 'Name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 500 then
    raise exception 'Description must be at most 500 characters.' using errcode = '22023';
  end if;
  if p_position is null or p_position < 0 then
    raise exception 'Position must be a whole number of zero or more.' using errcode = '22023';
  end if;
  if p_is_active is null then
    raise exception 'is_active is required.' using errcode = '22023';
  end if;

  update library.categories
  set name = v_name,
      description = v_description,
      position = p_position,
      is_active = p_is_active
  where id = p_id;

  perform admin.record_audit(
    'library.category_updated',
    'library_category',
    p_id::text,
    jsonb_build_object('name', v_before.name, 'description', v_before.description,
                       'position', v_before.position, 'is_active', v_before.is_active),
    jsonb_build_object('name', v_name, 'description', v_description,
                       'position', p_position, 'is_active', p_is_active)
  );
end;
$$;

revoke all on function library.update_category(uuid, text, text, int, boolean) from public;
revoke all on function library.update_category(uuid, text, text, int, boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.update_category(uuid, text, text, int, boolean) to authenticated';
  end if;
end $$;

create or replace function library.create_tag(p_slug text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  perform library.require_manager();

  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 2 and 60 then
    raise exception 'Slug must be 2–60 lowercase letters, numbers or single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 40 then
    raise exception 'Name must be 2–40 characters.' using errcode = '22023';
  end if;

  insert into library.tags (slug, name, is_active)
  values (v_slug, v_name, true)
  returning id into v_id;

  perform admin.record_audit(
    'library.tag_created',
    'library_tag',
    v_id::text,
    null,
    jsonb_build_object('slug', v_slug, 'name', v_name)
  );

  return v_id;
end;
$$;

revoke all on function library.create_tag(text, text) from public;
revoke all on function library.create_tag(text, text) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.create_tag(text, text) to authenticated';
  end if;
end $$;

create or replace function library.update_tag(p_id uuid, p_name text, p_is_active boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before library.tags%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
begin
  perform library.require_manager();

  select * into v_before from library.tags where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if char_length(v_name) not between 2 and 40 then
    raise exception 'Name must be 2–40 characters.' using errcode = '22023';
  end if;
  if p_is_active is null then
    raise exception 'is_active is required.' using errcode = '22023';
  end if;

  update library.tags set name = v_name, is_active = p_is_active where id = p_id;

  perform admin.record_audit(
    'library.tag_updated',
    'library_tag',
    p_id::text,
    jsonb_build_object('name', v_before.name, 'is_active', v_before.is_active),
    jsonb_build_object('name', v_name, 'is_active', p_is_active)
  );
end;
$$;

revoke all on function library.update_tag(uuid, text, boolean) from public;
revoke all on function library.update_tag(uuid, text, boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.update_tag(uuid, text, boolean) to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- resources
create or replace function library.create_resource(
  p_slug text,
  p_title text,
  p_summary text,
  p_description text,
  p_category_id uuid,
  p_academy_id uuid,
  p_resource_type text,
  p_file_path text,
  p_file_name text,
  p_file_size_bytes bigint,
  p_mime_type text,
  p_external_url text,
  p_cover_image_path text,
  p_author_name text,
  p_source_name text,
  p_licence_name text,
  p_licence_url text,
  p_rights_basis text,
  p_rights_note text,
  p_tag_slugs text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := library.require_manager();
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_title text := btrim(coalesce(p_title, ''));
  v_summary text := btrim(coalesce(p_summary, ''));
  v_description text := coalesce(p_description, '');
  v_type text := btrim(coalesce(p_resource_type, ''));
  v_file_path text := nullif(btrim(coalesce(p_file_path, '')), '');
  v_file_name text := nullif(btrim(coalesce(p_file_name, '')), '');
  v_mime text := nullif(lower(btrim(coalesce(p_mime_type, ''))), '');
  v_external text := nullif(btrim(coalesce(p_external_url, '')), '');
  v_cover text := nullif(btrim(coalesce(p_cover_image_path, '')), '');
  v_author text := btrim(coalesce(p_author_name, ''));
  v_source text := btrim(coalesce(p_source_name, ''));
  v_licence text := btrim(coalesce(p_licence_name, ''));
  v_licence_url text := nullif(btrim(coalesce(p_licence_url, '')), '');
  v_rights_basis text := btrim(coalesce(p_rights_basis, ''));
  v_rights_note text := nullif(btrim(coalesce(p_rights_note, '')), '');
  v_id uuid;
begin
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 3 and 100 then
    raise exception 'Slug must be 3–100 lowercase letters, numbers or single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_title) not between 5 and 140 then
    raise exception 'Title must be 5–140 characters.' using errcode = '22023';
  end if;
  if char_length(v_summary) not between 20 and 320 then
    raise exception 'Summary must be 20–320 characters.' using errcode = '22023';
  end if;
  if char_length(v_description) > 10000 then
    raise exception 'Description must be at most 10,000 characters.' using errcode = '22023';
  end if;
  if v_type not in ('pdf', 'document', 'worksheet', 'guide', 'external_link') then
    raise exception 'Choose a valid resource type.' using errcode = '22023';
  end if;
  if not exists (select 1 from library.categories where id = p_category_id) then
    raise exception 'Choose a valid category.' using errcode = '22023';
  end if;
  if p_academy_id is not null and not exists (select 1 from catalogue.academies where id = p_academy_id) then
    raise exception 'Choose a valid academy.' using errcode = '22023';
  end if;
  if char_length(v_author) not between 2 and 120 then
    raise exception 'Author must be 2–120 characters.' using errcode = '22023';
  end if;
  if char_length(v_source) not between 2 and 160 then
    raise exception 'Source must be 2–160 characters.' using errcode = '22023';
  end if;
  if char_length(v_licence) not between 2 and 80 then
    raise exception 'Licence name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_rights_basis not in ('platform_authored', 'licensed', 'public_domain', 'permission_granted') then
    raise exception 'Choose a valid rights basis.' using errcode = '22023';
  end if;
  if v_rights_note is not null and char_length(v_rights_note) > 2000 then
    raise exception 'Rights note must be at most 2000 characters.' using errcode = '22023';
  end if;
  if v_licence_url is not null and (v_licence_url !~ '^https://[^[:space:]]+$' or char_length(v_licence_url) > 2000) then
    raise exception 'Licence URL must be an https link.' using errcode = '22023';
  end if;

  if v_type = 'external_link' then
    if v_external is null or v_external !~ '^https://[^[:space:]]+$' or char_length(v_external) > 2000 then
      raise exception 'External link must be an https link.' using errcode = '22023';
    end if;
    v_file_path := null;
    v_file_name := null;
    v_mime := null;
    p_file_size_bytes := null;
  else
    if v_file_path is null or v_file_path !~ '^library/files/[A-Za-z0-9._/-]+$' or v_file_path like '%..%' then
      raise exception 'A hosted file is required for this resource type.' using errcode = '22023';
    end if;
    if p_file_size_bytes is null or p_file_size_bytes < 1 or p_file_size_bytes > 26214400 then
      raise exception 'The file must be 25 MB or smaller.' using errcode = '22023';
    end if;
    if v_mime is null or v_mime not in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) then
      raise exception 'Files must be PDF, DOCX, PPTX or XLSX.' using errcode = '22023';
    end if;
    v_external := null;
  end if;

  if v_cover is not null and (v_cover !~ '^library/covers/[A-Za-z0-9._/-]+$' or v_cover like '%..%') then
    raise exception 'Choose a valid cover image.' using errcode = '22023';
  end if;
  if v_file_name is not null and char_length(v_file_name) > 140 then
    raise exception 'File name must be at most 140 characters.' using errcode = '22023';
  end if;

  insert into library.resources (
    slug, title, summary, description, category_id, academy_id, resource_type,
    file_path, file_name, file_size_bytes, mime_type, external_url, cover_image_path,
    author_name, source_name, licence_name, licence_url, rights_basis, rights_note,
    status, created_by, updated_by
  ) values (
    v_slug, v_title, v_summary, v_description, p_category_id, p_academy_id, v_type,
    v_file_path, v_file_name, p_file_size_bytes, v_mime, v_external, v_cover,
    v_author, v_source, v_licence, v_licence_url, v_rights_basis, v_rights_note,
    'draft', v_actor, v_actor
  )
  returning id into v_id;

  perform library.replace_resource_tags(v_id, p_tag_slugs);

  perform admin.record_audit(
    'library.resource_created',
    'library_resource',
    v_id::text,
    null,
    jsonb_build_object('slug', v_slug, 'title', v_title, 'resource_type', v_type)
  );

  return v_id;
end;
$$;

revoke all on function library.create_resource(
  text, text, text, text, uuid, uuid, text, text, text, bigint, text, text, text,
  text, text, text, text, text, text, text[]
) from public;
revoke all on function library.create_resource(
  text, text, text, text, uuid, uuid, text, text, text, bigint, text, text, text,
  text, text, text, text, text, text, text[]
) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.create_resource(
      text, text, text, text, uuid, uuid, text, text, text, bigint, text, text, text,
      text, text, text, text, text, text, text[]
    ) to authenticated';
  end if;
end $$;

create or replace function library.update_resource(
  p_id uuid,
  p_title text,
  p_summary text,
  p_description text,
  p_category_id uuid,
  p_academy_id uuid,
  p_resource_type text,
  p_file_path text,
  p_file_name text,
  p_file_size_bytes bigint,
  p_mime_type text,
  p_external_url text,
  p_cover_image_path text,
  p_author_name text,
  p_source_name text,
  p_licence_name text,
  p_licence_url text,
  p_rights_basis text,
  p_rights_note text,
  p_tag_slugs text[],
  p_confirm_rights boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := library.require_manager();
  v_before library.resources%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
  v_summary text := btrim(coalesce(p_summary, ''));
  v_description text := coalesce(p_description, '');
  v_type text := btrim(coalesce(p_resource_type, ''));
  v_file_path text := nullif(btrim(coalesce(p_file_path, '')), '');
  v_file_name text := nullif(btrim(coalesce(p_file_name, '')), '');
  v_mime text := nullif(lower(btrim(coalesce(p_mime_type, ''))), '');
  v_external text := nullif(btrim(coalesce(p_external_url, '')), '');
  v_cover text := nullif(btrim(coalesce(p_cover_image_path, '')), '');
  v_author text := btrim(coalesce(p_author_name, ''));
  v_source text := btrim(coalesce(p_source_name, ''));
  v_licence text := btrim(coalesce(p_licence_name, ''));
  v_licence_url text := nullif(btrim(coalesce(p_licence_url, '')), '');
  v_rights_basis text := btrim(coalesce(p_rights_basis, ''));
  v_rights_note text := nullif(btrim(coalesce(p_rights_note, '')), '');
  v_confirmed_by uuid;
  v_confirmed_at timestamptz;
begin
  select * into v_before from library.resources where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if char_length(v_title) not between 5 and 140 then
    raise exception 'Title must be 5–140 characters.' using errcode = '22023';
  end if;
  if char_length(v_summary) not between 20 and 320 then
    raise exception 'Summary must be 20–320 characters.' using errcode = '22023';
  end if;
  if char_length(v_description) > 10000 then
    raise exception 'Description must be at most 10,000 characters.' using errcode = '22023';
  end if;
  if v_type not in ('pdf', 'document', 'worksheet', 'guide', 'external_link') then
    raise exception 'Choose a valid resource type.' using errcode = '22023';
  end if;
  if not exists (select 1 from library.categories where id = p_category_id) then
    raise exception 'Choose a valid category.' using errcode = '22023';
  end if;
  if p_academy_id is not null and not exists (select 1 from catalogue.academies where id = p_academy_id) then
    raise exception 'Choose a valid academy.' using errcode = '22023';
  end if;
  if char_length(v_author) not between 2 and 120 then
    raise exception 'Author must be 2–120 characters.' using errcode = '22023';
  end if;
  if char_length(v_source) not between 2 and 160 then
    raise exception 'Source must be 2–160 characters.' using errcode = '22023';
  end if;
  if char_length(v_licence) not between 2 and 80 then
    raise exception 'Licence name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_rights_basis not in ('platform_authored', 'licensed', 'public_domain', 'permission_granted') then
    raise exception 'Choose a valid rights basis.' using errcode = '22023';
  end if;
  if v_rights_note is not null and char_length(v_rights_note) > 2000 then
    raise exception 'Rights note must be at most 2000 characters.' using errcode = '22023';
  end if;
  if v_licence_url is not null and (v_licence_url !~ '^https://[^[:space:]]+$' or char_length(v_licence_url) > 2000) then
    raise exception 'Licence URL must be an https link.' using errcode = '22023';
  end if;

  if v_type = 'external_link' then
    if v_external is null or v_external !~ '^https://[^[:space:]]+$' or char_length(v_external) > 2000 then
      raise exception 'External link must be an https link.' using errcode = '22023';
    end if;
    v_file_path := null;
    v_file_name := null;
    v_mime := null;
    p_file_size_bytes := null;
  else
    if v_file_path is null or v_file_path !~ '^library/files/[A-Za-z0-9._/-]+$' or v_file_path like '%..%' then
      raise exception 'A hosted file is required for this resource type.' using errcode = '22023';
    end if;
    if p_file_size_bytes is null or p_file_size_bytes < 1 or p_file_size_bytes > 26214400 then
      raise exception 'The file must be 25 MB or smaller.' using errcode = '22023';
    end if;
    if v_mime is null or v_mime not in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) then
      raise exception 'Files must be PDF, DOCX, PPTX or XLSX.' using errcode = '22023';
    end if;
    v_external := null;
  end if;

  if v_cover is not null and (v_cover !~ '^library/covers/[A-Za-z0-9._/-]+$' or v_cover like '%..%') then
    raise exception 'Choose a valid cover image.' using errcode = '22023';
  end if;
  if v_file_name is not null and char_length(v_file_name) > 140 then
    raise exception 'File name must be at most 140 characters.' using errcode = '22023';
  end if;

  if v_before.status = 'published' and v_rights_basis <> v_before.rights_basis and not coalesce(p_confirm_rights, false) then
    raise exception 'Rights confirmation is required when the rights basis changes on a published resource.' using errcode = '22023';
  end if;

  if coalesce(p_confirm_rights, false) then
    v_confirmed_by := v_actor;
    v_confirmed_at := now();
  elsif v_rights_basis <> v_before.rights_basis then
    v_confirmed_by := null;
    v_confirmed_at := null;
  else
    v_confirmed_by := v_before.rights_confirmed_by;
    v_confirmed_at := v_before.rights_confirmed_at;
  end if;

  update library.resources
  set title = v_title,
      summary = v_summary,
      description = v_description,
      category_id = p_category_id,
      academy_id = p_academy_id,
      resource_type = v_type,
      file_path = v_file_path,
      file_name = v_file_name,
      file_size_bytes = p_file_size_bytes,
      mime_type = v_mime,
      external_url = v_external,
      cover_image_path = v_cover,
      author_name = v_author,
      source_name = v_source,
      licence_name = v_licence,
      licence_url = v_licence_url,
      rights_basis = v_rights_basis,
      rights_note = v_rights_note,
      rights_confirmed_by = v_confirmed_by,
      rights_confirmed_at = v_confirmed_at,
      updated_by = v_actor
  where id = p_id;

  perform library.replace_resource_tags(p_id, p_tag_slugs);

  perform admin.record_audit(
    'library.resource_updated',
    'library_resource',
    p_id::text,
    jsonb_build_object('title', v_before.title, 'rights_basis', v_before.rights_basis,
                       'status', v_before.status),
    jsonb_build_object('title', v_title, 'rights_basis', v_rights_basis,
                       'status', v_before.status)
  );
end;
$$;

revoke all on function library.update_resource(
  uuid, text, text, text, uuid, uuid, text, text, text, bigint, text, text, text,
  text, text, text, text, text, text, text[], boolean
) from public;
revoke all on function library.update_resource(
  uuid, text, text, text, uuid, uuid, text, text, text, bigint, text, text, text,
  text, text, text, text, text, text, text[], boolean
) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.update_resource(
      uuid, text, text, text, uuid, uuid, text, text, text, bigint, text, text, text,
      text, text, text, text, text, text, text[], boolean
    ) to authenticated';
  end if;
end $$;

create or replace function library.set_resource_status(
  p_id uuid,
  p_action text,
  p_reason text default null,
  p_confirm_rights boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := library.require_manager();
  v_row library.resources%rowtype;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_missing text[] := '{}';
  v_next text;
begin
  select * into v_row from library.resources where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_action = 'publish' then
    if v_row.status <> 'draft' then
      raise exception 'Only a draft resource can be published.' using errcode = '55000';
    end if;
    if not coalesce(p_confirm_rights, false) then
      raise exception 'Rights confirmation is required to publish.' using errcode = '22023';
    end if;
    if char_length(btrim(coalesce(v_row.author_name, ''))) not between 2 and 120 then
      v_missing := array_append(v_missing, 'author');
    end if;
    if char_length(btrim(coalesce(v_row.source_name, ''))) not between 2 and 160 then
      v_missing := array_append(v_missing, 'source');
    end if;
    if char_length(btrim(coalesce(v_row.licence_name, ''))) not between 2 and 80 then
      v_missing := array_append(v_missing, 'licence');
    end if;
    if v_row.rights_basis is null or v_row.rights_basis not in ('platform_authored', 'licensed', 'public_domain', 'permission_granted') then
      v_missing := array_append(v_missing, 'rights basis');
    end if;
    if v_row.rights_basis in ('licensed', 'permission_granted')
       and (v_row.rights_note is null or char_length(btrim(v_row.rights_note)) = 0) then
      v_missing := array_append(v_missing, 'rights note');
    end if;
    if array_length(v_missing, 1) is not null then
      raise exception 'Missing publish requirements: %', array_to_string(v_missing, ', ') using errcode = '22023';
    end if;

    update library.resources
    set status = 'published',
        published_at = coalesce(published_at, now()),
        rights_confirmed_by = v_actor,
        rights_confirmed_at = now(),
        updated_by = v_actor
    where id = p_id;
    v_next := 'published';

    perform admin.record_audit(
      'library.resource_published',
      'library_resource',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', v_next, 'rights_confirmed_by', v_actor)
    );
    return;
  end if;

  if v_action = 'archive' or v_action = 'takedown' then
    if v_row.status <> 'published' then
      raise exception 'Only a published resource can be archived or taken down.' using errcode = '55000';
    end if;
    if v_reason is null or char_length(v_reason) < 3 then
      raise exception 'A reason of at least 3 characters is required.' using errcode = '22023';
    end if;

    update library.resources
    set status = 'archived',
        updated_by = v_actor
    where id = p_id;
    v_next := 'archived';

    perform admin.record_audit(
      case when v_action = 'takedown' then 'library.resource_takedown' else 'library.resource_archived' end,
      'library_resource',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', v_next, 'reason', v_reason)
    );
    return;
  end if;

  if v_action = 'restore' then
    if v_row.status <> 'archived' then
      raise exception 'Only an archived resource can be restored.' using errcode = '55000';
    end if;

    update library.resources
    set status = 'draft',
        updated_by = v_actor
    where id = p_id;
    v_next := 'draft';

    perform admin.record_audit(
      'library.resource_restored',
      'library_resource',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', v_next, 'reason', v_reason)
    );
    return;
  end if;

  raise exception 'Choose publish, archive, restore or takedown.' using errcode = '22023';
end;
$$;

revoke all on function library.set_resource_status(uuid, text, text, boolean) from public;
revoke all on function library.set_resource_status(uuid, text, text, boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.set_resource_status(uuid, text, text, boolean) to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- hub flag (Administrator only)
create or replace function library.set_library_visibility(p_enabled boolean)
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

  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_enabled is null then
    raise exception 'enabled is required.' using errcode = '22023';
  end if;

  select coalesce(orders.setting_bool('feature_library', false), false) into v_before;

  insert into admin.settings (key, value, updated_by)
  values ('feature_library', to_jsonb(p_enabled), v_actor)
  on conflict (key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();

  perform admin.record_audit(
    'setting.library_visibility',
    'setting',
    'feature_library',
    jsonb_build_object('enabled', v_before),
    jsonb_build_object('enabled', p_enabled)
  );
end;
$$;

revoke all on function library.set_library_visibility(boolean) from public;
revoke all on function library.set_library_visibility(boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.set_library_visibility(boolean) to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- public access counter
create or replace function library.record_access(p_slug text)
returns table (
  resource_type text,
  file_path text,
  external_url text,
  file_name text,
  mime_type text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_enabled boolean := coalesce(orders.setting_bool('feature_library', false), false);
begin
  if not v_enabled then
    return;
  end if;

  perform 1
  from library.resources r
  where r.slug = lower(btrim(coalesce(p_slug, '')))
    and r.status = 'published'
    and r.deleted_at is null;

  if not found then
    return;
  end if;

  return query
  update library.resources r
  set download_count = r.download_count + 1
  where r.slug = lower(btrim(coalesce(p_slug, '')))
    and r.status = 'published'
    and r.deleted_at is null
  returning r.resource_type, r.file_path, r.external_url, r.file_name, r.mime_type;
end;
$$;

revoke all on function library.record_access(text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function library.record_access(text) to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function library.record_access(text) to authenticated';
  end if;
end $$;
