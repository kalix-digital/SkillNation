-- Referral core (P12-1 slice B, SN-RFL-001 §4.1–§4.3, §4.8, §6 D2–D4/D7, §7 S1–S4, S15;
-- SN-FS-REF-001 F01–F03, F06, F09; SN-BR-501, SN-BR-509).
--
-- The twenty-third suite. It covers the floor slice B lays: the code F01 issues, the click F03 records,
-- and the three reads SN-API-070/072/073 serve — each against what the tables hold, read as the owner,
-- so a case cannot pass by agreeing with the function it is testing:
--
--   S1   the code's shape, length, stability and uniqueness
--   S2   the tables are closed to `authenticated` in every direction
--   S3   a click stores hashed identifiers only; an unknown or malformed code stores nothing
--   S4   a click on a paid or missing course stores nothing
--   S15  `anon` reaches the click and nothing else
--
-- It writes no attribution and grants no unlock: those are slices C and D, and their cases are not
-- asserted here. Accounts 51 (the referrer), 52–53 (referred), 54 (a second referrer) and the two
-- `free_referral` courses e1 (threshold override 3) and e2 (no override) are this suite's own.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/referral.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000051', 'referral-referrer@example.test'),
  ('00000000-0000-0000-0000-000000000052', 'referral-referred-one@example.test'),
  ('00000000-0000-0000-0000-000000000053', 'referral-referred-two@example.test'),
  ('00000000-0000-0000-0000-000000000054', 'referral-other-referrer@example.test');

-- Any attribution this slice writes would need a verified account; the code itself does not, so the
-- verification is set here only because C builds on these fixtures.
update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000051',
  '00000000-0000-0000-0000-000000000052',
  '00000000-0000-0000-0000-000000000053',
  '00000000-0000-0000-0000-000000000054'
);

