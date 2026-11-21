-- Verifies public.lesson_read, the PostgREST read path (SN-QG-001 s3.4a cont.).
-- Run after local_shim.sql and every migration, then rls_smoke.sql (which seeds the fixtures used
-- here). Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/lesson_read_rpc.sql

-- ---------------------------------------------------------------- fixtures
-- rls_smoke.sql already seeds accounts 1-4, course c1 (paid, published) with a gated chapter (d1,
-- lesson e1) and a preview chapter (d2, lesson e2), and an entitlement for account 1.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000005', 'unverified-reader@example.test'),
  ('00000000-0000-0000-0000-000000000006', 'ratelimited-reader@example.test')
on conflict (id) do nothing;

insert into identity.accounts (id, email, status, email_verified_at) values
  ('00000000-0000-0000-0000-000000000005', 'unverified-reader@example.test', 'active', null),
  ('00000000-0000-0000-0000-000000000006', 'ratelimited-reader@example.test', 'active', now())
on conflict (id) do update
  set status = excluded.status, email_verified_at = excluded.email_verified_at;

-- Account 6 must be able to reach the payload so the limiter, not the gate, is what stops it.
insert into enrolment.entitlements (account_id, course_id, source)
values ('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-0000000000c1', 'purchase')
on conflict do nothing;

-- -------------------------------------------------------------- no session
select set_config('request.jwt.claim.sub', '', false);

select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000e1') ->> 'status')::int = 401,
  'no subject is 401');

-- ------------------------------------------------- entitled learner, gated lesson
-- rls_smoke.sql seeds progress for this learner; start from a clean slate for the payload checks.
delete from enrolment.lesson_progress
where account_id = '00000000-0000-0000-0000-000000000001'
  and lesson_id = '00000000-0000-0000-0000-0000000000e1';

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);

do $$
declare v jsonb := public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                                      '00000000-0000-0000-0000-0000000000e1');
begin
  perform public.assert_true((v ->> 'status')::int = 200, 'entitled learner reads the gated lesson');
  perform public.assert_true((v ->> 'entitled')::boolean, 'entitlement is reported');
  perform public.assert_true(v -> 'row' ->> 'id' = '00000000-0000-0000-0000-0000000000e1',
                             'payload carries the requested lesson');
  perform public.assert_true(v -> 'navigation' ->> 'previousLessonId' is null,
                             'the first lesson in reading order has no previous');
  perform public.assert_true(v -> 'navigation' ->> 'nextLessonId' = '00000000-0000-0000-0000-0000000000e2',
                             'reading order continues into the preview chapter');
  perform public.assert_true((v -> 'progress' ->> 'completed')::boolean is false,
                             'progress starts uncompleted');
  perform public.assert_true((v -> 'progress' ->> 'positionSeconds')::int = 0,
                             'progress starts at zero');
end $$;

-- Progress is per account: the row written for account 1 is visible only to account 1.
insert into enrolment.lesson_progress (account_id, lesson_id, course_id, position_seconds, completed_at)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1',
        '00000000-0000-0000-0000-0000000000c1', 95, now())
on conflict (account_id, lesson_id) do update
  set position_seconds = excluded.position_seconds, completed_at = excluded.completed_at;

do $$
declare v jsonb := public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                                      '00000000-0000-0000-0000-0000000000e1');
begin
  perform public.assert_true((v -> 'progress' ->> 'completed')::boolean, 'completion is reported');
  perform public.assert_true((v -> 'progress' ->> 'positionSeconds')::int = 95, 'position is reported');
end $$;

-- ------------------------------------- entitled learner, course unpublished (SN-FS-CM-F16)
update catalogue.courses set lifecycle_state = 'archived'
where id = '00000000-0000-0000-0000-0000000000c1';

select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000e1') ->> 'status')::int = 200,
  'an entitled learner keeps access when the course is not live');

update catalogue.courses set lifecycle_state = 'published'
where id = '00000000-0000-0000-0000-0000000000c1';

-- ------------------------------------------------- unentitled learner, preview lesson
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);

do $$
declare v jsonb := public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                                      '00000000-0000-0000-0000-0000000000e2');
begin
  perform public.assert_true((v ->> 'status')::int = 200, 'preview chapter opens without an entitlement');
  perform public.assert_true((v ->> 'entitled')::boolean is false, 'preview is not an entitlement');
end $$;

select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000e1') ->> 'code') = 'entitlement_required',
  'a gated lesson is 403 entitlement_required without an entitlement');

-- ------------------------------------------- unentitled learner, course not live
update catalogue.courses set lifecycle_state = 'archived'
where id = '00000000-0000-0000-0000-0000000000c1';

select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000e2') ->> 'code') = 'preview_not_available',
  'an unentitled learner loses preview access once the course is not live');

update catalogue.courses set lifecycle_state = 'published'
where id = '00000000-0000-0000-0000-0000000000c1';

-- Refuse rather than report 404 when the lesson does not exist.
select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000ff') ->> 'status')::int = 404,
  'an unknown lesson is 404');

-- ------------------------------------------------------- unverified account
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', false);

select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000e2') ->> 'code') = 'email_verification_required',
  'an unverified account is refused before the gate');

-- ---------------------------------------------------- suspended account
update identity.accounts set status = 'suspended'
where id = '00000000-0000-0000-0000-000000000003';

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);

select public.assert_true(
  (public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                      '00000000-0000-0000-0000-0000000000e2') ->> 'status')::int = 401,
  'a suspended account is refused even with a live session');

update identity.accounts set status = 'active'
where id = '00000000-0000-0000-0000-000000000003';

-- --------------------------------------------------- 240 per minute per account
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000006', false);

do $$
declare
  i int;
  v jsonb;
begin
  for i in 1..240 loop
    v := public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                            '00000000-0000-0000-0000-0000000000e2');
    if (v ->> 'status')::int <> 200 then
      raise exception 'ASSERT FAILED: read % inside the window returned %', i, v ->> 'status';
    end if;
  end loop;

  v := public.lesson_read('00000000-0000-0000-0000-0000000000c1',
                          '00000000-0000-0000-0000-0000000000e2');
  perform public.assert_true((v ->> 'status')::int = 429, 'the 241st read in a minute is rate limited');
  perform public.assert_true((v ->> 'retryAfter')::int between 1 and 60,
                             'retryAfter stays inside the window');
end $$;
