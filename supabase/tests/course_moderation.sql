-- Course moderation transitions (P10-5 slice B, SN-CMS-001 §7 S1-S9).
-- Runs after course_review_guard.sql and reuses the fixtures it leaves behind: account 2 is an
-- approved instructor owning c1 (published) and c2 (draft), account 4 is an admin, account 6 is a
-- course manager (rls_smoke), account 12 is a pending applicant, account 14 a second instructor and
-- account 15 a revoked one. This file adds account 16, a moderator who is also an approved
-- instructor, so self-review can be tested. `public.assert_raises` is defined by
-- instructor_dashboard.sql.
--
-- Published courses are never created here, so the counts later suites read are untouched.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/course_moderation.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000016', 'moderator-sixteen@example.test');

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000016';

insert into identity.profiles (account_id, display_name)
values ('00000000-0000-0000-0000-000000000016', 'Moderator Sixteen')
on conflict (account_id) do update set display_name = excluded.display_name;

insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000016', 'moderator');

-- The moderator owns a course of their own, so `decide_course` can be asked to review it.
insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-000000000ab1', '00000000-0000-0000-0000-000000000016',
        'moderator-sixteen', 'approved', now());

-- cc0 is complete. cc1-cc5 each break exactly one F12 item. cc6 is the moderator's own course.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, thumbnail_path, outcomes)
select v.id::uuid, v.slug, v.title, c.id, 'instructor', v.owner::uuid,
       v.profile::uuid, 'free', 'draft', 'none', v.thumbnail, v.outcomes::jsonb
from catalogue.categories c
cross join (values
  ('00000000-0000-0000-0000-000000000cc0', 'moderation-ready', 'Moderation Ready Course',
   '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
   'https://cdn.example.test/thumb.jpg', '["Ship a feature","Debug a regression"]'),
  ('00000000-0000-0000-0000-000000000cc1', 'moderation-no-thumbnail', 'Moderation No Thumbnail',
   '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
   null, '["Ship a feature"]'),
  ('00000000-0000-0000-0000-000000000cc2', 'moderation-no-chapters', 'Moderation No Chapters',
   '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
   'https://cdn.example.test/thumb.jpg', '["Ship a feature"]'),
  ('00000000-0000-0000-0000-000000000cc3', 'moderation-empty-chapter', 'Moderation Empty Chapter',
   '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
   'https://cdn.example.test/thumb.jpg', '["Ship a feature"]'),
  ('00000000-0000-0000-0000-000000000cc4', 'moderation-no-outcomes', 'Moderation No Outcomes',
   '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
   'https://cdn.example.test/thumb.jpg', '[]'),
  ('00000000-0000-0000-0000-000000000cc5', 'moderation-contentless', 'Moderation Contentless',
   '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
   'https://cdn.example.test/thumb.jpg', '["Ship a feature"]'),
  ('00000000-0000-0000-0000-000000000cc6', 'moderation-self-review', 'Moderation Self Review',
   '00000000-0000-0000-0000-000000000016', '00000000-0000-0000-0000-000000000ab1',
   'https://cdn.example.test/thumb.jpg', '["Ship a feature"]')
) as v(id, slug, title, owner, profile, thumbnail, outcomes)
where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position) values
  ('00000000-0000-0000-0000-000000000dd0', '00000000-0000-0000-0000-000000000cc0', 'Week one', 1),
  ('00000000-0000-0000-0000-000000000dd1', '00000000-0000-0000-0000-000000000cc1', 'Week one', 1),
  ('00000000-0000-0000-0000-000000000dd3', '00000000-0000-0000-0000-000000000cc3', 'Empty week', 1),
  ('00000000-0000-0000-0000-000000000dd4', '00000000-0000-0000-0000-000000000cc4', 'Week one', 1),
  ('00000000-0000-0000-0000-000000000dd5', '00000000-0000-0000-0000-000000000cc5', 'Week one', 1),
  ('00000000-0000-0000-0000-000000000dd6', '00000000-0000-0000-0000-000000000cc6', 'Week one', 1);

insert into catalogue.lessons
  (id, chapter_id, course_id, title, lesson_type, position, body_markdown, media_asset_id,
   media_source)
