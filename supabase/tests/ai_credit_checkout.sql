-- P15-5: AI credit packages through checkout (SN-FS-AIC-001 F01–F13, SN-API-163,
-- SN-DBD-001 §13.3).
--
-- Covers: the three packages on sale; server-priced credit order creation with snapshots and
-- idempotency; inactive/unknown package refusals; one-transaction fulfilment into a 12-month
-- purchase lot plus order-linked credit entry and platform commission ledger entry; replay,
-- failed and mismatched payments granting nothing; refund reversal of remaining credits and the
-- commission; the staff ledger, entries and usage reads for Admin/Finance; and no cash-out or
-- transfer path. Own accounts 148–149; reuses Admin 134 and Finance 135 from ai_platform.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ai_credit_checkout.sql

-- ---------------------------------------------------------------- fixtures
-- Legacy balance arithmetic assumes no daily free grant (P15-7); AI14 in ai_platform.sql covers it.
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000148', 'ai-p155-a@example.test', '{"display_name":"AI P155 Learner A"}'),
  ('00000000-0000-0000-0000-000000000149', 'ai-p155-b@example.test', '{"display_name":"AI P155 Learner B"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000148',
  '00000000-0000-0000-0000-000000000149'
);

select public.assert_true(
  (select count(*) = 3 from ai.credit_packages where is_active = true),
  'P15-5 the three default credit packages are on sale');

select public.assert_true(
  (select count(*) = 0 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ai' and (p.proname ~ 'transfer|withdraw|cash|payout')),
  'P15-5 no transfer, withdrawal or cash-out function exists');

-- One product per order: the database refuses a row with neither or both.
reset role;
select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, amount_minor, currency, commission_bps, idempotency_key, expires_at)
    values ('ord_creditneither000000000000000001',
            '00000000-0000-0000-0000-000000000148', 100000, 'NGN', 0,
            'credit-shape-neither', now() + interval '30 minutes')$$,
  '23514',
  'an order with neither a course nor a credit package is refused');
select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, course_id, credit_package_id, credit_credits, credit_package_name,
       amount_minor, currency, commission_bps, idempotency_key, expires_at)
    select 'ord_creditboth000000000000000000001',
           '00000000-0000-0000-0000-000000000148', '00000000-0000-0000-0000-0000000000d2',
           '00000000-0000-4000-8000-000000000001', 1000, 'Starter',
           100000, 'NGN', 0, 'credit-shape-both', now() + interval '30 minutes'$$,
  '23514',
  'an order with both a course and a credit package is refused');

-- ---------------------------------------------------------------- anon is closed out
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform orders.create_credit_order('00000000-0000-4000-8000-000000000001', 'credit-anon-key');
    raise exception 'ASSERT FAILED: anon created a credit order';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.staff_credit_accounts(10);
    raise exception 'ASSERT FAILED: anon read staff credit accounts';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- create a credit order
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';

select orders.create_credit_order(
  '00000000-0000-4000-8000-000000000001', 'credit-order-key-one', 'p155-create'
);

select public.assert_true(
  (select amount_minor = 100000 and currency = 'NGN' and commission_bps = 0
          and course_id is null and credit_package_id = '00000000-0000-4000-8000-000000000001'
          and credit_credits = 1000 and credit_package_name = 'Starter'
          and state = 'created'
     from orders.orders where idempotency_key = 'credit-order-key-one'),
  'P15-5 the order snapshots the package price, currency, credits and name');

select public.assert_true(
  (select pg_get_function_identity_arguments(p.oid) = 'p_package uuid, p_idempotency_key text, p_correlation text'
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'orders' and p.proname = 'create_credit_order'),
  'P15-5 create_credit_order takes a package and a key, never an amount or credits');

select public.assert_true(
  (select (orders.create_credit_order(
             '00000000-0000-4000-8000-000000000001', 'credit-order-key-one')).id
        = (select id from orders.orders where idempotency_key = 'credit-order-key-one')),
  'P15-5 the same idempotency key returns the existing credit order');

select public.assert_true(
  (select count(*) = 1 from orders.orders where idempotency_key = 'credit-order-key-one'),
  'P15-5 the repeat created no second credit order row');

