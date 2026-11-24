-- 0028 media upload pipeline
--
-- P10-4 (SN-UPL-001). SN-FS-CM-001 F05/F06 let an author put a real file behind a lesson, and F24
-- only ever hands it out as a short-lived signed URL. The file itself lives in private object
-- storage (SN-SDD-001 s10); this migration adds the server's record of it, the states it moves
-- through, and the guard that decides who may ask.
--
-- The flow is intent -> direct upload -> confirmation at attach (SN-UPL-001 s4.3). Nothing here
-- talks to the storage provider: the path is reserved here, and the application-side storage adapter
-- issues the signed upload/download URLs with the service-role key.
--
-- Paths are generated here and never accepted from a client (SN-UPL-001 D3). A client-supplied path
-- is an overwrite and traversal vector (SN-SEC-001 s9), and the `<account>/<uuid>.<ext>` shape makes
-- an object's owner obvious from its key alone.

create schema if not exists media;

create type media.asset_kind as enum ('image', 'resource');
create type media.asset_status as enum ('pending', 'ready', 'rejected');

create table media.assets (
  id uuid primary key default gen_random_uuid(),
  owner_account_id uuid not null references identity.accounts (id) on delete cascade,
  kind media.asset_kind not null,
  original_name text not null check (char_length(original_name) between 1 and 120),
  content_type text not null check (char_length(content_type) between 3 and 120),
  declared_size_bytes bigint not null check (declared_size_bytes > 0),
  confirmed_size_bytes bigint check (confirmed_size_bytes is null or confirmed_size_bytes > 0),
  storage_path text not null unique,
  status media.asset_status not null default 'pending',
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  -- A rejected asset always says why, and a ready or pending one never carries a stale reason.
  constraint assets_rejection_reason
    check ((status = 'rejected') = (rejection_reason is not null))
);

create index idx_assets_owner on media.assets (owner_account_id, created_at desc);

create trigger trg_assets_updated
  before update on media.assets
  for each row execute function identity.touch_updated_at();

-- No client reads or writes the table directly: every path goes through a function that owns the
-- guard. RLS stays on with no policy so a future grant cannot quietly open the rows, and the table
-- privileges Supabase gives `authenticated` by default are removed explicitly.
alter table media.assets enable row level security;
revoke all on media.assets from public;
revoke all on media.assets from anon;
revoke all on media.assets from authenticated;

-- The capability gate: an approved instructor profile, or staff who author platform courses
-- (SN-FS-CM-001 s9). It mirrors the non-course-scoped half of `identity.can_author_course`, which
-- cannot be used here because an upload intent has no course yet.
create or replace function media.require_author()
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

  if not exists (
    select 1 from instructor.instructor_profiles ip
    where ip.account_id = v_actor and ip.status = 'approved'
  ) and not identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

-- POST /api/v1/uploads/intent (SN-API-050, SN-FS-CM-F05/F06). Validates the declared type and size
-- against SN-FS-CM-001 s7, reserves a path and returns it. The declaration is not trusted for ever:
-- `confirm_asset` re-checks what actually arrived, because a client can send any bytes to the signed
-- URL once it holds one.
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
    v_limit := 5242880; -- 5 MB (s7)
  else
    -- s7 allows "PDF/ZIP/Figma/other", so an allow-list would reject legitimate resources. The
    -- types a browser can execute on the application origin are refused instead (SN-UPL-001 D7,
    -- SN-SEC-001 s9), and the download is served as an attachment.
    if v_type in (
      'text/html', 'application/xhtml+xml', 'image/svg+xml', 'text/javascript',
      'application/javascript', 'application/ecmascript', 'text/ecmascript'
    ) then
      raise exception 'validation_failed' using errcode = '22023', detail = 'content_type';
    end if;
    if v_type not like '%/%' then
      raise exception 'validation_failed' using errcode = '22023', detail = 'content_type';
    end if;
    v_limit := 209715200; -- 200 MB (s7)
  end if;

  if p_size is null or p_size < 1 or p_size > v_limit then
    raise exception 'validation_failed' using errcode = '22023', detail = 'size';
  end if;

  v_ext := lower(substring(v_name from '\.([a-z0-9]{1,10})$'));
  if v_ext is null then
    v_ext := case when v_kind = 'image' then 'img' else 'bin' end;
  end if;
  v_path := v_actor::text || '/' || v_id::text || '.' || v_ext;

  insert into media.assets (id, owner_account_id, kind, original_name, content_type, declared_size_bytes, storage_path)
  values (v_id, v_actor, v_kind, v_name, v_type, p_size, v_path);

  return jsonb_build_object(
    'id', v_id,
    'kind', v_kind,
    'status', 'pending',
    'path', v_path,
    'declaredSizeBytes', p_size,
    'contentType', v_type
  );
