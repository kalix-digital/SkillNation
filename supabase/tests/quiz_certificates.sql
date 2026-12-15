-- Quiz and certificates (P8-47; SN-MOD-013, SN-MOD-014, SN-FR-006, SN-FR-038, SN-FR-120…124).
--
-- Covers the optional course switches, the quiz row linked to the course and its subject, the
-- automatic certificate on completion, the quiz-required rule, the snapshot facts, the learner's
-- own read and the public verification. Its own accounts (71 learner, 72 instructor, 73 another
-- learner) and its own courses (d1–d3) keep it clear of every earlier suite's fixtures.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/quiz_certificates.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000071', 'cert-learner@example.test', '{"display_name":"Cert Learner"}'),
  ('00000000-0000-0000-0000-000000000072', 'cert-instructor@example.test', '{"display_name":"Cert Instructor"}'),
  ('00000000-0000-0000-0000-000000000073', 'cert-other@example.test', '{"display_name":"Other Learner"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000071',
  '00000000-0000-0000-0000-000000000072',
  '00000000-0000-0000-0000-000000000073'
);

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-000000000a71', '00000000-0000-0000-0000-000000000072',
        'cert-instructor', 'approved', now());

-- d1: certificate on, quiz off. d2: quiz and certificate on, certificate needs the quiz.
-- d3: certificate off.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at,
   quiz_enabled, certificate_enabled, certificate_requires_quiz)
select '00000000-0000-0000-0000-00000000d001', 'cert-course-one', 'Certificate Course One',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000072',
       '00000000-0000-0000-0000-000000000a71', 'free', 'published', 'approved', now(),
       false, true, false
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at,
   quiz_enabled, certificate_enabled, certificate_requires_quiz)
select '00000000-0000-0000-0000-00000000d002', 'cert-course-two', 'Certificate Course Two',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000072',
       '00000000-0000-0000-0000-000000000a71', 'free', 'published', 'approved', now(),
       true, true, true
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at,
   quiz_enabled, certificate_enabled, certificate_requires_quiz)
select '00000000-0000-0000-0000-00000000d003', 'cert-course-three', 'Certificate Course Three',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000072',
       '00000000-0000-0000-0000-000000000a71', 'free', 'published', 'approved', now(),
       false, false, false
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000d001', 'Chapter One', 1),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-00000000d002', 'Chapter One', 1),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-00000000d003', 'Chapter One', 1);

insert into catalogue.lessons
  (id, chapter_id, course_id, title, lesson_type, position, body_markdown, duration_seconds)
values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000e001',
   '00000000-0000-0000-0000-00000000d001', 'Lesson One', 'text', 1, 'Body', 3600),
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-00000000e002',
   '00000000-0000-0000-0000-00000000d002', 'Lesson One', 'text', 1, 'Body', 1800),
  ('00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-00000000e003',
   '00000000-0000-0000-0000-00000000d003', 'Lesson One', 'text', 1, 'Body', 600);

-- ---------------------------------------------------------------- C1: certificate on completion
insert into enrolment.enrolments (account_id, course_id, status, source)
values ('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000d001', 'active', 'free');

insert into enrolment.lesson_progress (account_id, lesson_id, course_id, completed_at)
values ('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000f001',
        '00000000-0000-0000-0000-00000000d001', now());

