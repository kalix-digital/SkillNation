-- P14-6 (SN-FS-CH-001, SN-FR-240…254, SN-BR-431…440, SN-API-127/128/129/138/139/140,
-- SN-DBD-001 §12.6; SN-FS-CM-001 F06, SN-BR-311/312).
--
-- Admin blog + homepage hub support:
--  * content.blog_posts, content.blog_post_versions and content.blog_post_tags per §12.6.
--  * Shared Library categories/tags are referenced, never duplicated. New and edited posts must
--    pick an active category before publish; the imported legacy posts start with no category so
--    the Library taxonomy is not seeded here.
--  * Existing posts from lib/content/posts.ts are imported once, keeping their slugs and dates.
--  * All writes go through guarded security-definer functions checking blog.manage (admin and
--    content_manager). Staff with read-only access (course_manager, moderator) may select rows.
--  * Lesson resource uploads (R5) are narrowed to the listed document types and 50 MB ceiling.
--    The signed lesson-resource URL is limited to 5 minutes in the application route.

-- ---------------------------------------------------------------- blog tables
create table content.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null,
  cover_image_path text,
  cover_image_alt text,
  category_id uuid references library.categories (id),
  body_sections jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  publish_at timestamptz,
  published_at timestamptz,
  author_display_name text,
  seo_title text,
  seo_description text,
  version int not null default 1,
  created_by uuid references identity.accounts (id) on delete set null,
  updated_by uuid references identity.accounts (id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blog_posts_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 100
  ),
  constraint blog_posts_title_length check (char_length(btrim(title)) between 5 and 140),
  constraint blog_posts_excerpt_length check (char_length(btrim(excerpt)) between 20 and 320),
  constraint blog_posts_status_check check (status in ('draft', 'published', 'archived')),
  constraint blog_posts_body_array check (jsonb_typeof(body_sections) = 'array'),
  constraint blog_posts_author_length check (
    author_display_name is null or char_length(btrim(author_display_name)) between 2 and 80
  ),
  constraint blog_posts_seo_title_length check (seo_title is null or char_length(seo_title) <= 160),
  constraint blog_posts_seo_description_length check (
    seo_description is null or char_length(seo_description) <= 160
  ),
  constraint blog_posts_cover_alt_length check (
    cover_image_alt is null or char_length(cover_image_alt) <= 300
  ),
  constraint blog_posts_cover_path_check check (
    cover_image_path is null
    or (
      cover_image_path ~ '^(/images/[A-Za-z0-9._/-]+|blog/covers/[A-Za-z0-9._/-]+)$'
      and cover_image_path not like '%..%'
    )
  ),
  constraint blog_posts_version_positive check (version >= 1),
  constraint blog_posts_publish_ready check (
    status <> 'published'
    or (
      published_at is not null
      and nullif(btrim(coalesce(cover_image_path, '')), '') is not null
      and nullif(btrim(coalesce(cover_image_alt, '')), '') is not null
      and author_display_name is not null
      and char_length(btrim(author_display_name)) between 2 and 80
      and jsonb_array_length(body_sections) between 1 and 40
    )
  )
);

create index idx_blog_public on content.blog_posts (status, published_at desc);
create index idx_blog_schedule on content.blog_posts (status, publish_at);
create index idx_blog_category on content.blog_posts (category_id, status);

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_trgm') then
    execute 'create index idx_blog_posts_title_trgm on content.blog_posts using gin (title gin_trgm_ops)';
    execute 'create index idx_blog_posts_excerpt_trgm on content.blog_posts using gin (excerpt gin_trgm_ops)';
  end if;
end $$;

create trigger trg_blog_posts_updated
  before update on content.blog_posts
  for each row execute function identity.touch_updated_at();

create table content.blog_post_versions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references content.blog_posts (id) on delete cascade,
  version int not null check (version >= 1),
  title text not null,
  excerpt text not null,
  cover_image_path text,
  cover_image_alt text,
  category_id uuid references library.categories (id) on delete set null,
  body_sections jsonb not null,
  author_display_name text,
  seo_title text,
  seo_description text,
  saved_by uuid references identity.accounts (id) on delete set null,
  saved_at timestamptz not null default now(),
  published_at timestamptz,
  unique (post_id, version)
);

create index idx_blog_versions_post on content.blog_post_versions (post_id, version desc);

create table content.blog_post_tags (
  post_id uuid not null references content.blog_posts (id) on delete cascade,
  tag_id uuid not null references library.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);

create index idx_blog_post_tags_tag on content.blog_post_tags (tag_id);

-- ---------------------------------------------------------------- RLS and grants
alter table content.blog_posts enable row level security;
alter table content.blog_posts force row level security;
alter table content.blog_post_versions enable row level security;
alter table content.blog_post_versions force row level security;
alter table content.blog_post_tags enable row level security;
alter table content.blog_post_tags force row level security;