end;
$$;

-- The asset a caller may confirm or attach: theirs, with the state and path the application needs
-- to stat the object. A foreign id is indistinguishable from a missing one (42501, not 404) so the
-- answer cannot be used to enumerate another author's uploads.
create or replace function media.asset(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := media.require_author();
  v_asset media.assets;
begin
  select * into v_asset
  from media.assets a
  where a.id = p_id and a.owner_account_id = v_actor;

  if not found then
    raise exception 'asset_not_found' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'id', v_asset.id,
    'kind', v_asset.kind,
    'status', v_asset.status,
    'path', v_asset.storage_path,
    'contentType', v_asset.content_type,
    'declaredSizeBytes', v_asset.declared_size_bytes,
    'confirmedSizeBytes', v_asset.confirmed_size_bytes,
    'rejectionReason', v_asset.rejection_reason
  );
end;
$$;

-- The confirmation step (SN-SDD-001 s10): the size and type the provider reports for the object that
-- landed are checked against s7 again, and the asset becomes `ready` or `rejected` with its reason.
-- Idempotent on an already-decided asset, so a retried attach cannot flip a decision.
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

  v_limit := case when v_asset.kind = 'image' then 5242880 else 209715200 end;

  if p_size is null or p_size < 1 then
    v_reason := 'The upload did not arrive.';
  elsif p_size > v_limit then
    v_reason := 'The file is larger than the limit for this kind of upload.';
  elsif v_type = '' then
    v_reason := 'The uploaded file has no content type.';
  elsif v_asset.kind = 'image' and v_type not in ('image/jpeg', 'image/png', 'image/webp') then
    v_reason := 'Images must be JPEG, PNG or WebP.';
  elsif v_asset.kind = 'resource' and v_type in (
    'text/html', 'application/xhtml+xml', 'image/svg+xml', 'text/javascript',
    'application/javascript', 'application/ecmascript', 'text/ecmascript'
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

-- The attach check: the storage path of a ready asset the caller owns, or null. The landlord of the
-- lesson column (the authoring adapter) writes this path only when it comes back non-null, so a
-- pending, rejected or foreign asset can never reach a lesson.
create or replace function media.ready_asset_path(p_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := media.require_author();
  v_path text;
begin
  select a.storage_path into v_path
  from media.assets a
  where a.id = p_id
    and a.owner_account_id = v_actor
    and a.status = 'ready';

  return v_path;
end;
$$;

revoke all on function media.require_author() from public;
revoke all on function media.require_author() from anon;
revoke all on function media.require_author() from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema media to authenticated';
    execute 'grant execute on function media.request_asset(text, text, text, bigint) to authenticated';
    execute 'grant execute on function media.asset(uuid) to authenticated';
    execute 'grant execute on function media.confirm_asset(uuid, bigint, text) to authenticated';
    execute 'grant execute on function media.ready_asset_path(uuid) to authenticated';
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function media.request_asset(text, text, text, bigint) from anon';
    execute 'revoke all on function media.asset(uuid) from anon';
    execute 'revoke all on function media.confirm_asset(uuid, bigint, text) from anon';
    execute 'revoke all on function media.ready_asset_path(uuid) from anon';
  end if;
end $$;