select public.assert_true(
  (select status = 'completed' from enrolment.enrolments
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d001'),
  'C1 completing the course moves the enrolment to completed');

select public.assert_true(
  (select count(*) from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d001') = 1,
  'C1 a certificate is issued when an enrolment completes on a certificate course');

select public.assert_true(
  (select reference ~ '^SN-CERT-[A-Z0-9]{4}-[A-Z0-9]{4}$'
   from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d001'),
  'C1 the reference has the SN-CERT-XXXX-XXXX shape');

select public.assert_true(
  (select learner_name_snapshot = 'Cert Learner'
      and course_title_snapshot = 'Certificate Course One'
      and instructor_name_snapshot = 'Cert Instructor'
      and category_name_snapshot = 'Web Development'
      and level_snapshot = 'beginner'
      and category_id = (select id from catalogue.categories where slug = 'web-development')
      and quiz_id is null
      and revoked_at is null
   from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d001'),
  'C1 the certificate freezes the learner, course, instructor, subject and level');

-- Calling issue_for again is idempotent: one certificate per (learner, course).
select certificates.issue_for('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000d001') is not null as reissued \gset
select public.assert_true(:'reissued'::boolean, 'C1 issue_for returns the existing certificate');
select public.assert_true(
  (select count(*) from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d001') = 1,
  'C1 exactly one certificate exists per learner and course');

select reference as cert_ref from certificates.certificates
where account_id = '00000000-0000-0000-0000-000000000071'
  and course_id = '00000000-0000-0000-0000-00000000d001' \gset

-- ---------------------------------------------------------------- C2: public verification as anon
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select learner_name = 'Cert Learner'
      and course_title = 'Certificate Course One'
      and issuer_name = 'Cert Instructor'
      and issued_at is not null
      and revoked_at is null
   from certificates.verify(:'cert_ref')),
  'C2 anon verifies a certificate and sees only the allowed facts');

select public.assert_true(
  (select count(*) from certificates.verify('SN-CERT-0000-0000')) = 0,
  'C2 an unknown reference verifies to no row');

reset role;

-- ---------------------------------------------------------------- C3: learner reads are own rows only
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000071';

select public.assert_true(
  (select count(*) from certificates.list_mine()) = 1,
  'C3 list_mine returns the learner''s own certificate');

select public.assert_true(
  (select course_slug = 'cert-course-one'
      and course_title = 'Certificate Course One'
      and learner_name = 'Cert Learner'
      and duration_seconds = 3600
   from certificates.get_mine(:'cert_ref')),
  'C3 get_mine returns the joined course and duration');

select public.assert_true(
  (select count(*) from certificates.certificates) = 1,
  'C3 the table policy hides other learners'' certificates');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000073';
select public.assert_true(
  (select count(*) from certificates.list_mine()) = 0,
  'C3 another learner lists no certificates of their own');
reset role;

-- ---------------------------------------------------------------- C4: quiz linked to course and subject, certificate needs a pass
select public.assert_true(
  (select count(*) = 1
      and bool_and(q.category_id = c.category_id)
      and bool_and(q.is_required)
   from assessment.quizzes q
   join catalogue.courses c on c.id = q.course_id
   where q.course_id = '00000000-0000-0000-0000-00000000d002'),
  'C4 a quiz row is created for the course, linked to its subject and marked required');

select public.assert_true(
  (select count(*) = 0 from assessment.quizzes where course_id = '00000000-0000-0000-0000-00000000d001'),
  'C4 no quiz row exists while quiz_enabled is false');

update catalogue.courses
set category_id = (select id from catalogue.categories where slug = 'ui-ux-design')
where id = '00000000-0000-0000-0000-00000000d002';

select public.assert_true(
  (select q.category_id = c.category_id
   from assessment.quizzes q
   join catalogue.courses c on c.id = q.course_id
   where q.course_id = '00000000-0000-0000-0000-00000000d002'),
  'C4 changing the course subject moves the quiz with it');

insert into enrolment.enrolments (account_id, course_id, status, source)
values ('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000d002', 'active', 'free');

insert into enrolment.lesson_progress (account_id, lesson_id, course_id, completed_at)
values ('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000f002',
        '00000000-0000-0000-0000-00000000d002', now());

select public.assert_true(
  (select status = 'completed' from enrolment.enrolments
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d002'),
  'C4 the quiz course is completed');

select public.assert_true(
  (select count(*) from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d002') = 0,
  'C4 no certificate is issued before the required quiz is passed');

insert into assessment.attempts (quiz_id, account_id, score_percent, passed)
select q.id, '00000000-0000-0000-0000-000000000071', 90, true
from assessment.quizzes q where q.course_id = '00000000-0000-0000-0000-00000000d002';

select public.assert_true(
  (select count(*) = 1
      and bool_and(c.quiz_id = q.id)
      and bool_and(c.category_name_snapshot = 'UI/UX Design')
   from certificates.certificates c
   cross join assessment.quizzes q
   where c.account_id = '00000000-0000-0000-0000-000000000071'
     and c.course_id = '00000000-0000-0000-0000-00000000d002'
     and q.course_id = '00000000-0000-0000-0000-00000000d002'),
  'C4 a passed quiz issues the certificate and records the quiz and subject');

-- ---------------------------------------------------------------- C5: certificate off issues nothing
insert into enrolment.enrolments (account_id, course_id, status, source)
values ('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000d003', 'active', 'free');

insert into enrolment.lesson_progress (account_id, lesson_id, course_id, completed_at)
values ('00000000-0000-0000-0000-000000000071', '00000000-0000-0000-0000-00000000f003',
        '00000000-0000-0000-0000-00000000d003', now());

select public.assert_true(
  (select status = 'completed' from enrolment.enrolments
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d003'),
  'C5 the certificate-off course is completed');

select public.assert_true(
  (select count(*) from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d003') = 0,
  'C5 a course with certificate_enabled false issues no certificate');

-- ---------------------------------------------------------------- C6: turning the certificate on backfills
update catalogue.courses set certificate_enabled = true
where id = '00000000-0000-0000-0000-00000000d003';

select public.assert_true(
  (select count(*) from certificates.certificates
   where account_id = '00000000-0000-0000-0000-000000000071'
     and course_id = '00000000-0000-0000-0000-00000000d003') = 1,
  'C6 enabling the certificate issues one to a learner who already completed the course');

-- ---------------------------------------------------------------- C7: the course switch guard
do $$
begin
  begin
    update catalogue.courses
    set certificate_requires_quiz = true, quiz_enabled = false
    where id = '00000000-0000-0000-0000-00000000d001';
    raise exception 'ASSERT FAILED: C7 a certificate cannot require a quiz that is off';
  exception when check_violation then
    null;
  end;
end $$;
