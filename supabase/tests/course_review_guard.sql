-- Course review column guard (P10-5, SN-CMS-001 G1, migration 20261129120000).
-- Runs after instructor_authoring.sql and reuses its fixtures: account 2 is an approved
-- instructor owning c1 (published) and c2 (draft, with one chapter from the authoring suite),
-- account 14 is a second approved instructor owning c7, account 4 is an admin, account 1 is a
-- learner. `public.assert_raises` is defined by instructor_dashboard.sql.
--
-- The regression is the whole point of the migration: a direct state write by an instructor is
-- refused, an ordinary metadata edit still lands, and the staff publish path is unchanged.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/course_review_guard.sql

-- ---------------------------------------------------------- instructor: protected columns
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $sql$update catalogue.courses set moderation_state = 'approved'
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'an instructor cannot approve their own course by direct write');

select public.assert_raises(
  $sql$update catalogue.courses set lifecycle_state = 'published'
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'an instructor cannot publish their own course by direct write');

select public.assert_raises(
  $sql$update catalogue.courses set lifecycle_state = 'published', published_at = now(),
         moderation_state = 'approved'
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'the two columns cannot be moved together either');

select public.assert_raises(
  $sql$update catalogue.courses set archived_at = now()
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'an instructor cannot archive their own course');

select public.assert_raises(
  $sql$update catalogue.courses set owner_account_id = '00000000-0000-0000-0000-00000000000e'
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'an instructor cannot hand their course to another account');

select public.assert_raises(
  $sql$update catalogue.courses set deleted_at = now()
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'an instructor cannot soft-delete their own course');

-- Another instructor's row is already invisible to this caller, so the policy matches no row.
with changed as (
  update catalogue.courses set moderation_state = 'approved'
  where id = '00000000-0000-0000-0000-0000000000c7'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'an instructor cannot write another instructor course review state either');

-- A refused write leaves the row exactly as it was.
select public.assert_true(
  (select lifecycle_state = 'draft' and moderation_state = 'none'
          and published_at is null and archived_at is null and deleted_at is null
     from catalogue.courses where id = '00000000-0000-0000-0000-0000000000c2'),
  'the refusals changed nothing on the row');

-- ---------------------------------------------------------- instructor: metadata still lands
with changed as (
  update catalogue.courses
  set title = 'Two New Draft Guarded', subtitle = 'Edited under the review guard'
  where id = '00000000-0000-0000-0000-0000000000c2'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 1,
  'an ordinary metadata edit still lands');

select public.assert_true(
  (select title = 'Two New Draft Guarded'
          and subtitle = 'Edited under the review guard'
          and lifecycle_state = 'draft'
          and moderation_state = 'none'
     from catalogue.courses where id = '00000000-0000-0000-0000-0000000000c2'),
  'the metadata edit persists and does not move the review columns');

-- An edit that touches a protected column alongside metadata is refused entirely.
select public.assert_raises(
  $sql$update catalogue.courses set title = 'Sneaked in', moderation_state = 'approved'
       where id = '00000000-0000-0000-0000-0000000000c2'$sql$,
  '42501',
  'metadata cannot carry a protected column through the same update');

select public.assert_true(
  (select title = 'Two New Draft Guarded'
     from catalogue.courses where id = '00000000-0000-0000-0000-0000000000c2'),
  'the refused mixed update changed no column at all');

-- ---------------------------------------------------------- insert: no pre-approved course
select public.assert_raises(
  $sql$insert into catalogue.courses
         (id, slug, title, category_id, owner_type, owner_account_id, access_type,
          moderation_state)
       select '00000000-0000-0000-0000-0000000000cd', 'guard-approved', 'Guard Approved',
              c.id, 'instructor', '00000000-0000-0000-0000-000000000002', 'free', 'approved'
       from catalogue.categories c where c.slug = 'web-development'$sql$,
  '42501',
  'an instructor cannot create a course that is already approved');

-- ---------------------------------------------------------- other callers and the staff path
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

-- A learner can read the published course but no write policy admits them.
with changed as (
  update catalogue.courses set moderation_state = 'approved'
  where id = '00000000-0000-0000-0000-0000000000c1'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'a learner cannot write a course review state');

reset role;
set role anon;

select public.assert_raises(
  $sql$update catalogue.courses set lifecycle_state = 'published'
       where id = '00000000-0000-0000-0000-0000000000c1'$sql$,
  '42501',
  'an anonymous caller cannot write a course review state');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

-- SN-API-105 runs under this role, so the guard must not obstruct it.
with changed as (
  update catalogue.courses set lifecycle_state = 'unpublished', archived_at = now()
  where id = '00000000-0000-0000-0000-0000000000c2'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 1,
  'an admin still changes a course lifecycle directly');

select public.assert_true(
  (select lifecycle_state = 'unpublished' and archived_at is not null
     from catalogue.courses where id = '00000000-0000-0000-0000-0000000000c2'),
  'the admin lifecycle write persisted');

reset role;

-- Restore the fixture state later suites expect.
update catalogue.courses
set lifecycle_state = 'draft', archived_at = null
where id = '00000000-0000-0000-0000-0000000000c2';

select 'Course review guard test passed' as result;
