-- SN-QZ-001 quiz review fixes (1 January 2027, SN-DEC-090).
--
-- Closes the gaps found in the A-to-z quiz review:
--   * `grant usage on schema assessment to authenticated` (certificates revoked it from public in
--     20261217090000 and only granted `certificates`), so every quiz function call from the app
--     was refused with "permission denied for schema assessment".
--   * `attempts.proctoring_mode` ('mobile' face proctoring, 'web' basic checks). The start
--     functions record it from the client header. Proctored attempts must record consent before
--     answers or submit are accepted; mobile attempts must also have the reference photo.
--   * Web basic-check events `tab_switch`, `window_blur` and `fullscreen_exit` are accepted for any
--     in-progress attempt; face events still need proctoring enabled.
--   * Retention follows the plan: 30 days after the quiz window closes or the attempt ends,
--     whichever is later. A purge computes the deadline from the current setting so an admin
--     change also applies to existing photos and events; the admin set recomputes `delete_after`.
--   * `instructor_export_data` takes an optional date range and returns per-attempt behaviour
--     counts and risk flags; the export marks behaviour available when proctoring is on or when
--     events exist.
--   * `instructor_proctoring_summary` counts the web basic-check events and flags heavy tab
--     switching.
--   * `delete_quiz` deletes a quiz with no attempts (questions and links cascade); a quiz with
--     attempts is refused with `quiz_has_attempts`.

-- ---------------------------------------------------------------- grants

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema assessment to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke usage on schema assessment from anon';
  end if;
end $$;

-- ---------------------------------------------------------------- schema changes

alter table assessment.attempts
  add column if not exists proctoring_mode text not null default 'web';
alter table assessment.attempts
  drop constraint if exists attempts_proctoring_mode_check;
alter table assessment.attempts
  add constraint attempts_proctoring_mode_check check (proctoring_mode in ('web', 'mobile'));

alter table assessment.proctor_events
  drop constraint if exists proctor_events_event_type_check;
alter table assessment.proctor_events
  add constraint proctor_events_event_type_check check (event_type in (
    'no_face', 'different_face', 'multiple_faces', 'looked_away',
    'app_background', 'app_switch', 'screen_minimized', 'screenshot',
    'tab_switch', 'window_blur', 'fullscreen_exit'
  ));

-- ---------------------------------------------------------------- helpers

