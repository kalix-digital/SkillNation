-- SN-QZ-001 Phase 1 (web): online quiz core — course quiz authoring, student attempt and scoring.
-- 1 January 2027. SN-DEC-085.
--
-- The plan (SN-QZ-001 s3) names a new `quiz` schema. The repository already has
-- `assessment.quizzes`, `assessment.questions` and `assessment.attempts` (SN-DBD-001 s10),
-- and certificate issuance reads them. To keep one source of truth this migration extends the
-- existing `assessment` schema instead of adding a parallel one:
--
--   * `assessment.quizzes` gains scope (course/standalone), status (draft/published/archived),
--     time limit, randomisation switches, proctoring switch (stored now, used in Phase 4) and
--     an owner account for stand-alone quizzes (Phase 2).
--   * `assessment.questions` gains `points` and the `short_answer` question type. Choice answers
--     keep their option ids in `correct_option_ids`; short-answer accepted answers are stored in
--     the same column as an array of strings. Answers are never sent to a learner before submit.
--   * `assessment.attempts` gains an in-progress state and the score/résumé columns. Answers
--     stay in the existing `answers` jsonb (an object keyed by question id).
--
-- Reads and writes go through the security-definer functions below; browser roles keep no
-- direct table access. The certificate triggers from 20261217090000 are unchanged and still
-- fire when an attempt becomes passed.

-- ---------------------------------------------------------------- schema changes

-- New enum value first (PostgreSQL cannot use a new enum value in the same transaction that
-- adds it, but function bodies only resolve it at run time).
alter type assessment.question_type add value if not exists 'short_answer';

do $$
begin
  if not exists (select 1 from pg_type where typname = 'quiz_scope') then
    create type assessment.quiz_scope as enum ('course', 'standalone');
  end if;
end $$;

alter table assessment.quizzes
  add column if not exists scope assessment.quiz_scope not null default 'course',
  add column if not exists status text not null default 'draft',
  add column if not exists time_limit_minutes int,
  add column if not exists randomize_questions boolean not null default false,
  add column if not exists randomize_options boolean not null default false,
  add column if not exists proctoring_enabled boolean not null default false,
  add column if not exists owner_account_id uuid references identity.accounts (id) on delete set null;

alter table assessment.quizzes
  drop constraint if exists quizzes_status_check;
alter table assessment.quizzes
  add constraint quizzes_status_check check (status in ('draft', 'published', 'archived'));
alter table assessment.quizzes
  drop constraint if exists quizzes_time_limit_check;
alter table assessment.quizzes
  add constraint quizzes_time_limit_check
    check (time_limit_minutes is null or (time_limit_minutes between 1 and 600));

alter table assessment.questions
  add column if not exists points int not null default 1;
alter table assessment.questions
  drop constraint if exists questions_points_check;
alter table assessment.questions
  add constraint questions_points_check check (points between 1 and 100);

alter table assessment.attempts
  add column if not exists status text not null default 'submitted',
  add column if not exists score_points int,
  add column if not exists total_points int,
  add column if not exists answered_count int not null default 0,
  add column if not exists unanswered_count int not null default 0,
  add column if not exists duration_seconds int;

alter table assessment.attempts
  alter column submitted_at drop not null,
  alter column submitted_at drop default,
  alter column answers set default '{}'::jsonb;

alter table assessment.attempts
  drop constraint if exists attempts_status_check;
alter table assessment.attempts
  add constraint attempts_status_check check (status in ('in_progress', 'submitted', 'timed_out'));

-- ---------------------------------------------------------------- helpers

-- Whether the caller may author the quiz (course owner, approved instructor or course staff).
create or replace function assessment.can_author_quiz(p_quiz uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from assessment.quizzes q
    where q.id = p_quiz
      and q.course_id is not null
      and identity.can_author_course(q.course_id)
  );
$$;

