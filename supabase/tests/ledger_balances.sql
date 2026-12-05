-- Ledger balances, statements and immutability (P11-3 slice B, SN-LED-001 §4.1–§4.5, §7 S1–S12).
--
-- Runs after orders.sql, whose fulfilment wrote the core this suite derives from: account 2 is the
-- instructor (profile a2), order `orders-key-one` is the sale (gross 100000, commission 25000, net
-- 75000) whose earning is still pending, and one payable account plus one platform account exist.
-- `public.assert_true` is defined by rls_smoke.sql, `public.assert_raises` by
-- instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ledger_balances.sql

-- ---------------------------------------------------------------- fixtures
-- What the earlier suite left behind: a balance can only be derived from it, and the payable
-- account is the instructor's user account (not the profile), which is what the read resolves.

select public.assert_true(
  (select count(*) = 1 and bool_and(currency = 'NGN')
     from ledger.accounts
    where kind = 'instructor_payable'
      and owner_account_id = '00000000-0000-0000-0000-000000000002'),
  'the fulfilment created one payable account for the instructor in NGN');

select public.assert_true(
  (select count(*) = 2 from ledger.accounts),
  'the two accounts the fulfilment needed are the only ones: platform revenue and payable');

select public.assert_true(
  (select count(*) = 1 and bool_and(gross_minor = 100000 and commission_minor = 25000
                                   and net_minor = 75000 and e.state = 'pending')
     from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'orders-key-one'),
  'one pending earning, 25000 + 75000 = 100000, is what the suite starts from');

-- A finance controller for S12. Account 2 stays the instructor throughout.
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-000000000011', 'finance-seventeen@example.test');

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000011';

insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000011', 'finance');

-- Two more sales for the same instructor, written the way fulfilment writes them but without a
-- provider call: one settled earning and one still pending whose commission rounds
-- (33333 * 25% = 8333.25 -> 8333, so the split still sums to the gross).
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at)
values
  ('ord_ledgerbalanceskeyone00000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 100000, 'NGN', 2500,
   'ledger-balances-key-one', now() + interval '30 minutes'),
  ('ord_ledgerbalanceskeytwo00000002', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000d8', 'fulfilled', 33333, 'NGN', 2500,
   'ledger-balances-key-two', now() + interval '30 minutes');

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state, available_at)
select '00000000-0000-0000-0000-0000000000a2', o.id, v.gross, v.commission, v.net,
       2500, 'NGN', v.state, v.available_at
from orders.orders o
cross join (values
  ('ledger-balances-key-one', 100000::bigint, 25000::bigint, 75000::bigint,
   'available'::ledger.earning_state, now()),
  ('ledger-balances-key-two', 33333, 8333, 25000, 'pending'::ledger.earning_state,
   null::timestamptz)
) as v(key, gross, commission, net, state, available_at)
where o.idempotency_key = v.key;

-- The instructor's share of both sales, written in one statement so the two rows share an instant —
-- the page key has to be `sequence`, not `created_at`.
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description)
select a.id, 'earning', 'credit', e.net_minor, 'NGN', o.id, e.id,
       'instructor share for ' || o.reference
from ledger.earnings e
join orders.orders o on o.id = e.order_id
join ledger.accounts a on a.kind = 'instructor_payable'
where o.idempotency_key in ('ledger-balances-key-one', 'ledger-balances-key-two');

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description)
select a.id, 'commission', 'credit', e.commission_minor, 'NGN', o.id,
       'platform commission for ' || o.reference
from ledger.earnings e
join orders.orders o on o.id = e.order_id
join ledger.accounts a on a.kind = 'platform_revenue'
where o.idempotency_key in ('ledger-balances-key-one', 'ledger-balances-key-two');

-- SN-BR-611: a refund lands as a debit on the payable account and is not clamped.
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description)
select a.id, 'refund', 'debit', 20000, 'NGN', o.id, 'refund against ' || o.reference
from orders.orders o
join ledger.accounts a on a.kind = 'instructor_payable'
where o.idempotency_key = 'ledger-balances-key-one';

-- ------------------------------------------------------------------ S8: the derivation
-- 75000 (the earlier sale) + 75000 + 25000 − 20000 = 155000 posted, of which 100000 is still
-- pending, so 55000 is available. The posted figure is the sum of the append-only rows below.
select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor else -en.amount_minor end)
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.kind = 'instructor_payable') = 155000,
  'the posted balance equals the sum of the payable account''s entries');

-- ------------------------------------------------------------------ S1/S8: the balance read
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select posted_minor = 155000 and pending_minor = 100000 and reserved_minor = 0
          and available_minor = 55000 and currency = 'NGN'
     from ledger.instructor_balance()),
  'the instructor reads posted 155000, pending 100000, reserved 0, available 55000 in NGN');

