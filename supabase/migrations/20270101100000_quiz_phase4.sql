-- SN-QZ-001 Phase 4 — Proctoring (mobile first), SN-DEC-089.
--
-- Extends the assessment schema with the proctoring records:
--   * assessment.proctor_events  — behaviour and face events per attempt.
--   * assessment.face_photos     — metadata of reference and interval photos. The image bytes live
--     in the private Supabase Storage bucket (default `quiz-proctoring`); only the storage path is
--     stored here. `delete_after` carries the retention deadline.
--   * assessment.quiz_retention_settings — admin-controlled retention days (default 30).
--   * assessment.attempts.proctoring_consent_at — when the learner agreed to proctoring.
--
-- All tables are closed to direct table access; security-definer functions are the only entry.
-- No automatic face-matching provider is configured in this delivery: captures are stored for
-- instructor review and a `different_face` event can be recorded when a reviewer sees a mismatch.

alter table assessment.attempts
  add column if not exists proctoring_consent_at timestamptz;

create table if not exists assessment.quiz_retention_settings (
  id boolean primary key default true check (id),
  retention_days int not null default 30 check (retention_days between 1 and 3650),
  updated_at timestamptz not null default now()
);

insert into assessment.quiz_retention_settings (id, retention_days)
values (true, 30)
on conflict (id) do nothing;

create table if not exists assessment.face_photos (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references assessment.attempts(id) on delete cascade,
  kind text not null check (kind in ('reference', 'capture')),
  storage_path text not null,
  captured_at timestamptz not null default now(),
  delete_after timestamptz not null
);

create index if not exists face_photos_attempt_idx on assessment.face_photos (attempt_id, captured_at);
create index if not exists face_photos_delete_after_idx on assessment.face_photos (delete_after);
create unique index if not exists face_photos_one_reference_idx
  on assessment.face_photos (attempt_id) where kind = 'reference';

create table if not exists assessment.proctor_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references assessment.attempts(id) on delete cascade,
  event_type text not null check (event_type in (
    'no_face', 'different_face', 'multiple_faces', 'looked_away',
    'app_background', 'app_switch', 'screen_minimized', 'screenshot'
  )),
  occurred_at timestamptz not null default now(),
  detail jsonb not null default '{}'::jsonb
);

create index if not exists proctor_events_attempt_idx on assessment.proctor_events (attempt_id, occurred_at);

do $$
begin
  execute 'revoke all on assessment.face_photos from authenticated';
  execute 'revoke all on assessment.proctor_events from authenticated';
  execute 'revoke all on assessment.quiz_retention_settings from authenticated';
  execute 'revoke all on assessment.face_photos from anon';
  execute 'revoke all on assessment.proctor_events from anon';
  execute 'revoke all on assessment.quiz_retention_settings from anon';
end $$;

-- ---------------------------------------------------------------- helpers

create or replace function assessment.proctoring_retention_days()
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select s.retention_days from assessment.quiz_retention_settings s where s.id),
    30
  );
$$;

-- ---------------------------------------------------------------- learner functions