revoke all on content.blog_posts from public;
revoke all on content.blog_posts from anon;
revoke all on content.blog_posts from authenticated;
revoke all on content.blog_post_versions from public;
revoke all on content.blog_post_versions from anon;
revoke all on content.blog_post_versions from authenticated;
revoke all on content.blog_post_tags from public;
revoke all on content.blog_post_tags from anon;
revoke all on content.blog_post_tags from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant select on content.blog_posts, content.blog_post_tags to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on content.blog_posts, content.blog_post_versions, content.blog_post_tags to authenticated';
  end if;
end $$;

create policy blog_posts_public_read on content.blog_posts
  for select using (
    status = 'published'
    and deleted_at is null
    and published_at is not null
    and published_at <= now()
  );

create policy blog_posts_staff_read on content.blog_posts
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

create policy blog_post_versions_staff_read on content.blog_post_versions
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

create policy blog_post_tags_public_read on content.blog_post_tags
  for select using (exists (
    select 1 from content.blog_posts p
    where p.id = post_id
      and p.status = 'published'
      and p.deleted_at is null
      and p.published_at is not null
      and p.published_at <= now()
  ));

create policy blog_post_tags_staff_read on content.blog_post_tags
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

-- ---------------------------------------------------------------- guards and validators
create or replace function content.require_blog_manager()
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

  if not identity.is_staff(array['admin', 'content_manager']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

revoke all on function content.require_blog_manager() from public;
revoke all on function content.require_blog_manager() from anon, authenticated;

create or replace function content.check_blog_sections(p_sections jsonb)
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
    raise exception 'Body sections must be a list.' using errcode = '22023';
  end if;

  if jsonb_array_length(p_sections) < 1 or jsonb_array_length(p_sections) > 40 then
    raise exception 'Body sections must have 1–40 sections.' using errcode = '22023';
  end if;

  for v_section in select value from jsonb_array_elements(p_sections) loop
    if jsonb_typeof(v_section) <> 'object' then
      raise exception 'Each body section must be an object.' using errcode = '22023';
    end if;

    v_heading := btrim(coalesce(v_section ->> 'heading', ''));
    if char_length(v_heading) > 140 then
      raise exception 'Section heading must be at most 140 characters.' using errcode = '22023';
    end if;
    if position('<' in v_heading) > 0 or position('>' in v_heading) > 0 then
      raise exception 'Raw HTML is not accepted.' using errcode = '22023';
    end if;

    v_paragraphs := 0;
    if v_section ? 'paragraphs' and jsonb_typeof(v_section -> 'paragraphs') <> 'null' then
      if jsonb_typeof(v_section -> 'paragraphs') <> 'array' then
        raise exception 'Paragraphs must be a list.' using errcode = '22023';
      end if;
      v_paragraphs := jsonb_array_length(v_section -> 'paragraphs');
      for v_paragraph in select value from jsonb_array_elements_text(v_section -> 'paragraphs') loop
        if btrim(v_paragraph) = '' or char_length(v_paragraph) > 2000 then
          raise exception 'Paragraphs must be 1–2,000 characters.' using errcode = '22023';
        end if;
        if position('<' in v_paragraph) > 0 or position('>' in v_paragraph) > 0 then
          raise exception 'Raw HTML is not accepted.' using errcode = '22023';
        end if;
      end loop;
    end if;

    v_bullets := 0;
    if v_section ? 'bullets' and jsonb_typeof(v_section -> 'bullets') <> 'null' then
      if jsonb_typeof(v_section -> 'bullets') <> 'array' then
        raise exception 'Bullets must be a list.' using errcode = '22023';
      end if;
      v_bullets := jsonb_array_length(v_section -> 'bullets');
      for v_bullet in select value from jsonb_array_elements_text(v_section -> 'bullets') loop
        if btrim(v_bullet) = '' or char_length(v_bullet) > 300 then
          raise exception 'Bullets must be 1–300 characters.' using errcode = '22023';
        end if;
        if position('<' in v_bullet) > 0 or position('>' in v_bullet) > 0 then
          raise exception 'Raw HTML is not accepted.' using errcode = '22023';
        end if;
      end loop;
    end if;

    if v_paragraphs = 0 and v_bullets = 0 then
      raise exception 'Each section needs at least one paragraph or bullet.' using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke all on function content.check_blog_sections(jsonb) from public;
revoke all on function content.check_blog_sections(jsonb) from anon, authenticated;

create or replace function content.replace_blog_tags(p_post_id uuid, p_tag_slugs text[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text;
  v_tag_id uuid;
  v_count int := 0;
  v_clean text[] := '{}';
begin
  if p_tag_slugs is not null then
    foreach v_slug in array p_tag_slugs loop
      v_slug := lower(btrim(coalesce(v_slug, '')));
      if v_slug = '' then
        continue;
      end if;
      v_count := v_count + 1;
      if v_count > 8 then
        raise exception 'Choose at most 8 tags.' using errcode = '22023';
      end if;
      select id into v_tag_id from library.tags where slug = v_slug and is_active;
      if v_tag_id is null then
        raise exception 'Choose valid active tags: %', v_slug using errcode = '22023';
      end if;
      if not (v_slug = any(v_clean)) then
        v_clean := array_append(v_clean, v_slug);
      end if;
    end loop;
  end if;

  delete from content.blog_post_tags where post_id = p_post_id;

  foreach v_slug in array v_clean loop
    select id into v_tag_id from library.tags where slug = v_slug;
    insert into content.blog_post_tags (post_id, tag_id)
    values (p_post_id, v_tag_id)
    on conflict do nothing;
  end loop;
end;
$$;

revoke all on function content.replace_blog_tags(uuid, text[]) from public;
revoke all on function content.replace_blog_tags(uuid, text[]) from anon, authenticated;

create or replace function content.append_blog_version(p_post content.blog_posts, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into content.blog_post_versions (
    post_id, version, title, excerpt, cover_image_path, cover_image_alt, category_id,
    body_sections, author_display_name, seo_title, seo_description, saved_by,
    published_at
  ) values (
    p_post.id, p_post.version, p_post.title, p_post.excerpt, p_post.cover_image_path,
    p_post.cover_image_alt, p_post.category_id, p_post.body_sections,
    p_post.author_display_name, p_post.seo_title, p_post.seo_description, p_actor,
    case when p_post.status = 'published' and p_post.published_at <= now() then p_post.published_at end
  );
end;
$$;

revoke all on function content.append_blog_version(content.blog_posts, uuid) from public;
revoke all on function content.append_blog_version(content.blog_posts, uuid) from anon, authenticated;

-- ---------------------------------------------------------------- post writes
create or replace function content.create_blog_post(
  p_slug text,
  p_title text,
  p_excerpt text,
  p_category_id uuid,
  p_cover_image_path text,
  p_cover_image_alt text,
  p_body_sections jsonb,
  p_author_display_name text,
  p_seo_title text,
  p_seo_description text,
  p_tag_slugs text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_blog_manager();
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_title text := btrim(coalesce(p_title, ''));
  v_excerpt text := btrim(coalesce(p_excerpt, ''));
  v_cover text := nullif(btrim(coalesce(p_cover_image_path, '')), '');
  v_alt text := nullif(btrim(coalesce(p_cover_image_alt, '')), '');
  v_author text := nullif(btrim(coalesce(p_author_display_name, '')), '');
  v_seo_title text := nullif(btrim(coalesce(p_seo_title, '')), '');
  v_seo_desc text := nullif(btrim(coalesce(p_seo_description, '')), '');
  v_id uuid;
  v_row content.blog_posts%rowtype;
begin
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 3 and 100 then
    raise exception 'Slug must be 3–100 lowercase letters, numbers or single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_title) not between 5 and 140 then
    raise exception 'Title must be 5–140 characters.' using errcode = '22023';
  end if;
  if char_length(v_excerpt) not between 20 and 320 then
    raise exception 'Excerpt must be 20–320 characters.' using errcode = '22023';
  end if;
  if p_category_id is not null and not exists (
    select 1 from library.categories where id = p_category_id and is_active
  ) then
    raise exception 'Choose an active Library category.' using errcode = '22023';
  end if;
  if v_cover is not null and (
    v_cover !~ '^(/images/[A-Za-z0-9._/-]+|blog/covers/[A-Za-z0-9._/-]+)$' or v_cover like '%..%'
  ) then
    raise exception 'Choose a valid cover image path.' using errcode = '22023';
  end if;
  if v_alt is not null and char_length(v_alt) > 300 then
    raise exception 'Cover alt text must be at most 300 characters.' using errcode = '22023';
  end if;
  if v_author is not null and char_length(v_author) not between 2 and 80 then
    raise exception 'Author name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_seo_title is not null and char_length(v_seo_title) > 160 then
    raise exception 'SEO title must be at most 160 characters.' using errcode = '22023';
  end if;
  if v_seo_desc is not null and char_length(v_seo_desc) > 160 then
    raise exception 'SEO description must be at most 160 characters.' using errcode = '22023';
  end if;

  perform content.check_blog_sections(p_body_sections);

  insert into content.blog_posts (
    slug, title, excerpt, cover_image_path, cover_image_alt, category_id, body_sections,
    status, author_display_name, seo_title, seo_description, version, created_by, updated_by
  ) values (
    v_slug, v_title, v_excerpt, v_cover, v_alt, p_category_id, p_body_sections,
    'draft', v_author, v_seo_title, v_seo_desc, 1, v_actor, v_actor
  )
  returning id into v_id;

  perform content.replace_blog_tags(v_id, p_tag_slugs);

  select * into v_row from content.blog_posts where id = v_id;
  perform content.append_blog_version(v_row, v_actor);

  perform admin.record_audit(
    'blog.post_created',
    'blog_post',
    v_id::text,
    null,
    jsonb_build_object('slug', v_slug, 'title', v_title, 'status', 'draft')
  );

  return v_id;
end;
$$;

revoke all on function content.create_blog_post(
  text, text, text, uuid, text, text, jsonb, text, text, text, text[]
) from public;
revoke all on function content.create_blog_post(
  text, text, text, uuid, text, text, jsonb, text, text, text, text[]
) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function content.create_blog_post(
      text, text, text, uuid, text, text, jsonb, text, text, text, text[]
    ) to authenticated';
  end if;
end $$;

create or replace function content.update_blog_post(
  p_id uuid,
  p_slug text,
  p_title text,
  p_excerpt text,
  p_category_id uuid,
  p_cover_image_path text,
  p_cover_image_alt text,
  p_body_sections jsonb,
  p_author_display_name text,
  p_seo_title text,
  p_seo_description text,
  p_tag_slugs text[] default '{}'
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_blog_manager();
  v_before content.blog_posts%rowtype;
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_title text := btrim(coalesce(p_title, ''));
  v_excerpt text := btrim(coalesce(p_excerpt, ''));
  v_cover text := nullif(btrim(coalesce(p_cover_image_path, '')), '');
  v_alt text := nullif(btrim(coalesce(p_cover_image_alt, '')), '');
  v_author text := nullif(btrim(coalesce(p_author_display_name, '')), '');
  v_seo_title text := nullif(btrim(coalesce(p_seo_title, '')), '');
  v_seo_desc text := nullif(btrim(coalesce(p_seo_description, '')), '');
  v_row content.blog_posts%rowtype;
begin
  select * into v_before from content.blog_posts where id = p_id and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 3 and 100 then
    raise exception 'Slug must be 3–100 lowercase letters, numbers or single hyphens.' using errcode = '22023';
  end if;
  if v_before.published_at is not null and v_slug <> v_before.slug then
    raise exception 'The slug cannot change after the first publish.' using errcode = '55000';
  end if;
  if v_before.status = 'published' and p_category_id is null then
    raise exception 'Choose a category before publishing.' using errcode = '22023';
  end if;
  if char_length(v_title) not between 5 and 140 then
    raise exception 'Title must be 5–140 characters.' using errcode = '22023';
  end if;
  if char_length(v_excerpt) not between 20 and 320 then
    raise exception 'Excerpt must be 20–320 characters.' using errcode = '22023';
  end if;
  if p_category_id is not null and not exists (
    select 1 from library.categories where id = p_category_id and is_active
  ) then
    raise exception 'Choose an active Library category.' using errcode = '22023';
  end if;
  if v_cover is not null and (
    v_cover !~ '^(/images/[A-Za-z0-9._/-]+|blog/covers/[A-Za-z0-9._/-]+)$' or v_cover like '%..%'
  ) then
    raise exception 'Choose a valid cover image path.' using errcode = '22023';
  end if;
  if v_alt is not null and char_length(v_alt) > 300 then
    raise exception 'Cover alt text must be at most 300 characters.' using errcode = '22023';
  end if;
  if v_author is not null and char_length(v_author) not between 2 and 80 then
    raise exception 'Author name must be 2–80 characters.' using errcode = '22023';
  end if;
  if v_seo_title is not null and char_length(v_seo_title) > 160 then
    raise exception 'SEO title must be at most 160 characters.' using errcode = '22023';
  end if;
  if v_seo_desc is not null and char_length(v_seo_desc) > 160 then
    raise exception 'SEO description must be at most 160 characters.' using errcode = '22023';
  end if;

  perform content.check_blog_sections(p_body_sections);

  update content.blog_posts
  set slug = v_slug,
      title = v_title,
      excerpt = v_excerpt,
      category_id = p_category_id,
      cover_image_path = v_cover,
      cover_image_alt = v_alt,
      body_sections = p_body_sections,
      author_display_name = v_author,
      seo_title = v_seo_title,
      seo_description = v_seo_desc,
      version = v_before.version + 1,
      updated_by = v_actor
  where id = p_id;

  perform content.replace_blog_tags(p_id, p_tag_slugs);

  select * into v_row from content.blog_posts where id = p_id;
  perform content.append_blog_version(v_row, v_actor);

  perform admin.record_audit(
    'blog.post_updated',
    'blog_post',
    p_id::text,
    jsonb_build_object('slug', v_before.slug, 'title', v_before.title, 'version', v_before.version),
    jsonb_build_object('slug', v_slug, 'title', v_title, 'version', v_row.version,
                       'tags', coalesce(p_tag_slugs, '{}'))
  );
end;
$$;

revoke all on function content.update_blog_post(
  uuid, text, text, text, uuid, text, text, jsonb, text, text, text, text[]
) from public;
revoke all on function content.update_blog_post(
  uuid, text, text, text, uuid, text, text, jsonb, text, text, text, text[]
) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function content.update_blog_post(
      uuid, text, text, text, uuid, text, text, jsonb, text, text, text, text[]
    ) to authenticated';
  end if;
end $$;

create or replace function content.set_blog_status(
  p_id uuid,
  p_action text,
  p_publish_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_blog_manager();
  v_row content.blog_posts%rowtype;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_when timestamptz;
  v_live boolean;
  v_audit_action text;
begin
  select * into v_row from content.blog_posts where id = p_id and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_action = 'publish' or v_action = 'schedule' then
    if v_row.status <> 'draft' then
      raise exception 'Only a draft post can be published or scheduled.' using errcode = '55000';
    end if;
    if v_row.category_id is null then
      raise exception 'Choose a category before publishing.' using errcode = '22023';
    end if;
    if nullif(btrim(coalesce(v_row.cover_image_path, '')), '') is null
       or nullif(btrim(coalesce(v_row.cover_image_alt, '')), '') is null then
      raise exception 'A cover image with alt text is required before publishing.' using errcode = '22023';
    end if;
    if v_row.author_display_name is null
       or char_length(btrim(v_row.author_display_name)) not between 2 and 80 then
      raise exception 'An author display name is required before publishing.' using errcode = '22023';
    end if;
    perform content.check_blog_sections(v_row.body_sections);

    v_when := coalesce(p_publish_at, now());
    if v_action = 'schedule' and p_publish_at is null then
      raise exception 'Choose a publication time to schedule.' using errcode = '22023';
    end if;
    if p_publish_at is not null and p_publish_at <= now() and v_action = 'schedule' then
      raise exception 'A scheduled time must be in the future.' using errcode = '22023';
    end if;
    v_live := v_when <= now();

    update content.blog_posts
    set status = 'published',
        publish_at = v_when,
        published_at = v_when,
        updated_by = v_actor
    where id = p_id;
    v_audit_action := case when v_live then 'blog.post_published' else 'blog.post_scheduled' end;

    perform admin.record_audit(
      v_audit_action,
      'blog_post',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', 'published', 'publish_at', v_when)
    );
    return;
  end if;

  if v_action = 'unpublish' then
    if v_row.status <> 'published' then
      raise exception 'Only a published post can be unpublished.' using errcode = '55000';
    end if;

    update content.blog_posts
    set status = 'draft',
        publish_at = null,
        published_at = null,
        updated_by = v_actor
    where id = p_id;

    perform admin.record_audit(
      'blog.post_unpublished',
      'blog_post',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', 'draft')
    );
    return;
  end if;

  if v_action = 'archive' then
    if v_row.status = 'archived' then
      raise exception 'This post is already archived.' using errcode = '55000';
    end if;

    update content.blog_posts
    set status = 'archived',
        publish_at = null,
        published_at = null,
        updated_by = v_actor
    where id = p_id;

    perform admin.record_audit(
      'blog.post_archived',
      'blog_post',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', 'archived')
    );
    return;
  end if;

  if v_action = 'restore' then
    if v_row.status <> 'archived' then
      raise exception 'Only an archived post can be restored to draft.' using errcode = '55000';
    end if;

    update content.blog_posts
    set status = 'draft',
        publish_at = null,
        published_at = null,
        updated_by = v_actor
    where id = p_id;

    perform admin.record_audit(
      'blog.post_restored',
      'blog_post',
      p_id::text,
      jsonb_build_object('status', v_row.status),
      jsonb_build_object('status', 'draft')
    );
    return;
  end if;

  if v_action = 'delete_draft' then
    if v_row.status <> 'draft' or v_row.published_at is not null then
      raise exception 'Only a draft that was never published can be deleted.' using errcode = '55000';
    end if;

    delete from content.blog_posts where id = p_id;

    perform admin.record_audit(
      'blog.post_deleted',
      'blog_post',
      p_id::text,
      jsonb_build_object('slug', v_row.slug, 'title', v_row.title),
      null
    );
    return;
  end if;

  raise exception 'Choose publish, schedule, unpublish, archive, restore or delete_draft.' using errcode = '22023';
end;
$$;

revoke all on function content.set_blog_status(uuid, text, timestamptz) from public;
revoke all on function content.set_blog_status(uuid, text, timestamptz) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function content.set_blog_status(uuid, text, timestamptz) to authenticated';
  end if;
end $$;

create or replace function content.rollback_blog_post(p_id uuid, p_version int)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := content.require_blog_manager();
  v_post content.blog_posts%rowtype;
  v_ver content.blog_post_versions%rowtype;
  v_row content.blog_posts%rowtype;
begin
  select * into v_post from content.blog_posts where id = p_id and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select * into v_ver from content.blog_post_versions where post_id = p_id and version = p_version;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  perform content.check_blog_sections(v_ver.body_sections);

  update content.blog_posts
  set title = v_ver.title,
      excerpt = v_ver.excerpt,
      cover_image_path = v_ver.cover_image_path,
      cover_image_alt = v_ver.cover_image_alt,
      category_id = v_ver.category_id,
      body_sections = v_ver.body_sections,
      author_display_name = v_ver.author_display_name,
      seo_title = v_ver.seo_title,
      seo_description = v_ver.seo_description,
      version = v_post.version + 1,
      updated_by = v_actor
  where id = p_id;

  select * into v_row from content.blog_posts where id = p_id;
  perform content.append_blog_version(v_row, v_actor);

  perform admin.record_audit(
    'blog.post_rollback',
    'blog_post',
    p_id::text,
    jsonb_build_object('version', v_post.version, 'title', v_post.title),
    jsonb_build_object('restored_from', p_version, 'version', v_row.version, 'title', v_row.title)
  );
end;
$$;

revoke all on function content.rollback_blog_post(uuid, int) from public;
revoke all on function content.rollback_blog_post(uuid, int) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function content.rollback_blog_post(uuid, int) to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- import the three existing posts
-- The compiled file carried three posts (the spec text says four); every existing slug is imported
-- once as a published post at version 1 with the same public date, image and text.
do $$
declare
  v_post_id uuid;
  v_post content.blog_posts%rowtype;
begin
  insert into content.blog_posts (
    slug, title, excerpt, cover_image_path, cover_image_alt, category_id, body_sections,
    status, publish_at, published_at, author_display_name, seo_title, seo_description, version
  ) values (
    'ai-tools-every-student-should-know',
    '5 AI Tools Every Student Should Know',
    'AI tools can save you time on research, writing and practice. Here are five kinds of tool worth learning, and how to use each one without letting it do your thinking.',
    '/images/blog-ai-tools.jpg',
    'Students working on laptops together in a classroom',
    null,
    $j$[
      {"paragraphs":["AI tools are now part of most study routines. The useful question is not whether to use them, but which ones to use and how to keep your own judgement in the work.","These five kinds of tool cover most of what a student needs. Each one has a clear job and a clear risk."]},
      {"heading":"1. A chat assistant for first drafts and explanations","paragraphs":["A chat assistant such as ChatGPT, Claude or Gemini can explain a hard idea in simpler words, give you an example, or act as a practice partner. Ask it to explain a topic to you, then try to explain it back in your own words.","The risk is accepting an answer that sounds right. Chat assistants can state wrong facts with full confidence. Check every fact that matters against a source you trust."]},
      {"heading":"2. A research summariser for long reading","paragraphs":["Tools that summarise documents help you get through a long report or paper quickly. They are good at giving you a map of the text before you read the parts that matter.","Never cite a summary as if you read the source. Use the summary to decide what to read, then read it."]},
      {"heading":"3. A code assistant for practice and debugging","paragraphs":["If you are learning to code, an assistant that explains an error message or suggests a fix is a patient tutor. It is most useful when you ask why, not only what.","Do not paste code you do not understand into a project. Type it yourself, run it, then change one line and see what breaks."]},
      {"heading":"4. A design or slide helper for faster layout","paragraphs":["Layout and slide tools can turn rough notes into a clean structure in minutes. They remove the empty-page problem.","Your content still decides the quality. Use the tool for the frame, then rewrite the words on each slide in your own voice."]},
      {"heading":"5. A flashcard or quiz generator for recall practice","paragraphs":["Tools that turn your notes into questions help you test yourself instead of rereading. Recall practice is one of the strongest study methods we have.","Check the generated questions for errors before you drill them. A wrong card teaches the wrong answer well."]},
      {"heading":"Use them, do not hide behind them","paragraphs":["AI tools save time on the parts of study that are mechanical: formatting, searching, summarising, checking syntax. They do not replace understanding, and they cannot sit your exam.","A simple rule: if you cannot explain the result without the tool open, you are not finished yet."]}
    ]$j$::jsonb,
    'published', '2026-12-10T00:00:00Z', '2026-12-10T00:00:00Z',
    'SkillNation Team', null, null, 1
  )
  on conflict (slug) do nothing
  returning id into v_post_id;

  if v_post_id is not null then
    select * into v_post from content.blog_posts where id = v_post_id;
    perform content.append_blog_version(v_post, null);

    insert into content.blog_posts (
      slug, title, excerpt, cover_image_path, cover_image_alt, category_id, body_sections,
      status, publish_at, published_at, author_display_name, seo_title, seo_description, version
    ) values (
      'build-a-career-in-tech',
      'How to Build a Successful Career in Tech',
      'A tech career is built from a few repeatable steps: pick one skill, prove it with work, and keep showing up. Here is a plan you can start this week.',
      '/images/blog-career-tech.jpg',
      'Two professionals reviewing code at a desk',
      null,
      $j$[
        {"paragraphs":["People often ask which tech role is best. The better question is which role fits the work you enjoy doing for hours. The steps below turn that answer into a plan."]},
        {"heading":"Step 1: pick one skill and finish it","paragraphs":["Design, front-end development, data, marketing and project work all hire. Choose one and stay with it long enough to be useful. A finished course and a finished project beat five half-finished ones.","Give yourself a short, fixed period — for example, eight to twelve weeks — and pick a course that ends with a project you can show."]},
        {"heading":"Step 2: build things, not only notes","paragraphs":["Employers hire evidence. Every skill you learn should produce something you can open in a browser or send as a link: a page, a small app, a report, a campaign plan.","Small finished work is stronger than large unfinished work. Two simple projects with a clear purpose show more than one half-built idea."]},
        {"heading":"Step 3: write down what you did","paragraphs":["For each project, keep a short note of the problem, what you built, and what you would change next time. This becomes your portfolio text, your interview answers and your proof of progress."]},
        {"heading":"Step 4: meet people doing the work","paragraphs":["Most first roles come through people who have seen your work. Join a community in your field, ask for feedback on a project, and help others with what you have already learned.","Feedback from someone doing the work is worth more than another tutorial."]},
        {"heading":"Step 5: apply before you feel ready","paragraphs":["You will rarely feel ready. Apply when you can show one project and explain your choices. Rejection gives you information: the skill that was missing, the wording that did not land, the role that was wrong.","Treat the first role as a starting point. The skills that get you in are rarely the skills that grow your pay."]},
        {"heading":"The habit that carries the career","paragraphs":["Tech changes. People who keep learning stay valuable. Set aside regular time each week to study, build and read, and protect it the way you protect a meeting.","Start this week with one skill, one project and one person to ask for feedback. That is enough for a first step."]}
      ]$j$::jsonb,
      'published', '2026-12-08T00:00:00Z', '2026-12-08T00:00:00Z',
      'SkillNation Team', null, null, 1
    )
    on conflict (slug) do nothing
    returning id into v_post_id;

    if v_post_id is not null then
      select * into v_post from content.blog_posts where id = v_post_id;
      perform content.append_blog_version(v_post, null);

      insert into content.blog_posts (
        slug, title, excerpt, cover_image_path, cover_image_alt, category_id, body_sections,
        status, publish_at, published_at, author_display_name, seo_title, seo_description, version
      ) values (
        'future-of-online-learning',
        'The Future of Online Learning in 2027',
        'Online learning is moving away from long video libraries and towards short lessons, visible progress and proof of skill. These are the changes learners should expect next year.',
        '/images/blog-future-learning.jpg',
        'A learner studying online with a laptop and notebook',
        null,
        $j$[
          {"paragraphs":["The first wave of online learning put courses on the internet. The next wave is about making that learning work: shorter lessons, better practice and proof that the skill is real.","Here is what we expect to matter in 2027."]},
          {"heading":"Short lessons that fit a work day","paragraphs":["Long video libraries have a completion problem. Lessons that run for five to ten minutes, with a clear task at the end, are easier to finish and easier to remember.","Expect more courses to be built around a single skill per lesson, with the practice at the centre and the video as support."]},
          {"heading":"Practice over watching","paragraphs":["Watching someone work is not the same as doing the work. Courses are adding exercises, projects and review steps because that is where the learning happens.","A course that ends with something you built is worth more to you than a course that ends with a certificate alone."]},
          {"heading":"AI as a tutor, not a shortcut","paragraphs":["AI is becoming a study partner: it explains, questions and gives feedback at any hour. Used well, it makes practice easier to get and easier to repeat.","The risk is the same as in any shortcut. Learners who let a tool do the thinking lose the skill they came for. The best courses will teach how to use these tools honestly."]},
          {"heading":"Proof of skill travels with you","paragraphs":["Certificates still help, but a portfolio travels further. Expect more platforms to keep your projects, your progress and your public work in one place you can share with an employer."]},
          {"heading":"Local content, global reach","paragraphs":["Learners want examples from their own market, priced in their own currency, and taught by people who know it. Courses made for a local context are growing, and they travel well when the skill is universal."]},
          {"heading":"What this means for you","paragraphs":["Choose courses that give you practice, feedback and something to show. Finish them. Then take the next one.","The tools will keep changing. The habit of learning steadily is the part that lasts."]}
        ]$j$::jsonb,
        'published', '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z',
        'SkillNation Team', null, null, 1
      )
      on conflict (slug) do nothing
      returning id into v_post_id;

      if v_post_id is not null then
        select * into v_post from content.blog_posts where id = v_post_id;
        perform content.append_blog_version(v_post, null);
      end if;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------- lesson resource rules (R5)
-- F06 narrows downloadable lesson resources to PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX or ZIP and
-- 50 MB. Replace the upload functions from 20261216110000 with the narrower resource allow-list.

create or replace function media.request_asset(
  p_kind text,
  p_name text,
  p_content_type text,
  p_size bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := media.require_author();
  v_kind media.asset_kind;
  v_name text := btrim(coalesce(p_name, ''));
  v_type text := lower(btrim(coalesce(p_content_type, '')));
  v_limit bigint;
  v_ext text;
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  begin
    v_kind := p_kind::media.asset_kind;
  exception when others then
    raise exception 'validation_failed' using errcode = '22023', detail = 'kind';
  end;

  if char_length(v_name) < 1 or char_length(v_name) > 120 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'name';
  end if;

  if v_kind = 'image' then
    if v_type not in ('image/jpeg', 'image/png', 'image/webp') then
      raise exception 'validation_failed' using errcode = '22023', detail = 'content_type';
    end if;
    v_limit := 5242880;
  elsif v_kind = 'audio' then
    if v_type not in (
      'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac',
      'audio/ogg', 'audio/opus', 'audio/wav', 'audio/x-wav', 'audio/wave'
    ) then
      raise exception 'validation_failed' using errcode = '22023', detail = 'content_type';
    end if;
    v_limit := 52428800;
  else
    if v_type not in (
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/zip',
      'application/x-zip-compressed'
    ) then
      raise exception 'validation_failed' using errcode = '22023', detail = 'content_type';
    end if;
    v_limit := 52428800;
  end if;

  if p_size is null or p_size < 1 or p_size > v_limit then
    raise exception 'validation_failed' using errcode = '22023', detail = 'size';
  end if;

  v_ext := lower(substring(v_name from '\.([a-z0-9]{1,10})$'));
  if v_ext is null then
    v_ext := case v_kind
      when 'image' then 'img'
      when 'audio' then 'mp3'
      else 'bin'
    end;
  end if;
  v_path := v_actor::text || '/' || v_id::text || '.' || v_ext;

  insert into media.assets (id, owner_account_id, kind, original_name, content_type, declared_size_bytes, storage_path)
  values (v_id, v_actor, v_kind, v_name, v_type, p_size, v_path);

  return jsonb_build_object(
    'id', v_id, 'kind', v_kind, 'status', 'pending', 'path', v_path,
    'declaredSizeBytes', p_size, 'contentType', v_type
  );
end;
$$;

create or replace function media.confirm_asset(
  p_id uuid,
  p_size bigint,
  p_content_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := media.require_author();
  v_asset media.assets;
  v_type text := lower(btrim(coalesce(p_content_type, '')));
  v_limit bigint;
  v_reason text;
begin
  select * into v_asset
  from media.assets a
  where a.id = p_id and a.owner_account_id = v_actor
  for update;

  if not found then
    raise exception 'asset_not_found' using errcode = '42501';
  end if;

  if v_asset.status <> 'pending' then
    return jsonb_build_object(
      'status', v_asset.status,
      'path', case when v_asset.status = 'ready' then v_asset.storage_path end,
      'sizeBytes', v_asset.confirmed_size_bytes,
      'reason', v_asset.rejection_reason
    );
  end if;

  v_limit := case v_asset.kind
    when 'image' then 5242880
    else 52428800
  end;

  if p_size is null or p_size < 1 then
    v_reason := 'The upload did not arrive.';
  elsif p_size > v_limit then
    v_reason := case v_asset.kind
      when 'image' then 'Images are limited to 5 MB.'
      when 'audio' then 'Audio files are limited to 50 MB.'
      else 'Resources are limited to 50 MB.'
    end;
  elsif v_type = '' then
    v_reason := 'The uploaded file has no content type.';
  elsif v_asset.kind = 'image' and v_type not in ('image/jpeg', 'image/png', 'image/webp') then
    v_reason := 'Images must be JPEG, PNG or WebP.';
  elsif v_asset.kind = 'audio' and v_type not in (
    'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac',
    'audio/ogg', 'audio/opus', 'audio/wav', 'audio/x-wav', 'audio/wave'
  ) then
    v_reason := 'Audio files must be MP3, M4A, AAC, Ogg or WAV.';
  elsif v_asset.kind = 'resource' and v_type not in (
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-zip-compressed'
  ) then
    v_reason := 'That file type cannot be shared as a resource.';
  end if;

  if v_reason is not null then
    update media.assets
    set status = 'rejected',
        rejection_reason = v_reason,
        confirmed_size_bytes = p_size
    where id = p_id;

    return jsonb_build_object('status', 'rejected', 'path', null, 'sizeBytes', p_size, 'reason', v_reason);
  end if;

  update media.assets
  set status = 'ready',
      content_type = v_type,
      confirmed_size_bytes = p_size,
      confirmed_at = now()
  where id = p_id;

  return jsonb_build_object(
    'status', 'ready',
    'path', v_asset.storage_path,
    'sizeBytes', p_size,
    'reason', null
  );
end;
$$;
