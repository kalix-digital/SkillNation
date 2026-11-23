-- Instructor dashboard ownership tests (P10-2 slice B, SN-IAD-001 §7).
-- Runs after instructor_application.sql; reuses its fixtures and rls_smoke's accounts:
-- account 2 is an approved instructor owning c1 (published) and c2 (draft), account 1 is a learner.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/instructor_dashboard.sql

create or replace function public.assert_raises(
  p_sql text,
  p_state text,
  p_message text
)
returns void
language plpgsql
as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state = p_state then
      return;
    end if;
    raise exception 'ASSERT FAILED: % (expected %, got % %)', p_message, p_state, v_state, sqlerrm;
  end;

  raise exception 'ASSERT FAILED: % (expected %, nothing raised)', p_message, p_state;
end;
$$;

-- ---------------------------------------------------------------- fixtures
-- Account 14 is a second approved instructor with its own published course c3. Account 15 is a
-- revoked instructor with a course of its own, so the guard is tested on both sides of approval.
-- Account 12 is the pending applicant rls_smoke creates.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000e', 'instructor-fourteen@example.test'),
  ('00000000-0000-0000-0000-00000000000f', 'revoked-fifteen@example.test');

update identity.accounts set email_verified_at = now()
where id in ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000f');

insert into identity.profiles (account_id, display_name) values
  ('00000000-0000-0000-0000-00000000000e', 'Instructor Fourteen'),
  ('00000000-0000-0000-0000-00000000000f', 'Revoked Fifteen')
  on conflict (account_id) do nothing;

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at) values
  ('00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-00000000000e',
   'instructor-fourteen', 'approved', now()),
  ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000000f',
   'revoked-fifteen', 'revoked', now());

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000c7', 'fourteen-course', 'Fourteen Course',
       c.id, 'instructor', '00000000-0000-0000-0000-00000000000e',
       '00000000-0000-0000-0000-0000000000a6', 'free', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state)
select '00000000-0000-0000-0000-0000000000c8', 'fifteen-course', 'Fifteen Course',
       c.id, 'instructor', '00000000-0000-0000-0000-00000000000f',
       '00000000-0000-0000-0000-0000000000a7', 'free', 'draft', 'none'
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position)
values ('00000000-0000-0000-0000-0000000000d7', '00000000-0000-0000-0000-0000000000c7', 'Week one', 1);

insert into catalogue.lessons (id, chapter_id, course_id, title, lesson_type, position)
values
  ('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000d7',
   '00000000-0000-0000-0000-0000000000c7', 'First lesson', 'text', 1),
  ('00000000-0000-0000-0000-0000000000e8', '00000000-0000-0000-0000-0000000000d7',
   '00000000-0000-0000-0000-0000000000c7', 'Second lesson', 'text', 2);

-- Account 1 is enrolled in both instructors' courses, so the two dashboards would be identical if
-- the ownership filter were missing. Account 12 is enrolled in c3 only and has finished it.
insert into enrolment.enrolments (account_id, course_id, status, source, enrolled_at)
values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1',
   'active', 'purchase', now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c7',
   'active', 'free', now() - interval '2 days'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000c7',
   'completed', 'free', now() - interval '1 day');

update enrolment.enrolments
set completed_at = enrolled_at
where account_id = '00000000-0000-0000-0000-00000000000c'
  and course_id = '00000000-0000-0000-0000-0000000000c7';

-- A progress row may already exist from rls_smoke's lesson-progress fixtures, so the projections
-- are set rather than inserted.
insert into enrolment.course_progress (account_id, course_id, completed_lessons, total_lessons, percent)
values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 1, 2, 50),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c7', 1, 2, 50),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000c7', 2, 2, 100)
on conflict (account_id, course_id) do update
  set completed_lessons = excluded.completed_lessons,
      total_lessons = excluded.total_lessons,
      percent = excluded.percent;

-- ---------------------------------------------------------------- account 2: its own two courses
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select count(*) from instructor.my_courses()) = 2,
  'the instructor sees exactly the two courses they own');

