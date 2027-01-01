-- SN-QZ-001 Phase 1: online quiz core (course quiz authoring, student attempt and scoring).
-- 1 January 2027. SN-DEC-085. Own accounts 241 (instructor), 242 (learner), 243 (other learner);
-- own course b1. Leaves no shared figure changed.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/quiz_phase1.sql

-- ---------------------------------------------------------------- fixtures

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000241', 'quiz-instructor@example.test', '{"display_name":"Quiz Instructor"}'),
  ('00000000-0000-0000-0000-000000000242', 'quiz-learner@example.test', '{"display_name":"Quiz Learner"}'),
  ('00000000-0000-0000-0000-000000000243', 'quiz-other@example.test', '{"display_name":"Quiz Other"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000242',
  '00000000-0000-0000-0000-000000000243'
);

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-000000000b41', '00000000-0000-0000-0000-000000000241',
        'quiz-phase1-instructor', 'approved', now());

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at, quiz_enabled)
select '00000000-0000-0000-0000-00000000b101', 'quiz-phase1-course', 'Quiz Phase One Course',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000241',
       '00000000-0000-0000-0000-000000000b41', 'free', 'published', 'approved', now(), false
from catalogue.categories c where c.slug = 'web-development';

-- ---------------------------------------------------------------- schema posture

select public.assert_true(
  exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'quizzes' and column_name = 'status')
  and exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'quizzes' and column_name = 'time_limit_minutes')
  and exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'questions' and column_name = 'points')
  and exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'attempts' and column_name = 'status')
  and exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
          where t.typname = 'question_type' and e.enumlabel = 'short_answer'),
  'P1 quiz schema additions exist');

select public.assert_true(
  not has_table_privilege('authenticated', 'assessment.quizzes', 'select')
  and not has_table_privilege('authenticated', 'assessment.questions', 'select')
  and not has_table_privilege('authenticated', 'assessment.attempts', 'select')
  and not has_function_privilege('authenticated', 'assessment.grade_attempt(uuid)', 'execute')
  and not has_function_privilege('anon', 'assessment.save_quiz(uuid,uuid,text,int,int,int,boolean,boolean,boolean,text)', 'execute'),
  'P1 quiz tables and internal functions are closed to browser roles');

-- ---------------------------------------------------------------- instructor authoring

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000241';

select set_config('test.quiz', assessment.save_quiz(
  null, '00000000-0000-0000-0000-00000000b101', 'Phase One Quiz', 60, 2, 30,
  false, false, false, 'published'
)::text, false);

select public.assert_true(
  assessment.instructor_course_quiz('00000000-0000-0000-0000-00000000b101') ->> 'quizId'
    = current_setting('test.quiz'),
  'P1 the instructor sees the course quiz');

select set_config('test.q1', assessment.save_question(
  null, current_setting('test.quiz')::uuid, 'Which one is correct?', 'single_choice',
  '[{"id":"a","text":"Alpha"},{"id":"b","text":"Beta"}]'::jsonb, '["a"]'::jsonb, 2, null, 'Alpha is right.'
)::text, false);

select set_config('test.q2', assessment.save_question(
  null, current_setting('test.quiz')::uuid, 'Pick both correct ones', 'multiple_choice',
  '[{"id":"a","text":"One"},{"id":"b","text":"Two"},{"id":"c","text":"Three"}]'::jsonb,
  '["a","c"]'::jsonb, 2, null, null
)::text, false);

select set_config('test.q3', assessment.save_question(
  null, current_setting('test.quiz')::uuid, 'The sky is blue', 'true_false',
  '[]'::jsonb, '["true"]'::jsonb, 1, null, null
)::text, false);

select set_config('test.q4', assessment.save_question(
  null, current_setting('test.quiz')::uuid, 'Name a Nigerian city', 'short_answer',
  '[]'::jsonb, '["Lagos","Eko"]'::jsonb, 1, null, null
)::text, false);

select public.assert_true(
  jsonb_array_length(assessment.instructor_get_quiz(current_setting('test.quiz')::uuid) -> 'questions') = 4
  and assessment.instructor_get_quiz(current_setting('test.quiz')::uuid) -> 'questions' -> 3 ->> 'type' = 'short_answer'
  and assessment.instructor_get_quiz(current_setting('test.quiz')::uuid) -> 'questions' -> 0 ->> 'points' = '2',
  'P1 four questions are saved and read back with points and type');