-- One answer is correct against one question's correct answers. Choice answers are option ids;
-- multiple choice compares sets; short answer compares trimmed, case-insensitive accepted text.
create or replace function assessment.answer_is_correct(
  p_type text,
  p_correct jsonb,
  p_answer jsonb
)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when p_answer is null or p_answer = 'null'::jsonb or p_answer = '""'::jsonb then false
    when p_type = 'short_answer' then
      exists (
        select 1
        from jsonb_array_elements_text(coalesce(p_correct, '[]'::jsonb)) as c(value)
        where lower(btrim(c.value)) = lower(btrim(coalesce(p_answer #>> '{}', '')))
      )
    when p_type = 'multiple_choice' then
      (
        select coalesce(array_agg(v.value order by v.value), '{}'::text[])
        from jsonb_array_elements_text(
          case when jsonb_typeof(p_answer) = 'array' then p_answer else '[]'::jsonb end
        ) as v(value)
      ) = (
        select coalesce(array_agg(c.value order by c.value), '{}'::text[])
        from jsonb_array_elements_text(coalesce(p_correct, '[]'::jsonb)) as c(value)
      )
    else
      jsonb_typeof(p_answer) = 'string'
      and exists (
        select 1
        from jsonb_array_elements_text(coalesce(p_correct, '[]'::jsonb)) as c(value)
        where c.value = (p_answer #>> '{}')
      )
  end;
$$;

-- ---------------------------------------------------------------- instructor authoring

create or replace function assessment.save_quiz(
  p_quiz uuid,
  p_course uuid,
  p_title text,
  p_pass_percent int,
  p_attempt_limit int,
  p_time_limit_minutes int,
  p_randomize_questions boolean,
  p_randomize_options boolean,
  p_proctoring_enabled boolean,
  p_status text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_course uuid;
  v_category uuid;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('draft', 'published', 'archived') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then
    raise exception 'invalid_title' using errcode = '22023';
  end if;
  if p_pass_percent is null or p_pass_percent < 1 or p_pass_percent > 100 then
    raise exception 'invalid_pass_percent' using errcode = '22023';
  end if;
  if p_attempt_limit is not null and p_attempt_limit < 1 then
    raise exception 'invalid_attempt_limit' using errcode = '22023';
  end if;
  if p_time_limit_minutes is not null and (p_time_limit_minutes < 1 or p_time_limit_minutes > 600) then
    raise exception 'invalid_time_limit' using errcode = '22023';
  end if;

  if p_quiz is null then
    if p_course is null then
      raise exception 'course_not_found' using errcode = 'P0002';
    end if;
    select q.id, q.course_id into v_id, v_course
    from assessment.quizzes q
    where q.course_id = p_course and q.chapter_id is null;
    if v_id is null then
      if not identity.can_author_course(p_course) then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      select c.category_id into v_category
      from catalogue.courses c
      where c.id = p_course and c.deleted_at is null;
      if v_category is null then
        raise exception 'course_not_found' using errcode = 'P0002';
      end if;
      insert into assessment.quizzes
        (course_id, category_id, title, pass_percent, attempt_limit, time_limit_minutes,
         randomize_questions, randomize_options, proctoring_enabled, status)
      values
        (p_course, v_category, v_title, p_pass_percent, p_attempt_limit, p_time_limit_minutes,
         coalesce(p_randomize_questions, false), coalesce(p_randomize_options, false),
         coalesce(p_proctoring_enabled, false), p_status)
      returning id into v_id;
    else
      if not identity.can_author_course(v_course) then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      update assessment.quizzes
      set title = v_title,
          pass_percent = p_pass_percent,
          attempt_limit = p_attempt_limit,
          time_limit_minutes = p_time_limit_minutes,
          randomize_questions = coalesce(p_randomize_questions, false),
          randomize_options = coalesce(p_randomize_options, false),
          proctoring_enabled = coalesce(p_proctoring_enabled, false),
          status = p_status
      where id = v_id;
    end if;
  else
    select q.course_id into v_course from assessment.quizzes q where q.id = p_quiz;
    if v_course is null then
      raise exception 'quiz_not_found' using errcode = 'P0002';
    end if;
    if not identity.can_author_course(v_course) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    update assessment.quizzes
    set title = v_title,
        pass_percent = p_pass_percent,
        attempt_limit = p_attempt_limit,
        time_limit_minutes = p_time_limit_minutes,
        randomize_questions = coalesce(p_randomize_questions, false),
        randomize_options = coalesce(p_randomize_options, false),
        proctoring_enabled = coalesce(p_proctoring_enabled, false),
        status = p_status
    where id = p_quiz;
    v_id := p_quiz;
  end if;

  return v_id;
end;
$$;

create or replace function assessment.save_question(
  p_question uuid,
  p_quiz uuid,
  p_prompt text,
  p_type text,
  p_options jsonb,
  p_correct jsonb,
  p_points int,
  p_position int,
  p_explanation text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_prompt text := btrim(coalesce(p_prompt, ''));
  v_type text := coalesce(p_type, 'single_choice');
  v_options jsonb := coalesce(p_options, '[]'::jsonb);
  v_correct jsonb := coalesce(p_correct, '[]'::jsonb);
  v_points int := coalesce(p_points, 1);
  v_old_position int;
  v_position int;
  v_option record;
  v_ids text[];
  v_correct_text text[];
  v_count int;
  v_answer text;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_quiz is null or not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_prompt) < 2 or char_length(v_prompt) > 1000 then
    raise exception 'invalid_prompt' using errcode = '22023';
  end if;
  if v_type not in ('single_choice', 'multiple_choice', 'true_false', 'short_answer') then
    raise exception 'invalid_question_type' using errcode = '22023';
  end if;
  if v_points < 1 or v_points > 100 then
    raise exception 'invalid_points' using errcode = '22023';
  end if;
  if p_position is not null and p_position < 0 then
    raise exception 'invalid_position' using errcode = '22023';
  end if;
  if char_length(coalesce(p_explanation, '')) > 2000 then
    raise exception 'invalid_explanation' using errcode = '22023';
  end if;

  if jsonb_typeof(v_options) <> 'array' or jsonb_typeof(v_correct) <> 'array' then
    raise exception 'invalid_options' using errcode = '22023';
  end if;

  if v_type = 'short_answer' then
    if jsonb_array_length(v_options) <> 0 then
      raise exception 'invalid_options' using errcode = '22023';
    end if;
    select coalesce(array_agg(distinct lower(btrim(value))), '{}'::text[])
      into v_correct_text
    from jsonb_array_elements_text(v_correct) as t(value)
    where char_length(btrim(value)) between 1 and 200;
    if array_length(v_correct_text, 1) is null
       or array_length(v_correct_text, 1) > 20
       or array_length(v_correct_text, 1) <> jsonb_array_length(v_correct) then
      raise exception 'invalid_correct_answer' using errcode = '22023';
    end if;
  else
    if v_type = 'true_false' then
      v_options := '[{"id":"true","text":"True"},{"id":"false","text":"False"}]'::jsonb;
    end if;
    if jsonb_array_length(v_options) < 2 or jsonb_array_length(v_options) > 10 then
      raise exception 'invalid_options' using errcode = '22023';
    end if;
    select coalesce(array_agg(o ->> 'id'), '{}'::text[]) into v_ids
    from jsonb_array_elements(v_options) as t(o)
    where jsonb_typeof(o) = 'object'
      and char_length(btrim(coalesce(o ->> 'id', ''))) between 1 and 60
      and char_length(btrim(coalesce(o ->> 'text', ''))) between 1 and 500;
    if array_length(v_ids, 1) is null
       or array_length(v_ids, 1) <> jsonb_array_length(v_options)
       or array_length(v_ids, 1) <> (select count(distinct id) from unnest(v_ids) as id) then
      raise exception 'invalid_options' using errcode = '22023';
    end if;

    select coalesce(array_agg(c.value), '{}'::text[]) into v_correct_text
    from jsonb_array_elements_text(v_correct) as c(value);
    if jsonb_typeof(v_correct) is null
       or exists (select 1 from unnest(v_correct_text) as c(id) where not (c.id = any (v_ids))) then
      raise exception 'invalid_correct_answer' using errcode = '22023';
    end if;
    if v_type = 'multiple_choice' then
      if array_length(v_correct_text, 1) is null then
        raise exception 'invalid_correct_answer' using errcode = '22023';
      end if;
    else
      if array_length(v_correct_text, 1) is distinct from 1 then
        raise exception 'invalid_correct_answer' using errcode = '22023';
      end if;
    end if;
  end if;

  -- Rebuild the accepted text list in stored form (trimmed, no duplicates).
  if v_type = 'short_answer' then
    select jsonb_agg(value) into v_correct
    from (
      select distinct btrim(value) as value
      from jsonb_array_elements_text(v_correct) as t(value)
    ) as cleaned;
  end if;

  if p_question is null then
    v_position := p_position;
    if v_position is null then
      select coalesce(max(position), -1) + 1 into v_position
      from assessment.questions where quiz_id = p_quiz;
    else
      update assessment.questions set position = position + 1
      where quiz_id = p_quiz and position >= v_position;
    end if;
    insert into assessment.questions
      (quiz_id, prompt, question_type, options, correct_option_ids, explanation, points, position)
    values
      (p_quiz, v_prompt, v_type::assessment.question_type, v_options, v_correct,
       nullif(btrim(coalesce(p_explanation, '')), ''), v_points, v_position)
    returning id into v_id;
  else
    select qu.position into v_old_position
    from assessment.questions qu
    where qu.id = p_question and qu.quiz_id = p_quiz;
    if v_old_position is null then
      raise exception 'question_not_found' using errcode = 'P0002';
    end if;
    v_position := coalesce(p_position, v_old_position);
    if v_position <> v_old_position then
      update assessment.questions set position = 1000000000 where id = p_question;
      if v_position < v_old_position then
        update assessment.questions set position = position + 1
        where quiz_id = p_quiz and id <> p_question
          and position >= v_position and position < v_old_position;
      else
        update assessment.questions set position = position - 1
        where quiz_id = p_quiz and id <> p_question
          and position > v_old_position and position <= v_position;
      end if;
    end if;
    update assessment.questions
    set prompt = v_prompt,
        question_type = v_type::assessment.question_type,
        options = v_options,
        correct_option_ids = v_correct,
        explanation = nullif(btrim(coalesce(p_explanation, '')), ''),
        points = v_points,
        position = v_position
    where id = p_question;
    v_id := p_question;
  end if;

  return v_id;
end;
$$;

create or replace function assessment.delete_question(p_question uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_quiz uuid;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select qu.quiz_id into v_quiz from assessment.questions qu where qu.id = p_question;
  if v_quiz is null then
    raise exception 'question_not_found' using errcode = 'P0002';
  end if;
  if not assessment.can_author_quiz(v_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from assessment.questions where id = p_question;
  return true;
end;
$$;

create or replace function assessment.instructor_course_quiz(p_course uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_quiz assessment.quizzes;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.can_author_course(p_course) then
    return null;
  end if;
  select * into v_quiz
  from assessment.quizzes q
  where q.course_id = p_course and q.chapter_id is null;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'quizId', v_quiz.id,
    'courseId', v_quiz.course_id,
    'title', v_quiz.title,
    'status', v_quiz.status,
    'questionCount', (select count(*) from assessment.questions where quiz_id = v_quiz.id),
    'attemptCount', (
      select count(*) from assessment.attempts
      where quiz_id = v_quiz.id and status <> 'in_progress'
    )
  );
end;
$$;

create or replace function assessment.instructor_get_quiz(p_quiz uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_quiz assessment.quizzes;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not assessment.can_author_quiz(p_quiz) then
    return null;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = p_quiz;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_quiz.id,
    'courseId', v_quiz.course_id,
    'title', v_quiz.title,
    'scope', v_quiz.scope::text,
    'status', v_quiz.status,
    'passPercent', v_quiz.pass_percent,
    'attemptLimit', v_quiz.attempt_limit,
    'timeLimitMinutes', v_quiz.time_limit_minutes,
    'randomizeQuestions', v_quiz.randomize_questions,
    'randomizeOptions', v_quiz.randomize_options,
    'proctoringEnabled', v_quiz.proctoring_enabled,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', qu.id,
        'prompt', qu.prompt,
        'type', qu.question_type::text,
        'options', qu.options,
        'correctOptionIds', qu.correct_option_ids,
        'explanation', qu.explanation,
        'points', qu.points,
        'position', qu.position
      ) order by qu.position)
      from assessment.questions qu
      where qu.quiz_id = p_quiz
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function assessment.instructor_list_attempts(p_quiz uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows jsonb;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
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
      'unansweredCount', a.unanswered_count
    ) order by a.started_at desc), '[]'::jsonb)
  into v_rows
  from assessment.attempts a
  join identity.accounts ac on ac.id = a.account_id
  left join identity.profiles p on p.account_id = a.account_id
  where a.quiz_id = p_quiz
    and a.status <> 'in_progress';
  return v_rows;
end;
$$;

create or replace function assessment.instructor_export_data(p_quiz uuid)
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
  left join identity.profiles ip on ip.account_id = coalesce(prof.account_id, c.owner_account_id)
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
      'unansweredCount', a.unanswered_count
    ) order by a.started_at desc), '[]'::jsonb)
  into v_attempts
  from assessment.attempts a
  join identity.accounts ac on ac.id = a.account_id
  left join identity.profiles p on p.account_id = a.account_id
  where a.quiz_id = p_quiz
    and a.status <> 'in_progress';

  select coalesce(jsonb_agg(jsonb_build_object(
      'questionId', qu.id,
      'prompt', qu.prompt,
      'type', qu.question_type::text,
      'position', qu.position,
      'points', qu.points,
      'attemptCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = p_quiz and a.status <> 'in_progress'
      ),
      'correctCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = p_quiz and a.status <> 'in_progress'
          and assessment.answer_is_correct(qu.question_type::text, qu.correct_option_ids, a.answers -> qu.id::text)
      ),
      'unansweredCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = p_quiz and a.status <> 'in_progress'
          and (a.answers -> qu.id::text is null
               or a.answers -> qu.id::text = 'null'::jsonb
               or a.answers -> qu.id::text = '""'::jsonb)
      )
    ) order by qu.position), '[]'::jsonb)
  into v_stats
  from assessment.questions qu
  where qu.quiz_id = p_quiz;

  return jsonb_build_object(
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'scope', v_quiz.scope,
    'status', v_quiz.status,
    'passPercent', v_quiz.pass_percent,
    'proctoringEnabled', v_quiz.proctoring_enabled,
    'behaviourAvailable', false,
    'courseTitle', v_quiz.course_title,
    'courseSlug', v_quiz.course_slug,
    'instructorName', v_quiz.instructor_name,
    'generatedAt', now(),
    'attempts', v_attempts,
    'questions', v_stats
  );
