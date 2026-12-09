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