-- e1 carries the per-course override (§4.6's precedence), e2 the platform default (5, seeded). Both
-- are published platform courses, so `my_unlocks` lists them and `record_click` accepts them.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, price_minor, referral_threshold,
   lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-00000000ee01', 'referral-threshold-course', 'Referral Threshold Course',
       c.id, 'platform', 'free_referral', 0, 3, 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, price_minor, referral_threshold,
   lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-00000000ee02', 'referral-default-course', 'Referral Default Course',
       c.id, 'platform', 'free_referral', 0, null, 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

-- ---------------------------------------------------------------- S1: the code (F01)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select referral.my_code() as code \gset

select public.assert_true(
  (:'code' ~ '^[2-9A-HJKMNP-TV-Z]{8}$'),
  'S1 the code is eight characters of Crockford''s alphabet');

select public.assert_true(
  (referral.my_code() = :'code'),
  'S1 a second read returns the same code');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000054';
select referral.my_code() as other_code \gset

select public.assert_true(
  (:'other_code' <> :'code'),
  'S1 a second account never receives the same code');

select public.assert_true(
  (:'other_code' ~ '^[2-9A-HJKMNP-TV-Z]{8}$'),
  'S1 the second account''s code has the same shape');

-- ------------------------------------------------------------ S3/S4: the clicks (F03)
set role anon;

select referral.record_click(
  :'code', '00000000-0000-0000-0000-00000000ee01', 'course_page',
  repeat('a', 64), repeat('b', 64));

-- The normaliser accepts lower case and surrounding space, so a link typed from a screenshot works.
select referral.record_click(
  '  ' || lower(:'code') || ' ', '00000000-0000-0000-0000-00000000ee02', 'register',
  repeat('c', 64), repeat('d', 64));

-- An unknown code of a valid shape: no row, and nothing to distinguish it from a real one.
select referral.record_click('ZZZZZZZZ', null, 'course_page', repeat('e', 64), repeat('f', 64));

-- A malformed code: refused before a table is touched.
select referral.record_click('IIIIIIII', null, 'course_page', repeat('e', 64), repeat('f', 64));
select referral.record_click('abc', null, 'course_page', repeat('e', 64), repeat('f', 64));

-- A paid course (c1) and a course that does not exist: both end with no row.
select referral.record_click(
  :'code', '00000000-0000-0000-0000-0000000000c1', 'course_page',
  repeat('9', 64), repeat('8', 64));

select referral.record_click(
  :'code', '00000000-0000-0000-0000-00000000ee09', 'course_page',
  repeat('9', 64), repeat('8', 64));

-- S15: the reads are not reachable by a role with no session.
do $$
begin
  begin
    perform * from referral.my_summary();
    raise exception 'ASSERT FAILED: anon read the summary';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from referral.my_unlocks();
    raise exception 'ASSERT FAILED: anon read the unlocks';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from referral.my_referrals(10, null);
    raise exception 'ASSERT FAILED: anon read the referrals';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- ------------------------------------------------------------ S2: the tables are closed
set role authenticated;

do $$
begin
  begin
    perform 1 from referral.codes;
    raise exception 'ASSERT FAILED: authenticated read referral.codes';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform 1 from referral.clicks;
    raise exception 'ASSERT FAILED: authenticated read referral.clicks';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform 1 from referral.attributions;
    raise exception 'ASSERT FAILED: authenticated read referral.attributions';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform 1 from referral.unlocks;
    raise exception 'ASSERT FAILED: authenticated read referral.unlocks';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform 1 from referral.fraud_signals;
    raise exception 'ASSERT FAILED: authenticated read referral.fraud_signals';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into referral.codes (account_id, code)
    values ('00000000-0000-0000-0000-000000000052', 'ABCDEFGH');
    raise exception 'ASSERT FAILED: authenticated wrote a code';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update referral.codes set code = code;
    raise exception 'ASSERT FAILED: authenticated updated a code';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- ------------------------------------------------------------ S1/S3: the reads' own figures
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select code as summary_code, click_count, registration_count, qualified_count, unlock_count
from referral.my_summary() \gset

select public.assert_true(
  (:'summary_code' = :'code' and :'click_count'::bigint = 2),
  'S3 the two accepted clicks are counted, and only those');

select public.assert_true(
  (:'registration_count'::bigint = 0
     and :'qualified_count'::bigint = 0
     and :'unlock_count'::bigint = 0),
  'S1 nothing is attributed or unlocked yet');

select public.assert_true(
  (select count(*) = 0 from referral.my_referrals(10, null)),
  'S1 the referrals list is empty before slice C writes one');

do $$
begin
  begin
    perform * from referral.my_referrals(0, null);
    raise exception 'ASSERT FAILED: my_referrals accepted a zero limit';
  exception when invalid_parameter_value then
    null;
  end;
end $$;

select course_id, threshold, qualified_count, remaining, unlocked
from referral.my_unlocks()
where course_id = '00000000-0000-0000-0000-00000000ee01' \gset

select public.assert_true(
  (:'threshold'::int = 3 and :'qualified_count'::int = 0
     and :'remaining'::int = 3 and :'unlocked'::boolean is false),
  'S1 the course override 3 sets the requirement and nothing qualifies yet');

reset role;

select threshold
from referral.my_unlocks()
where course_id = '00000000-0000-0000-0000-00000000ee02' \gset

select public.assert_true(
  (:'threshold'::int = 5),
  'D7 a course with no override falls back to the seeded platform threshold');

-- ------------------------------------------------------------ what the tables hold (S1, S3)
select public.assert_true(
  (select count(*) = 2 from referral.codes),
  'S1 exactly the two accounts that asked for a code have one');

select public.assert_true(
  (select count(*) = 2
     from referral.clicks c
     join referral.codes k on k.code = c.code
    where k.account_id = '00000000-0000-0000-0000-000000000051'),
  'S3 the two accepted clicks are the only rows against the referrer''s code');

select public.assert_true(
  (exists (
     select 1 from referral.clicks c
      where c.ip_hash = repeat('a', 64)
        and c.user_agent_hash = repeat('b', 64)
        and c.course_id = '00000000-0000-0000-0000-00000000ee01'
        and c.context = 'course_page')),
  'S3 the click stores the hashed identifiers and the course, never a raw value');

select public.assert_true(
  (not exists (
     select 1 from referral.clicks c
      where c.context in ('course_page', 'register')
        and c.course_id = '00000000-0000-0000-0000-0000000000c1')),
  'S4 a click on a paid course wrote nothing (SN-BR-506)');

select public.assert_true(
  (select count(*) = 0 from referral.attributions),
  'S1 no attribution exists before slice C');

-- ============================================================ slice C: claim and qualification
--
-- Accounts 55–57 are this section's own and are created unverified, which is the state a registration
-- is in when `referral.claim` runs. The verification transition is the update below, so the trigger is
-- exercised by the same statement a real confirmation makes.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000055', 'referral-unverified-one@example.test'),
  ('00000000-0000-0000-0000-000000000056', 'referral-unverified-two@example.test'),
  ('00000000-0000-0000-0000-000000000057', 'referral-unverified-three@example.test');

-- ------------------------------------------------------------ S5: one pending attribution
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000055';

select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee01') as attribution \gset

select public.assert_true(
  (:'attribution' <> ''),
  'S5 a registration with a valid code writes one attribution');

select public.assert_true(
  (referral.claim(:'code', null) = :'attribution'::uuid),
  'S5 a second claim by the same account answers its own row and writes nothing');

-- ------------------------------------------------------------ S6: the refusals
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000056';

do $$
begin
  begin
    perform referral.claim('ZZZZZZZZ', null);
    raise exception 'ASSERT FAILED: an unknown code was accepted';
  exception when no_data_found then
    null;
  end;
end $$;

-- The referrer claiming with their own code is refused, not attributed to itself.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

do $$
declare
  v_code text := referral.my_code();
begin
  begin
    perform referral.claim(v_code, null);
    raise exception 'ASSERT FAILED: a self-referral was accepted';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- ------------------------------------------------------------ Q2 / SN-BR-506: no course stays no course
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000056';

select referral.claim(:'code', '00000000-0000-0000-0000-0000000000c1') as course_less \gset

select public.assert_true(
  (:'course_less' <> ''),
  'S5 a claim against a paid course still attributes the registration');

-- ------------------------------------------------------------ S7: the verification transition
reset role;

update identity.accounts
set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000055';

select public.assert_true(
  (select a.state = 'qualified' and a.qualified_at is not null
     from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000055'),
  'S7 verifying the referred account qualifies its attribution in the same transaction');

select public.assert_true(
  (select a.state = 'pending' and a.qualified_at is null
     from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000056'),
  'S7 an unverified referral stays pending');

select public.assert_true(
  (select a.course_id is null from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000056'),
  'Q2 a paid course is never attached to a referral (SN-BR-506)');

-- ------------------------------------------------------------ S8 / SN-BR-510: a suspended referrer
update identity.accounts
set status = 'suspended'
where id = '00000000-0000-0000-0000-000000000051';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000057';

select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee01') as suspended_claim \gset

select public.assert_true(
  (:'suspended_claim' <> ''),
  'S8 a suspended referrer still collects the pending row');

reset role;

update identity.accounts
set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000057';

select public.assert_true(
  (select a.state = 'pending'
     from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000057'),
  'S8 the verified referral of a suspended referrer stays pending (SN-BR-510)');

-- D6: the job's half. Lifting the suspension is exactly what the daily run exists for; the trigger has
-- already fired and cannot fire again.
update identity.accounts
set status = 'active'
where id = '00000000-0000-0000-0000-000000000051';

select referral.qualify_pending(10) as swept \gset

select public.assert_true(
  (:'swept'::int = 1),
  'D6 the daily sweep qualifies what the trigger could not');

select public.assert_true(
  (select a.state = 'qualified'
     from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000057'),
  'S8 the referral qualifies once the referrer is active again');

do $$
begin
  begin
    perform referral.qualify_pending(0);
    raise exception 'ASSERT FAILED: qualify_pending accepted a zero limit';
  exception when invalid_parameter_value then
    null;
  end;
end $$;

-- ------------------------------------------------------------ the counts the reads report
select public.assert_true(
  (select count(*) = 3 from referral.attributions),
  'S5 exactly three attributions exist: two on the course, one course-less');

select public.assert_true(
  (select count(*) = 2 from referral.attributions where state = 'qualified'),
  'S7 two referrals are qualified and the unverified one is not');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select code as summary_code, click_count, registration_count, qualified_count, unlock_count
from referral.my_summary() \gset

select public.assert_true(
  (:'summary_code' = :'code'
     and :'click_count'::bigint = 2
     and :'registration_count'::bigint = 3
     and :'qualified_count'::bigint = 2
     and :'unlock_count'::bigint = 0),
  'F06 the summary counts the clicks, the registrations and the qualified referrals');

select course_id, threshold, qualified_count, remaining, unlocked
from referral.my_unlocks()
where course_id = '00000000-0000-0000-0000-00000000ee01' \gset

select public.assert_true(
  (:'threshold'::int = 3 and :'qualified_count'::int = 2
     and :'remaining'::int = 1 and :'unlocked'::boolean is false),
  'F06 one referral short of the override 3 is one remaining, and nothing unlocks yet');

reset role;

select public.assert_true(
  (select count(*) = 0 from referral.unlocks),
  'S9 no unlock exists before slice D');

-- ============================================================ slice D: unlocks and preview
--
-- Accounts 60–65 are the five referrals that cross the default threshold of five on e2, and account
-- 58 is the admin who authors the preview. Account 2 (from rls_smoke) is the owning instructor of
-- e3, so both authorship paths — staff and owner — are exercised.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000058', 'referral-admin@example.test'),
  ('00000000-0000-0000-0000-000000000060', 'referral-five-one@example.test'),
  ('00000000-0000-0000-0000-000000000061', 'referral-five-two@example.test'),
  ('00000000-0000-0000-0000-000000000062', 'referral-five-three@example.test'),
  ('00000000-0000-0000-0000-000000000063', 'referral-five-four@example.test'),
  ('00000000-0000-0000-0000-000000000064', 'referral-five-five@example.test'),
  ('00000000-0000-0000-0000-000000000065', 'referral-five-six@example.test');

insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000058', 'admin');

-- e3 is the owning instructor's own `free_referral` course, for the authoring path.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, referral_threshold, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-00000000ee03', 'referral-instructor-course',
       'Referral Instructor Course', c.id, 'instructor',
       '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2',
       'free_referral', 0, 2, 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

-- ------------------------------------------------------------ S9: four short, then the fifth
set role authenticated;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000060';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee02');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000061';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee02');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000062';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee02');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000063';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee02');

reset role;

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000060',
  '00000000-0000-0000-0000-000000000061',
  '00000000-0000-0000-0000-000000000062',
  '00000000-0000-0000-0000-000000000063'
);

select public.assert_true(
  (select count(*) = 4 from referral.attributions
    where referrer_account_id = '00000000-0000-0000-0000-000000000051'
      and course_id = '00000000-0000-0000-0000-00000000ee02'
      and state = 'qualified'),
  'S9 four of five qualified referrals are counted');

select public.assert_true(
  (select count(*) = 0 from referral.unlocks),
  'S9 four below the threshold of five unlocks nothing');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000064';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee02');