values
  ('00000000-0000-0000-0000-000000000ee0', '00000000-0000-0000-0000-000000000dd0',
   '00000000-0000-0000-0000-000000000cc0', 'Reading', 'text', 1, 'The lesson body.', null, null),
  ('00000000-0000-0000-0000-000000000ee1', '00000000-0000-0000-0000-000000000dd0',
   '00000000-0000-0000-0000-000000000cc0', 'Watching', 'video', 2, null, 'yt-abc123', 'youtube'),
  ('00000000-0000-0000-0000-000000000ee2', '00000000-0000-0000-0000-000000000dd1',
   '00000000-0000-0000-0000-000000000cc1', 'Reading', 'text', 1, 'The lesson body.', null, null),
  ('00000000-0000-0000-0000-000000000ee3', '00000000-0000-0000-0000-000000000dd4',
   '00000000-0000-0000-0000-000000000cc4', 'Reading', 'text', 1, 'The lesson body.', null, null),
  ('00000000-0000-0000-0000-000000000ee5', '00000000-0000-0000-0000-000000000dd5',
   '00000000-0000-0000-0000-000000000cc5', 'Empty video', 'video', 1, null, null, null),
  ('00000000-0000-0000-0000-000000000ee6', '00000000-0000-0000-0000-000000000dd6',
   '00000000-0000-0000-0000-000000000cc6', 'Reading', 'text', 1, 'The lesson body.', null, null);

-- ---------------------------------------------------------------- S1: a complete draft submits
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select catalogue.submit_course('00000000-0000-0000-0000-000000000cc0');

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'pending'
          and submitted_at is not null
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc0'),
  'submitting a complete course moves it to submitted and pending with a queue timestamp');

reset role;

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'course.submitted'
      and target_id = '00000000-0000-0000-0000-000000000cc0'
      and actor_account_id = '00000000-0000-0000-0000-000000000002') = 1,
  'the submission writes one audit row naming the owner as the actor');

-- Q3 (recommended): the reviewer sees it in-app, and no per-submission email is queued.
select public.assert_true(
  (select count(*) from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000016'
      and kind = 'course_submitted') = 1,
  'the moderator has an in-app submission notice');

select public.assert_true(
  (select count(*) from notify.email_deliveries
    where template = 'course_submitted@1') = 0,
  'the submission notice queues no email while Q3 is unanswered');

select public.assert_true(
  (select count(*) from notify.notifications
    where account_id in ('00000000-0000-0000-0000-000000000004',
                         '00000000-0000-0000-0000-000000000006')
      and kind = 'course_submitted') = 2,
  'the administrator and the course manager are told as well');

-- ---------------------------------------------------------------- S9: only a draft submits
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc0')$sql$,
  '22023',
  'a submitted course cannot be submitted again');

-- ---------------------------------------------------------------- S2: every F12 refusal
select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc1')$sql$,
  '22023',
  'a course without a thumbnail is refused');

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc2')$sql$,
  '22023',
  'a course without a chapter is refused');

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc3')$sql$,
  '22023',
  'a course with an empty chapter is refused');

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc4')$sql$,
  '22023',
  'a course with no outcomes is refused');

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc5')$sql$,
  '22023',
  'a course with a lesson that has no content is refused');

select public.assert_true(
  (select count(*) from catalogue.courses
    where id in ('00000000-0000-0000-0000-000000000cc1',
                 '00000000-0000-0000-0000-000000000cc2',
                 '00000000-0000-0000-0000-000000000cc3',
                 '00000000-0000-0000-0000-000000000cc4',
                 '00000000-0000-0000-0000-000000000cc5')
      and lifecycle_state = 'draft'
      and moderation_state = 'none'
      and submitted_at is null) = 5,
  'a refused submission changes nothing on any of the five courses');

-- The queue timestamp is not an owner-writable column either (G7 joins the G1 guard).
select public.assert_raises(
  $sql$update catalogue.courses set submitted_at = now()
       where id = '00000000-0000-0000-0000-000000000cc1'$sql$,
  '42501',
  'an instructor cannot write the queue timestamp directly');

-- ---------------------------------------------------------------- S3/S4: who may submit
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc1')$sql$,
  '42501',
  'a learner cannot submit a course');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc1')$sql$,
  '42501',
  'a pending applicant cannot submit a course');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc1')$sql$,
  '42501',
  'a revoked instructor cannot submit even their own course');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc1')$sql$,
  '42501',
  'an instructor cannot submit another instructor course');

reset role;
set role anon;

select public.assert_raises(
  $sql$select catalogue.submit_course('00000000-0000-0000-0000-000000000cc1')$sql$,
  '42501',
  'an anonymous caller cannot execute the submission function');

-- ---------------------------------------------------------------- S7: who may decide
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'approve')$sql$,
  '42501',
  'an instructor cannot decide a course');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'approve')$sql$,
  '42501',
  'a learner cannot decide a course');