end;
$$;

-- ---------------------------------------------------------------- learner reads and attempts

-- The course's published final quiz for an enrolled signed-in learner, or null.
create or replace function assessment.student_course_quiz(p_course uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_quiz assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from enrolment.enrolments e
    where e.account_id = v_uid and e.course_id = p_course
      and e.status in ('active', 'completed')
  ) then
    return null;
  end if;
  select * into v_quiz
  from assessment.quizzes q
  where q.course_id = p_course and q.chapter_id is null and q.status = 'published'
  order by q.created_at
  limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'passPercent', v_quiz.pass_percent,
    'attemptLimit', v_quiz.attempt_limit,
    'timeLimitMinutes', v_quiz.time_limit_minutes,
    'questionCount', (select count(*) from assessment.questions where quiz_id = v_quiz.id),
    'attemptsUsed', (
      select count(*) from assessment.attempts
      where quiz_id = v_quiz.id and account_id = v_uid and status <> 'in_progress'
    ),
    'inProgressAttemptId', (
      select id from assessment.attempts
      where quiz_id = v_quiz.id and account_id = v_uid and status = 'in_progress'
      order by started_at desc limit 1
    ),
    'bestPercent', (
      select max(score_percent) from assessment.attempts
      where quiz_id = v_quiz.id and account_id = v_uid and status <> 'in_progress'
    ),
    'passed', exists (
      select 1 from assessment.attempts
      where quiz_id = v_quiz.id and account_id = v_uid and passed
    )
  );
