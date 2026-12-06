-- Withdrawal requests (P11-5 slice B, SN-WDR-001 §4.1–§4.2, §7 S1–S5).
--
-- Runs after settlement.sql, whose state this suite derives from: account 2 is the instructor
-- (profile a2, approved), the payable account reads posted 395000 and pending 127500, so
-- available is 267500 in NGN. `public.assert_true` is defined by rls_smoke.sql and
-- `public.assert_raises` by instructor_dashboard.sql.
--
-- The request function is granted to `authenticated` because its actor is `auth.uid()`, so each
-- request runs under that role and each assertion that reads the table directly runs as the owner.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/withdrawal_requests.sql

-- ---------------------------------------------------------------- fixtures
-- A settled sale worth 1000000 net, written the way a promotion would leave it, so the instructor
-- holds enough to clear the 500000 minimum and the ceiling can still be tested. After it: posted
-- 1395000, pending 127500, available 1267500.
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, paid_at)
values
  ('ord_withdrawalrequestsfund000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 1250000, 'NGN', 2500,
   'withdrawal-key-fund', now() + interval '30 minutes', now() - interval '8 days');

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state, available_at)
select '00000000-0000-0000-0000-0000000000a2', o.id, 1250000, 250000, 1000000,
       2500, 'NGN', 'available', now() - interval '1 day'
from orders.orders o
where o.idempotency_key = 'withdrawal-key-fund';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description)
select a.id, 'earning', 'credit', 1000000, 'NGN', e.order_id, e.id,
       'instructor share for ' || o.reference
from ledger.earnings e
join orders.orders o on o.id = e.order_id
join ledger.accounts a on a.id = (
  select id from ledger.accounts
  where kind = 'instructor_payable'
    and owner_account_id = '00000000-0000-0000-0000-000000000002'
)
where o.idempotency_key = 'withdrawal-key-fund';

-- Three accounts: the instructor's verified default, the instructor's unverified second account,
-- and another approved instructor's verified account (profile a6, account 14) for S5's foreign-id
-- half. The encrypted column holds a placeholder: adding a real number is slice E's encryption path
-- (D9), and nothing here needs to decrypt it.
insert into instructor.bank_accounts
  (id, instructor_profile_id, bank_code, bank_name, account_number_enc,
   account_number_last4, account_name, verified_at, is_default)
values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a2',
   '058', 'GTBank', 'not-a-real-account-number', '4321', 'Isiaq Bolakale', now(), true),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2',
   '058', 'GTBank', 'not-a-real-account-number', '9999', 'Isiaq Bolakale', null, false),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a6',
   '058', 'GTBank', 'not-a-real-account-number', '1111', 'Someone Else', now(), true);

select public.assert_true(
  (select count(*) = 0 from ledger.withdrawals),
  'no withdrawal exists before this suite asks for one');

-- ------------------------------------------------------------ S3/S5: the refusals
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 1395000 and pending_minor = 127500 and available_minor = 1267500
     from ledger.instructor_balance()),
  'the suite starts from posted 1395000, pending 127500, available 1267500 in NGN');

-- A zero or missing amount is refused before anything is read, and reserves nothing.
select public.assert_raises(
  $$select ledger.request_withdrawal(0, '00000000-0000-0000-0000-0000000000b1')$$,
  '22023',
  'a zero amount is refused');

select public.assert_raises(
  $$select ledger.request_withdrawal(null, '00000000-0000-0000-0000-0000000000b1')$$,
  '22023',
  'a missing amount is refused');

-- S3: below the console's 500000 minimum, with the minimum in the DETAIL.
select public.assert_raises(
  $$select ledger.request_withdrawal(499999, '00000000-0000-0000-0000-0000000000b1')$$,
  '22023',
  'an amount below min_withdrawal_minor is refused');

-- S5: the account must be the caller's own and verified.
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b2')$$,
  '42501',
  'an unverified account is refused');

select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b3')$$,
  '42501',
  'another instructor''s account is refused');

select public.assert_raises(
  $$select ledger.request_withdrawal(500000, null)$$,
  '42501',
  'a missing account is refused');

-- D15: a currency the caller holds no payable account in is refused, not guessed at.
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1', 'USD')$$,
  '22023',
  'a currency the instructor holds no balance in is refused');

reset role;

select public.assert_true(
  (select count(*) = 0 from ledger.withdrawals),
  'none of the refusals wrote a withdrawal');

select public.assert_true(
  (select count(*) = 0 from admin.audit_log where action = 'withdrawal.requested'),
  'none of the refusals wrote an audit row');

-- ------------------------------------------------------------ S2: one reservation, not two
-- Two requests for the whole balance inside one transaction: the first reserves it and the second
-- is refused, because the ceiling is re-derived under the account's lock. The rollback then shows
-- the pair left nothing behind.
begin;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select ledger.request_withdrawal(1267500, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'a request for the whole available balance is accepted');

select public.assert_raises(
  $$select ledger.request_withdrawal(1267500, '00000000-0000-0000-0000-0000000000b1')$$,
  '23514',
  'a second request for the same money is refused, so nothing is reserved twice');