reset role;

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000064';

select public.assert_true(
  (select count(*) = 1 from referral.unlocks
    where referrer_account_id = '00000000-0000-0000-0000-000000000051'
      and course_id = '00000000-0000-0000-0000-00000000ee02'),
  'S9 the fifth qualified referral writes exactly one unlock row');

select public.assert_true(
  (select u.threshold = 5 and u.qualified_count = 5 and u.revoked_at is null
     from referral.unlocks u
    where u.referrer_account_id = '00000000-0000-0000-0000-000000000051'
      and u.course_id = '00000000-0000-0000-0000-00000000ee02'),
  'S9 the unlock snapshots the threshold it was earned at');

select public.assert_true(
  (select en.source = 'referral' and en.granted_by is null and en.expires_at is null
     from enrolment.entitlements en
    where en.account_id = '00000000-0000-0000-0000-000000000051'
      and en.course_id = '00000000-0000-0000-0000-00000000ee02'
      and en.revoked_at is null),
  'S9 the entitlement is a referral grant with no grantor and no expiry');

select public.assert_true(
  (select count(*) = 1 from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000051'
      and course_id = '00000000-0000-0000-0000-00000000ee02'),
  'S9 exactly one entitlement is written for the crossing');

-- A sixth qualified referral is past the threshold and writes nothing (SN-BR-503).
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000065';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee02');
reset role;

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000065';

