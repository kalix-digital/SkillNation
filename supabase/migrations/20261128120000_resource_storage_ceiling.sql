-- 0030 resource storage ceiling
--
-- P10-4 follow-up (SN-UPL-001 D13). SN-FS-CM-001 s7 allows a 200 MB resource, but the project's
-- storage plan caps a single object at 52 428 800 bytes (50 MiB) and refuses anything larger with
-- `413 EntityTooLarge` at the signed PUT. `media.request_asset` used to admit the whole 200 MB, so a
-- 50-200 MB resource passed validation, received a signed upload URL and then failed at the upload
-- with a provider error the author could not act on.
--
-- The effective ceiling is now the lower of the two: the product rule and the storage plan. An
-- oversized resource is refused here with `22023` and `detail = 'size'`, before any asset row or
-- signed URL exists. `modules/media/application/rules.ts` holds the same 50 MiB figure for the
-- intent, and `media.confirm_asset` re-checks what actually landed against it.
--
-- This replaces the two functions; their execute grants are unchanged by `create or replace`.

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
    -- 50 MiB: the storage plan's object ceiling, lower than s7's 200 MB (SN-UPL-001 D13).
    v_limit := 52428800;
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

  -- The same effective ceiling as `request_asset`: 5 MB for an image, 50 MiB for a resource.
  v_limit := case when v_asset.kind = 'image' then 5242880 else 52428800 end;

  if p_size is null or p_size < 1 then
    v_reason := 'The upload did not arrive.';
  elsif p_size > v_limit then
    v_reason := case
      when v_asset.kind = 'image' then 'Images are limited to 5 MB.'
      else 'Resources are limited to 50 MB.'
    end;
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