-- Inactive package: refused, never created.
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.save_credit_package('00000000-0000-4000-8000-000000000002', 'Standard', 5000, 500000, false, 2);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';
select public.assert_raises(
  $$select orders.create_credit_order('00000000-0000-4000-8000-000000000002', 'credit-order-inactive')$$,
  '22023',
  'P15-5 an inactive package is refused');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.save_credit_package('00000000-0000-4000-8000-000000000002', 'Standard', 5000, 500000, true, 2);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';
select public.assert_raises(
  $$select orders.create_credit_order('00000000-0000-4000-8000-0000000000ff', 'credit-order-unknown')$$,
  'P0002',
  'P15-5 an unknown package is refused');

reset role;

-- ---------------------------------------------------------------- fulfilment and replay
insert into payments.provider_events
  (id, provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select '00000000-0000-0000-0000-00000000e101', 'paystack', 'charge.success',
       o.reference, '{}'::jsonb, repeat('1', 64), true
from orders.orders o where o.idempotency_key = 'credit-order-key-one';

select public.assert_true(
  (select payments.fulfil_order('00000000-0000-0000-0000-00000000e101', 'success',
                               100000, 'NGN', 'card', now()) = 'fulfilled'),
  'P15-5 a successful payment fulfils the credit order');

select public.assert_true(
  (select state = 'fulfilled' and provider_status = 'success' and paid_at is not null
     from orders.orders where idempotency_key = 'credit-order-key-one'),
  'P15-5 the order moves to fulfilled');

select public.assert_true(
  (select count(*) = 1
          and bool_and(l.status = 'active' and l.source = 'purchase'
                       and l.granted_credits = 1000 and l.remaining_credits = 1000
                       and l.source_reference = o.reference
                       and l.expires_at = l.granted_at + interval '12 months')
     from ai.credit_lots l
     join orders.orders o on o.reference = l.source_reference
    where o.idempotency_key = 'credit-order-key-one'),
  'P15-5 fulfilment writes one active 12-month purchase lot with the snapshot credits');

select public.assert_true(
  (select count(*) = 1
          and bool_and(e.kind = 'purchase' and e.amount_credits = 1000
                       and e.lot_id = l.id and e.order_id = o.id)
     from ai.credit_entries e
     join ai.credit_lots l on l.id = e.lot_id
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'credit-order-key-one'),
  'P15-5 the purchase entry is linked to the order and lot');

select public.assert_true(
  (select count(*) = 1
          and bool_and(en.entry_type = 'commission' and en.direction = 'credit'
                       and en.amount_minor = 100000 and en.currency = 'NGN')
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.idempotency_key = 'credit-order-key-one'),
  'P15-5 the platform commission ledger credit equals the paid amount');

select public.assert_true(
  (select count(*) = 1
     from admin.audit_log
    where action = 'order.fulfilled'
      and target_id = (select reference from orders.orders where idempotency_key = 'credit-order-key-one')
      and after ->> 'creditCredits' = '1000'
      and after ->> 'creditLotId' is not null),
  'P15-5 fulfilment audits the credit lot');

-- Replay: settled again, nothing granted twice.
select public.assert_true(
  (select payments.fulfil_order('00000000-0000-0000-0000-00000000e101', 'success',
                               100000, 'NGN', 'card', now()) = 'settled'),
  'P15-5 a replay of the paid event returns settled');

select public.assert_true(
  (select (select count(*) from ai.credit_lots l
             join orders.orders o on o.reference = l.source_reference
            where o.idempotency_key = 'credit-order-key-one') = 1
      and (select count(*) from ai.credit_entries e
             join orders.orders o on o.id = e.order_id
            where o.idempotency_key = 'credit-order-key-one') = 1
      and (select count(*) from ledger.entries en
             join orders.orders o on o.id = en.order_id
            where o.idempotency_key = 'credit-order-key-one') = 1),
  'P15-5 the replay wrote no second lot, credit entry or ledger entry');

-- ---------------------------------------------------------------- failed and mismatched payments
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';
select orders.create_credit_order(
  '00000000-0000-4000-8000-000000000001', 'credit-order-key-two', 'p155-create-two');
reset role;

insert into payments.provider_events
  (id, provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select '00000000-0000-0000-0000-00000000e102', 'paystack', 'charge.failed',
       o.reference, '{}'::jsonb, repeat('2', 64), true
from orders.orders o where o.idempotency_key = 'credit-order-key-two';

select public.assert_true(
  (select payments.fulfil_order('00000000-0000-0000-0000-00000000e102', 'failed',
                               100000, 'NGN', 'card', now()) = 'not_success'),
  'P15-5 a failed payment writes no credit order fulfilment');

select public.assert_true(
  (select state = 'created'
      and not exists (select 1 from ai.credit_lots l where l.source_reference = o.reference)
      and not exists (select 1 from ledger.entries en where en.order_id = o.id)
     from orders.orders o where o.idempotency_key = 'credit-order-key-two'),
  'P15-5 a failed payment grants no lot and writes no ledger entry');

insert into payments.provider_events
  (id, provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select '00000000-0000-0000-0000-00000000e103', 'paystack', 'charge.success',
       o.reference, '{}'::jsonb, repeat('3', 64), true
from orders.orders o where o.idempotency_key = 'credit-order-key-two';

select public.assert_true(
  (select payments.fulfil_order('00000000-0000-0000-0000-00000000e103', 'success',
                               99999, 'NGN', 'card', now()) = 'amount_mismatch'),
  'P15-5 an amount that differs from the order is refused');

select public.assert_true(
  (select state = 'created'
      and not exists (select 1 from ai.credit_lots l where l.source_reference = o.reference)
     from orders.orders o where o.idempotency_key = 'credit-order-key-two'),
  'P15-5 a mismatched payment grants no credits');

insert into payments.provider_events
  (id, provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select '00000000-0000-0000-0000-00000000e104', 'paystack', 'charge.success',
       o.reference, '{}'::jsonb, repeat('4', 64), true
from orders.orders o where o.idempotency_key = 'credit-order-key-two';

select public.assert_true(
  (select payments.fulfil_order('00000000-0000-0000-0000-00000000e104', 'success',
                               100000, 'NGN', 'card', now()) = 'fulfilled'),
  'P15-5 the correct payment later fulfils the credit order');

-- ---------------------------------------------------------------- balances and refund reversal
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';
select public.assert_true(
  (select ai.my_credit_balance() = 2000),
  'P15-5 the learner balance equals the two purchased lots');

-- Consumption reconciles against the purchased lots: a completed run with 800 ms latency captures
-- 1 time credit from the earliest-expiring purchase lot and releases the unused hold, so purchase
-- minus usage equals the remaining balance.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('feature_ai', 'true'::jsonb);
select ai.record_age_details('00000000-0000-0000-0000-000000000148', '1990-01-01', false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';
select ai.create_conversation('general', 'P15-5 credit use') as p155_conv \gset
select ai.begin_run(:'p155_conv'::uuid, 5, null) as p155_run \gset
select ai.complete_run(:'p155_run'::uuid, 2000, 500, 0, 800, 1000, 'req_p155') as p155_charged \gset
select public.assert_true(
  :'p155_charged' = '1'
  and (select ai.my_credit_balance() = 1999)
  and (select remaining_credits = 999 from ai.credit_lots l
       join orders.orders o on o.reference = l.source_reference
       where o.idempotency_key = 'credit-order-key-one')
  and (select count(*) = 1 from ai.credit_entries
       where run_id = :'p155_run'::uuid and kind = 'capture' and amount_credits = 1)
  and (select count(*) = 1 from ai.credit_entries
       where run_id = :'p155_run'::uuid and kind = 'release' and amount_credits = 4),
  'P15-5 consumption captures 1 purchased credit and releases the unused hold');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('feature_ai', 'false'::jsonb);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';

-- The learner cannot read another account''s ledger or the staff view.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000149';
do $$
begin
  begin
    perform 1 from ai.staff_credit_accounts(10);
    raise exception 'ASSERT FAILED: a learner read staff credit accounts';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.staff_credit_entries(10);
    raise exception 'ASSERT FAILED: a learner read staff credit entries';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.staff_usage_summary(10);
    raise exception 'ASSERT FAILED: a learner read the usage summary';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Finance requests the refund on the second credit order and Admin approves it.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000135';
select payments.request_refund(
  (select reference from orders.orders where idempotency_key = 'credit-order-key-two'),
  'Legal refund requested by support'
) as credit_refund_id \gset

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select public.assert_true(
  (select payments.decide_refund(:'credit_refund_id'::uuid, true, null) = 'approved'),
  'P15-5 an admin approves the credit-order refund');

reset role;

-- Partly use the second lot, then process the refund: remaining credits are reversed, not all.
update ai.credit_lots
set remaining_credits = 400
where source_reference = (
  select reference from orders.orders where idempotency_key = 'credit-order-key-two'
);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000135';
select public.assert_true(
  (select payments.process_refund(:'credit_refund_id'::uuid, 'PSK-AI-REFUND-1') = 'processed'),
  'P15-5 finance processes the credit-order refund');

reset role;

select public.assert_true(
  (select state = 'refunded'
     from orders.orders where idempotency_key = 'credit-order-key-two'),
  'P15-5 the refunded credit order is marked refunded');

select public.assert_true(
  (select count(*) = 1
          and bool_and(l.status = 'reversed' and l.remaining_credits = 0)
     from ai.credit_lots l
     join orders.orders o on o.reference = l.source_reference
    where o.idempotency_key = 'credit-order-key-two'),
  'P15-5 the refund reverses the purchase lot');

select public.assert_true(
  (select count(*) = 1
     from ai.credit_entries e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'credit-order-key-two'
      and e.kind = 'refund_reversal' and e.amount_credits = 400 and e.order_id = o.id),
  'P15-5 the refund records only the remaining 400 credits as a refund reversal');

select public.assert_true(
  (select count(*) = 2
          and sum(case when en.entry_type = 'commission' then en.amount_minor
                       when en.entry_type = 'reversal' then -en.amount_minor else 0 end) = 0
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.idempotency_key = 'credit-order-key-two'),
  'P15-5 the platform commission and its reversal net to zero');

select public.assert_true(
  (select payments.process_refund(:'credit_refund_id'::uuid, 'PSK-AI-REFUND-1') = 'processed'),
  'P15-5 a replay of the refund returns processed');

select public.assert_true(
  (select count(*) = 1 from ai.credit_entries e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'credit-order-key-two' and e.kind = 'refund_reversal'),
  'P15-5 the refund replay wrote no second credit entry');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000148';
select public.assert_true(
  (select ai.my_credit_balance() = 999),
  'P15-5 the learner balance after reversal equals the first lot minus consumed credits');

-- The finance refund queue labels the credit order by its package name.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000135';
select public.assert_true(
  (select course_title = 'Starter' and state = 'processed' and amount_minor = 100000
     from payments.finance_refunds('processed'::payments.refund_state, 200)
    where id = :'credit_refund_id'::uuid),
  'P15-5 finance refunds list includes the credit order package label');

-- ---------------------------------------------------------------- staff ledger, sales and cost view
select public.assert_true(
  (select count(*) = 1
          and bool_and(email = 'ai-p155-a@example.test' and display_name = 'AI P155 Learner A'
                       and balance_credits = 999)
     from ai.staff_credit_accounts(500)
    where account_id = '00000000-0000-0000-0000-000000000148'),
  'P15-5 finance reads all account credit balances');

select public.assert_true(
  (select count(*) >= 3
          and bool_and(email = 'ai-p155-a@example.test')
          and count(*) filter (where kind = 'purchase') = 2
          and count(*) filter (where kind = 'refund_reversal') = 1
     from ai.staff_credit_entries(500)
    where account_id = '00000000-0000-0000-0000-000000000148'),
  'P15-5 finance reads the credit ledger entries with purchase and refund reversal');

select public.assert_true(
  (select count(*) = 2
          and bool_and(credit_package_id = '00000000-0000-4000-8000-000000000001'
                       and credit_package_name = 'Starter')
     from orders.orders
    where credit_package_id is not null
      and idempotency_key in ('credit-order-key-one', 'credit-order-key-two')),
  'P15-5 staff read package sales rows with package snapshots');

select public.assert_true(
  (select count(*) >= 0 from ai.staff_usage_summary(10)),
  'P15-5 finance can read the provider usage and cost summary');

-- Admin also reads the same guarded view.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select public.assert_true(
  (select count(*) >= 1 from ai.staff_credit_accounts(500)
    where account_id = '00000000-0000-0000-0000-000000000148'),
  'P15-5 admin reads all account credit balances');

reset role;
set request.jwt.claim.sub = '';