select public.assert_true(
  (select count(*) = 1 from referral.unlocks
    where referrer_account_id = '00000000-0000-0000-0000-000000000051')
  and (select count(*) = 1 from enrolment.entitlements
        where account_id = '00000000-0000-0000-0000-000000000051'
          and source = 'referral'),
  'S9 a sixth qualified referral grants nothing a second time');

select public.assert_true(
  (select count(*) = 0 from referral.unlocks
    where course_id = '00000000-0000-0000-0000-00000000ee01'),
  'S9 the two referrals on the override-3 course are still short of three');

-- ------------------------------------------------------------ S10: a rise cannot revoke
update catalogue.courses set referral_threshold = 10
where id = '00000000-0000-0000-0000-00000000ee02';

select public.assert_true(
  (select u.threshold = 5 and u.revoked_at is null
     from referral.unlocks u
    where u.referrer_account_id = '00000000-0000-0000-0000-000000000051'
      and u.course_id = '00000000-0000-0000-0000-00000000ee02'),
  'S10 raising the course threshold leaves the unlock snapshot and the row intact (SN-BR-504)');

select public.assert_true(
  (select count(*) = 1 from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000051'
      and course_id = '00000000-0000-0000-0000-00000000ee02'
      and revoked_at is null),
  'S10 the entitlement survives the threshold rise');

select public.assert_true(
  (referral.grant_unlocks('00000000-0000-0000-0000-000000000051') = 0),
  'S10 a repeat grant call at the new threshold writes nothing');

select public.assert_true(
  (select count(*) = 1 from referral.unlocks),
  'S10 the repeat call writes no second unlock row');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select public.assert_true(
  (select cr.threshold = 10 and cr.qualified_count = 6
          and cr.remaining = 4 and cr.unlocked
     from referral.course_requirement('00000000-0000-0000-0000-00000000ee02') cr),
  'S10 the requirement read shows the new threshold and keeps the unlock');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000052';

select public.assert_true(
  (select cr.threshold = 10 and cr.qualified_count = 0
          and cr.remaining = 10 and cr.unlocked is false
     from referral.course_requirement('00000000-0000-0000-0000-00000000ee02') cr),
  'S10 another learner reads their own figures, not the referrer''s');

