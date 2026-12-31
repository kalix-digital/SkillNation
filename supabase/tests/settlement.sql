-- Settlement promotion (P11-4 slice B, SN-SET-001 §4.1–§4.4, §7 S1–S12).
--
-- Runs after ledger_balances.sql, whose state this suite derives from: account 2 is the instructor
-- (profile a2, course `…0d8` is a sale), the payable account reads posted 155000 and pending 75000,
-- and three earnings exist (one pending, one available, one reversed). `public.assert_true` is
-- defined by rls_smoke.sql and `public.assert_raises` by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/settlement.sql

-- ---------------------------------------------------------------- fixtures
-- Keep pending fixtures from earlier suites inside their settlement window so the promotion
-- counts below cover only this suite's own rows, whatever the calendar date.
update orders.orders o
   set paid_at = now()
 where o.idempotency_key not like 'settlement-key-%'
   and o.paid_at is not null
   and o.paid_at + interval '7 days' <= now()
   and exists (
     select 1 from ledger.earnings e
      where e.order_id = o.id and e.state = 'pending'
   );

-- Six sales for the same instructor, written the way fulfilment writes them but without a provider
-- call. A is ten days old and promotes; F is exactly at the seven-day boundary and promotes; B is
-- one day old and must stay pending (S7); C is already available and must not move or be audited
-- (S4); D is reversed and must never promote (S5); E's order is only `paid`, so no window has
-- started for it (S6).
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, paid_at)
values
  ('ord_settlementsoldfixture00000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 100000, 'NGN', 2500,
   'settlement-key-a', now() - interval '9 days', now() - interval '10 days'),
  ('ord_settlementboundary00000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 80000, 'NGN', 2500,
   'settlement-key-f', now() - interval '6 days', now() - interval '7 days'),
  ('ord_settlementinside000000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 50000, 'NGN', 2500,
   'settlement-key-b', now() + interval '29 minutes', now() - interval '1 day'),
  ('ord_settlementsettled00000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 40000, 'NGN', 2500,
   'settlement-key-c', now() + interval '29 minutes', now() - interval '20 days'),
  ('ord_settlementreversed0000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 30000, 'NGN', 2500,
   'settlement-key-d', now() + interval '29 minutes', now() - interval '20 days'),
  ('ord_settlementunpaid00000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'paid', 20000, 'NGN', 2500,
   'settlement-key-e', now() + interval '29 minutes', now() - interval '20 days');

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state, available_at)
select '00000000-0000-0000-0000-0000000000a2', o.id, v.gross, v.commission, v.net,
       2500, 'NGN', v.state::ledger.earning_state, v.available_at
from orders.orders o
cross join (values
  ('settlement-key-a', 100000::bigint, 25000::bigint, 75000::bigint,
   'pending', null::timestamptz),
  ('settlement-key-f', 80000, 20000, 60000, 'pending', null),
  ('settlement-key-b', 50000, 12500, 37500, 'pending', null),
  ('settlement-key-c', 40000, 10000, 30000, 'available', '2020-01-01T00:00:00Z'),
  ('settlement-key-d', 30000, 7500, 22500, 'reversed', null),
  ('settlement-key-e', 20000, 5000, 15000, 'pending', null)
) as v(key, gross, commission, net, state, available_at)
where o.idempotency_key = v.key;

-- The instructor's share and the platform's commission, as the fulfilment transaction writes both.
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description)
select a.id, 'earning', 'credit', e.net_minor, 'NGN', e.order_id, e.id,
       'instructor share for ' || o.reference
from ledger.earnings e
join orders.orders o on o.id = e.order_id
join ledger.accounts a on a.kind = 'instructor_payable'
 where o.idempotency_key like 'settlement-key-%'
   and a.owner_account_id = '00000000-0000-0000-0000-000000000002';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description)
select a.id, 'commission', 'credit', e.commission_minor, 'NGN', e.order_id, e.id,
       'platform commission for ' || o.reference
from ledger.earnings e
join orders.orders o on o.id = e.order_id
join ledger.accounts a on a.kind = 'platform_revenue'
 where o.idempotency_key like 'settlement-key-%';

-- S9's starting point, read the way the instructor page reads it: 155000 + the six fixtures' 240000
-- net, of which 75000 + 75000 + 60000 + 37500 + 15000 = 262500 is still pending. The commissions are
-- the platform account's, so they are not in this figure.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 395000 and pending_minor = 262500 and reserved_minor = 0
          and available_minor = 132500 and currency = 'NGN'
     from ledger.instructor_balance()),
  'before promotion: posted 395000, pending 262500, available 132500 in NGN');

reset role;

-- ------------------------------------------------------------ S11: an interrupted batch
-- A crash mid-batch must leave later rows pending, and the next run must promote them.
begin;

