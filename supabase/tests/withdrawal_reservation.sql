-- The reserved term and the finance queue (P11-5 slice D, SN-WDR-001 §4.1, §4.4, §7 S11–S12).
--
-- Runs after withdrawal_decisions.sql, whose rows this suite reads: account 2 (profile a2) holds a
-- paid 500000 request, a rejected 767500, a failed 500000 and an open 767500, with posted 895000 and
-- pending 127500. `public.withdrawal_id` was defined by that suite.
-- `public.assert_true` is defined by rls_smoke.sql and `public.assert_raises` by
-- instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/withdrawal_reservation.sql

-- ------------------------------------------------------------ S12: the reserved term (F23)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 895000 and pending_minor = 127500
          and reserved_minor = 767500 and available_minor = 0
     from ledger.instructor_balance()),
  'the open 767500 request is reserved, so available is zero');

-- A request cannot spend what a reservation holds.
select public.assert_raises(
  $$select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')$$,
  '23514',
  'a request that the reservation has already claimed is refused');

reset role;

-- An approved reservation still claims the money: only a decision that ends the row releases it.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.decide_withdrawal(public.withdrawal_id(767500, 'requested'), true) = 'approved'),
  'finance approves the open 767500 request');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select reserved_minor = 767500 and available_minor = 0
     from ledger.instructor_balance()),
  'an approved reservation still holds the money');

-- ------------------------------------------------------------ S8: the payout ends it
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.record_payout(
      public.withdrawal_id(767500, 'approved'), 'TRF-300', 'bank_transfer') is not null),
  'finance records the payout of the approved request');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 127500 and pending_minor = 127500
          and reserved_minor = 0 and available_minor = 0
     from ledger.instructor_balance()),
  'after the payout: posted 127500, pending 127500, reserved 0, available 0');

reset role;

-- S8: the available figure is the same before and after a payout — the request took it, the debit
-- recorded it, and nothing was counted twice.
select public.assert_true(
  (select count(*) = 5 and bool_and(e.state = 'withdrawn')
     from ledger.earnings e
    where e.id in (
      select e2.id from ledger.earnings e2
      join orders.orders o on o.id = e2.order_id
      where o.idempotency_key in ('settlement-key-c', 'settlement-key-a', 'withdrawal-key-fund',
                                  'ledger-balances-key-one', 'settlement-key-f')
    )),
  'the payout covered the rest of the available earnings, oldest first');

select public.assert_true(
  (select bool_and(state <> 'withdrawn') from ledger.earnings where state in ('pending', 'reversed')),
  'no pending or reversed earning was marked withdrawn');

-- ------------------------------------------------------------ S9: a failure releases it
-- One more settled sale, so there is something to reserve: 627500 posted, 127500 pending,
-- 500000 available.
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, paid_at)
values
  ('ord_withdrawalreservefund000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 625000, 'NGN', 2500,
   'withdrawal-reserve-fund', now() + interval '30 minutes', now() - interval '9 days');

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state, available_at)
select '00000000-0000-0000-0000-0000000000a2', o.id, 625000, 125000, 500000,
       2500, 'NGN', 'available', now() - interval '2 days'
from orders.orders o
where o.idempotency_key = 'withdrawal-reserve-fund';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description)
select a.id, 'earning', 'credit', 500000, 'NGN', e.order_id, e.id,
       'instructor share for ' || o.reference
from ledger.earnings e
join orders.orders o on o.id = e.order_id
join ledger.accounts a on a.id = (
  select id from ledger.accounts
  where kind = 'instructor_payable'
    and owner_account_id = '00000000-0000-0000-0000-000000000002'
)
where o.idempotency_key = 'withdrawal-reserve-fund';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 627500 and available_minor = 500000 and reserved_minor = 0
     from ledger.instructor_balance()),
  'the new sale lifts available to 500000');

select public.assert_true(
  (select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'a request for the new balance is accepted');

select public.assert_true(
  (select reserved_minor = 500000 and available_minor = 0
     from ledger.instructor_balance()),
  'the request reserves the whole available balance');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.decide_withdrawal(public.withdrawal_id(500000, 'requested'), true) = 'approved'),
  'finance approves it');

select public.assert_true(
  (select ledger.fail_payout(public.withdrawal_id(500000, 'approved'),
                             'Provider rejected the beneficiary') = 'failed'),
  'finance records the failed payout');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 627500 and pending_minor = 127500
          and reserved_minor = 0 and available_minor = 500000
     from ledger.instructor_balance()),
  'the failure releases the reservation, so available is 500000 again');

select public.assert_true(
  (select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'the released money can be requested again');

reset role;

delete from ledger.withdrawals
where state = 'requested'
  and id = public.withdrawal_id(500000, 'requested');

-- ------------------------------------------------------------ S11/F32: the finance queue
select public.assert_true(
  (select position('account_number_enc' in
            pg_get_function_result('ledger.finance_withdrawals(ledger.withdrawal_state, int)'
                                     ::regprocedure)) = 0),
  'the queue''s return type never carries the encrypted account number');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select count(*) = 5 from ledger.finance_withdrawals(null, 200)),
  'finance reads every withdrawal in the queue');

select public.assert_true(
  (select count(*) = 2 and bool_and(state = 'paid')
     from ledger.finance_withdrawals('paid'::ledger.withdrawal_state, 200)),
  'the state filter narrows the queue to the two paid rows');

select public.assert_true(
  (select bool_and(instructor_slug = 'instructor-two')
          and bool_and(instructor_display_name is not null)
          and bool_and(bank_name = 'GTBank')
          and bool_and(account_name = 'Isiaq Bolakale')
          and bool_and(account_last4 = '4321')
          and bool_and(bank_verified)
     from ledger.finance_withdrawals(null, 50)),
  'each row names the instructor and the account''s state, never its number');

select public.assert_true(
  (select bool_and(available_minor = 500000)
     from ledger.finance_withdrawals(null, 50)),
  'the queue''s balance agrees with what the instructor reads');

select public.assert_true(
  (select count(*) = 1 and bool_and(amount_minor = 500000)
     from ledger.finance_withdrawals(null, 1)),
  'the limit bounds the page');

select public.assert_raises(
  $$select count(*) from ledger.finance_withdrawals(null, 0)$$,
  '22023',
  'a limit below one is refused');

select public.assert_raises(
  $$select count(*) from ledger.finance_withdrawals(null, 201)$$,
  '22023',
  'a limit above two hundred is refused');

-- S11: only the finance roles hold the queue.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select count(*) from ledger.finance_withdrawals(null, 50)$$,
  '42501',
  'an instructor cannot read the finance queue');

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select count(*) from ledger.finance_withdrawals(null, 50)$$,
  '42501',
  'anon cannot read the finance queue');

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