-- ---------------------------------------------------------------- S9/S10: the statement
select public.assert_true(
  (select count(*) = 3 from ledger.instructor_earnings(100, null)),
  'the statement lists the three earnings the instructor holds');

select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor)
     from ledger.instructor_earnings(100, null)),
  'commission plus net equals the gross on every statement row');

select public.assert_true(
  (select sum(net_minor) = 175000 from ledger.instructor_earnings(100, null)),
  'the statement carries the instructor''s 175000 net, never the platform''s commission');

select public.assert_true(
  (select max(sequence) = (select sequence from ledger.instructor_earnings(1, null))
     from ledger.instructor_earnings(100, null)),
  'the statement is ordered by sequence, newest sale first');

select public.assert_true(
  (select bool_and(available_at is not null)
     from ledger.instructor_earnings(100, null) where state = 'available'),
  'a settled earning carries the settlement date the statement shows');

select public.assert_true(
  (select bool_and(available_at is null)
     from ledger.instructor_earnings(100, null) where state = 'pending'),
  'a pending earning has no settlement date yet');

select public.assert_true(
  (select bool_and(commission_rate_bps = 2500)
     from ledger.instructor_earnings(100, null)),
  'the rate the statement reports is the one stored on the sale');

-- The two credits written in one statement share an instant, and a page of two still holds both:
-- the cursor is the entry's sequence, not the instant.
select public.assert_true(
  (select count(*) = 2 and count(distinct sequence) = 2
     from ledger.instructor_earnings(2, null)),
  'the first page holds two rows once each');

select public.assert_true(
  (select count(distinct earned_at) = 1 from ledger.instructor_earnings(2, null)),
  'the two rows written in one instant page together, because the key is the sequence');

select public.assert_true(
  (select count(distinct sequence) = 3
     from (
       select sequence from ledger.instructor_earnings(2, null)
       union all
       select sequence from ledger.instructor_earnings(
         2, (select sequence from ledger.instructor_earnings(2, null)
              order by sequence limit 1))
     ) as p),
  'the next page repeats no row and drops none');

-- A limit the route refuses (SN-API-052's 1–100) is refused here, not silently clamped.
select public.assert_raises(
  $$select count(*) from ledger.instructor_earnings(0, null)$$,
  '22023',
  'a limit below one is refused');

select public.assert_raises(
  $$select count(*) from ledger.instructor_earnings(101, null)$$,
  '22023',
  'a limit above one hundred is refused');

-- S2: no session, no figure — the guard runs before any row is read.
set request.jwt.claim.sub = '';
select public.assert_raises(
  $$select count(*) from ledger.instructor_balance()$$,
  '42501',
  'an unauthenticated caller reads no balance');

select public.assert_raises(
  $$select count(*) from ledger.instructor_earnings(20, null)$$,
  '42501',
  'an unauthenticated caller reads no statement');

-- S3: the tables themselves stay closed to every browser role, in both directions.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select public.assert_raises(
  $$select count(*) from ledger.entries$$,
  '42501',
  'authenticated cannot select the ledger entries');

select public.assert_raises(
  $$select count(*) from ledger.earnings$$,
  '42501',
  'authenticated cannot select the earnings');

select public.assert_raises(
  $$update ledger.entries set amount_minor = 1$$,
  '42501',
  'authenticated cannot rewrite an entry');

-- S2/S3: an anonymous caller holds no grant on the reads either.
set role anon;
set request.jwt.claim.sub = '';
select public.assert_raises(
  $$select count(*) from ledger.instructor_balance()$$,
  '42501',
  'anon cannot execute the balance read');

select public.assert_raises(
  $$select count(*) from ledger.entries$$,
  '42501',
  'anon cannot select the ledger entries');

-- ------------------------------------------------------------ S11: an instructor with no account
-- Account 14 is an approved instructor (instructor_dashboard.sql) who has not sold anything. Reading
-- answers no row and creates nothing, rather than inventing a currency for a balance that is not there.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';

select public.assert_true(
  (select count(*) = 0 from ledger.instructor_balance()),
  'an instructor with no payable account reads no balance row');

select public.assert_true(
  (select count(*) = 0 from ledger.instructor_earnings(20, null)),
  'an instructor with no payable account reads an empty statement');

reset role;

select public.assert_true(
  (select count(*) = 2 from ledger.accounts),
  'reading a balance created no account');

-- ---------------------------------------------------- S5: settlement columns stay writable
-- D6: the split is frozen, but P11-4's promotion needs `state` and `available_at`. The odd pending
-- earning is reversed here, so pending falls to the earlier sale's 75000 and available rises to 80000.
update ledger.earnings set state = 'reversed'
where id = (select e.id
              from ledger.earnings e
              join orders.orders o on o.id = e.order_id
             where o.idempotency_key = 'ledger-balances-key-two');

select public.assert_true(
  (select e.state = 'reversed' from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'ledger-balances-key-two'),
  'an earning''s state is still promoted, so the settlement job is not blocked');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select pending_minor = 75000 and available_minor = 80000
     from ledger.instructor_balance()),
  'a reversed earning is no longer pending, so available rises to 80000');

