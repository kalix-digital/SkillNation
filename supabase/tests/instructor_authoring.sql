-- Instructor authoring tests (P10-3 slice B, SN-ICA-001 §7).
-- Runs after instructor_dashboard.sql and reuses its fixtures: account 2 is an approved instructor
-- owning c1 (published) and c2 (draft), account 14 is a second approved instructor owning c7,
-- account 15 is revoked and owns c8, account 12 is a pending applicant, account 1 is a learner and
-- account 4 is an admin. `public.assert_raises` is defined by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/instructor_authoring.sql

-- ---------------------------------------------------------------- create: owned instructor draft
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state)
select '00000000-0000-0000-0000-0000000000c9', 'two-new-draft', 'Two New Draft',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'free', 'draft', 'none'
from catalogue.categories c where c.slug = 'web-development';

select public.assert_true(
  (select count(*) from catalogue.courses
    where id = '00000000-0000-0000-0000-0000000000c9') = 1,
  'an approved instructor creates an instructor-owned draft');

-- The insert policy, not the adapter, is the authority for owner type and owner account.
select public.assert_raises(
  $sql$insert into catalogue.courses
         (id, slug, title, category_id, owner_type, access_type)
       select '00000000-0000-0000-0000-0000000000ca', 'two-platform', 'Two Platform',
              c.id, 'platform', 'free'
       from catalogue.categories c where c.slug = 'web-development'$sql$,
  '42501',
  'an instructor cannot create a platform course');

select public.assert_raises(
  $sql$insert into catalogue.courses
         (id, slug, title, category_id, owner_type, owner_account_id, access_type)
       select '00000000-0000-0000-0000-0000000000cb', 'two-foreign', 'Two Foreign',
              c.id, 'instructor', '00000000-0000-0000-0000-00000000000e', 'free'
       from catalogue.categories c where c.slug = 'web-development'$sql$,
  '42501',
  'an instructor cannot create a course owned by another account');

-- ---------------------------------------------------------------- write: owned versus foreign
with changed as (
  update catalogue.courses set subtitle = 'Edited by its owner'
  where id = '00000000-0000-0000-0000-0000000000c2'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 1,
  'the owner edits their own draft');

select public.assert_true(
  (select can_author from (
     select identity.can_author_course('00000000-0000-0000-0000-0000000000c7') as can_author
   ) s) = false,
  'another instructor course is not authorable');

select public.assert_raises(
  $sql$insert into catalogue.chapters (id, course_id, title, position)
       values ('00000000-0000-0000-0000-0000000000d8',
               '00000000-0000-0000-0000-0000000000c7', 'Foreign chapter', 9)$sql$,
  '42501',
  'a chapter cannot be added to another instructor course');

insert into catalogue.chapters (id, course_id, title, position)
values ('00000000-0000-0000-0000-0000000000d9', '00000000-0000-0000-0000-0000000000c2',
        'Own chapter', 1);

select public.assert_true(
  (select count(*) from catalogue.chapters
    where course_id = '00000000-0000-0000-0000-0000000000c2') = 1,
  'the owner adds a chapter to their own draft');

select public.assert_raises(
  $sql$insert into catalogue.lessons (id, chapter_id, course_id, title, lesson_type, position)
       values ('00000000-0000-0000-0000-0000000000ea',
               '00000000-0000-0000-0000-0000000000d7',
               '00000000-0000-0000-0000-0000000000c7', 'Foreign lesson', 'text', 9)$sql$,
  '42501',
  'a lesson cannot be added to another instructor course');

-- ---------------------------------------------------------------- audit
select public.assert_true(
  admin.record_course_audit(
    'course.updated', 'course', '00000000-0000-0000-0000-0000000000c2',
    '00000000-0000-0000-0000-0000000000c2', null, '{"subtitle":"Edited by its owner"}'::jsonb
  ) is not null,
  'the owner records an audit entry for their own course');

insert into catalogue.chapters (id, course_id, title, position)
values ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000c2',
        'Audited chapter', 2);

select public.assert_true(
  admin.record_course_audit(
    'chapter.created', 'chapter', '00000000-0000-0000-0000-0000000000da',
    '00000000-0000-0000-0000-0000000000c2', null, null
  ) is not null,
  'a chapter write on an owned course is auditable');

select public.assert_raises(
  $sql$select admin.record_course_audit(
         'course.updated', 'course', '00000000-0000-0000-0000-0000000000c7',
         '00000000-0000-0000-0000-0000000000c7', null, null)$sql$,
  '42501',
  'an audit entry cannot be recorded against another instructor course');

reset role;

select public.assert_true(
  (select count(*) from admin.audit_log
    where actor_account_id = '00000000-0000-0000-0000-000000000002'
      and target_id in ('00000000-0000-0000-0000-0000000000c2',
                        '00000000-0000-0000-0000-0000000000da')) = 2,
  'both entries name the instructor as the actor');

select public.assert_true(
  (select count(*) from admin.audit_log
    where target_id = '00000000-0000-0000-0000-0000000000c7') = 0,
  'no entry was written against a foreign course');

-- ---------------------------------------------------------------- revoked instructor
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';

select public.assert_true(
  (select count(*) from catalogue.courses
    where id = '00000000-0000-0000-0000-0000000000c8') = 1,
  'the revoked instructor can still read the course they own');

select public.assert_true(
  (select identity.can_author_course('00000000-0000-0000-0000-0000000000c8')) = false,
  'revocation removes the authoring capability');

with changed as (
  update catalogue.courses set title = 'Revoked edit'
  where id = '00000000-0000-0000-0000-0000000000c8'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'a revoked instructor cannot edit their own course');

select public.assert_raises(
  $sql$select admin.record_course_audit(
         'course.updated', 'course', '00000000-0000-0000-0000-0000000000c8',
         '00000000-0000-0000-0000-0000000000c8', null, null)$sql$,
  '42501',
  'a revoked instructor cannot record an authoring audit entry');

-- ---------------------------------------------------------------- other callers
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';

select public.assert_raises(
  $sql$insert into catalogue.courses
         (id, slug, title, category_id, owner_type, owner_account_id, access_type)
       select '00000000-0000-0000-0000-0000000000cc', 'pending-draft', 'Pending Draft',
              c.id, 'instructor', '00000000-0000-0000-0000-00000000000c', 'free'
       from catalogue.categories c where c.slug = 'web-development'$sql$,
  '42501',
  'a pending applicant cannot create a course');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select admin.record_course_audit(
         'course.updated', 'course', '00000000-0000-0000-0000-0000000000c2',
         '00000000-0000-0000-0000-0000000000c2', null, null)$sql$,
  '42501',
  'a learner cannot record an authoring audit entry');

-- ---------------------------------------------------------------- staff path unchanged
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_true(
  (select identity.can_author_course('00000000-0000-0000-0000-0000000000c2')) = true,
  'an admin may still author a course they do not own');

-- An anonymous caller holds no execute grant on the audit function.
reset role;
set role anon;

select public.assert_raises(
  $sql$select admin.record_course_audit(
         'course.updated', 'course', '00000000-0000-0000-0000-0000000000c2',
         '00000000-0000-0000-0000-0000000000c2', null, null)$sql$,
  '42501',
  'an anonymous caller cannot execute the authoring audit function');

reset role;

select 'Instructor authoring test passed' as result;