do $$
begin
  begin
    perform assessment.save_question(
      null, current_setting('test.quiz')::uuid, 'Bad single choice', 'single_choice',
      '[{"id":"a","text":"A"},{"id":"b","text":"B"}]'::jsonb, '["a","b"]'::jsonb, 1, null, null);
    raise exception 'ASSERT FAILED: single choice accepted two correct answers';
  exception when others then
    if sqlerrm not like 'invalid_correct_answer%' then raise; end if;
  end;
  begin
    perform assessment.save_question(
      null, current_setting('test.quiz')::uuid, 'Bad short answer', 'short_answer',
      '[]'::jsonb, '[]'::jsonb, 1, null, null);
    raise exception 'ASSERT FAILED: short answer accepted no accepted answers';
  exception when others then
    if sqlerrm not like 'invalid_correct_answer%' then raise; end if;
  end;
  begin
    perform assessment.save_quiz(
      current_setting('test.quiz')::uuid, null, 'Valid title', 0, 1, 10, false, false, false, 'published');
    raise exception 'ASSERT FAILED: invalid pass percent accepted';
  exception when others then
    if sqlerrm not like 'invalid_pass_percent%' then raise; end if;
  end;
end $$;

-- A dummy fifth question can be deleted again.
select set_config('test.q5', assessment.save_question(
  null, current_setting('test.quiz')::uuid, 'Temporary question', 'true_false',
  '[]'::jsonb, '["false"]'::jsonb, 1, 0, null
)::text, false);
select assessment.delete_question(current_setting('test.q5')::uuid);
select public.assert_true(
  jsonb_array_length(assessment.instructor_get_quiz(current_setting('test.quiz')::uuid) -> 'questions') = 4,
  'P1 deleting a question returns the quiz to four questions');

-- ---------------------------------------------------------------- learner access

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000242';

select public.assert_true(
  assessment.student_course_quiz('00000000-0000-0000-0000-00000000b101') is null,
  'P1 a non-enrolled learner sees no quiz');

do $$
begin
  begin
    perform assessment.student_start_attempt(current_setting('test.quiz')::uuid);
    raise exception 'ASSERT FAILED: non-enrolled learner started an attempt';
  exception when others then
    if sqlerrm not like 'entitlement_required%' then raise; end if;
  end;
end $$;

reset role;
insert into enrolment.enrolments (account_id, course_id, status, source)
values ('00000000-0000-0000-0000-000000000242', '00000000-0000-0000-0000-00000000b101', 'active', 'free');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000242';

select public.assert_true(
  assessment.student_course_quiz('00000000-0000-0000-0000-00000000b101') ->> 'questionCount' = '4'
  and assessment.student_course_quiz('00000000-0000-0000-0000-00000000b101') ->> 'attemptsUsed' = '0'
  and assessment.student_course_quiz('00000000-0000-0000-0000-00000000b101') -> 'passed' = 'false'::jsonb,
  'P1 an enrolled learner sees the published quiz');

select set_config('test.attempt1', assessment.student_start_attempt(
  current_setting('test.quiz')::uuid
)::text, false);

select public.assert_true(
  assessment.student_get_attempt(current_setting('test.attempt1')::uuid) ->> 'status' = 'in_progress'
  and jsonb_array_length(assessment.student_get_attempt(current_setting('test.attempt1')::uuid) -> 'questions') = 4
  and not (assessment.student_get_attempt(current_setting('test.attempt1')::uuid) -> 'questions' -> 0 ? 'correctOptionIds')
  and not (assessment.student_get_attempt(current_setting('test.attempt1')::uuid) -> 'questions' -> 0 ? 'explanation'),
  'P1 an in-progress attempt never exposes correct answers');

-- Starting again resumes the same in-progress attempt.
select public.assert_true(
  assessment.student_start_attempt(current_setting('test.quiz')::uuid)
    = current_setting('test.attempt1')::uuid,
  'P1 starting again resumes the in-progress attempt');

select assessment.student_save_answer(current_setting('test.attempt1')::uuid, current_setting('test.q1')::uuid, '"a"'::jsonb);
select assessment.student_save_answer(current_setting('test.attempt1')::uuid, current_setting('test.q2')::uuid, '["a","c"]'::jsonb);
select assessment.student_save_answer(current_setting('test.attempt1')::uuid, current_setting('test.q3')::uuid, '"true"'::jsonb);
select assessment.student_save_answer(current_setting('test.attempt1')::uuid, current_setting('test.q4')::uuid, '" lagos "'::jsonb);

select public.assert_true(
  assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'scorePercent' = '100'
  and assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'passed' = 'true'
  and assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'scorePoints' = '6'
  and assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'totalPoints' = '6'
  and assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'answeredCount' = '4'
  and assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'unansweredCount' = '0'
  and assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) -> 'questions' -> 0 ? 'correctOptionIds',
  'P1 a fully correct attempt scores 100 and passes');

-- Submitting again is idempotent and does not change the score.
select public.assert_true(
  assessment.student_submit_attempt(current_setting('test.attempt1')::uuid) ->> 'scorePercent' = '100',
  'P1 submitting twice returns the same result');

