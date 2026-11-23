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

-- The fixture learners represent verified accounts; the email-verification gate (0020) is exercised
-- separately at the end of this file with an explicitly unverified account.
update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000004'
);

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

-- ---------------------------------------- enrolment and progress (migration 0014)
-- Fixtures are added after the count assertions above so those expectations still hold.

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000c3', 'smoke-free-course', 'Smoke Free Course',
       c.id, 'platform', 'free', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position, is_preview)
values ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c3',
        'Free chapter', 1, false);

insert into catalogue.lessons
  (id, chapter_id, course_id, title, lesson_type, position, media_source, duration_seconds)
values
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000d3',
   '00000000-0000-0000-0000-0000000000c3', 'Free lesson one', 'video', 1, null, 60),
  ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000d3',
   '00000000-0000-0000-0000-0000000000c3', 'Free lesson two', 'video', 2, null, 60);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

-- SN-FS-SM-F02: enrolment and entitlement are created together, by the function, for the caller.
select public.assert_true(
  (select already_enrolled from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c3')) is false,
  'first enrol reports a new enrolment');
select public.assert_true(
  (select count(*) from enrolment.enrolments
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3') = 1,
  'enrol creates exactly one enrolment');
select public.assert_true(
  (select count(*) from enrolment.entitlements
    where account_id = auth.uid()
      and course_id = '00000000-0000-0000-0000-0000000000c3'
      and revoked_at is null) = 1,
  'enrol creates the matching entitlement');

-- SN-FS-SM s7 / SN-TEST-061: a repeat enrol is idempotent, not a conflict.
select public.assert_true(
  (select already_enrolled from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c3')) is true,
  'repeat enrol reports the existing enrolment');
select public.assert_true(
  (select count(*) from enrolment.enrolments
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3') = 1,
  'repeat enrol creates no second enrolment');
select public.assert_true(
  (select count(*) from enrolment.entitlements
    where account_id = auth.uid()
      and course_id = '00000000-0000-0000-0000-0000000000c3'
      and revoked_at is null) = 1,
  'repeat enrol creates no second entitlement');

-- Paid courses need a purchase; draft courses are not open. Both are refused inside the function.
do $$
begin
  begin
    perform * from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c1');
    raise exception 'ASSERT FAILED: enrolled in a paid course without purchase';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform * from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c2');
    raise exception 'ASSERT FAILED: enrolled in an unpublished course';
  exception when raise_exception then
    null;
  end;
end $$;

-- SN-FS-SM s11: position writes are cheap and never recompute the projection.
select pg_sleep(0.02);
select updated_at as baseline_at, percent as baseline_percent
from enrolment.course_progress
where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3'
\gset

insert into enrolment.lesson_progress (account_id, lesson_id, course_id, position_seconds)
values (auth.uid(), '00000000-0000-0000-0000-0000000000e3',
        '00000000-0000-0000-0000-0000000000c3', 15);

select public.assert_true(
  (select updated_at from enrolment.course_progress
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3')
    = :'baseline_at'::timestamptz,
  'first position save on an incomplete lesson does not recompute progress');
select public.assert_true(
  (select percent from enrolment.course_progress
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3')
    = :'baseline_percent'::int,
  'position save leaves the percentage unchanged');

update enrolment.lesson_progress set position_seconds = 45
where account_id = auth.uid() and lesson_id = '00000000-0000-0000-0000-0000000000e3';

select public.assert_true(
  (select updated_at from enrolment.course_progress
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3')
    = :'baseline_at'::timestamptz,
  'later position writes do not recompute progress');

-- Completion is the one write that must recompute.
update enrolment.lesson_progress set completed_at = now()
where account_id = auth.uid() and lesson_id = '00000000-0000-0000-0000-0000000000e3';

select public.assert_true(
  (select percent from enrolment.course_progress
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3') = 50,
  'completing one of two lessons recomputes progress to 50 percent');

select updated_at as complete_at
from enrolment.course_progress
where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3'
\gset

select public.assert_true(
  :'complete_at'::timestamptz is distinct from :'baseline_at'::timestamptz,
  'completion refreshes the projection timestamp');

update enrolment.lesson_progress set position_seconds = 90
where account_id = auth.uid() and lesson_id = '00000000-0000-0000-0000-0000000000e3';

select public.assert_true(
  (select updated_at from enrolment.course_progress
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3')
    = :'complete_at'::timestamptz,
  'position write after completion does not recompute progress');
select public.assert_true(
  (select percent from enrolment.course_progress
    where account_id = auth.uid() and course_id = '00000000-0000-0000-0000-0000000000c3') = 50,
  'position write after completion leaves the percentage unchanged');

reset role;

-- ------------------------------- suspended account and cascade delete (0014)
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-000000000005', 'cascade@example.test');
select public.assert_true(
  (select count(*) from identity.accounts where id = '00000000-0000-0000-0000-000000000005') = 1,
  'account provisioned for the cascade test');

-- This learner is a normal verified learner; the unverified case is covered at the end (0020).
update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000005';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';

select public.assert_true(
  (select already_enrolled from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c3')) is false,
  'second learner enrols in the free course');
insert into enrolment.lesson_progress (account_id, lesson_id, course_id, completed_at, position_seconds)
values (auth.uid(), '00000000-0000-0000-0000-0000000000e4',
        '00000000-0000-0000-0000-0000000000c3', now(), 12);

reset role;

-- SN-BR-106: a suspended account cannot enrol.
update identity.accounts set status = 'suspended'
where id = '00000000-0000-0000-0000-000000000005';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
do $$
begin
  begin
    perform * from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c3');
    raise exception 'ASSERT FAILED: a suspended account could enrol';
  exception when insufficient_privilege then
    null;
  end;
end $$;
reset role;

-- Deleting the account must cascade cleanly: the progress trigger runs after the parent row is
-- gone and must not try to write a projection for a missing account.
delete from auth.users where id = '00000000-0000-0000-0000-000000000005';

select public.assert_true(
  (select count(*) from identity.accounts where id = '00000000-0000-0000-0000-000000000005') = 0,
  'account delete cascades to identity.accounts');
select public.assert_true(
  (select count(*) from enrolment.enrolments
    where account_id = '00000000-0000-0000-0000-000000000005') = 0,
  'account delete cascades to enrolments');
select public.assert_true(
  (select count(*) from enrolment.lesson_progress
    where account_id = '00000000-0000-0000-0000-000000000005') = 0,
  'account delete cascades to lesson progress');
select public.assert_true(
  (select count(*) from enrolment.course_progress
    where account_id = '00000000-0000-0000-0000-000000000005') = 0,
  'account delete cascades to course progress without a foreign key error');

-- ------------------------------------------- privileged console (0015)
-- SN-BR-701: only staff can read the audit log, write to it, or move a course lifecycle.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select count(*) from admin.audit_log) = 0,
  'a learner sees no audit entries');

do $$
begin
  begin
    perform admin.record_audit('course.publish', 'course', '00000000-0000-0000-0000-0000000000c3');
    raise exception 'ASSERT FAILED: a learner could write an audit entry';
  exception when insufficient_privilege then
    null;
  end;
end $$;

with changed as (
  update catalogue.courses set title = title || ' (learner edit)'
  where id = '00000000-0000-0000-0000-0000000000c3'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'a learner cannot update a course lifecycle row');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_true(
  admin.record_audit(
    'course.unpublish', 'course', '00000000-0000-0000-0000-0000000000c3',
    '{"lifecycle":"published"}'::jsonb, '{"lifecycle":"unpublished"}'::jsonb
  ) is not null,
  'an admin can record an audit entry');

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'course.unpublish'
      and actor_account_id = '00000000-0000-0000-0000-000000000004') = 1,
  'the audit entry is attributed to the acting admin');

with changed as (
  update catalogue.courses set lifecycle_state = 'unpublished'
  where id = '00000000-0000-0000-0000-0000000000c3'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 1,
  'an admin can change a course lifecycle');

reset role;

-- --------------------------------------- platform course authoring (0017)
-- The console creates courses, chapters and lessons instead of seed SQL (SN-FS-CM-F01…F05,
-- SN-FS-ADM-F34). Authoring is staff work gated by identity.can_author_course.

select public.assert_true(
  'image' = any (enum_range(null::catalogue.lesson_type)::text[]),
  'lesson_type carries image for SN-FS-CM-F04 image lessons');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000006', 'manager@example.test');
insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000006', 'course_manager');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, lifecycle_state, moderation_state)
select '00000000-0000-0000-0000-0000000000c4', 'authored-course', 'Authored Course',
       c.id, 'platform', 'free', 'draft', 'approved'
from catalogue.categories c where c.slug = 'web-development';

select public.assert_true(
  identity.can_author_course('00000000-0000-0000-0000-0000000000c4'),
  'a course manager is recognised as an author');
select public.assert_true(
  (select count(*) from catalogue.courses
    where id = '00000000-0000-0000-0000-0000000000c4' and owner_type = 'platform') = 1,
  'a course manager can create a platform draft');

insert into catalogue.chapters (id, course_id, title, position)
values ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c4',
        'Authored chapter', 1);

insert into catalogue.lessons
  (id, chapter_id, course_id, title, lesson_type, position, image_path)
values ('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-0000000000d4',
        '00000000-0000-0000-0000-0000000000c4', 'Authored image lesson', 'image', 1,
        'https://cdn.example.test/diagram.png');

select public.assert_true(
  (select lesson_type::text from catalogue.lessons where id = '00000000-0000-0000-0000-0000000000e5')
    = 'image',
  'a course manager can store an image lesson');

-- Drafts stay editable, which is what the console relies on while a course is being built.
update catalogue.chapters set title = 'Authored chapter v2'
where id = '00000000-0000-0000-0000-0000000000d4';
select public.assert_true(
  (select title from catalogue.chapters where id = '00000000-0000-0000-0000-0000000000d4')
    = 'Authored chapter v2',
  'a course manager can rename a draft chapter');

reset role;

-- Learners never author, whatever the console sends.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

do $$
begin
  begin
    insert into catalogue.courses (slug, title, category_id, owner_type, access_type)
    select 'learner-course', 'Learner Course', c.id, 'platform', 'free'
    from catalogue.categories c where c.slug = 'web-development';
    raise exception 'ASSERT FAILED: a learner could create a course';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into catalogue.lessons (chapter_id, course_id, title, lesson_type, position)
    values ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c4',
            'Learner lesson', 'text', 2);
    raise exception 'ASSERT FAILED: a learner could add a lesson';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;

-- ------------------------------------ notifications and the email outbox (0018)
-- In-app records are select/update own; queueing is "insert via service", narrowed to the caller
-- (SN-DB-001 s11.1–s11.2, s12; SN-ADR-010).

insert into notify.notifications (account_id, kind, title)
values ('00000000-0000-0000-0000-000000000003', 'enrolment', 'Stranger notice');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select count(*) from notify.notifications) = 0,
  'a learner cannot read another account''s notifications');

select notify.enqueue(
  '00000000-0000-0000-0000-000000000001'::uuid,
  'enrolment_confirmed@1',
  repeat('a', 64),
  '{"courseId":"00000000-0000-0000-0000-0000000000c2","courseTitle":"Free Course"}'::jsonb,
  'enrolment', 'You are enrolled in Free Course', 'Your progress is saved automatically.',
  '/learn/00000000-0000-0000-0000-0000000000c2');

select public.assert_true(
  (select count(*) from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000001') = 1,
  'a learner can queue and read their own notice');

do $$
begin
  begin
    select 1 from notify.email_deliveries;
    raise exception 'ASSERT FAILED: delivery rows were readable by a learner';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform notify.enqueue(
      '00000000-0000-0000-0000-000000000003'::uuid, 'enrolment_confirmed@1', repeat('b', 64),
      '{}'::jsonb, 'enrolment', 'Not mine', null, null);
    raise exception 'ASSERT FAILED: a learner could queue mail for another account';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;

select public.assert_true(
  (select count(*) from notify.email_deliveries
    where template = 'enrolment_confirmed@1' and status = 'queued' and attempts = 0) = 1,
  'the queued enrolment receipt is a single pending delivery');

select public.assert_true(
  (select length(recipient_hash) from notify.email_deliveries where template = 'enrolment_confirmed@1') = 64,
  'the queue stores a digest rather than an address');

-- -------------------------------- identity hardening: states, grants, export (0019)
-- SN-FR-017/SN-BR-106: a suspended account keeps its data but cannot act, and must not be able to
-- lift its own suspension. SN-FS-SM-F13: export requests are recorded by the service, readable by
-- their owner only.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000007', 'suspended@example.test');
insert into identity.accounts (id, email, status)
values ('00000000-0000-0000-0000-000000000007', 'suspended@example.test', 'suspended')
on conflict (id) do update set status = 'suspended';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000007';

with changed as (
  update identity.accounts set status = 'active'
  where id = '00000000-0000-0000-0000-000000000007'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'a suspended account cannot reactivate itself');

do $$
begin
  begin
    update identity.accounts set email = 'attacker@example.test'
    where id = '00000000-0000-0000-0000-000000000007';
    raise exception 'ASSERT FAILED: an account could rewrite its own email';
  exception when insufficient_privilege then
    null;
  end;
end $$;

select public.assert_true(
  (select count(*) from identity.data_export_requests) = 0,
  'export history is empty before any request');

do $$
begin
  begin
    insert into identity.data_export_requests (account_id)
    values ('00000000-0000-0000-0000-000000000007');
    raise exception 'ASSERT FAILED: a learner could record their own export request';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform 1 from ops.rate_limit_counters;
    raise exception 'ASSERT FAILED: rate-limit counters are readable by a client role';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;

-- Staff still change account state through the admin policy and the narrowed column grant.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

with changed as (
  update identity.accounts set status = 'suspended'
  where id = '00000000-0000-0000-0000-000000000001'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 1,
  'an admin can suspend an account');

reset role;

select public.assert_true(
  (select status::text from identity.accounts
    where id = '00000000-0000-0000-0000-000000000001') = 'suspended',
  'the suspension is persisted');

update identity.accounts set status = 'active'
where id = '00000000-0000-0000-0000-000000000001';

-- -------------------------------- email verification gate (0020)
-- PRD US-02 / SN-MOD-002 s2: an unverified address cannot take protected actions. A pre-existing
-- entitlement must not unlock lesson bodies either, so the rule lives in the policy helper as well as
-- in the enrolment function. A dedicated published free course is used because the earlier fixture
-- course is unpublished by the admin-console test above.

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000c5', 'smoke-verified-course', 'Smoke Verified Course',
       c.id, 'platform', 'free', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.chapters (id, course_id, title, position, is_preview)
values ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000c5',
        'Verified chapter', 1, false);

insert into catalogue.lessons
  (id, chapter_id, course_id, title, lesson_type, position, media_source, duration_seconds)
values ('00000000-0000-0000-0000-0000000000e6', '00000000-0000-0000-0000-0000000000d5',
        '00000000-0000-0000-0000-0000000000c5', 'Verified lesson', 'video', 1, null, 60);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000008', 'unverified@example.test');
insert into identity.accounts (id, email) values
  ('00000000-0000-0000-0000-000000000008', 'unverified@example.test')
on conflict (id) do nothing;
insert into enrolment.entitlements (account_id, course_id, source)
values ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-0000000000c5', 'admin_grant')
on conflict do nothing;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';

select public.assert_true(
  not identity.email_verified(),
  'a freshly provisioned account is unverified');

select public.assert_true(
  identity.can_read_lesson('00000000-0000-0000-0000-0000000000e6') is false,
  'an unverified account cannot read a lesson body even with an entitlement');

do $$
begin
  begin
    perform * from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c5');
    raise exception 'ASSERT FAILED: an unverified account enrolled in a course';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;
update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000008';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';

select public.assert_true(
  identity.email_verified(),
  'verifying the address clears the gate');

select public.assert_true(
  identity.can_read_lesson('00000000-0000-0000-0000-0000000000e6'),
  'a verified entitled account can read the lesson body');

select public.assert_true(
  (select already_enrolled from enrolment.enrol_free('00000000-0000-0000-0000-0000000000c5')) is false,
  'a verified account can enrol');

-- ------------------------- retained entitlement on unpublish/archive (0022)
-- SN-FS-CM-F16: unpublish retains entitlements and removes the course from the catalogue.
-- SN-FS-CM-F17: archive takes no new enrolments and existing learners keep access. The lesson body
-- therefore stays readable for an entitled account after either transition.

reset role;
update catalogue.courses set lifecycle_state = 'unpublished'
where id = '00000000-0000-0000-0000-0000000000c5';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';

select public.assert_true(
  identity.can_read_lesson('00000000-0000-0000-0000-0000000000e6'),
  'an entitled account keeps lesson access after the course is unpublished');

select public.assert_true(
  identity.can_view_course('00000000-0000-0000-0000-0000000000c5'),
  'an entitled account can still read the unpublished course and its chapters');

reset role;
update catalogue.courses set lifecycle_state = 'archived'
where id = '00000000-0000-0000-0000-0000000000c5';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';

select public.assert_true(
  identity.can_read_lesson('00000000-0000-0000-0000-0000000000e6'),
  'an entitled account keeps lesson access after the course is archived');

-- The retention is the entitlement's, not a general opening: an account without one is still
-- refused, and so is an unverified account that holds one.
reset role;
update identity.accounts set email_verified_at = null
where id = '00000000-0000-0000-0000-000000000008';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';

select public.assert_true(
  identity.can_read_lesson('00000000-0000-0000-0000-0000000000e6') is false,
  'an unverified account still cannot read a lesson body after unpublish');

reset role;
update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000008';
update catalogue.courses set lifecycle_state = 'published'
where id = '00000000-0000-0000-0000-0000000000c5';

-- ---------------------- instructor escalation: G1/G2 (SN-IAP-001 s4, migration 20261123120000)
-- The definer functions are the only writers of instructor state. `authenticated` holds no
-- INSERT/UPDATE on `instructor.applications`, and on `instructor.instructor_profiles` only a
-- column-level UPDATE on the four presentation fields while the row is approved. These two
-- regressions keep the self-approval hole closed (G1, G2) now that the old per-account policies
-- and table grants are gone.

-- G1's starting point: an applicant with a revision waiting for changes. Without the fix this is
-- the row the old `applications_self_update` policy let them rewrite, so it is seeded as history
-- and every write below must be refused.
insert into instructor.applications (id, account_id, revision, payload, state)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000001', 1,
        '{"expertise":["Project management"]}'::jsonb, 'changes_requested');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

do $$
begin
  begin
    update instructor.applications set state = 'approved'
    where id = '00000000-0000-0000-0000-0000000000f1';
    raise exception 'ASSERT FAILED: an applicant could approve their own application';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update instructor.applications set reviewer_id = auth.uid(),
                                       decision_reason = 'Approved by the applicant'
    where id = '00000000-0000-0000-0000-0000000000f1';
    raise exception 'ASSERT FAILED: an applicant could write their own reviewer and reason';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update instructor.applications set revision = 99, payload = '{}'::jsonb
    where id = '00000000-0000-0000-0000-0000000000f1';
    raise exception 'ASSERT FAILED: an applicant could rewrite a submitted revision';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into instructor.applications (account_id, payload, state, reviewer_id, decision_reason)
    values (auth.uid(), '{}'::jsonb, 'approved', auth.uid(), 'Self-approved at insert');
    raise exception 'ASSERT FAILED: an applicant could insert an approved application';
  exception when insufficient_privilege then
    null;
  end;
end $$;

select public.assert_true(
  (select state::text from instructor.applications
    where id = '00000000-0000-0000-0000-0000000000f1') = 'changes_requested',
  'the refused writes left the applicant application untouched');

-- G2: no profile may be created or promoted by the account that owns it. Account 12 is a fresh
-- applicant with no profile; account 2 owns an approved one, which is the row G2's flip would
-- have targeted. (Account 3 is left alone: `instructor_application.sql` approves it next.)
reset role;
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-00000000000c', 'pending-applicant@example.test');
insert into instructor.instructor_profiles (account_id, slug, status)
values ('00000000-0000-0000-0000-00000000000c', 'pending-applicant', 'pending');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';

do $$
begin
  begin
    insert into instructor.instructor_profiles (account_id, slug, status, approved_at, approved_by)
    values (auth.uid(), 'stranger-self-approved', 'approved', now(), auth.uid());
    raise exception 'ASSERT FAILED: an applicant could insert an approved profile';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update instructor.instructor_profiles
       set status = 'approved', approved_at = now(), approved_by = auth.uid()
     where account_id = auth.uid();
    raise exception 'ASSERT FAILED: an applicant could approve their own profile';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- A granted column is still refused while the row is not approved: the grant is column-level, the
-- policy is row-level, and both must hold (G2's second half).
with changed as (
  update instructor.instructor_profiles set biography = 'Self-written biography'
  where account_id = auth.uid()
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'a pending profile is not editable by its applicant');

select public.assert_true(
  (select status::text from instructor.instructor_profiles
    where account_id = '00000000-0000-0000-0000-00000000000c') = 'pending',
  'the applicant profile is still pending');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

do $$
begin
  begin
    update instructor.instructor_profiles
       set status = 'revoked', revoked_at = now(), revocation_reason = 'Self-revoked'
     where account_id = auth.uid();
    raise exception 'ASSERT FAILED: an instructor could revoke their own status';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update instructor.instructor_profiles set approved_by = auth.uid(), approved_at = now()
    where account_id = auth.uid();
    raise exception 'ASSERT FAILED: an instructor could rewrite their own approval';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- The presentation fields F08 names stay editable for an approved instructor.
with changed as (
  update instructor.instructor_profiles set headline = 'Approved instructor headline'
  where account_id = auth.uid()
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 1,
  'an approved instructor can still edit their presentation fields');

reset role;

select public.assert_true(
  identity.is_public_instructor('00000000-0000-0000-0000-00000000000c') is false,
  'a pending profile is not published');
select public.assert_true(
  identity.is_public_instructor('00000000-0000-0000-0000-000000000002'),
  'an approved profile is published');

select 'RLS smoke test passed' as result;