select ledger.promote_earnings(500);

rollback;

select public.assert_true(
  (select count(*) = 2
     from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key in ('settlement-key-a', 'settlement-key-f')
      and e.state = 'pending'),
  'a rolled-back batch promotes nothing');

select public.assert_true(
  (select count(*) = 0 from admin.audit_log where action = 'earning.settled'),
  'a rolled-back batch writes no audit row');

-- ------------------------------------------------------------ D6/D11: the promotion
select public.assert_true(
  ledger.promote_earnings(500) = 2,
  'the run promotes the ten-day-old earning and the one exactly at the seven-day boundary');

select public.assert_true(
  ledger.promote_earnings(500) = 0,
  'a replay promotes nothing, because both rows are no longer pending (S10)');

-- ------------------------------------------------------------ S4/S5/S6/S7/S8: the states
select public.assert_true(
  (select e.state = 'available'
          and e.available_at = o.paid_at + interval '7 days'
     from ledger.earnings e join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'settlement-key-a'),
  'a promoted earning is available exactly settlement_days after its order was paid (S8)');

select public.assert_true(
  (select e.state = 'available' and e.available_at is not null
     from ledger.earnings e join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'settlement-key-f'),
  'an earning exactly at the boundary promotes');

select public.assert_true(
  (select e.state = 'pending' and e.available_at is null
     from ledger.earnings e join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'settlement-key-b'),
  'an earning inside its window stays pending and has no settlement date (S7)');

select public.assert_true(
  (select e.state = 'available' and e.available_at = '2020-01-01T00:00:00Z'
     from ledger.earnings e join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'settlement-key-c'),
  'an earning that was already available is not promoted again (S4)');

select public.assert_true(
  (select e.state = 'reversed' and e.available_at is null
     from ledger.earnings e join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'settlement-key-d'),
  'a reversed earning is never promoted (S5)');

select public.assert_true(
  (select e.state = 'pending'
     from ledger.earnings e join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'settlement-key-e'),
  'an earning whose order is not fulfilled is never promoted (S6)');

-- ------------------------------------------------------------ D7: the audit row and the notice
select public.assert_true(
  (select count(*) = 2
          and count(distinct correlation_id) = 1
          and bool_and(actor_account_id is null)
          and bool_and(target_type = 'orders.order')
     from admin.audit_log
    where action = 'earning.settled'),
  'one audit row per promotion, one correlation id per run, no actor');

select public.assert_true(
  (select bool_and(after ->> 'state' = 'available')
          and bool_and(before ->> 'state' = 'pending')
          and count(*) = 2
     from admin.audit_log
    where action = 'earning.settled'),
  'the audit row carries the pending → available transition');

select public.assert_true(
  (select count(*) = 2
          and bool_and(account_id = '00000000-0000-0000-0000-000000000002')
          and bool_and(kind = 'settlement_notice')
          and bool_and(link_path = '/instructor/earnings')
     from notify.notifications
    where kind = 'settlement_notice'),
  'one in-app notice per promotion, for the instructor who earned the money');

-- ------------------------------------------------------------ S1/S3: the job is not a browser route
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select ledger.promote_earnings(10)$$,
  '42501',
  'authenticated cannot run the promotion');

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select ledger.promote_earnings(10)$$,
  '42501',
  'anon cannot run the promotion');

reset role;

-- ------------------------------------------------------------ D11: the bound
select public.assert_raises(
  $$select ledger.promote_earnings(0)$$,
  '22023',
  'a limit below one is refused');

select public.assert_raises(
  $$select ledger.promote_earnings(501)$$,
  '22023',
  'a limit above five hundred is refused');

select public.assert_raises(
  $$select ledger.promote_earnings(null)$$,
  '22023',
  'a null limit is refused rather than defaulted to unbounded work');

-- ------------------------------------------------------------ S12: nothing outside the two columns
select public.assert_raises(
  $sql$update ledger.earnings
          set net_minor = 1
        where order_id = (select id from orders.orders
                           where idempotency_key = 'settlement-key-a')$sql$,
  '42501',
  'a promoted earning''s net still cannot be rewritten');

select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor)
     from ledger.earnings),
  'gross = commission + net still holds on every earning');

-- ------------------------------------------------------------ S9: the arithmetic is exact
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 395000 and pending_minor = 127500 and reserved_minor = 0
          and available_minor = 267500 and currency = 'NGN'
     from ledger.instructor_balance()),
  'after promotion: posted is unchanged at 395000, pending falls by 135000, available rises by it');

reset role;

select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor
                   else -en.amount_minor end) = 395000
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.kind = 'instructor_payable'),
  'the posted balance is still the sum of the append-only entries');