-- The proctoring state of the caller's own attempt. Null when the attempt is not the caller's.
create or replace function assessment.student_attempt_proctoring(p_attempt uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_q assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    return null;
  end if;
  select * into v_q from assessment.quizzes q where q.id = v_a.quiz_id;

  return jsonb_build_object(
    'attemptId', v_a.id,
    'enabled', v_q.proctoring_enabled,
    'status', v_a.status,
    'consentAt', v_a.proctoring_consent_at,
    'eventCount', (select count(*) from assessment.proctor_events e where e.attempt_id = v_a.id),
    'photoCount', (select count(*) from assessment.face_photos p where p.attempt_id = v_a.id),
    'referenceCaptured', exists (
      select 1 from assessment.face_photos p where p.attempt_id = v_a.id and p.kind = 'reference'
    ),
    'intervalSeconds', 30,
    'retentionDays', assessment.proctoring_retention_days()
  );
end;
$$;

-- Records the learner's consent to proctoring. Required before the attempt opens.
create or replace function assessment.student_record_proctoring_consent(p_attempt uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_q assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'attempt_closed' using errcode = 'P0001';
  end if;
  select * into v_q from assessment.quizzes q where q.id = v_a.quiz_id;
  if not v_q.proctoring_enabled then
    raise exception 'proctoring_not_enabled' using errcode = 'P0001';
  end if;

  update assessment.attempts
  set proctoring_consent_at = coalesce(proctoring_consent_at, now())
  where id = p_attempt
  returning proctoring_consent_at into v_a.proctoring_consent_at;
  return v_a.proctoring_consent_at;
end;
$$;

-- Records one behaviour or face event for the caller's own in-progress proctored attempt.
create or replace function assessment.student_record_proctor_event(
  p_attempt uuid,
  p_event_type text,
  p_detail jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_q assessment.quizzes;
  v_event uuid;
  v_count int;
  v_detail jsonb := coalesce(p_detail, '{}'::jsonb);
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'attempt_closed' using errcode = 'P0001';
  end if;
  select * into v_q from assessment.quizzes q where q.id = v_a.quiz_id;
  if not v_q.proctoring_enabled then
    raise exception 'proctoring_not_enabled' using errcode = 'P0001';
  end if;
  if p_event_type is null or p_event_type not in (
    'no_face', 'different_face', 'multiple_faces', 'looked_away',
    'app_background', 'app_switch', 'screen_minimized', 'screenshot'
  ) then
    raise exception 'invalid_event_type' using errcode = '22023';
  end if;
  if jsonb_typeof(v_detail) <> 'object' or pg_column_size(v_detail) > 2000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  select count(*) into v_count from assessment.proctor_events e where e.attempt_id = p_attempt;
  if v_count >= 500 then
    raise exception 'proctoring_limit' using errcode = 'P0001';
  end if;

  insert into assessment.proctor_events (attempt_id, event_type, detail)
  values (p_attempt, p_event_type, v_detail)
  returning id into v_event;
  return v_event;
end;
$$;

-- Registers one face photo for the caller's own attempt. The route uploads the bytes first and
-- passes the storage path (`<attemptId>/<uuid>.jpg`). `delete_after` uses the retention setting.
create or replace function assessment.student_register_face_photo(
  p_attempt uuid,
  p_kind text,
  p_storage_path text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_q assessment.quizzes;
  v_path text := btrim(coalesce(p_storage_path, ''));
  v_photo assessment.face_photos;
  v_count int;
  v_days int := assessment.proctoring_retention_days();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'attempt_closed' using errcode = 'P0001';
  end if;
  select * into v_q from assessment.quizzes q where q.id = v_a.quiz_id;
  if not v_q.proctoring_enabled then
    raise exception 'proctoring_not_enabled' using errcode = 'P0001';
  end if;
  if v_a.proctoring_consent_at is null then
    raise exception 'consent_required' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('reference', 'capture') then
    raise exception 'invalid_photo' using errcode = '22023';
  end if;
  if v_path = '' or length(v_path) > 300 or v_path not like p_attempt::text || '/%'
     or v_path like '%..%' then
    raise exception 'invalid_photo' using errcode = '22023';
  end if;

  if p_kind = 'reference' then
    select * into v_photo from assessment.face_photos fp
    where fp.attempt_id = p_attempt and fp.kind = 'reference';
    if found then
      raise exception 'reference_exists' using errcode = '23505';
    end if;
  else
    select count(*) into v_count from assessment.face_photos fp
    where fp.attempt_id = p_attempt and fp.kind = 'capture';
    if v_count >= 500 then
      raise exception 'proctoring_limit' using errcode = 'P0001';
    end if;
  end if;

  insert into assessment.face_photos (attempt_id, kind, storage_path, delete_after)
  values (p_attempt, p_kind, v_path, now() + make_interval(days => v_days))
  returning * into v_photo;

  return jsonb_build_object(
    'photoId', v_photo.id,
    'kind', v_photo.kind,
    'capturedAt', v_photo.captured_at,
    'deleteAfter', v_photo.delete_after
  );
end;
$$;

-- ---------------------------------------------------------------- instructor functions

-- The proctoring review for one quiz: per-attempt behaviour counts, risk flags, the event list and
-- photo metadata. Only the quiz author (or an admin) can call it, and only when proctoring is on.
create or replace function assessment.instructor_proctoring_summary(p_quiz uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_quiz assessment.quizzes;
  v_attempts jsonb;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = p_quiz;
  if not found then
    raise exception 'quiz_not_found' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'attemptId', a.id,
      'studentName', coalesce(nullif(btrim(p.display_name), ''), 'Learner'),
      'studentId', ac.student_id,
      'email', ac.email::text,
      'startedAt', a.started_at,
      'submittedAt', a.submitted_at,
      'status', a.status,
      'scorePercent', a.score_percent,
      'passed', a.passed,
      'consentAt', a.proctoring_consent_at,
      'counts', jsonb_build_object(
        'app_background', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'app_background'),
        'app_switch', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'app_switch'),
        'screen_minimized', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'screen_minimized'),
        'screenshot', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'screenshot'),
        'looked_away', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'looked_away'),
        'no_face', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'no_face'),
        'multiple_faces', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'multiple_faces'),
        'different_face', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'different_face')
      ),
      'photoCount', (select count(*) from assessment.face_photos fp where fp.attempt_id = a.id),
      'hasReference', exists (
        select 1 from assessment.face_photos fp where fp.attempt_id = a.id and fp.kind = 'reference'
      ),
      'riskFlags', to_jsonb(array_remove(array[
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'different_face') > 0 then 'face_mismatch' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'multiple_faces') > 0 then 'multiple_faces' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'no_face') >= 3 then 'no_face' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type in ('app_background', 'app_switch')) >= 3 then 'app_switches' end,
        case when a.proctoring_consent_at is null then 'no_consent' end,
        case when not exists (select 1 from assessment.face_photos fp where fp.attempt_id = a.id and fp.kind = 'reference') then 'no_reference_photo' end
      ], null)),
      'events', coalesce((
        select jsonb_agg(jsonb_build_object(
          'eventId', e.id,
          'eventType', e.event_type,
          'occurredAt', e.occurred_at,
          'detail', e.detail
        ) order by e.occurred_at)
        from assessment.proctor_events e where e.attempt_id = a.id
      ), '[]'::jsonb),
      'photos', coalesce((
        select jsonb_agg(jsonb_build_object(
          'photoId', fp.id,
          'kind', fp.kind,
          'capturedAt', fp.captured_at,
          'deleteAfter', fp.delete_after
        ) order by fp.captured_at)
        from assessment.face_photos fp where fp.attempt_id = a.id
      ), '[]'::jsonb)
    ) order by a.started_at desc), '[]'::jsonb)
  into v_attempts
  from assessment.attempts a
  join identity.accounts ac on ac.id = a.account_id
  left join identity.profiles p on p.account_id = a.account_id
  where a.quiz_id = p_quiz;

  return jsonb_build_object(
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'proctoringEnabled', v_quiz.proctoring_enabled,
    'retentionDays', assessment.proctoring_retention_days(),
    'attempts', v_attempts
  );