-- ---------------------------------------------------------------- S8: the reason rule
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'reject')$sql$,
  '22023',
  'a rejection with no reason is refused');

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'reject', 'too short')$sql$,
  '22023',
  'a nine character rejection reason is refused');

select public.assert_raises(
  format(
    $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'request_changes', %L)$sql$,
    repeat('a', 1001)
  ),
  '22023',
  'a 1001 character change request is refused');

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'approve', 'Looks good to me')$sql$,
  '22023',
  'an approval carrying a reason is refused');

-- A draft course is not awaiting a decision.
select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc1', 'approve')$sql$,
  '22023',
  'a draft course cannot be decided');

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'pending'
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc0'),
  'the refused decisions left the submitted course in the queue');

-- ---------------------------------------------------------------- S6: request changes
select catalogue.decide_course(
  '00000000-0000-0000-0000-000000000cc0',
  'request_changes',
  'The second lesson needs a worked example before this can go live.',
  'req-0001'
);

select public.assert_true(
  (select lifecycle_state = 'draft' and moderation_state = 'changes_requested'
          and submitted_at is null
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc0'),
  'a change request returns the course to draft and clears the queue timestamp');

reset role;

select public.assert_true(
  (select count(*) from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc0'
      and decision = 'request_changes'
      and reviewer_id = '00000000-0000-0000-0000-000000000016'
      and reason = 'The second lesson needs a worked example before this can go live.') = 1,
  'the decision writes its history row with the reviewer and the reason');

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'course.request_changes'
      and target_id = '00000000-0000-0000-0000-000000000cc0'
      and actor_account_id = '00000000-0000-0000-0000-000000000016'
      and correlation_id = 'req-0001') = 1,
  'the decision writes its audit row with the correlation id');

select public.assert_true(
  (select count(*) from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000002'
      and kind = 'course_changes_requested') = 1,
  'the owner is told the changes were requested');

select public.assert_true(
  (select count(*) from notify.email_deliveries
    where account_id = '00000000-0000-0000-0000-000000000002'
      and template = 'course_changes_requested@1'
      and status = 'queued') = 1,
  'the change request also queues the owner email');

-- A decided course cannot be decided twice.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'approve')$sql$,
  '22023',
  'a course that has already been decided cannot be decided again');

-- ---------------------------------------------------------------- resubmit, then approve
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select catalogue.submit_course('00000000-0000-0000-0000-000000000cc0');

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'pending'
          and submitted_at is not null
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc0'),
  'a course that was asked for changes can be submitted again');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select catalogue.decide_course('00000000-0000-0000-0000-000000000cc0', 'approve', null, 'req-0002');

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'approved'
          and submitted_at is null
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc0'),
  'approval leaves the course submitted and approved for an administrator to publish');

reset role;

select public.assert_true(
  (select count(*) from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc0') = 2,
  'both decisions keep their history rows');

select public.assert_true(
  (select count(*) from notify.email_deliveries
    where account_id = '00000000-0000-0000-0000-000000000002'
      and template = 'course_approved@1') = 1,
  'the approval queues the owner email');

select public.assert_true(
  (select count(*) from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000002'
      and kind = 'course_approved') = 1,
  'the approval leaves the owner an in-app notice');

-- ---------------------------------------------------------------- SN-BR-209: no self-review
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select catalogue.submit_course('00000000-0000-0000-0000-000000000cc6');

select public.assert_raises(
  $sql$select catalogue.decide_course('00000000-0000-0000-0000-000000000cc6', 'approve')$sql$,
  '42501',
  'a moderator cannot approve their own course');

reset role;

select public.assert_true(
  (select lifecycle_state = 'submitted' and moderation_state = 'pending'
     from catalogue.courses where id = '00000000-0000-0000-0000-000000000cc6'),
  'the refused self-review left the course in the queue');

-- ------------------------------------------- slice D: the owner reads their own decision note
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select count(*) from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc0') = 2,
  'the owner reads both decisions recorded on their own course');

select public.assert_true(
  (select reason is not null from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc0'
      and decision = 'request_changes'
    limit 1),
  'the owner reads the reason that was sent back to them');

-- A second instructor owns no course with a decision, so neither policy admits them.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000014';

select public.assert_true(
  (select count(*) from catalogue.course_moderation
    where course_id = '00000000-0000-0000-0000-000000000cc0') = 0,
  'another instructor reads no decision on a course they do not own');

reset role;

select 'Course moderation test passed' as result;