-- The instant a retention window starts for one attempt: the later of the attempt end (or start
-- while in progress) and the link's closing time. Photos and events stay for the retention days
-- after this instant (SN-QZ-001 s9).
create or replace function assessment.proctoring_retention_base(p_attempt uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select greatest(
    coalesce(a.submitted_at, a.started_at),
    coalesce(l.closes_at, coalesce(a.submitted_at, a.started_at))
  )
  from assessment.attempts a
  left join assessment.quiz_links l on l.id = a.link_id
  where a.id = p_attempt;
$$;

-- ---------------------------------------------------------------- start functions with client mode

drop function if exists assessment.student_start_attempt(uuid);
drop function if exists assessment.student_start_link_attempt(text, text);

create or replace function assessment.student_start_attempt(
  p_quiz uuid,
  p_client text default 'web'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_quiz assessment.quizzes;
  v_existing uuid;
  v_used int;
  v_mode text := case when lower(coalesce(p_client, '')) = 'mobile' then 'mobile' else 'web' end;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = p_quiz and q.chapter_id is null;
  if not found or v_quiz.status <> 'published' or v_quiz.course_id is null then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from enrolment.enrolments e
    where e.account_id = v_uid and e.course_id = v_quiz.course_id
      and e.status in ('active', 'completed')
  ) then
    raise exception 'entitlement_required' using errcode = '42501';
  end if;
  if not exists (select 1 from assessment.questions qu where qu.quiz_id = p_quiz) then
    raise exception 'quiz_empty' using errcode = 'P0001';
  end if;

  select a.id into v_existing
  from assessment.attempts a
  where a.quiz_id = p_quiz and a.account_id = v_uid and a.status = 'in_progress'
  order by a.started_at desc
  limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  if v_quiz.attempt_limit is not null then
    select count(*) into v_used
    from assessment.attempts a
    where a.quiz_id = p_quiz and a.account_id = v_uid and a.status <> 'in_progress';
    if v_used >= v_quiz.attempt_limit then
      raise exception 'attempt_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  insert into assessment.attempts
    (quiz_id, account_id, score_percent, passed, answers, started_at, submitted_at, status, proctoring_mode)
  values
    (p_quiz, v_uid, 0, false, '{}'::jsonb, now(), null, 'in_progress', v_mode)
  returning id into v_existing;
  return v_existing;
end;
$$;

create or replace function assessment.student_start_link_attempt(
  p_token text,
  p_code text default null,
  p_client text default 'web'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_link assessment.quiz_links;
  v_quiz assessment.quizzes;
  v_existing uuid;
  v_used int;
  v_code text := btrim(coalesce(p_code, ''));
  v_mode text := case when lower(coalesce(p_client, '')) = 'mobile' then 'mobile' else 'web' end;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_link
  from assessment.quiz_links l
  where l.token = p_token and l.revoked_at is null;
  if not found then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_link.quiz_id;
  if not found or v_quiz.scope <> 'standalone' or v_quiz.status <> 'published' then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  if v_link.opens_at is not null and now() < v_link.opens_at then
    raise exception 'quiz_not_open' using errcode = 'P0001';
  end if;
  if v_link.closes_at is not null and now() >= v_link.closes_at then
    raise exception 'quiz_closed' using errcode = 'P0001';
  end if;

  if v_link.access_code_hash is not null then
    if not exists (
      select 1 from assessment.quiz_link_access x
      where x.link_id = v_link.id and x.account_id = v_uid
    ) then
      if v_code = '' then
        raise exception 'access_code_required' using errcode = '42501';
      end if;
      if md5(v_code) <> v_link.access_code_hash then
        raise exception 'invalid_access_code' using errcode = '22023';
      end if;
      insert into assessment.quiz_link_access (link_id, account_id)
      values (v_link.id, v_uid)
      on conflict (link_id, account_id) do update set code_verified_at = now();
    end if;
  end if;

  if v_link.payment_required then
    if not exists (
      select 1 from orders.orders o
      where o.account_id = v_uid and o.quiz_link_id = v_link.id and o.state = 'fulfilled'
    ) then
      raise exception 'payment_required' using errcode = '42501';
    end if;
  end if;

  if not exists (select 1 from assessment.questions qu where qu.quiz_id = v_quiz.id) then
    raise exception 'quiz_empty' using errcode = 'P0001';
  end if;

  select a.id into v_existing
  from assessment.attempts a
  where a.link_id = v_link.id and a.account_id = v_uid and a.status = 'in_progress'
  order by a.started_at desc
  limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  if v_link.max_attempts is not null then
    select count(*) into v_used
    from assessment.attempts a
    where a.link_id = v_link.id and a.account_id = v_uid and a.status <> 'in_progress';
    if v_used >= v_link.max_attempts then
      raise exception 'attempt_limit_reached' using errcode = 'P0001';
    end if;
  end if;
  if v_quiz.attempt_limit is not null then
    select count(*) into v_used
    from assessment.attempts a
    where a.quiz_id = v_quiz.id and a.account_id = v_uid and a.status <> 'in_progress';
    if v_used >= v_quiz.attempt_limit then
      raise exception 'attempt_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  insert into assessment.attempts
    (quiz_id, link_id, account_id, score_percent, passed, answers, started_at, submitted_at, status, proctoring_mode)
  values
    (v_quiz.id, v_link.id, v_uid, 0, false, '{}'::jsonb, now(), null, 'in_progress', v_mode)
  returning id into v_existing;
  return v_existing;
end;
$$;

-- ---------------------------------------------------------------- attempt reads with proctoring state

create or replace function assessment.attempt_result(p_attempt uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'attemptId', a.id,
    'quizId', q.id,
    'title', q.title,
    'status', a.status,
    'passPercent', q.pass_percent,
    'timeLimitMinutes', q.time_limit_minutes,
    'randomizeOptions', q.randomize_options,
    'proctoringEnabled', q.proctoring_enabled,
    'proctoringMode', a.proctoring_mode,
    'consentAt', a.proctoring_consent_at,
    'startedAt', a.started_at,
    'submittedAt', a.submitted_at,
    'scorePercent', a.score_percent,
    'passed', a.passed,
    'scorePoints', a.score_points,
    'totalPoints', a.total_points,
    'answeredCount', a.answered_count,
    'unansweredCount', a.unanswered_count,
    'durationSeconds', a.duration_seconds,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', qu.id,
        'prompt', qu.prompt,
        'type', qu.question_type::text,
        'options', qu.options,
        'points', qu.points,
        'position', qu.position,
        'answer', a.answers -> qu.id::text,
        'correctOptionIds', qu.correct_option_ids,
        'explanation', qu.explanation,
        'isCorrect', assessment.answer_is_correct(qu.question_type::text, qu.correct_option_ids, a.answers -> qu.id::text)
      ) order by qu.position)
      from assessment.questions qu
      where qu.quiz_id = q.id
    ), '[]'::jsonb)
  )
  from assessment.attempts a
  join assessment.quizzes q on q.id = a.quiz_id
  where a.id = p_attempt;
