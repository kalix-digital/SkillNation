-- SN-QZ-001 quiz review follow-up fixes (2 January 2027, SN-DEC-091).
--
-- Closes the five findings from the A-to-z quiz review:
--   * delete_quiz refuses a quiz that has orders with `quiz_has_orders` (orders.quiz_link_id
--     uses ON DELETE RESTRICT, so deleting the links failed with a foreign-key error).
--   * The retention job removes storage objects before deleting face photo rows. A new
--     `proctoring_due_photos()` lists due photos and `purge_quiz_proctoring(uuid[])` deletes only
--     the photo rows whose objects were removed; events are always purged. A failed storage call
--     leaves the photo rows and paths in place for the next run.
--   * The quiz time limit starts after consent (and the mobile reference photo), not at attempt
--     creation. attempt_past_limit() uses that later start; a missing consent or reference photo
--     never causes a time-limit timeout (the link close time still ends the attempt).
--   * Proctoring status returns the attempt mode and reference capture time. The web runner
--     refuses to continue a mobile-proctored attempt, and the mobile runner applies face
--     proctoring only to mobile-mode attempts.
--   * The client timer waits until the attempt is ready and fires the time-up submit once.

-- ---------------------------------------------------------------- time limit starts after setup

create or replace function assessment.attempt_past_limit(p_attempt uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from assessment.attempts a
    join assessment.quizzes q on q.id = a.quiz_id
    left join assessment.quiz_links l on l.id = a.link_id
    where a.id = p_attempt
      and (
        (l.closes_at is not null and now() >= l.closes_at)
        or (
          q.time_limit_minutes is not null
          and (
            (
              not q.proctoring_enabled
              and now() > a.started_at + make_interval(mins => q.time_limit_minutes)
            )
            or (
              q.proctoring_enabled
              and a.proctoring_consent_at is not null
              and (
                a.proctoring_mode <> 'mobile'
                or exists (
                  select 1 from assessment.face_photos fp
                  where fp.attempt_id = a.id and fp.kind = 'reference'
                )
              )
              and now() > greatest(
                a.started_at,
                a.proctoring_consent_at,
                coalesce((
                  select min(fp.captured_at) from assessment.face_photos fp
                  where fp.attempt_id = a.id and fp.kind = 'reference'
                ), a.started_at)
              ) + make_interval(mins => q.time_limit_minutes)
            )
          )
        )
      )
  );
$$;

-- ---------------------------------------------------------------- proctoring status with mode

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
    'proctoringMode', v_a.proctoring_mode,
    'consentAt', v_a.proctoring_consent_at,
    'eventCount', (select count(*) from assessment.proctor_events e where e.attempt_id = v_a.id),
    'photoCount', (select count(*) from assessment.face_photos p where p.attempt_id = v_a.id),
    'referenceCaptured', exists (
      select 1 from assessment.face_photos p where p.attempt_id = v_a.id and p.kind = 'reference'
    ),
    'referenceCapturedAt', (
      select min(p.captured_at) from assessment.face_photos p
      where p.attempt_id = v_a.id and p.kind = 'reference'
    ),
    'intervalSeconds', 30,
    'retentionDays', assessment.proctoring_retention_days()
  );
end;
$$;

-- ---------------------------------------------------------------- delete quiz checks orders

create or replace function assessment.delete_quiz(p_quiz uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from assessment.quizzes q where q.id = p_quiz) then
    raise exception 'quiz_not_found' using errcode = 'P0002';
  end if;
  if exists (select 1 from assessment.attempts a where a.quiz_id = p_quiz) then
    raise exception 'quiz_has_attempts' using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from orders.orders o
    join assessment.quiz_links l on l.id = o.quiz_link_id
    where l.quiz_id = p_quiz
  ) then
    raise exception 'quiz_has_orders' using errcode = 'P0001';
  end if;
  delete from assessment.quizzes where id = p_quiz;
  return true;
end;
$$;

-- ---------------------------------------------------------------- retention: list due photos first

create or replace function assessment.proctoring_due_photos()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'photoId', fp.id,
      'storagePath', fp.storage_path
    ) order by fp.captured_at, fp.id), '[]'::jsonb)
  from assessment.face_photos fp
  join assessment.attempts a on a.id = fp.attempt_id
  left join assessment.quiz_links l on l.id = a.link_id
  where greatest(
          coalesce(a.submitted_at, a.started_at),
          coalesce(l.closes_at, coalesce(a.submitted_at, a.started_at))
        ) + make_interval(days => assessment.proctoring_retention_days()) <= now();
$$;

-- Deletes only the due photo rows named in p_photo_ids (null = all due, kept for direct use) and
-- all due proctor events. The retention job passes the ids whose storage objects it removed.
drop function if exists assessment.purge_quiz_proctoring();

create or replace function assessment.purge_quiz_proctoring(p_photo_ids uuid[] default null)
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
  with due as (
    select fp.id, fp.storage_path
    from assessment.face_photos fp
    join assessment.attempts a on a.id = fp.attempt_id
    left join assessment.quiz_links l on l.id = a.link_id
    where greatest(
            coalesce(a.submitted_at, a.started_at),
            coalesce(l.closes_at, coalesce(a.submitted_at, a.started_at))
          ) + make_interval(days => v_days) <= now()
      and (p_photo_ids is null or fp.id = any(p_photo_ids))
  ),
  removed as (
    delete from assessment.face_photos fp
    using due d
    where fp.id = d.id
    returning fp.storage_path
  )
  select coalesce(array_agg(storage_path), array[]::text[]), count(*) into v_paths, v_photos from removed;

  with removed as (
    delete from assessment.proctor_events e
    using assessment.attempts a
    left join assessment.quiz_links l on l.id = a.link_id
    where e.attempt_id = a.id
      and greatest(
            coalesce(a.submitted_at, a.started_at),
            coalesce(l.closes_at, coalesce(a.submitted_at, a.started_at))
          ) + make_interval(days => v_days) <= now()
    returning e.id
  )
  select count(*) into v_events from removed;

  return jsonb_build_object('photos', v_photos, 'events', v_events, 'storagePaths', to_jsonb(v_paths));
end;
$$;

-- ---------------------------------------------------------------- grants

revoke all on function assessment.attempt_past_limit(uuid) from public;
revoke all on function assessment.student_attempt_proctoring(uuid) from public;
revoke all on function assessment.delete_quiz(uuid) from public;
revoke all on function assessment.proctoring_due_photos() from public;
revoke all on function assessment.purge_quiz_proctoring(uuid[]) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function assessment.student_attempt_proctoring(uuid) to authenticated';
    execute 'grant execute on function assessment.delete_quiz(uuid) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function assessment.student_attempt_proctoring(uuid) from anon';
    execute 'revoke all on function assessment.delete_quiz(uuid) from anon';
    execute 'revoke all on function assessment.attempt_past_limit(uuid) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function assessment.proctoring_due_photos() to service_role';
    execute 'grant execute on function assessment.purge_quiz_proctoring(uuid[]) to service_role';
  end if;
end $$;
