-- Audio lessons (P8-45, 16 December 2026).
--
-- The learner's lesson page (P8-44) already draws an audio view for a protected media file
-- whose name ends in an audio extension, but until now nothing could create such a lesson:
-- a protected file was a YouTube id or nothing. This migration adds the missing half, on the
-- same columns the video form already uses, so an audio lesson is a protected media file:
--
--   catalogue.lesson_type  gains 'audio'
--   media.asset_kind       gains 'audio'
--   catalogue.lessons      gains audio_asset_id, so the editor can resend the upload reference
--                          on every save instead of a storage path only the server may write
--                          (the same rule image_asset_id and resource_asset_id follow).
--
-- The file itself lands in the file through the existing intent -> upload -> confirm flow
-- (SN-UPL-001); request_asset and confirm_asset are replaced below so an audio intent is
-- checked against the audio types and the audio size limit, and so an audio object that
-- arrives as something else is rejected at confirmation with its reason.
--
-- Audio types are the ones a browser can play in an <audio> element: MP3, M4A/AAC, Ogg/Vorbis
-- and Opus, and WAV. The storage plan caps one object at 50 MiB (52428800 bytes, SN-UPL-001
-- D13), and that cap is the audio limit too: an hour of MP3 at 128 kbps is about 58 MB, so a
-- 50 MB cap still admits most lessons, and anything larger is refused at the intent instead
-- of failing later at the signed PUT.
--
-- One lesson, one payload: the check below keeps an audio lesson's file in media_asset_id
-- with media_source 'protected', and keeps the other payload columns (body, image path,
-- resource) empty, so a lesson can never carry two kinds of content at once.

alter type catalogue.lesson_type add value if not exists 'audio';
alter type media.asset_kind add value if not exists 'audio';

alter table catalogue.lessons
  add column audio_asset_id uuid references media.assets (id) on delete set null;

alter table catalogue.lessons
  add constraint lessons_audio_payload
  check (
    lesson_type <> 'audio'
    or (
      media_source = 'protected'
      and nullif(btrim(coalesce(media_asset_id, '')), '') is not null
      and body_markdown is null
      and image_path is null
      and resource_path is null
      and resource_name is null
    )
  );

-- ---------------------------------------------------------------- the upload intent

-- Replaces the 20261128120000 version: the same checks for image and resource, plus audio.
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
    v_limit := 5242880; -- 5 MB (SN-FS-CM-001 s7)
  elsif v_kind = 'audio' then
    if v_type not in (
      'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac',
      'audio/ogg', 'audio/opus', 'audio/wav', 'audio/x-wav', 'audio/wave'
    ) then
      raise exception 'validation_failed' using errcode = '22023', detail = 'content_type';
    end if;
    v_limit := 52428800; -- 50 MiB: the storage plan's object ceiling (SN-UPL-001 D13)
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
    v_limit := 52428800; -- 50 MiB: the storage plan's object ceiling, lower than s7's 200 MB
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
    'id', v_id,
    'kind', v_kind,
    'status', 'pending',
    'path', v_path,
    'declaredSizeBytes', p_size,
    'contentType', v_type
  );
end;
$$;

-- ---------------------------------------------------------------- confirmation at attach

-- Replaces the 20261128120000 version: the same checks, plus the audio type check, so an
-- object that arrives as a different kind of file is rejected with its reason instead of
-- being attached to an audio lesson.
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

  -- The same effective ceilings as `request_asset`.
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

-- ---------------------------------------------------------------- the F12 submission rule

-- Replaces the 20261129130000 version with one added line: an audio lesson is ready when its
-- protected file is stored, the same reading the video rule makes of a YouTube id.
create or replace function catalogue.validate_course_readiness(p_course uuid)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_course catalogue.courses;
  v_outcomes jsonb;
  v_outcome jsonb;
begin
  select * into v_course from catalogue.courses where id = p_course;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_outcomes := coalesce(v_course.outcomes, '[]'::jsonb);

  if jsonb_typeof(v_outcomes) <> 'array'
     or jsonb_array_length(v_outcomes) < 1
     or jsonb_array_length(v_outcomes) > 12 then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'outcomes';
  end if;

  for v_outcome in select * from jsonb_array_elements(v_outcomes) loop
    if jsonb_typeof(v_outcome) <> 'string'
       or btrim(v_outcome #>> '{}') = ''
       or char_length(v_outcome #>> '{}') > 120 then
      raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
        hint = 'outcomes';
    end if;
  end loop;

  if nullif(btrim(coalesce(v_course.thumbnail_path, '')), '') is null then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'thumbnail';
  end if;

  if not exists (select 1 from catalogue.chapters ch where ch.course_id = p_course) then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'chapters';
  end if;

  if exists (
    select 1
    from catalogue.chapters ch
    where ch.course_id = p_course
      and not exists (select 1 from catalogue.lessons l where l.chapter_id = ch.id)
  ) then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'chapter_lessons';
  end if;

  if exists (
    select 1
    from catalogue.lessons l
    where l.course_id = p_course
      and not (case l.lesson_type
        when 'video' then
          nullif(btrim(coalesce(l.media_asset_id, '')), '') is not null
        when 'audio' then
          l.media_source = 'protected'
          and nullif(btrim(coalesce(l.media_asset_id, '')), '') is not null
        when 'text' then
          nullif(btrim(coalesce(l.body_markdown, '')), '') is not null
        when 'image' then
          nullif(btrim(coalesce(l.image_path, '')), '') is not null
        when 'resource' then
          nullif(btrim(coalesce(l.resource_path, '')), '') is not null
          and nullif(btrim(coalesce(l.resource_name, '')), '') is not null
        else false
      end)
  ) then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'lesson_content';
  end if;
end;
$$;

revoke all on function catalogue.validate_course_readiness(uuid) from public;