select public.assert_true(
  (select count(*) from instructor.my_courses()
    where id = '00000000-0000-0000-0000-0000000000c7') = 0,
  'another instructor course is absent from the list');

select public.assert_true(
  (select learners from instructor.my_courses()
    where id = '00000000-0000-0000-0000-0000000000c1') = 1,
  'the owned course counts its one learner');

select public.assert_true(
  (select lessons from instructor.my_courses()
    where id = '00000000-0000-0000-0000-0000000000c1') = 2,
  'the owned course counts its published lessons');

select public.assert_true(
  (select count(*) from instructor.my_students()) = 1,
  'the student list covers owned courses only');

select public.assert_true(
  (select count(*) from instructor.my_students('00000000-0000-0000-0000-0000000000c7'::uuid)) = 0,
  'another instructor course id returns no learners');

select public.assert_true(
  (select percent from instructor.my_students() limit 1) = 50,
  'the student row carries the progress figure');

select public.assert_true(
  (instructor.my_analytics() ->> 'courses')::int = 2
  and (instructor.my_analytics() ->> 'published')::int = 1
  and (instructor.my_analytics() ->> 'learners')::int = 1
  and (instructor.my_analytics() ->> 'completions')::int = 0,
  'analytics counts owned courses and their learners only');

-- ---------------------------------------------------------------- account 14: the second instructor
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';

select public.assert_true(
  (select count(*) from instructor.my_courses()) = 1
  and (select id::text from instructor.my_courses()) = '00000000-0000-0000-0000-0000000000c7',
  'the second instructor sees only their own course');

select public.assert_true(
  (select count(*) from instructor.my_students()) = 2,
  'the second instructor sees the two learners of their course');

select public.assert_true(
  (select count(*) from instructor.my_students('00000000-0000-0000-0000-0000000000c1'::uuid)) = 0,
  'the first instructor course returns nothing to the second');

select public.assert_true(
  (instructor.my_analytics() ->> 'learners')::int = 2
  and (instructor.my_analytics() ->> 'completions')::int = 1
  and (instructor.my_analytics() ->> 'averagePercent')::int = 75,
  'the second instructor analytics cover their learners only');

-- A limit outside SN-IAD-001 §4's range is a validation refusal, not a clamp.
select public.assert_raises(
  $sql$select instructor.my_students(null, 0)$sql$,
  '22023',
  'a limit below one is refused');

select public.assert_raises(
  $sql$select instructor.my_students(null, 501)$sql$,
  '22023',
  'a limit above five hundred is refused');

-- ---------------------------------------------------------------- callers without an approved profile
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select * from instructor.my_courses()$sql$,
  '42501',
  'a learner cannot read the instructor course list');

select public.assert_raises(
  $sql$select * from instructor.my_students()$sql$,
  '42501',
  'a learner cannot read the instructor student list');

select public.assert_raises(
  $sql$select instructor.my_analytics()$sql$,
  '42501',
  'a learner cannot read the instructor analytics');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';

select public.assert_raises(
  $sql$select * from instructor.my_courses()$sql$,
  '42501',
  'a pending applicant cannot read the dashboard');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';

select public.assert_raises(
  $sql$select * from instructor.my_courses()$sql$,
  '42501',
  'a revoked instructor cannot read the dashboard');

reset role;

-- The anonymous role holds no execute grant at all.
set role anon;

select public.assert_raises(
  $sql$select * from instructor.my_courses()$sql$,
  '42501',
  'an anonymous caller cannot execute the projection');

reset role;

-- A soft-deleted course leaves the list and every count.
update catalogue.courses set deleted_at = now()
where id = '00000000-0000-0000-0000-0000000000c2';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select count(*) from instructor.my_courses()) = 1
  and (instructor.my_analytics() ->> 'courses')::int = 1,
  'a deleted course is excluded from the list and the counts');

reset role;

-- Restore the fixture state later suites expect.
update catalogue.courses set deleted_at = null
where id = '00000000-0000-0000-0000-0000000000c2';

select 'Instructor dashboard test passed' as result;
