-- Stateless lesson read for Supabase PostgREST (SN-ADR-013, SN-QG-001 s3.4a cont.).
--
-- Why this exists: the pg read path takes a pooled connection four times per request — identity,
-- the two rate-limit counter statements, the access gate and the payload — and the serverless pool
-- admits one connection per instance, so a burst queues behind it (server p95 13 543 ms at 500
-- concurrent, SN-QG-001 s3.4a cont.). One function answers the whole request, so a read becomes a
-- single stateless HTTP round trip to PostgREST, which keeps its own warm connections and has no
-- per-instance client ceiling.
--
-- Authorisation: the account is auth.uid(), taken from the verified request JWT that PostgREST
-- sets. It is never an argument, so a caller cannot ask for another account's gate or progress.
-- The function is SECURITY DEFINER because the gate and progress tables are not exposed to
-- PostgREST; every row it returns is filtered by v_account or by the gate decision.

create or replace function public.lesson_read(p_course uuid, p_lesson uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_status text;
  v_verified timestamptz;
  v_window timestamptz := date_trunc('minute', now());
  v_hits int;
  v_gate record;
  v_row record;
  v_ids uuid[];
  v_index int;
  v_completed boolean;
  v_position int;
begin
  if v_account is null then
    return jsonb_build_object('status', 401, 'code', 'unauthenticated');
  end if;

  select a.status::text, a.email_verified_at
    into v_status, v_verified
  from identity.accounts a
  where a.id = v_account;

  -- Suspended, deactivated or unknown accounts are refused even with a live session (SN-FR-017).
  if v_status is distinct from 'active' then
    return jsonb_build_object('status', 401, 'code', 'unauthenticated');
  end if;

  -- PRD US-02: unverified accounts cannot reach protected learning content.
  if v_verified is null then
    return jsonb_build_object('status', 403, 'code', 'email_verification_required');
  end if;

  -- Fixed-window lesson limit, 240 per minute per account (SN-API-001 s5). This mirrors
  -- lib/rate-limit.ts against the same counter table; the bucket is keyed by account id rather than
  -- its sha256 digest because the digest extension is not available in every environment the
  -- migrations run in. Only one read path is active per deployment, so the two key shapes are not
  -- both in play at once.
  insert into ops.rate_limit_counters as c (bucket, window_start, hits)
  values ('lesson:payload:' || v_account::text, v_window, 1)
  on conflict (bucket, window_start) do update set hits = c.hits + 1
  returning c.hits into v_hits;

  if v_hits > 240 then
    return jsonb_build_object(
      'status', 429,
      'code', 'rate_limited',
      'retryAfter', greatest(1, ceil(extract(epoch from (v_window + interval '1 minute' - now())))::int)
    );
  end if;

  select g.is_preview, g.is_published, g.entitled, g.course_published
    into v_gate
  from catalogue.lesson_gate(p_course, p_lesson) g;

  if not found or not v_gate.is_published then
    return jsonb_build_object('status', 404, 'code', 'lesson_not_found');
  end if;

  -- Gate order matters (SN-FS-CM-F16): an entitled learner keeps access to an unpublished course,
  -- while an unentitled one loses even the preview chapters.
  if not v_gate.entitled then
    if not v_gate.course_published then
      return jsonb_build_object('status', 403, 'code', 'preview_not_available');
    end if;
    if not v_gate.is_preview then
      return jsonb_build_object('status', 403, 'code', 'entitlement_required');
    end if;
  end if;

  select l.id, l.title, l.lesson_type::text as lesson_type, l.duration_seconds,
         l.body_markdown, l.media_asset_id, l.media_source, l.image_path,
         l.resource_name, l.position, ch.position as chapter_position
    into v_row
  from catalogue.lessons l
  join catalogue.chapters ch on ch.id = l.chapter_id
  where l.id = p_lesson and l.course_id = p_course and l.is_published;

  if not found then
    return jsonb_build_object('status', 404, 'code', 'lesson_not_found');
  end if;

  select array_agg(l.id order by ch.position asc, l.position asc)
    into v_ids
  from catalogue.chapters ch
  join catalogue.lessons l on l.chapter_id = ch.id
  where ch.course_id = p_course and l.is_published;

  v_index := coalesce(array_position(v_ids, p_lesson), -1);

  select (p.completed_at is not null), coalesce(p.position_seconds, 0)
    into v_completed, v_position
  from enrolment.lesson_progress p
  where p.account_id = v_account and p.lesson_id = p_lesson;

  return jsonb_build_object(
    'status', 200,
    'entitled', v_gate.entitled,
    'row', jsonb_build_object(
      'id', v_row.id,
      'title', v_row.title,
      'lesson_type', v_row.lesson_type,
      'duration_seconds', v_row.duration_seconds,
      'body_markdown', v_row.body_markdown,
      'media_asset_id', v_row.media_asset_id,
      'media_source', v_row.media_source,
      'image_path', v_row.image_path,
      'resource_name', v_row.resource_name,
      'position', v_row.position,
      'chapter_position', v_row.chapter_position
    ),
    'navigation', jsonb_build_object(
      'previousLessonId', case when v_index > 0 then to_jsonb(v_ids[v_index - 1]) end,
      'nextLessonId', to_jsonb(v_ids[v_index + 1])
    ),
    'progress', jsonb_build_object(
      'completed', coalesce(v_completed, false),
      'positionSeconds', coalesce(v_position, 0)
    )
  );
end;
$$;

revoke all on function public.lesson_read(uuid, uuid) from public;

-- Supabase grants EXECUTE on new functions in `public` to anon by default (ALTER DEFAULT
-- PRIVILEGES), so the anonymous role has to be stripped explicitly, not just left ungranted. The
-- function refuses a null auth.uid() anyway, but a client role should not reach it at all.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.lesson_read(uuid, uuid) from anon';
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function public.lesson_read(uuid, uuid) to authenticated';
  end if;
end $$;