$$;

create or replace function assessment.student_get_attempt(p_attempt uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_quiz assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    return null;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_a.quiz_id;

  if v_a.status = 'in_progress' and assessment.attempt_past_limit(p_attempt) then
    perform assessment.grade_attempt(p_attempt);
    select * into v_a from assessment.attempts a where a.id = p_attempt;
  end if;

  if v_a.status <> 'in_progress' then
    return assessment.attempt_result(p_attempt);
  end if;

  return jsonb_build_object(
    'attemptId', v_a.id,
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'status', v_a.status,
    'passPercent', v_quiz.pass_percent,
    'timeLimitMinutes', v_quiz.time_limit_minutes,
    'randomizeOptions', v_quiz.randomize_options,
    'proctoringEnabled', v_quiz.proctoring_enabled,
    'proctoringMode', v_a.proctoring_mode,
    'consentAt', v_a.proctoring_consent_at,
    'startedAt', v_a.started_at,
    'submittedAt', null,
    'scorePercent', null,
    'passed', null,
    'scorePoints', null,
    'totalPoints', null,
    'answeredCount', 0,
    'unansweredCount', 0,
    'durationSeconds', null,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', qu.id,
        'prompt', qu.prompt,
        'type', qu.question_type::text,
        'options', qu.options,
        'points', qu.points,
        'position', qu.position,
        'answer', v_a.answers -> qu.id::text
      ) order by
        case when v_quiz.randomize_questions then md5(p_attempt::text || qu.id::text)
             else lpad(qu.position::text, 8, '0') end)
      from assessment.questions qu
      where qu.quiz_id = v_quiz.id
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------- learner write gate