end;
$$;

create or replace function assessment.student_start_attempt(p_quiz uuid)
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
    (quiz_id, account_id, score_percent, passed, answers, started_at, submitted_at, status)
  values
    (p_quiz, v_uid, 0, false, '{}'::jsonb, now(), null, 'in_progress')
  returning id into v_existing;
  return v_existing;
end;
$$;

-- Grades an in-progress attempt and stores the outcome. Internal.
create or replace function assessment.grade_attempt(p_attempt uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_attempt assessment.attempts;
  v_quiz assessment.quizzes;
  v_q record;
  v_answer jsonb;
  v_total int := 0;
  v_score int := 0;
  v_answered int := 0;
  v_count int := 0;
  v_percent int := 0;
  v_status text;
begin
  select * into v_attempt from assessment.attempts a where a.id = p_attempt;
  if not found or v_attempt.status <> 'in_progress' then
    return;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_attempt.quiz_id;

  for v_q in
    select qu.id, qu.question_type::text as qtype, qu.correct_option_ids, qu.points
    from assessment.questions qu
    where qu.quiz_id = v_attempt.quiz_id
    order by qu.position
  loop
    v_count := v_count + 1;
    v_total := v_total + coalesce(v_q.points, 1);
    v_answer := v_attempt.answers -> v_q.id::text;
    if v_answer is not null and v_answer <> 'null'::jsonb and v_answer <> '""'::jsonb then
      v_answered := v_answered + 1;
    end if;
    if assessment.answer_is_correct(v_q.qtype, v_q.correct_option_ids, v_answer) then
      v_score := v_score + coalesce(v_q.points, 1);
    end if;
  end loop;

  if v_total > 0 then
    v_percent := round(100.0 * v_score / v_total)::int;
  end if;
  v_percent := greatest(0, least(100, v_percent));

  if v_quiz.time_limit_minutes is not null
     and now() > v_attempt.started_at + make_interval(mins => v_quiz.time_limit_minutes) then
    v_status := 'timed_out';
  else
    v_status := 'submitted';
  end if;

  update assessment.attempts
  set status = v_status,
      submitted_at = now(),
      score_percent = v_percent,
      passed = (v_percent >= v_quiz.pass_percent),
      score_points = v_score,
      total_points = v_total,
      answered_count = v_answered,
      unanswered_count = greatest(0, v_count - v_answered),
      duration_seconds = greatest(0, extract(epoch from (now() - v_attempt.started_at))::int)
  where id = p_attempt;
end;
$$;

-- The submitted result view with correct answers and explanations. Internal.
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

  if v_a.status = 'in_progress' and v_quiz.time_limit_minutes is not null
     and now() > v_a.started_at + make_interval(mins => v_quiz.time_limit_minutes) then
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
  select * into v_quiz from assessment.quizzes q where q.id = v_a.quiz_id;
  if v_quiz.time_limit_minutes is not null
     and now() > v_a.started_at + make_interval(mins => v_quiz.time_limit_minutes) then
    perform assessment.grade_attempt(p_attempt);
    return false;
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
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_a.status = 'in_progress' then
    perform assessment.grade_attempt(p_attempt);
  end if;
  return assessment.attempt_result(p_attempt);
end;
$$;

create or replace function assessment.student_list_my_attempts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'attemptId', a.id,
      'quizId', q.id,
      'quizTitle', q.title,
      'courseId', q.course_id,
      'courseTitle', c.title,
      'courseSlug', c.slug,
      'scorePercent', a.score_percent,
      'passed', a.passed,
      'status', a.status,
      'startedAt', a.started_at,
      'submittedAt', a.submitted_at,
      'durationSeconds', a.duration_seconds
    ) order by a.started_at desc), '[]'::jsonb)
  into v_rows
  from assessment.attempts a
  join assessment.quizzes q on q.id = a.quiz_id
  left join catalogue.courses c on c.id = q.course_id
  where a.account_id = v_uid
    and a.status <> 'in_progress';
  return v_rows;
