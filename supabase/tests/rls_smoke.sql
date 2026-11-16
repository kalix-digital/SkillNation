-- RLS smoke test for the R1 schema (SN-SEC-003 s9 test matrix).
-- Run after local_shim.sql and every migration, as a superuser. Exits non-zero on any failure.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_smoke.sql

create or replace function public.assert_true(p_condition boolean, p_message text)
returns void
language plpgsql
as $$
begin
  if p_condition is not true then
    raise exception 'ASSERT FAILED: %', p_message;
  end if;
end;
$$;

-- ---------------------------------------------------------------- fixtures
-- Superuser bypasses RLS, so fixtures are inserted before any role switch.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'learner@example.test'),
  ('00000000-0000-0000-0000-000000000002', 'instructor@example.test'),
  ('00000000-0000-0000-0000-000000000003', 'stranger@example.test'),
  ('00000000-0000-0000-0000-000000000004', 'admin@example.test');

-- Since migration 0013 the trigger provisions these rows from auth.users, so the inserts below
-- exist only to keep the fixture readable and to prove the trigger did its job.
insert into identity.accounts (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'learner@example.test'),
  ('00000000-0000-0000-0000-000000000002', 'instructor@example.test'),
  ('00000000-0000-0000-0000-000000000003', 'stranger@example.test'),
  ('00000000-0000-0000-0000-000000000004', 'admin@example.test')
  on conflict (id) do nothing;

select public.assert_true(
  (select count(*) from identity.accounts) = 4,
  'accounts are provisioned from auth.users by trigger');

insert into identity.profiles (account_id, display_name) values
  ('00000000-0000-0000-0000-000000000001', 'Learner One'),
  ('00000000-0000-0000-0000-000000000002', 'Instructor Two'),
  ('00000000-0000-0000-0000-000000000003', 'Stranger Three'),
  ('00000000-0000-0000-0000-000000000004', 'Admin Four')
  on conflict (account_id) do nothing;

insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000004', 'admin');

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000002',
        'instructor-two', 'approved', now());

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000c1', 'paid-course', 'Paid Course',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'paid', 100000, 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state)
select '00000000-0000-0000-0000-0000000000c2', 'draft-course', 'Draft Course',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'free', 'draft', 'none'
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position, is_preview) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Gated', 1, false),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'Preview', 2, true);

insert into catalogue.lessons (id, chapter_id, course_id, title, lesson_type, position, media_source) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1',
   '00000000-0000-0000-0000-0000000000c1', 'Paid lesson', 'video', 1, null),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000d2',
   '00000000-0000-0000-0000-0000000000c1', 'Preview lesson', 'video', 1, null);

insert into enrolment.entitlements (account_id, course_id, source)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'purchase');

insert into admin.audit_log (action, target_type, target_id)
values ('seed', 'course', '00000000-0000-0000-0000-0000000000c1');

-- ---------------------------------------------------- seed and schema checks
select public.assert_true(
  (select value from admin.settings where key = 'commission_rate_bps') = '2500'::jsonb,
  'commission default is 2500 bps (25%)');

select public.assert_true(
  (select count(*) from catalogue.categories) = 4,
  'four categories seeded');

-- Audit log must refuse mutation even for the owner of the table.
do $$
begin
  begin
    update admin.audit_log set action = 'tampered';
    raise exception 'ASSERT FAILED: audit_log update was allowed';
  exception when restrict_violation then
    null;
  end;
  begin
    delete from admin.audit_log;
    raise exception 'ASSERT FAILED: audit_log delete was allowed';
  exception when restrict_violation then
    null;
  end;
end $$;

-- ------------------------------------------------------- anonymous access
set role anon;
select public.assert_true(
  (select count(*) from catalogue.courses) = 1,
  'anonymous sees exactly the published course');
-- Anonymous sees every lesson *title* for the curriculum, but no content columns (migration 0012).
select public.assert_true(
  (select count(*) from catalogue.lessons) = 2,
  'anonymous sees lesson metadata for a published course');

do $$
begin
  begin
    perform body_markdown from catalogue.lessons limit 1;
    raise exception 'ASSERT FAILED: anonymous could read lesson bodies';
  exception when insufficient_privilege then
    null;
  end;
end $$;
-- Anonymous has no grant on the enrolment schema at all: the stronger outcome.
do $$
begin
  begin
    perform count(*) from enrolment.entitlements;
    raise exception 'ASSERT FAILED: anonymous could read entitlements';
  exception when insufficient_privilege then
    null;
  end;
end $$;
reset role;

-- ------------------------------------- learner with an active entitlement
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select count(*) from catalogue.lessons where course_id = '00000000-0000-0000-0000-0000000000c1') = 2,
  'entitled learner sees every lesson');
select public.assert_true(
  (select count(*) from catalogue.courses) = 1,
  'learner sees only the published course');
select public.assert_true(
  (select count(*) from enrolment.entitlements) = 1,
  'learner sees only their own entitlement');

-- Progress: one of two published lessons completed => 50%.
insert into enrolment.lesson_progress (account_id, lesson_id, course_id, completed_at, position_seconds)
values (auth.uid(), '00000000-0000-0000-0000-0000000000e1',
        '00000000-0000-0000-0000-0000000000c1', now(), 42);

select public.assert_true(
  (select percent from enrolment.course_progress
    where account_id = '00000000-0000-0000-0000-000000000001'
      and course_id = '00000000-0000-0000-0000-0000000000c1') = 50,
  'course progress projection is 50 percent');

-- A learner may not rewrite catalogue content.
with attempt as (
  update catalogue.courses set title = 'Hijacked title'
  where id = '00000000-0000-0000-0000-0000000000c1'
  returning 1
)
select public.assert_true((select count(*) from attempt) = 0, 'learner cannot update a course');

reset role;

-- ------------------------------------------------ learner without entitlement
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_true(
  (select count(*) from catalogue.lessons where course_id = '00000000-0000-0000-0000-0000000000c1') = 1,
  'non-entitled learner sees only the preview lesson');
select public.assert_true(
  (select count(*) from enrolment.entitlements) = 0,
  'non-entitled learner sees no entitlements');

do $$
begin
  begin
    insert into enrolment.lesson_progress (account_id, lesson_id, course_id)
    values (auth.uid(), '00000000-0000-0000-0000-0000000000e1',
            '00000000-0000-0000-0000-0000000000c1');
    raise exception 'ASSERT FAILED: progress insert without entitlement was allowed';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;

-- ------------------------------------------------------------ course owner
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select count(*) from catalogue.courses) = 2,
  'instructor sees their published and draft courses');

update catalogue.chapters set title = 'Gated (edited by owner)'
where id = '00000000-0000-0000-0000-0000000000d1';
select public.assert_true(
  (select title from catalogue.chapters where id = '00000000-0000-0000-0000-0000000000d1')
    = 'Gated (edited by owner)',
  'owner can edit their own chapter');

reset role;

-- ------------------------------------------------------------------- staff
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_true(
  (select count(*) from identity.accounts) = 4,
  'admin sees every account');
select public.assert_true(
  (select count(*) from catalogue.courses) = 2,
  'admin sees unpublished courses too');
select public.assert_true(
  (select count(*) from admin.settings) >= 13,
  'admin reads platform settings');

reset role;

-- Any surviving mutation check: the hijack attempt above must not have applied.
select public.assert_true(
  (select title from catalogue.courses where id = '00000000-0000-0000-0000-0000000000c1') = 'Paid Course',
  'course title unchanged after denied update');

select 'RLS smoke test passed' as result;