create or replace function assessment.student_save_answer(
  p_attempt uuid,
  p_question uuid,
  p_answer jsonb
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_quiz assessment.quizzes;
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
  if assessment.attempt_past_limit(p_attempt) then
    perform assessment.grade_attempt(p_attempt);
    return false;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_a.quiz_id;
  if v_quiz.proctoring_enabled then
    if v_a.proctoring_consent_at is null then
      raise exception 'consent_required' using errcode = 'P0001';
    end if;
    if v_a.proctoring_mode = 'mobile' and not exists (
      select 1 from assessment.face_photos fp
      where fp.attempt_id = p_attempt and fp.kind = 'reference'
    ) then
      raise exception 'reference_photo_required' using errcode = 'P0001';
    end if;
  end if;
  if not exists (
    select 1 from assessment.questions qu where qu.id = p_question and qu.quiz_id = v_a.quiz_id
  ) then
    raise exception 'question_not_found' using errcode = 'P0002';
  end if;

  update assessment.attempts
  set answers = jsonb_set(
        case when jsonb_typeof(answers) = 'object' then answers else '{}'::jsonb end,
        array[p_question::text],
        coalesce(p_answer, 'null'::jsonb),
        true)
  where id = p_attempt;
  return true;
end;
$$;

create or replace function assessment.student_submit_attempt(p_attempt uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_quiz assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_a.status = 'in_progress' then
    select * into v_quiz from assessment.quizzes q where q.id = v_a.quiz_id;
    if v_quiz.proctoring_enabled then
      if v_a.proctoring_consent_at is null then
        raise exception 'consent_required' using errcode = 'P0001';
      end if;
      if v_a.proctoring_mode = 'mobile' and not exists (
        select 1 from assessment.face_photos fp
        where fp.attempt_id = p_attempt and fp.kind = 'reference'
      ) then
        raise exception 'reference_photo_required' using errcode = 'P0001';
      end if;
    end if;
    perform assessment.grade_attempt(p_attempt);
  end if;
  return assessment.attempt_result(p_attempt);
end;
$$;

-- ---------------------------------------------------------------- proctoring events and photos

-- Records one behaviour or face event for the caller's own in-progress attempt. The web basic
-- checks (tab_switch, window_blur, fullscreen_exit) are accepted for any attempt; the face and
-- mobile behaviour events need proctoring enabled.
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
  v_quiz assessment.quizzes;
  v_event uuid;
  v_count int;
  v_detail jsonb := coalesce(p_detail, '{}'::jsonb);
  v_basic boolean;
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
  if p_event_type is null or p_event_type not in (
    'no_face', 'different_face', 'multiple_faces', 'looked_away',
    'app_background', 'app_switch', 'screen_minimized', 'screenshot',
    'tab_switch', 'window_blur', 'fullscreen_exit'
  ) then
    raise exception 'invalid_event_type' using errcode = '22023';
  end if;
  v_basic := p_event_type in ('tab_switch', 'window_blur', 'fullscreen_exit');
  select * into v_quiz from assessment.quizzes q where q.id = v_a.quiz_id;
  if not v_basic and not v_quiz.proctoring_enabled then
    raise exception 'proctoring_not_enabled' using errcode = 'P0001';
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
-- passes the storage path (`<attemptId>/<uuid>.jpg`). `delete_after` follows SN-QZ-001 s9: the
-- retention days counted from the later of the attempt end and the quiz window close.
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
  v_base timestamptz;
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

  select greatest(now(), coalesce(l.closes_at, now()))
    into v_base
  from assessment.attempts a
  left join assessment.quiz_links l on l.id = a.link_id
  where a.id = p_attempt;

  insert into assessment.face_photos (attempt_id, kind, storage_path, delete_after)
  values (p_attempt, p_kind, v_path, v_base + make_interval(days => v_days))
  returning * into v_photo;

  return jsonb_build_object(
    'photoId', v_photo.id,
    'kind', v_photo.kind,
    'capturedAt', v_photo.captured_at,
    'deleteAfter', v_photo.delete_after
  );
end;
$$;

-- ---------------------------------------------------------------- instructor review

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
      'proctoringMode', a.proctoring_mode,
      'counts', jsonb_build_object(
        'app_background', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'app_background'),
        'app_switch', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'app_switch'),
        'screen_minimized', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'screen_minimized'),
        'screenshot', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'screenshot'),
        'looked_away', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'looked_away'),
        'no_face', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'no_face'),
        'multiple_faces', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'multiple_faces'),
        'different_face', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'different_face'),
        'tab_switch', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'tab_switch'),
        'window_blur', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'window_blur'),
        'fullscreen_exit', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'fullscreen_exit')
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
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'tab_switch') >= 3 then 'tab_switches' end,
        case when v_quiz.proctoring_enabled and a.proctoring_mode = 'mobile' and a.proctoring_consent_at is null then 'no_consent' end,
        case when v_quiz.proctoring_enabled and a.proctoring_mode = 'mobile'
                  and not exists (select 1 from assessment.face_photos fp where fp.attempt_id = a.id and fp.kind = 'reference') then 'no_reference_photo' end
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

-- ---------------------------------------------------------------- export with behaviour and date range

drop function if exists assessment.instructor_export_data(uuid);