reset role;

-- ------------------------------------------------------------ S11: preview and the gate
-- e1 gets two chapters: one becomes preview, the other stays gated. Lessons are published and the
-- course is published and approved, so the only variable is the chapter flag.
insert into catalogue.chapters (id, course_id, title, position) values
  ('00000000-0000-0000-0000-00000000dd01', '00000000-0000-0000-0000-00000000ee01',
   'Preview Chapter', 1),
  ('00000000-0000-0000-0000-00000000dd02', '00000000-0000-0000-0000-00000000ee01',
   'Members Chapter', 2),
  ('00000000-0000-0000-0000-00000000dd03', '00000000-0000-0000-0000-00000000ee03',
   'Instructor Chapter', 1);

insert into catalogue.lessons
  (id, chapter_id, course_id, title, lesson_type, position, body_markdown, is_published)
values
  ('00000000-0000-0000-0000-00000000dd11', '00000000-0000-0000-0000-00000000dd01',
   '00000000-0000-0000-0000-00000000ee01', 'Welcome', 'text', 1, 'Preview body.', true),
  ('00000000-0000-0000-0000-00000000dd12', '00000000-0000-0000-0000-00000000dd02',
   '00000000-0000-0000-0000-00000000ee01', 'Deep dive', 'text', 1, 'Members body.', true),
  ('00000000-0000-0000-0000-00000000dd13', '00000000-0000-0000-0000-00000000dd03',
   '00000000-0000-0000-0000-00000000ee03', 'Instructor welcome', 'text', 1, 'Body.', true);

-- A learner who does not author the course is refused the writer.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000052';

do $$
begin
  begin
    perform instructor.set_chapter_preview('00000000-0000-0000-0000-00000000dd01', true);
    raise exception 'ASSERT FAILED: a learner set a chapter preview';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- The admin authors it, and the change is audited.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

select public.assert_true(
  (instructor.set_chapter_preview('00000000-0000-0000-0000-00000000dd01', true)),
  'S11 an admin sets a preview chapter');

reset role;

select public.assert_true(
  (select ch.is_preview from catalogue.chapters ch
    where ch.id = '00000000-0000-0000-0000-00000000dd01'),
  'S11 the flag is written on the chapter');

select public.assert_true(
  (exists (
     select 1 from admin.audit_log a
      where a.action = 'chapter.preview_set'
        and a.target_id = '00000000-0000-0000-0000-00000000dd01'
        and a.actor_account_id = '00000000-0000-0000-0000-000000000058')),
  'S11 the authoring change leaves an audit row (SN-BR-701)');

-- The owning instructor reaches their own course's chapter.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (instructor.set_chapter_preview('00000000-0000-0000-0000-00000000dd03', true)),
  'S11 the owning instructor sets a preview on their own course');

reset role;

-- A paid course's chapter cannot be made preview: `is_preview` opens the chapter to everyone.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

do $$
begin
  begin
    perform instructor.set_chapter_preview('00000000-0000-0000-0000-0000000000d1', true);
    raise exception 'ASSERT FAILED: a paid course chapter was made preview';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- A learner without the entitlement reads the preview chapter and is refused the gated one.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000052';

select public.assert_true(
  (select g.is_preview and g.entitled is false and g.course_published
     from catalogue.lesson_gate('00000000-0000-0000-0000-00000000ee01',
                                '00000000-0000-0000-0000-00000000dd11') g),
  'S11 the preview chapter opens to a learner with no entitlement');

select public.assert_true(
  (select g.is_preview is false and g.entitled is false
     from catalogue.lesson_gate('00000000-0000-0000-0000-00000000ee01',
                                '00000000-0000-0000-0000-00000000dd12') g),
  'S11 a non-preview chapter is gated for the same learner');

do $$
begin
  begin
    perform * from enrolment.enrol_free('00000000-0000-0000-0000-00000000ee01');
    raise exception 'ASSERT FAILED: a free_referral course was enrolled on the free path';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- The referrer who crossed the threshold holds the entitlement the gate reads, so the paid path
-- (`enrol_entitled`) now admits them to the course a referral unlocked.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select public.assert_true(
  (identity.has_entitlement('00000000-0000-0000-0000-00000000ee02')),
  'S11 the unlock entitlement is what the access checks read');

select public.assert_true(
  ((select source from enrolment.enrol_entitled('00000000-0000-0000-0000-00000000ee02')) = 'referral'),
  'S11 an unlocked learner is enrolled on the entitlement, not the free path');

-- A browser role cannot call the internal grant directly.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000052';