end;
$$;

-- The storage path of one photo, for the quiz author only. The route mints a short-lived signed
-- URL from it so the bucket stays private.
create or replace function assessment.instructor_proctor_photo(p_photo uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_row record;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select fp.id, fp.attempt_id, fp.kind, fp.storage_path, fp.captured_at, fp.delete_after, a.quiz_id
    into v_row
  from assessment.face_photos fp
  join assessment.attempts a on a.id = fp.attempt_id
  where fp.id = p_photo;
  if not found then
    return null;
  end if;
  if not assessment.can_author_quiz(v_row.quiz_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'photoId', v_row.id,
    'attemptId', v_row.attempt_id,
    'kind', v_row.kind,
    'storagePath', v_row.storage_path,
    'capturedAt', v_row.captured_at,
    'deleteAfter', v_row.delete_after
  );
end;
$$;

-- Marks a reviewer-observed face mismatch on an attempt (manual comparison of the photos).
create or replace function assessment.instructor_flag_face_mismatch(p_attempt uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_quiz uuid;
  v_event uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select a.quiz_id into v_quiz from assessment.attempts a where a.id = p_attempt;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if not assessment.can_author_quiz(v_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into assessment.proctor_events (attempt_id, event_type, detail)
  values (p_attempt, 'different_face', jsonb_build_object('source', 'instructor_review', 'reviewer', v_uid))
  returning id into v_event;
  return v_event;
end;
$$;

-- ---------------------------------------------------------------- admin retention

create or replace function assessment.admin_get_quiz_retention()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'retentionDays', assessment.proctoring_retention_days(),
    'updatedAt', (select s.updated_at from assessment.quiz_retention_settings s where s.id)
  );
end;
$$;

create or replace function assessment.admin_set_quiz_retention(p_days int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_days is null or p_days < 1 or p_days > 3650 then
    raise exception 'invalid_retention' using errcode = '22023';
  end if;
  update assessment.quiz_retention_settings
  set retention_days = p_days, updated_at = now()
  where id;
  return jsonb_build_object(
    'retentionDays', p_days,
    'updatedAt', (select s.updated_at from assessment.quiz_retention_settings s where s.id)
  );
end;
$$;

-- ---------------------------------------------------------------- retention purge

-- Deletes face photos past `delete_after` and proctor events past the retention window (counted
-- from the attempt's end or start). Returns the storage paths of deleted photos so the job route
-- can remove the objects from private storage. Attempts, scores and answers are kept.
create or replace function assessment.purge_quiz_proctoring()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_days int := assessment.proctoring_retention_days();
  v_paths text[];
  v_photos int;
  v_events int;
begin
  with removed as (
    delete from assessment.face_photos fp
    where fp.delete_after <= now()
    returning fp.storage_path
  )
  select coalesce(array_agg(storage_path), array[]::text[]), count(*) into v_paths, v_photos from removed;

  with removed as (
    delete from assessment.proctor_events e
    using assessment.attempts a
    where e.attempt_id = a.id
      and coalesce(a.submitted_at, a.started_at) + make_interval(days => v_days) <= now()
    returning e.id
  )
  select count(*) into v_events from removed;

  return jsonb_build_object('photos', v_photos, 'events', v_events, 'storagePaths', to_jsonb(v_paths));
end;
$$;

-- ---------------------------------------------------------------- grants

revoke all on function assessment.proctoring_retention_days() from public;
revoke all on function assessment.student_attempt_proctoring(uuid) from public;
revoke all on function assessment.student_record_proctoring_consent(uuid) from public;
revoke all on function assessment.student_record_proctor_event(uuid, text, jsonb) from public;
revoke all on function assessment.student_register_face_photo(uuid, text, text) from public;
revoke all on function assessment.instructor_proctoring_summary(uuid) from public;
revoke all on function assessment.instructor_proctor_photo(uuid) from public;
revoke all on function assessment.instructor_flag_face_mismatch(uuid) from public;
revoke all on function assessment.admin_get_quiz_retention() from public;
revoke all on function assessment.admin_set_quiz_retention(int) from public;
revoke all on function assessment.purge_quiz_proctoring() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function assessment.student_attempt_proctoring(uuid) to authenticated';
    execute 'grant execute on function assessment.student_record_proctoring_consent(uuid) to authenticated';
    execute 'grant execute on function assessment.student_record_proctor_event(uuid, text, jsonb) to authenticated';
    execute 'grant execute on function assessment.student_register_face_photo(uuid, text, text) to authenticated';
    execute 'grant execute on function assessment.instructor_proctoring_summary(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_proctor_photo(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_flag_face_mismatch(uuid) to authenticated';
    execute 'grant execute on function assessment.admin_get_quiz_retention() to authenticated';
    execute 'grant execute on function assessment.admin_set_quiz_retention(int) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function assessment.student_attempt_proctoring(uuid) from anon';
    execute 'revoke all on function assessment.student_record_proctoring_consent(uuid) from anon';
    execute 'revoke all on function assessment.student_record_proctor_event(uuid, text, jsonb) from anon';
    execute 'revoke all on function assessment.student_register_face_photo(uuid, text, text) from anon';
    execute 'revoke all on function assessment.instructor_proctoring_summary(uuid) from anon';
    execute 'revoke all on function assessment.instructor_proctor_photo(uuid) from anon';
    execute 'revoke all on function assessment.instructor_flag_face_mismatch(uuid) from anon';
    execute 'grant execute on function assessment.admin_get_quiz_retention() to anon';
    execute 'revoke all on function assessment.admin_get_quiz_retention() from anon';
    execute 'revoke all on function assessment.admin_set_quiz_retention(int) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function assessment.purge_quiz_proctoring() to service_role';
  end if;
end $$;