end;
$$;

-- ---------------------------------------------------------------- grants

revoke all on function assessment.can_author_quiz(uuid) from public;
revoke all on function assessment.answer_is_correct(text, jsonb, jsonb) from public;
revoke all on function assessment.grade_attempt(uuid) from public;
revoke all on function assessment.attempt_result(uuid) from public;
revoke all on function assessment.save_quiz(uuid, uuid, text, int, int, int, boolean, boolean, boolean, text) from public;
revoke all on function assessment.save_question(uuid, uuid, text, text, jsonb, jsonb, int, int, text) from public;
revoke all on function assessment.delete_question(uuid) from public;
revoke all on function assessment.instructor_course_quiz(uuid) from public;
revoke all on function assessment.instructor_get_quiz(uuid) from public;
revoke all on function assessment.instructor_list_attempts(uuid) from public;
revoke all on function assessment.instructor_export_data(uuid) from public;
revoke all on function assessment.student_course_quiz(uuid) from public;
revoke all on function assessment.student_start_attempt(uuid) from public;
revoke all on function assessment.student_get_attempt(uuid) from public;
revoke all on function assessment.student_save_answer(uuid, uuid, jsonb) from public;
revoke all on function assessment.student_submit_attempt(uuid) from public;
revoke all on function assessment.student_list_my_attempts() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function assessment.save_quiz(uuid, uuid, text, int, int, int, boolean, boolean, boolean, text) to authenticated';
    execute 'grant execute on function assessment.save_question(uuid, uuid, text, text, jsonb, jsonb, int, int, text) to authenticated';
    execute 'grant execute on function assessment.delete_question(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_course_quiz(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_get_quiz(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_list_attempts(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_export_data(uuid) to authenticated';
    execute 'grant execute on function assessment.student_course_quiz(uuid) to authenticated';
    execute 'grant execute on function assessment.student_start_attempt(uuid) to authenticated';
    execute 'grant execute on function assessment.student_get_attempt(uuid) to authenticated';
    execute 'grant execute on function assessment.student_save_answer(uuid, uuid, jsonb) to authenticated';
    execute 'grant execute on function assessment.student_submit_attempt(uuid) to authenticated';
    execute 'grant execute on function assessment.student_list_my_attempts() to authenticated';
  end if;
end $$;