-- Second attempt: only the single-choice question is correct (2 of 6 points, 33%).
select set_config('test.attempt2', assessment.student_start_attempt(
  current_setting('test.quiz')::uuid
)::text, false);
select assessment.student_save_answer(current_setting('test.attempt2')::uuid, current_setting('test.q1')::uuid, '"a"'::jsonb);
select assessment.student_save_answer(current_setting('test.attempt2')::uuid, current_setting('test.q4')::uuid, '"Abuja"'::jsonb);

select public.assert_true(
  assessment.student_submit_attempt(current_setting('test.attempt2')::uuid) ->> 'scorePercent' = '33'
  and assessment.student_submit_attempt(current_setting('test.attempt2')::uuid) ->> 'passed' = 'false'
  and assessment.student_submit_attempt(current_setting('test.attempt2')::uuid) ->> 'scorePoints' = '2'
  and assessment.student_submit_attempt(current_setting('test.attempt2')::uuid) ->> 'unansweredCount' = '2',
  'P1 a partial attempt scores its points and fails below the pass mark');

do $$
begin
  begin
    perform assessment.student_start_attempt(current_setting('test.quiz')::uuid);
    raise exception 'ASSERT FAILED: a third attempt was started past the limit';
  exception when others then
    if sqlerrm not like 'attempt_limit_reached%' then raise; end if;
  end;
end $$;

do $$
begin
  begin
    perform assessment.student_save_answer(
      current_setting('test.attempt1')::uuid, current_setting('test.q1')::uuid, '"a"'::jsonb);
    raise exception 'ASSERT FAILED: a submitted attempt accepted an answer';
  exception when others then
    if sqlerrm not like 'attempt_closed%' then raise; end if;
  end;
end $$;

select public.assert_true(
  jsonb_array_length(assessment.student_list_my_attempts()) = 2,
  'P1 the learner lists their two submitted attempts');

-- ---------------------------------------------------------------- other learner isolation

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000243';

select public.assert_true(
  assessment.student_get_attempt(current_setting('test.attempt1')::uuid) is null,
  'P1 another learner cannot read the attempt');

do $$
begin
  begin
    perform assessment.student_save_answer(
      current_setting('test.attempt1')::uuid, current_setting('test.q1')::uuid, '"a"'::jsonb);
    raise exception 'ASSERT FAILED: another learner wrote an answer';
  exception when others then
    if sqlerrm not like 'attempt_not_found%' then raise; end if;
  end;
  begin
    perform assessment.instructor_list_attempts(current_setting('test.quiz')::uuid);
    raise exception 'ASSERT FAILED: another learner read the instructor attempt list';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

select public.assert_true(
  assessment.instructor_get_quiz(current_setting('test.quiz')::uuid) is null,
  'P1 another account cannot open the quiz authoring read');

-- ---------------------------------------------------------------- instructor reads and export

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000241';

select public.assert_true(
  jsonb_array_length(assessment.instructor_list_attempts(current_setting('test.quiz')::uuid)) = 2,
  'P1 the instructor lists both attempts');

select public.assert_true(
  assessment.instructor_export_data(current_setting('test.quiz')::uuid) ->> 'title' = 'Phase One Quiz'
  and assessment.instructor_export_data(current_setting('test.quiz')::uuid) ->> 'instructorName' = 'Quiz Instructor'
  and assessment.instructor_export_data(current_setting('test.quiz')::uuid) ->> 'passPercent' = '60'
  and jsonb_array_length(assessment.instructor_export_data(current_setting('test.quiz')::uuid) -> 'attempts') = 2
  and jsonb_array_length(assessment.instructor_export_data(current_setting('test.quiz')::uuid) -> 'questions') = 4
  and assessment.instructor_export_data(current_setting('test.quiz')::uuid) -> 'questions' -> 0 ->> 'correctCount' = '2'
  and assessment.instructor_export_data(current_setting('test.quiz')::uuid) -> 'questions' -> 3 ->> 'correctCount' = '1'
  and assessment.instructor_export_data(current_setting('test.quiz')::uuid) -> 'questions' -> 3 ->> 'unansweredCount' = '0'
  and assessment.instructor_export_data(current_setting('test.quiz')::uuid) -> 'questions' -> 1 ->> 'unansweredCount' = '1',
  'P1 export data carries the header, attempts and per-question counts');

-- ---------------------------------------------------------------- trigger-created quiz

reset role;
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at, quiz_enabled)
select '00000000-0000-0000-0000-00000000b102', 'quiz-phase1-trigger-course', 'Quiz Phase One Trigger',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000241',
       '00000000-0000-0000-0000-000000000b41', 'free', 'published', 'approved', now(), true
from catalogue.categories c where c.slug = 'web-development';

select public.assert_true(
  (select status = 'draft' from assessment.quizzes
   where course_id = '00000000-0000-0000-0000-00000000b102' and chapter_id is null),
  'P1 the quiz trigger still creates a draft quiz when the course switch is on');
