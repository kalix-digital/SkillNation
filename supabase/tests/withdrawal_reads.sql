-- The instructor's own withdrawal read (P11-5 slice E, SN-API-062, SN-WDR-001 §4.4, §7 S11).
--
-- Runs after withdrawal_reservation.sql, whose committed rows this suite reads. Account 2 (profile
-- a2) holds the paid, rejected, failed and open requests the earlier suites wrote; account 14
-- (profile a6) is an approved instructor with no request and no payable account; account 11 is the
-- finance controller with no instructor profile at all; account 15 is revoked with a profile.
-- `public.withdrawal_id` was defined by the decisions suite; `public.assert_true` by rls_smoke.sql
-- and `public.assert_raises` by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/withdrawal_reads.sql

-- ------------------------------------------------------------ fixtures this suite stands on
select public.assert_true(
  (select count(*) = 1 from instructor.instructor_profiles
    where account_id = '00000000-0000-0000-0000-000000000002' and status = 'approved'),
  'account 2 is the approved instructor whose requests this suite reads');

select public.assert_true(
  (select status = 'revoked' from instructor.instructor_profiles
    where account_id = '00000000-0000-0000-0000-00000000000f'),
  'account 15 is the revoked instructor');

select public.assert_true(
  public.withdrawal_id(500000, 'failed') is not null,
  'the failed 500000 request the decisions suite left is there to read');

-- ------------------------------------------------------------ the caller's own rows
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select count(*) > 0 from ledger.my_withdrawals(100)),
  'the instructor reads their own history');

select public.assert_true(
  (select count(*) = 1
     from ledger.my_withdrawals(1, null, public.withdrawal_id(500000, 'failed'))),
  'p_id reads exactly one row, the request just made');

select public.assert_true(
  (select id = public.withdrawal_id(500000, 'failed')
     from ledger.my_withdrawals(1, null, public.withdrawal_id(500000, 'failed'))),
  'the single row is the one asked for');

-- S11: the number never appears, because it is not in the return type at all.
select public.assert_true(
  (select bool_and(not (to_jsonb(m) ? 'account_number')
                and not (to_jsonb(m) ? 'account_number_enc'))
     from ledger.my_withdrawals(100) m),
  'the read carries no bank account number');

select public.assert_true(
  (select bool_and(bank_name is not null and account_name is not null
                and account_last4 = '4321' and bank_verified)
     from ledger.my_withdrawals(100) m),
  'each row names the account and its last four, and says it is verified');

-- Newest first: the function's own order is requested_at descending, id descending.
select public.assert_true(
  (select array_agg(m.id order by m.requested_at desc, m.id desc) = array_agg(m.id)
     from ledger.my_withdrawals(100) m),
  'the history is newest first');

-- ------------------------------------------------------------ the page and its cursor
select public.assert_true(
  (select count(*) = 1 from ledger.my_withdrawals(1)),
  'the limit bounds the page');

select public.assert_true(
  (select count(*) = (select count(*) - 1 from ledger.my_withdrawals(100))
     from ledger.my_withdrawals(100, (select m.id from ledger.my_withdrawals(1) m))),
  'the cursor starts the next page after the last row of the first');

select public.assert_raises(
  $$select count(*) from ledger.my_withdrawals(0)$$,
  '22023',
  'a limit below one is refused');

select public.assert_raises(
  $$select count(*) from ledger.my_withdrawals(101)$$,
  '22023',
  'a limit above one hundred is refused');

-- ------------------------------------------------------------ no row of another instructor
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';

select public.assert_true(
  (select count(*) = 0 from ledger.my_withdrawals(100)),
  'an instructor with no request reads an empty history');

select public.assert_true(
  (select count(*) = 0
     from ledger.my_withdrawals(1, null, public.withdrawal_id(500000, 'failed'))),
  'another instructor''s id is not a probe: p_id answers no row');

-- A revoked instructor still reads, because the money owed is still theirs (P11-3 D8).
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';

select public.assert_true(
  (select count(*) = 0 from ledger.my_withdrawals(100)),
  'a revoked instructor reads an empty history rather than a refusal');

-- ------------------------------------------------------------ who may read at all
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select count(*) from ledger.my_withdrawals(100)$$,
  '42501',
  'an account with no instructor profile has nothing to read');

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select count(*) from ledger.my_withdrawals(100)$$,
  '42501',
  'anon holds no grant on the read');

reset role;

-- ------------------------------------------------------------ the form's minimum
-- SN-UIS-001 §7 wants the smallest withdrawal stated before the caller tries, and D5 makes it the
-- console's setting rather than a constant.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select min_withdrawal_minor = 500000 from ledger.withdrawal_policy()),
  'the policy read names the console''s minimum');

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select min_withdrawal_minor from ledger.withdrawal_policy()$$,
  '42501',
  'anon cannot read the platform policy');

reset role;

-- ------------------------------------------------------------ nothing else moved
select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');

select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor
                   else -en.amount_minor end) = 627500
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.kind = 'instructor_payable'),
  'the posted balance is still the sum of the append-only entries');