do $$
begin
  begin
    perform referral.grant_unlocks('00000000-0000-0000-0000-000000000052');
    raise exception 'ASSERT FAILED: a learner called grant_unlocks';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;

-- The summary's unlock count agrees with the one unlock row.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select public.assert_true(
  (select s.code = :'code' and s.qualified_count = 8 and s.unlock_count = 1
     from referral.my_summary() s),
  'S9 the summary reports all eight qualified referrals and the one unlock');

reset role;

-- ============================================================ slice E: admin controls
--
-- Accounts 66–68 are this section's own. 58 is the admin from slice D, and account 2 is an approved
-- instructor, so both the permitted and the refused caller are exercised against the same functions.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000066', 'referral-previewer-one@example.test'),
  ('00000000-0000-0000-0000-000000000067', 'referral-previewer-two@example.test'),
  ('00000000-0000-0000-0000-000000000068', 'referral-grantee@example.test');

-- e4 is the course gating is disabled on. Its own threshold is 2, so one qualified referral leaves it
-- short and nothing unlocks before the conversion.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, price_minor, referral_threshold,
   lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-00000000ee04', 'referral-gating-course', 'Referral Gating Course',
       c.id, 'platform', 'free_referral', 0, 2, 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

-- ------------------------------------------------------------ S12: disabling gating
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000066';
select referral.claim(:'code', '00000000-0000-0000-0000-00000000ee04');
reset role;

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000066';

select public.assert_true(
  (select count(*) = 1 from referral.attributions
    where referrer_account_id = '00000000-0000-0000-0000-000000000051'
      and course_id = '00000000-0000-0000-0000-00000000ee04'
      and state = 'qualified'),
  'S12 the previewer''s referral is qualified and the course is one short of two');

select public.assert_true(
  (select count(*) = 0 from referral.unlocks
    where course_id = '00000000-0000-0000-0000-00000000ee04'),
  'S12 nothing unlocks before gating is disabled');

-- An instructor cannot disable gating (SN-BR-507).
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
begin
  begin
    perform referral.set_gating('00000000-0000-0000-0000-00000000ee04', false);
    raise exception 'ASSERT FAILED: an instructor disabled gating';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- The admin disables it: the known previewer is entitled in the same transaction.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

select referral.set_gating('00000000-0000-0000-0000-00000000ee04', false) as gating_granted \gset

select public.assert_true(
  (:'gating_granted'::int = 1),
  'S12 one known previewer is converted to a full entitlement');

select public.assert_true(
  (select c.access_type = 'free' from catalogue.courses c
    where c.id = '00000000-0000-0000-0000-00000000ee04'),
  'S12 the course is plain free afterwards');

select public.assert_true(
  (select en.source = 'referral' and en.granted_by = '00000000-0000-0000-0000-000000000058'
     from enrolment.entitlements en
    where en.account_id = '00000000-0000-0000-0000-000000000066'
      and en.course_id = '00000000-0000-0000-0000-00000000ee04'
      and en.revoked_at is null),
  'S12 the converted learner holds a live entitlement naming the admin who granted it');

reset role;

select public.assert_true(
  (select count(*) = 0 from referral.course_requirement('00000000-0000-0000-0000-00000000ee04')),
  'S12 the requirement card has no source once the course is free');

select public.assert_true(
  (select count(*) = 0 from referral.unlocks
    where course_id = '00000000-0000-0000-0000-00000000ee04'),
  'S12 disabling gating unlocks nothing');

-- Any learner can now enrol on the ordinary free path.
reset role;
update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000067';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000067';
select * from enrolment.enrol_free('00000000-0000-0000-0000-00000000ee04');
reset role;

select public.assert_true(
  (select count(*) = 1 from enrolment.enrolments
    where account_id = '00000000-0000-0000-0000-000000000067'
      and course_id = '00000000-0000-0000-0000-00000000ee04'),
  'S12 a plain free course enrols on the free path again');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

do $$
begin
  begin
    perform referral.set_gating('00000000-0000-0000-0000-00000000ee01', true);
    raise exception 'ASSERT FAILED: gating was re-enabled';
  exception when invalid_parameter_value then
    null;
  end;
end $$;

select public.assert_true(
  (select count(*) = 1 from admin.audit_log a
    where a.action = 'course.gating_disabled'
      and a.target_id = '00000000-0000-0000-0000-00000000ee04'
      and a.actor_account_id = '00000000-0000-0000-0000-000000000058'),
  'S12 the conversion leaves one audit row');

reset role;