-- --------------------------------------------------- S4/S6: the guards this slice adds
reset role;

select public.assert_raises(
  $sql$update ledger.earnings
          set net_minor = 1
        where id = (select e.id from ledger.earnings e
                      join orders.orders o on o.id = e.order_id
                     where o.idempotency_key = 'ledger-balances-key-one')$sql$,
  '42501',
  'an earning''s net cannot be rewritten');

select public.assert_raises(
  $sql$update ledger.earnings
          set gross_minor = 200000, commission_minor = 125000, net_minor = 75000
        where id = (select e.id from ledger.earnings e
                      join orders.orders o on o.id = e.order_id
                     where o.idempotency_key = 'ledger-balances-key-one')$sql$,
  '42501',
  'a consistent rewrite of the split is refused too');

select public.assert_raises(
  $sql$update ledger.earnings
          set commission_rate_bps = 1000
        where id = (select e.id from ledger.earnings e
                      join orders.orders o on o.id = e.order_id
                     where o.idempotency_key = 'ledger-balances-key-one')$sql$,
  '42501',
  'the commission rate of a recorded sale cannot be rewritten');

select public.assert_raises(
  $sql$update ledger.earnings
          set currency = 'USD'
        where id = (select e.id from ledger.earnings e
                      join orders.orders o on o.id = e.order_id
                     where o.idempotency_key = 'ledger-balances-key-one')$sql$,
  '42501',
  'an earning''s currency cannot move away from its order''s');

select public.assert_raises(
  $sql$update ledger.accounts
          set currency = 'USD'
        where kind = 'instructor_payable'$sql$,
  '42501',
  'an account cannot change its currency');

select public.assert_raises(
  $sql$update ledger.accounts
          set kind = 'adjustments'
        where kind = 'instructor_payable'$sql$,
  '42501',
  'an account cannot change its kind');

select public.assert_raises(
  $sql$update ledger.accounts
          set owner_account_id = '00000000-0000-0000-0000-000000000003'
        where kind = 'instructor_payable'$sql$,
  '42501',
  'an account cannot be re-homed to another owner');

-- S6's other half: the columns the guard does not name are untouched, so the row is still updatable.
update ledger.accounts set created_at = created_at where kind = 'platform_revenue';

select public.assert_true(
  (select count(*) = 1 from ledger.accounts where kind = 'platform_revenue'),
  'the guard freezes the identity columns only, not the whole row');

-- ------------------------------------------------------------ S7: the currency agreements
select public.assert_raises(
  $sql$insert into ledger.entries
          (account_id, entry_type, direction, amount_minor, currency, description)
        select a.id, 'adjustment', 'credit', 100, 'USD', 'wrong currency'
          from ledger.accounts a where a.kind = 'instructor_payable'$sql$,
  '23514',
  'an entry whose currency differs from its account''s is refused');

select public.assert_raises(
  $sql$insert into ledger.earnings
          (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
           commission_rate_bps, currency)
        select '00000000-0000-0000-0000-0000000000a2', o.id, 100000, 25000, 75000, 2500, 'USD'
          from orders.orders o where o.idempotency_key = 'ledger-balances-key-one'$sql$,
  '23514',
  'an earning whose currency differs from its order''s is refused');

-- ------------------------------------------------------------ S12: the finance total
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select count(*) = 2 from ledger.finance_balances(null)),
  'a finance controller reads every account');

select public.assert_true(
  (select sum(posted_minor) = 258333 from ledger.finance_balances('NGN')
    where account_kind = 'platform_revenue'),
  'the platform total is every commission the two sales paid: 25000 + 200000 + 25000 + 8333');

select public.assert_true(
  (select sum(posted_minor) = 155000 from ledger.finance_balances('NGN')
    where account_kind = 'instructor_payable'),
  'the instructor total agrees with the balance the instructor reads');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select count(*) from ledger.finance_balances('NGN')$$,
  '42501',
  'an instructor cannot read every account');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $$select count(*) from ledger.finance_balances('NGN')$$,
  '42501',
  'a learner cannot read every account');

reset role;