create or replace function assessment.instructor_export_data(
  p_quiz uuid,
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_quiz record;
  v_attempts jsonb;
  v_stats jsonb;
  v_behaviour boolean;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select q.id, q.title, q.scope::text as scope, q.status, q.pass_percent,
         q.proctoring_enabled,
         c.title as course_title, c.slug as course_slug,
         coalesce(nullif(btrim(ip.display_name), ''), 'Instructor') as instructor_name
    into v_quiz
  from assessment.quizzes q
  left join catalogue.courses c on c.id = q.course_id
  left join instructor.instructor_profiles prof on prof.id = c.instructor_profile_id
  left join identity.profiles ip on ip.account_id = coalesce(prof.account_id, c.owner_account_id, q.owner_account_id)
  where q.id = p_quiz;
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
      'durationSeconds', a.duration_seconds,
      'status', a.status,
      'scorePercent', a.score_percent,
      'passed', a.passed,
      'answeredCount', a.answered_count,
      'unansweredCount', a.unanswered_count,
      'lookedAway', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'looked_away'),
      'noFace', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'no_face'),
      'multipleFaces', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'multiple_faces'),
      'differentFace', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'different_face'),
      'appSwitches', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type in ('app_background', 'app_switch')),
      'screenMinimized', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'screen_minimized'),
      'screenshot', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'screenshot'),
      'tabSwitches', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'tab_switch'),
      'windowBlurs', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'window_blur'),
      'fullscreenExits', (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'fullscreen_exit'),
      'riskFlags', to_jsonb(array_remove(array[
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'different_face') > 0 then 'face_mismatch' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'multiple_faces') > 0 then 'multiple_faces' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'no_face') >= 3 then 'no_face' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type in ('app_background', 'app_switch')) >= 3 then 'app_switches' end,
        case when (select count(*) from assessment.proctor_events e where e.attempt_id = a.id and e.event_type = 'tab_switch') >= 3 then 'tab_switches' end,
        case when v_quiz.proctoring_enabled and a.proctoring_mode = 'mobile' and a.proctoring_consent_at is null then 'no_consent' end,
        case when v_quiz.proctoring_enabled and a.proctoring_mode = 'mobile'
                  and not exists (select 1 from assessment.face_photos fp where fp.attempt_id = a.id and fp.kind = 'reference') then 'no_reference_photo' end
      ], null))
    ) order by a.started_at desc), '[]'::jsonb)
  into v_attempts
  from assessment.attempts a
  join identity.accounts ac on ac.id = a.account_id
  left join identity.profiles p on p.account_id = a.account_id
  where a.quiz_id = p_quiz
    and a.status <> 'in_progress'
    and (p_from is null or a.started_at >= p_from)
    and (p_to is null or a.started_at < p_to);

  select coalesce(jsonb_agg(jsonb_build_object(
      'questionId', qu.id,
      'prompt', qu.prompt,
      'type', qu.question_type::text,
      'position', qu.position,
      'points', qu.points,
      'attemptCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = p_quiz and a.status <> 'in_progress'
          and (p_from is null or a.started_at >= p_from)
          and (p_to is null or a.started_at < p_to)
      ),
      'correctCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = p_quiz and a.status <> 'in_progress'
          and (p_from is null or a.started_at >= p_from)
          and (p_to is null or a.started_at < p_to)
          and assessment.answer_is_correct(qu.question_type::text, qu.correct_option_ids, a.answers -> qu.id::text)
      ),
      'unansweredCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = p_quiz and a.status <> 'in_progress'
          and (p_from is null or a.started_at >= p_from)
          and (p_to is null or a.started_at < p_to)
          and (a.answers -> qu.id::text is null
               or a.answers -> qu.id::text = 'null'::jsonb
               or a.answers -> qu.id::text = '""'::jsonb)
      )
    ) order by qu.position), '[]'::jsonb)
  into v_stats
  from assessment.questions qu
  where qu.quiz_id = p_quiz;

  v_behaviour := v_quiz.proctoring_enabled or exists (
    select 1
    from assessment.proctor_events e
    join assessment.attempts a on a.id = e.attempt_id
    where a.quiz_id = p_quiz
  );

  return jsonb_build_object(
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'scope', v_quiz.scope,
    'status', v_quiz.status,
    'passPercent', v_quiz.pass_percent,
    'proctoringEnabled', v_quiz.proctoring_enabled,
    'behaviourAvailable', v_behaviour,
    'courseTitle', v_quiz.course_title,
    'courseSlug', v_quiz.course_slug,
    'instructorName', v_quiz.instructor_name,
    'generatedAt', now(),
    'dateFrom', p_from,
    'dateTo', p_to,
    'attempts', v_attempts,
    'questions', v_stats
  );
end;
$$;