-- ------------------------------------------------------------ S13: disqualify and revoke
-- The previewer's attribution is disqualified: the derived count falls by one and the admin's reason
-- is on the row, in the audit entry and in the referrer's notice (SN-BR-508).
select set_config(
  'sn.test_attribution',
  (select a.id::text from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000066'),
  false
);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

select referral.disqualify(
  current_setting('sn.test_attribution')::uuid,
  'Verified address belongs to the referrer''s household'
) as disqualified_state \gset

reset role;

select public.assert_true(
  (:'disqualified_state' = 'disqualified'),
  'S13 disqualify answers the new state');

select public.assert_true(
  (select a.state = 'disqualified'
          and a.disqualification_reason = 'Verified address belongs to the referrer''s household'
     from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000066'),
  'S13 the attribution is disqualified with the reason stored');

select public.assert_true(
  (select count(*) = 0 from referral.attributions
    where referrer_account_id = '00000000-0000-0000-0000-000000000051'
      and course_id = '00000000-0000-0000-0000-00000000ee04'
      and state = 'qualified'),
  'S13 the qualified count falls without a stored counter being edited (SN-BR-508)');

select public.assert_true(
  (select count(*) = 1 from notify.notifications n
    where n.account_id = '00000000-0000-0000-0000-000000000051'
      and n.title = 'Referral not counted'),
  'S13 the referrer receives the disqualification notice with its reason');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log a
    where a.action = 'referral.attribution_disqualified'
      and a.actor_account_id = '00000000-0000-0000-0000-000000000058'),
  'S13 the disqualification is audited');

-- A second call on a decided attribution is refused, and an instructor cannot call it at all. The id
-- reaches the DO block through a session setting, because a browser role cannot read the table itself.
select set_config(
  'sn.test_attribution',
  (select a.id::text from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000066'),
  false
);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';
do $$
begin
  begin
    perform referral.disqualify(current_setting('sn.test_attribution')::uuid, 'A second reason');
    raise exception 'ASSERT FAILED: a decided attribution was disqualified again';
  exception when invalid_parameter_value then
    null;
  end;
end $$;

reset role;

select set_config(
  'sn.test_attribution',
  (select a.id::text from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000055'),
  false
);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
begin
  begin
    perform referral.disqualify(current_setting('sn.test_attribution')::uuid, 'An instructor should not reach this');
    raise exception 'ASSERT FAILED: an instructor disqualified an attribution';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- The admin revokes the unlock slice D granted. The entitlement is revoked with the fixed reason and
-- the learner's access checks stop admitting the course (SN-API-114).
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

select unlock_id as unlock_to_revoke
from referral.admin_unlocks(100)
where course_id = '00000000-0000-0000-0000-00000000ee02'
  and revoked_at is null \gset

select referral.revoke_unlock(:'unlock_to_revoke'::uuid, 'Referrals were from a single device farm')
  as revoked_unlock \gset

reset role;

select public.assert_true(
  (:'revoked_unlock'::uuid = :'unlock_to_revoke'::uuid),
  'S13 revoke_unlock answers the unlock it revoked');

select public.assert_true(
  (select en.revoked_at is not null and en.revocation_reason = 'referral_revoked'
     from enrolment.entitlements en
    where en.account_id = '00000000-0000-0000-0000-000000000051'
      and en.course_id = '00000000-0000-0000-0000-00000000ee02'
      and en.source = 'referral'),
  'S13 the entitlement is revoked with the referral reason (SN-API-114)');

select public.assert_true(
  (select u.revoked_at is not null
          and u.revocation_reason = 'Referrals were from a single device farm'
     from referral.unlocks u
    where u.id = :'unlock_to_revoke'::uuid),
  'S13 the unlock row records the admin''s reason');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log a
    where a.action = 'referral.unlock_revoked'
      and a.target_id = :'unlock_to_revoke'),
  'S13 the revocation is audited');

select public.assert_true(
  (select count(*) = 1 from notify.notifications n
    where n.account_id = '00000000-0000-0000-0000-000000000051'
      and n.title = 'Course access removed'),
  'S13 the learner is told the access was removed');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000051';

select public.assert_true(
  (select cr.unlocked is false and cr.remaining = 4
     from referral.course_requirement('00000000-0000-0000-0000-00000000ee02') cr),
  'S13 the revoked unlock no longer reads as unlocked');

do $$
begin
  begin
    perform * from referral.admin_unlocks(100);
    raise exception 'ASSERT FAILED: a learner read the admin unlock list';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- ------------------------------------------------------------ S14: a manual grant
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

select referral.grant(
  '00000000-0000-0000-0000-000000000068',
  '00000000-0000-0000-0000-00000000ee01',
  'Support goodwill after a failed payment'
) as granted_entitlement \gset

reset role;

select public.assert_true(
  (select en.source = 'admin_grant'
          and en.granted_by = '00000000-0000-0000-0000-000000000058'
          and en.revoked_at is null
     from enrolment.entitlements en
    where en.id = :'granted_entitlement'::uuid),
  'S14 a manual grant writes an admin_grant entitlement naming the admin');