rollback;

reset role;

select public.assert_true(
  (select count(*) = 0 from ledger.withdrawals),
  'the rolled-back pair left no withdrawal');

-- ------------------------------------------------------------ F30/F31: the request lands
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'a request for the minimum is accepted');

reset role;

select public.assert_true(
  (select count(*) = 1
          and bool_and(state = 'requested')
          and bool_and(amount_minor = 500000)
          and bool_and(currency = 'NGN')
          and bool_and(bank_account_id = '00000000-0000-0000-0000-0000000000b1')
          and bool_and(requested_at is not null)
          and bool_and(decided_by is null and decided_at is null and decision_reason is null)
          and bool_and(payout_reference is null and paid_at is null)
     from ledger.withdrawals),
  'the request is one requested row, NGN, the verified account, undecided and unpaid');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000002')
          and bool_and(target_type = 'ledger.withdrawal')
          and bool_and(correlation_id = target_id)
          and bool_and(before is null)
          and bool_and(after ->> 'state' = 'requested')
          and bool_and((after ->> 'amountMinor')::bigint = 500000)
          and bool_and(after ->> 'currency' = 'NGN')
          and bool_and(after ->> 'bankAccountLast4' = '4321')
          and bool_and(after ? 'bankAccountId')
     from admin.audit_log
    where action = 'withdrawal.requested'),
  'one audit row names the actor, the amount, the state and the account''s last four');

select public.assert_true(
  (select not (after ? 'accountNumber') and not (after ? 'account_number')
     from admin.audit_log where action = 'withdrawal.requested'),
  'the audit row never carries the account number');

select public.assert_true(
  (select count(*) = 0
     from ledger.entries en
     join ledger.withdrawals w on w.id = en.withdrawal_id),
  'a request writes no ledger entry');

select public.assert_true(
  (select bool_and(state <> 'withdrawn') from ledger.earnings),
  'a request marks no earning withdrawn, because no money has been paid');

-- F31: the reservation is a row, not an entry — posted and pending do not move.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 1395000 and pending_minor = 127500
     from ledger.instructor_balance()),
  'a request leaves posted and pending exactly where they were');

-- The second request takes exactly what is left, so the pair reserves the whole balance.
select public.assert_true(
  (select ledger.request_withdrawal(767500, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'a request for the remaining balance is accepted');

reset role;

select public.assert_true(
  (select count(*) = 2 and sum(amount_minor) = 1267500 from ledger.withdrawals),
  'the two requests reserve 1267500 between them');

-- ------------------------------------------------------------ S4: the ceiling and its shortfall
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select ledger.request_withdrawal(1000000, '00000000-0000-0000-0000-0000000000b1')$$,
  '23514',
  'a request above the available balance is refused once the balance is reserved');

-- Below the minimum still answers with the minimum, not with the balance.
select public.assert_raises(
  $$select ledger.request_withdrawal(499999, '00000000-0000-0000-0000-0000000000b1')$$,
  '22023',
  'the minimum is checked before the balance is');

reset role;

select public.assert_true(
  (select sum(amount_minor) = 1267500 from ledger.withdrawals),
  'the refused requests reserved nothing more');

-- ------------------------------------------------------------ S1: no browser path
-- The function is granted to `authenticated` because the actor is `auth.uid()`, so the guards this
-- suite proves are the pair: `anon` holds no grant, and no browser role reads or writes the table.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select count(*) from ledger.withdrawals$$,
  '42501',
  'authenticated cannot select the withdrawals table');

select public.assert_raises(
  $sql$insert into ledger.withdrawals
         (instructor_profile_id, amount_minor, currency, bank_account_id)
       values ('00000000-0000-0000-0000-0000000000a2', 900000, 'NGN',
               '00000000-0000-0000-0000-0000000000b1')$sql$,
  '42501',
  'authenticated cannot insert a withdrawal of its own choosing');

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')$$,
  '42501',
  'anon cannot execute the request function');

select public.assert_raises(
  $$select count(*) from ledger.withdrawals$$,
  '42501',
  'anon cannot select the withdrawals table');

reset role;

-- ------------------------------------------------------------ the profile guards
-- Account 14 is an approved instructor who has never sold anything (profile a6, no payable account);
-- account 15 is revoked (profile a7); account 1 is a learner.
set role authenticated;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b3')$$,
  '23514',
  'an approved instructor with no payable account has a ceiling of zero');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')$$,
  '42501',
  'a revoked instructor cannot request');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')$$,
  '42501',
  'a learner cannot request');

set request.jwt.claim.sub = '';
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')$$,
  '42501',
  'an unauthenticated caller cannot request');

reset role;

-- ------------------------------------------------------------ S12: nothing else moves
select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor
                   else -en.amount_minor end) = 1395000
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.kind = 'instructor_payable'),
  'the posted balance is still the sum of the append-only entries');

select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');

select public.assert_true(
  (select count(*) = 2 and sum(amount_minor) = 1267500 from ledger.withdrawals),
  'the suite leaves exactly its two requests behind');
