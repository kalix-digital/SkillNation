-- Re-review after a structural edit (P10-5 slice E, SN-CMS-001 D12, SN-FS-CM-001 F18/SN-BR-305).
-- Runs last and creates its own published course, so no earlier suite's fixture, catalogue count or
-- published-course read moves. It reuses the accounts the earlier suites leave behind: account 2 is
-- an approved instructor (profile a2), account 14 a second approved instructor, account 1 a learner
-- holding an entitlement on c1, account 16 the moderator added by course_moderation.sql.
-- `public.assert_raises` is defined by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/course_rereview.sql

-- ---------------------------------------------------------------- fixtures
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at, thumbnail_path)
select '00000000-0000-0000-0000-000000000cc9', 'rereview-course', 'Re-review Course',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'free', 'published', 'approved', now(),
       'https://example.test/rereview.jpg'
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position)
values ('00000000-0000-0000-0000-000000000cd9', '00000000-0000-0000-0000-000000000cc9',
        'Re-review chapter', 1);

insert into catalogue.lessons (id, chapter_id, course_id, title, lesson_type, position, media_source)
values ('00000000-0000-0000-0000-000000000ce9', '00000000-0000-0000-0000-000000000cd9',
        '00000000-0000-0000-0000-000000000cc9', 'Re-review lesson', 'video', 1, null);

-- A learner already holds access, and a decision is already on the record.
insert into enrolment.entitlements (account_id, course_id, source)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000cc9', 'purchase');

insert into catalogue.course_moderation (course_id, reviewer_id, decision, reason)
values ('00000000-0000-0000-0000-000000000cc9', '00000000-0000-0000-0000-000000000016',
        'approve', null);

-- ---------------------------------------------------------------- the transition (S12)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select catalogue.reopen_course_review('00000000-0000-0000-0000-000000000cc9');

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'pending'
          and submitted_at is not null
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc9'),
  'a structural edit returns the published course to submitted and pending');

reset role;

-- The catalogue gate the plan relies on: the course no longer matches `published and approved`.
select public.assert_true(
  (select count(*) from catalogue.courses
    where id = '00000000-0000-0000-0000-000000000cc9'
      and lifecycle_state = 'published' and moderation_state = 'approved') = 0,
  'the edited course leaves the published-and-approved catalogue gate');

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'course.rereview_requested'
      and target_id = '00000000-0000-0000-0000-000000000cc9'
      and actor_account_id = '00000000-0000-0000-0000-000000000002') = 1,
  'the re-review is audited against the owner');

select public.assert_true(
  (select count(*) from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000016'
      and kind = 'course_submitted'
      and title = 'A course is back for review') = 1,
  'each reviewer gets the in-app re-review notice');

-- Entitlements and completions are untouched by the transition.
select public.assert_true(
  (select count(*) from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000001'
      and course_id = '00000000-0000-0000-0000-000000000cc9') = 1,
  'the learner who already holds access keeps it');

-- The owner still reads the course, so the editor remains reachable during re-review.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select count(*) from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc9') = 1,
  'the owner still reads the course while it is re-reviewed');

-- A second call while the course is pending is a state error, not a second notice.
select public.assert_raises(
  $sql$select catalogue.reopen_course_review('00000000-0000-0000-0000-000000000cc9')$sql$,
  '22023',
  'a course already pending cannot be reopened again');

-- ---------------------------------------------------------------- refusals
-- Another instructor, a learner and an anonymous caller are all refused.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000014';

select public.assert_raises(
  $sql$select catalogue.reopen_course_review('00000000-0000-0000-0000-000000000cc9')$sql$,
  '42501',
  'another instructor cannot reopen a course they do not own');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select catalogue.reopen_course_review('00000000-0000-0000-0000-000000000cc9')$sql$,
  '42501',
  'a learner cannot reopen a course');

reset role;
set role anon;

select public.assert_raises(
  $sql$select catalogue.reopen_course_review('00000000-0000-0000-0000-000000000cc9')$sql$,
  '42501',
  'an anonymous caller cannot reopen a course');

reset role;

-- A draft is a first submission, not a re-review.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state)
select '00000000-0000-0000-0000-000000000cca', 'rereview-draft', 'Re-review Draft',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'free', 'draft', 'none'
from catalogue.categories c where c.slug = 'web-development';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $sql$select catalogue.reopen_course_review('00000000-0000-0000-0000-000000000cca')$sql$,
  '22023',
  'a draft cannot be reopened, it is submitted for the first time');

-- ---------------------------------------------------------------- history read
-- The owner reads the whole history of their own course, newest first; a second instructor reads none.
select public.assert_true(
  (select count(*) from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc9') = 1,
  'the owner reads the decision history of their own course');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000014';

select public.assert_true(
  (select count(*) from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc9') = 0,
  'another instructor reads no history for a course they do not own');

-- A decision after the re-review closes the loop: approve leaves it submitted and approved.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select catalogue.decide_course('00000000-0000-0000-0000-000000000cc9', 'approve', null, 'req-rereview');

reset role;

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'approved'
          and submitted_at is null
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc9'),
  're-approval leaves the edited course ready to be published again');

select 'Course re-review test passed' as result;