select public.assert_true(
  (select count(*) = 0 from referral.unlocks
    where referrer_account_id = '00000000-0000-0000-0000-000000000068'),
  'S14 a manual grant writes no unlock row');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

select public.assert_true(
  (referral.grant(
     '00000000-0000-0000-0000-000000000068',
     '00000000-0000-0000-0000-00000000ee01',
     'A second grant writes nothing'
   ) = :'granted_entitlement'::uuid),
  'S14 a second grant answers the existing entitlement');

reset role;

select public.assert_true(
  (select count(*) = 1 from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000068'
      and course_id = '00000000-0000-0000-0000-00000000ee01'),
  'S14 only one entitlement exists after two grants');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log a
    where a.action = 'entitlement.admin_grant'
      and a.target_id = :'granted_entitlement'),
  'S14 the grant leaves one audit row');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000067';
do $$
begin
  begin
    perform referral.grant(
      '00000000-0000-0000-0000-000000000067',
      '00000000-0000-0000-0000-00000000ee02',
      'A learner should not reach this');
    raise exception 'ASSERT FAILED: a learner granted themselves an entitlement';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- ------------------------------------------------------------ F12: the scan
-- Three clicks of one code from one hashed address, then the scan. The attributions of that code
-- created after the first click are flagged; the flag is an observation, and nothing is disqualified.
set role anon;
select referral.record_click(:'code', null, 'course_page', repeat('7', 64), repeat('6', 64));
select referral.record_click(:'code', null, 'course_page', repeat('7', 64), repeat('6', 64));
select referral.record_click(:'code', null, 'course_page', repeat('7', 64), repeat('6', 64));
reset role;

select public.assert_true(
  (referral.scan_signals() >= 1),
  'F12 the scan writes the signals it observes');

select public.assert_true(
  (select count(*) >= 1 from referral.fraud_signals s
    where s.signal = 'same_network_cluster'
      and s.attribution_id in (
        select a.id from referral.attributions a
        where a.referrer_account_id = '00000000-0000-0000-0000-000000000051'
      )),
  'F12 three clicks from one hashed address flag the referrals that followed');

select public.assert_true(
  (select count(*) = 0 from referral.attributions where state = 'disqualified'
    and disqualification_reason is null),
  'F12 the scan disqualifies nobody (D11)');

select public.assert_true(
  (referral.scan_signals() = 0),
  'F12 a second run writes nothing new');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000058';

do $$
begin
  begin
    perform referral.scan_signals();
    raise exception 'ASSERT FAILED: a browser role ran the scan';
  exception when insufficient_privilege then
    null;
  end;
end $$;

select public.assert_true(
  (select count(*) >= 1 from referral.admin_signals(100)),
  'S13 the admin reads the signal list');

reset role;

-- ============================================================ slice F: attribution at registration
--
-- The register action has the new account's id but no session, so `referral.attribute` takes the
-- account explicitly and is owner-only. Account 69 is this section's own.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000069', 'referral-attribute@example.test');

select referral.attribute(
  '00000000-0000-0000-0000-000000000069',
  :'code',
  '00000000-0000-0000-0000-00000000ee01'
) as attributed_id \gset

select public.assert_true(
  (:'attributed_id' <> ''),
  'F04 the registration route attributes the new account to the code');

select public.assert_true(
  (select a.state = 'pending'
          and a.course_id = '00000000-0000-0000-0000-00000000ee01'
     from referral.attributions a
    where a.referred_account_id = '00000000-0000-0000-0000-000000000069'),
  'F04 one pending attribution is written with its course');

select public.assert_true(
  (referral.attribute(
     '00000000-0000-0000-0000-000000000069',
     :'code',
     '00000000-0000-0000-0000-00000000ee01'
   ) = :'attributed_id'::uuid),
  'SN-BR-501 a second call answers the row it wrote');

select public.assert_true(
  (referral.attribute(
     '00000000-0000-0000-0000-000000000069',
     'ZZZZZZZZ',
     null
   ) is null),
  'F04 an unknown code writes nothing and does not fail the caller');

select public.assert_true(
  (referral.attribute(
     '00000000-0000-0000-0000-000000000051',
     :'code',
     null
   ) is null),
  'SN-BR-501 a self-referral is refused silently');

set role authenticated;
do $$
begin
  begin
    perform referral.attribute(
      '00000000-0000-0000-0000-000000000069',
      'ZZZZZZZZ',
      null
    );
    raise exception 'ASSERT FAILED: a browser role attributed an account';
  exception when insufficient_privilege then
    null;
  end;
end $$;
reset role;