-- ---------------------------------------------------------------- admin retention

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

  -- The new window applies to records already held, not only to new photos.
  update assessment.face_photos fp
  set delete_after = assessment.proctoring_retention_base(fp.attempt_id) + make_interval(days => p_days)
  where assessment.proctoring_retention_base(fp.attempt_id) is not null;

  return jsonb_build_object(
    'retentionDays', p_days,
    'updatedAt', (select s.updated_at from assessment.quiz_retention_settings s where s.id)
  );
end;
$$;

-- ---------------------------------------------------------------- retention purge

-- Deletes face photos and proctor events whose retention window has passed. The window is the
-- later of the quiz window close and the attempt end, plus the current retention days, so an
-- admin change applies to records already held. Returns storage paths of deleted photos for the
-- job route to remove. Attempts, scores and answers are kept.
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
    using assessment.attempts a
    left join assessment.quiz_links l on l.id = a.link_id
    where fp.attempt_id = a.id
      and greatest(
            coalesce(a.submitted_at, a.started_at),
            coalesce(l.closes_at, coalesce(a.submitted_at, a.started_at))
          ) + make_interval(days => v_days) <= now()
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

-- ---------------------------------------------------------------- delete quiz

-- Deletes a quiz the caller authors when it has no attempts yet. Questions and links cascade.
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
  delete from assessment.quizzes where id = p_quiz;
  return true;
end;
$$;

-- ---------------------------------------------------------------- grants

revoke all on function assessment.proctoring_retention_base(uuid) from public;
revoke all on function assessment.student_start_attempt(uuid, text) from public;
revoke all on function assessment.student_start_link_attempt(text, text, text) from public;
revoke all on function assessment.attempt_result(uuid) from public;
revoke all on function assessment.student_get_attempt(uuid) from public;
revoke all on function assessment.student_save_answer(uuid, uuid, jsonb) from public;
revoke all on function assessment.student_submit_attempt(uuid) from public;
revoke all on function assessment.student_record_proctor_event(uuid, text, jsonb) from public;
revoke all on function assessment.student_register_face_photo(uuid, text, text) from public;
revoke all on function assessment.instructor_proctoring_summary(uuid) from public;
revoke all on function assessment.instructor_export_data(uuid, timestamptz, timestamptz) from public;
revoke all on function assessment.admin_set_quiz_retention(int) from public;
revoke all on function assessment.purge_quiz_proctoring() from public;
revoke all on function assessment.delete_quiz(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function assessment.student_start_attempt(uuid, text) to authenticated';
    execute 'grant execute on function assessment.student_start_link_attempt(text, text, text) to authenticated';
    execute 'grant execute on function assessment.student_get_attempt(uuid) to authenticated';
    execute 'grant execute on function assessment.student_save_answer(uuid, uuid, jsonb) to authenticated';
    execute 'grant execute on function assessment.student_submit_attempt(uuid) to authenticated';
    execute 'grant execute on function assessment.student_record_proctor_event(uuid, text, jsonb) to authenticated';
    execute 'grant execute on function assessment.student_register_face_photo(uuid, text, text) to authenticated';
    execute 'grant execute on function assessment.instructor_proctoring_summary(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_export_data(uuid, timestamptz, timestamptz) to authenticated';
    execute 'grant execute on function assessment.admin_set_quiz_retention(int) to authenticated';
    execute 'grant execute on function assessment.delete_quiz(uuid) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function assessment.student_start_attempt(uuid, text) from anon';
    execute 'revoke all on function assessment.student_start_link_attempt(text, text, text) from anon';
    execute 'revoke all on function assessment.student_get_attempt(uuid) from anon';
    execute 'revoke all on function assessment.student_save_answer(uuid, uuid, jsonb) from anon';
    execute 'revoke all on function assessment.student_submit_attempt(uuid) from anon';
    execute 'revoke all on function assessment.student_record_proctor_event(uuid, text, jsonb) from anon';
    execute 'revoke all on function assessment.student_register_face_photo(uuid, text, text) from anon';
    execute 'revoke all on function assessment.instructor_proctoring_summary(uuid) from anon';
    execute 'revoke all on function assessment.instructor_export_data(uuid, timestamptz, timestamptz) from anon';
    execute 'revoke all on function assessment.admin_set_quiz_retention(int) from anon';
    execute 'revoke all on function assessment.delete_quiz(uuid) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function assessment.purge_quiz_proctoring() to service_role';
  end if;
end $$;
