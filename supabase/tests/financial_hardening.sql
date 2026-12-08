-- Financial hardening (P11-8 slice B, SN-FIN-001 §4.2–§4.5, §7 S1–S6, S10–S12;
-- SN-QG-001 §3.3 F1/F2/F4/F6, §3.2; SN-FS-PAY-001 §7 SN-BR-606/612, §14; SN-DBD-001 §11.5).
--
-- The twenty-second suite. It exists because six of the gate's seven rows already had tests, but no
-- single place showed the boundaries, the tamper vectors and the audit shape together — and one of
-- them (the boundary) had never been exercised at all:
--
--   §4.2  eight boundary splits, each a real order through payments.fulfil_order
--   §4.3  the tamper matrix as the table owner and as the browser roles
--   §4.5  the audit contract, one row per financial act in this dataset
--   F4    P11-7's variance formula applied to this suite's own dataset
--   F6    a refund of one sale here, re-derived from its reversal debits
--
-- It found a defect on its first run and the fix is `20261208120000_fulfilment_zero_commission.sql`
-- (a commission that rounds to zero could not be written, so a 0 bps sale failed); the tamper matrix
-- found a second and the fix is `20261208120100_reconciliation_snapshot_guard.sql` (the owning role
-- could rewrite a snapshot). Both are fixed here rather than described (SN-FIN-001 D1).
--
-- Learner account 3, finance account 11, instructor profile a2 (account 2) and the paid course c1 are
-- the fixtures the earlier suites leave; account 40 is this suite's own refund learner.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/financial_hardening.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-000000000040', 'financial-hardening@example.test');

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000040';

-- Eight orders, inserted as the owner so each carries the rate and the amount under test. Every one
-- is then fulfilled through the production function, so the arithmetic below is the SQL's own and not
-- a copy of it in the test.
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at)
values
  ('ord_finhardeningboundary01', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 100000, 'NGN', 2500,
   'fin-hardening-control', now() + interval '30 minutes'),
  ('ord_finhardeningboundary02', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 100000, 'NGN', 0,
   'fin-hardening-floor', now() + interval '30 minutes'),
  ('ord_finhardeningboundary03', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 100000, 'NGN', 10000,
   'fin-hardening-ceiling', now() + interval '30 minutes'),
  ('ord_finhardeningboundary04', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 1, 'NGN', 2500,
   'fin-hardening-unit', now() + interval '30 minutes'),
  ('ord_finhardeningboundary05', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 2, 'NGN', 2500,
   'fin-hardening-half-up', now() + interval '30 minutes'),
  ('ord_finhardeningboundary06', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 199, 'NGN', 2500,
   'fin-hardening-above-half', now() + interval '30 minutes'),
  ('ord_finhardeningboundary07', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 201, 'NGN', 2500,
   'fin-hardening-below-half', now() + interval '30 minutes'),
  ('ord_finhardeningboundary08', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000c1', 'created', 10000000, 'NGN', 2500,
   'fin-hardening-large', now() + interval '30 minutes');

-- The refund case is its own learner and its own order, so revoking its entitlement cannot touch the
-- boundary set's single (account 3, course c1) row.
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at)
values
  ('ord_finhardeningrefund0001', '00000000-0000-0000-0000-000000000040',
   '00000000-0000-0000-0000-0000000000c1', 'created', 10000000, 'NGN', 2500,
   'fin-hardening-refund', now() + interval '30 minutes');

-- One signed delivery per order, hashed from the reference so no hash repeats.
insert into payments.provider_events
  (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.success', o.reference, '{"event":"charge.success"}'::jsonb,
       md5(o.reference) || md5(o.reference), true
from orders.orders o
where o.idempotency_key like 'fin-hardening-%';

-- ------------------------------------------------------------ §4.2 / S1 / S2: the boundary matrix
-- The expectation is written twice on purpose: once as the recorded number, and once as
-- round(gross * rate / 10000) evaluated here, so a change to the SQL's rule fails a case instead of
-- silently agreeing with itself.
do $$
declare
  r record;
  v_order uuid;
  v_reference text;
  v_state text;
  v_entries int;
  v_sum bigint;
begin
  for r in
    select * from (values
      (2500,  100000::bigint,  25000::bigint,  'ord_finhardeningboundary01', 'the control'),
      (0,     100000,         0,              'ord_finhardeningboundary02', 'the floor'),
      (10000, 100000,         100000,         'ord_finhardeningboundary03', 'the ceiling'),
      (2500,  1,              0,              'ord_finhardeningboundary04', 'one minor unit'),
      (2500,  2,              1,              'ord_finhardeningboundary05', 'half rounds up'),
      (2500,  199,            50,             'ord_finhardeningboundary06', 'above half'),
      (2500,  201,            50,             'ord_finhardeningboundary07', 'below half'),
      (2500,  10000000,       2500000,        'ord_finhardeningboundary08', 'a large amount')
    ) as t(rate, gross, commission, reference, label)
  loop
    select id into v_order from orders.orders where reference = r.reference;

    v_state := payments.fulfil_order(
      (select id from payments.provider_events where provider_reference = r.reference),
      'success', r.gross, 'NGN', 'card', now());

    perform public.assert_true(
      v_state = 'fulfilled',
      format('S1 %s (rate %s bps of %s) is fulfilled', r.label, r.rate, r.gross));

    perform public.assert_true(
      round(r.gross::numeric * r.rate / 10000)::bigint = r.commission,
      format('S1 %s: the recorded commission %s is the independent recomputation', r.label, r.commission));

    -- The earning exists only when there is something to pay the instructor: a 10000 bps sale is
    -- the platform's entire amount, and F21's shape writes no earning for it.
    if r.gross - r.commission > 0 then
      perform public.assert_true(
        (select count(*) = 1
                and bool_and(gross_minor = r.gross
                         and commission_minor = r.commission
                         and net_minor = r.gross - r.commission
                         and commission_rate_bps = r.rate)
           from ledger.earnings where order_id = v_order),
        format('S1 %s: one earning records %s = %s + %s',
               r.label, r.gross, r.commission, r.gross - r.commission));
    else
      perform public.assert_true(
        (select count(*) = 0 from ledger.earnings where order_id = v_order),
        format('S2 %s: a full commission writes no earning', r.label));
    end if;

    -- The entries are the money that moved: one per positive share, and their sum is the gross.
    select count(*), coalesce(sum(amount_minor), 0) into v_entries, v_sum
    from ledger.entries where order_id = v_order;

    perform public.assert_true(
      v_sum = r.gross,
      format('S1 %s: the appended entries sum to the gross %s', r.label, r.gross));

    perform public.assert_true(
      v_entries = (case when r.commission > 0 then 1 else 0 end)
                + (case when r.gross - r.commission > 0 then 1 else 0 end),
      format('S1 %s: one entry per positive share, none for a zero one', r.label));

    perform public.assert_true(
      (select count(*) = case when r.commission > 0 then 1 else 0 end
         from ledger.entries
        where order_id = v_order and entry_type = 'commission' and direction = 'credit'),
      format('S1 %s: a commission credit exists exactly when the commission is positive', r.label));

    perform public.assert_true(
      (select state = 'fulfilled' and provider_status = 'success'
         from orders.orders where id = v_order),
      format('S1 %s: the order is fulfilled with the provider answer recorded', r.label));
  end loop;
end;
$$;

-- S2: the rate boundaries themselves. 10000 is accepted (case 03 above); 10001 and -1 are refused by
-- the order's own check rather than by a caller's arithmetic.
select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, course_id, amount_minor, currency, commission_bps,
       idempotency_key, expires_at)
    values ('ord_finhardeningoutside0001', '00000000-0000-0000-0000-000000000003',
            '00000000-0000-0000-0000-0000000000c1', 100000, 'NGN', 10001,
            'fin-hardening-over-rate', now() + interval '30 minutes')$$,
  '23514',
  'S2: a rate above 10000 bps is refused by the order table');

select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, course_id, amount_minor, currency, commission_bps,
       idempotency_key, expires_at)
    values ('ord_finhardeningoutside0002', '00000000-0000-0000-0000-000000000003',
            '00000000-0000-0000-0000-0000000000c1', 100000, 'NGN', -1,
            'fin-hardening-negative-rate', now() + interval '30 minutes')$$,
  '23514',
  'S2: a negative rate is refused by the order table');

-- ---------------------------------------------------------------- S3: the tamper matrix (owner)
-- The owner is the role the jobs and the server actions use, so a refusal here is the guarantee that
-- matters. The browser-role refusals follow in their own block.

select count(*) as entries_before, coalesce(sum(amount_minor), 0) as entries_total_before
from ledger.entries
\gset

select public.assert_raises(
  $$update ledger.entries set amount_minor = 1 where sequence = 1$$,
  '42501',
  'S3: the owning role cannot rewrite an entry');

select public.assert_raises(
  $$delete from ledger.entries where sequence = 1$$,
  '42501',
  'S3: the owning role cannot delete an entry');

select public.assert_true(
  (select count(*) = :'entries_before'::int
          and coalesce(sum(amount_minor), 0) = :'entries_total_before'::bigint
     from ledger.entries),
  'S3: the refused rewrite and delete changed nothing');

-- S4: an earning's split and an account's identity are frozen for the owner too.
select public.assert_raises(
  $$update ledger.earnings set commission_minor = commission_minor + 1, net_minor = net_minor - 1
    where order_id = (select id from orders.orders where reference = 'ord_finhardeningboundary01')$$,
  '42501',
  'S4: an earning''s split cannot be rewritten by the owner');

select public.assert_raises(
  $$update ledger.accounts set kind = 'adjustments'$$,
  '42501',
  'S4: an account''s kind cannot be rewritten by the owner');

select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'S4: every earning still sums to its gross after the refused updates');

-- S6: a reconciliation snapshot is the record of what a run saw, and the owning role cannot rewrite
-- or delete it either (the guard `20261208120100` added after this matrix found it missing).
select count(*) as snapshots_before, coalesce(max(variance_minor), 0) as snapshot_variance_before
from ledger.reconciliation_snapshots
\gset

select public.assert_true(
  (:'snapshots_before'::int > 0),
  'S6: the reconciliation suite left snapshots to tamper with');

select public.assert_raises(
  $$update ledger.reconciliation_snapshots set variance_minor = 1$$,
  '42501',
  'S6: the owning role cannot rewrite a reconciliation snapshot');

select public.assert_raises(
  $$delete from ledger.reconciliation_snapshots$$,
  '42501',
  'S6: the owning role cannot delete a reconciliation snapshot');

select public.assert_true(
  (select count(*) = :'snapshots_before'::int
          and coalesce(max(variance_minor), 0) = :'snapshot_variance_before'::bigint
     from ledger.reconciliation_snapshots),
  'S6: the refused rewrite and delete left every snapshot as it was');

-- S6/D5: append-only stops rewriting history, not appending to it. A forged entry that names a real
-- order is accepted by the trigger — the guards are the function that writes an entry and the foreign
-- keys — and the case records that limit rather than pretending a trigger can know a new row is a
-- lie. It is rolled back, so the ledger keeps no residue.
begin;
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description)
values (
  (select id from ledger.accounts
    where kind = 'platform_revenue' and currency = 'NGN' order by id limit 1),
  'adjustment', 'credit', 1, 'NGN',
  (select id from orders.orders where reference = 'ord_finhardeningboundary01'),
  'a forged entry the append-only trigger cannot refuse'
);

select public.assert_true(
  (select count(*) = 1 from ledger.entries
    where description = 'a forged entry the append-only trigger cannot refuse'),
  'S6/D5: append-only does not stop an inserted row — recorded as the design''s limit');
rollback;

-- ---------------------------------------------------------------- S5: the browser roles
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select count(*) from ledger.entries$$,
  '42501',
  'S5: finance reads no ledger table directly');

select public.assert_raises(
  $$update ledger.earnings set net_minor = 0$$,
  '42501',
  'S5: finance cannot rewrite an earning');

select public.assert_raises(
  $$delete from ledger.entries$$,
  '42501',
  'S5: finance cannot delete an entry');

select public.assert_raises(
  $$select count(*) from ledger.reconciliation_snapshots$$,
  '42501',
  'S5: the snapshot table stays closed to a browser role');

select public.assert_raises(
  $$select count(*) from ledger.withdrawals$$,
  '42501',
  'S5: the withdrawal table stays closed to a browser role');

select public.assert_raises(
  $$update payments.provider_events set outcome = 'fulfilled'$$,
  '42501',
  'S5: no browser role edits a provider delivery');

select public.assert_raises(
  $$select count(*) from payments.refunds$$,
  '42501',
  'S5: the refund table stays closed to a browser role');

reset role;
set role anon;

select public.assert_raises(
  $$select count(*) from ledger.entries$$,
  '42501',
  'S5: an anonymous caller reads no ledger entry');

reset role;

-- ---------------------------------------------------------------- F6: a refund corrects the balances
-- One sale of ten million through the production function, then the refund finance records as
-- processed. The reversal is two debits, each naming the credit it cancels, so the order's own
-- entries net to zero — which is F6's row, re-derived here rather than cited.
select payments.fulfil_order(
  (select id from payments.provider_events
    where provider_reference = 'ord_finhardeningrefund0001'),
  'success', 10000000, 'NGN', 'card', now()) as refund_order_state
\gset

select public.assert_true(
  (:'refund_order_state' = 'fulfilled'),
  'F6: the refund case''s sale is fulfilled');

insert into payments.refunds
  (order_id, amount_minor, currency, reason, requested_by, requested_at, state,
   decided_by, decided_at, decision_reason)
select o.id, o.amount_minor, o.currency, 'Financial hardening evidence',
       '00000000-0000-0000-0000-000000000040', now(), 'approved',
       '00000000-0000-0000-0000-000000000011', now(), 'Approved'
from orders.orders o
where o.reference = 'ord_finhardeningrefund0001';

select id as refund_id from payments.refunds
where order_id = (select id from orders.orders where reference = 'ord_finhardeningrefund0001')
\gset

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  payments.process_refund(:'refund_id'::uuid, 'PSK-REFUND-FIN-1') = 'processed',
  'F6: finance processes the refund');

reset role;

select public.assert_true(
  (select count(*) = 2 and bool_and(direction = 'debit' and entry_type = 'reversal')
     from ledger.entries
    where order_id = (select id from orders.orders where reference = 'ord_finhardeningrefund0001')
      and entry_type = 'reversal'),
  'F6: one reversal debit per credit the sale wrote');

select public.assert_true(
  (select count(*) = 2 and bool_and(reverses_entry_id is not null)
     from ledger.entries
    where order_id = (select id from orders.orders where reference = 'ord_finhardeningrefund0001')
      and entry_type = 'reversal'),
  'F6: each reversal names the credit it cancels');

select public.assert_true(
  (select count(*) = 2
          and bool_and(rv.amount_minor = original.amount_minor
                   and rv.account_id = original.account_id)
     from ledger.entries rv
     join ledger.entries original on original.id = rv.reverses_entry_id
    where rv.order_id = (select id from orders.orders where reference = 'ord_finhardeningrefund0001')
      and rv.entry_type = 'reversal'),
  'F6: each reversal is the same account and amount as its original');

select public.assert_true(
  (select coalesce(sum(case when direction = 'credit' then amount_minor
                            else -amount_minor end), 0) = 0
     from ledger.entries
    where order_id = (select id from orders.orders where reference = 'ord_finhardeningrefund0001')),
  'F6: the refunded sale''s entries net to zero');

select public.assert_true(
  (select state = 'reversed' from ledger.earnings
    where order_id = (select id from orders.orders where reference = 'ord_finhardeningrefund0001')),
  'F6: the earning it paid is reversed');

select public.assert_true(
  (select state = 'refunded' from orders.orders where reference = 'ord_finhardeningrefund0001'),
  'F6: the order is refunded');

select public.assert_true(
  (select revoked_at is not null and revocation_reason = 'refund'
     from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000040'
      and course_id = '00000000-0000-0000-0000-0000000000c1'),
  'F6: the paid access it opened is revoked');

-- ---------------------------------------------------------------- F4: the variance formula, here
-- P11-7's variance is (provider paid - provider refunded) - (ledger sale - ledger reversal). Applied
-- to this suite's own dataset it must be zero: every fulfilled sale wrote its credits, and the one
-- refund wrote both of its debits.
select public.assert_true(
  (
    (select sum(en.amount_minor) from ledger.entries en
      join orders.orders o on o.id = en.order_id
     where o.idempotency_key like 'fin-hardening-%'
       and en.entry_type in ('commission', 'earning'))
    - (select coalesce(sum(en.amount_minor), 0) from ledger.entries en
        join orders.orders o on o.id = en.order_id
       where o.idempotency_key like 'fin-hardening-%'
         and en.entry_type = 'reversal')
  ) = (
    (select sum(o.amount_minor) from orders.orders o
      where o.idempotency_key like 'fin-hardening-%' and o.provider_status = 'success')
    - (select sum(r.amount_minor) from payments.refunds r
        join orders.orders o on o.id = r.order_id
       where o.idempotency_key like 'fin-hardening-%' and r.state = 'processed')
  ),
  'F4: the variance formula over this dataset is zero — every paid sale wrote its credits, the refund its debits');

-- ---------------------------------------------------------------- §4.5 / S10: the audit contract
-- The acts in this dataset, read once in one place: an actor, an instant and a correlation id where
-- the act defines one, and the before/after §14 asks for.
select public.assert_true(
  (select count(*) = 9
          and bool_and(actor_account_id is null)
          and bool_and(created_at is not null)
          and bool_and(correlation_id is not null)
          and bool_and(after ? 'commissionMinor' and after ? 'netMinor')
     from admin.audit_log
    where action = 'order.fulfilled' and target_id like 'ord_finhardening%'),
  'S10: each fulfilment is one audit row, with the system as actor, its instant, its delivery id and the split');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000011')
          and bool_and(created_at is not null)
          and bool_and(correlation_id = :'refund_id')
          and bool_and(before ->> 'state' = 'approved' and after ->> 'state' = 'processed')
     from admin.audit_log
    where action = 'refund.processed' and target_id = :'refund_id'),
  'S10: the refund writes its actor, instant, correlation id and both states');

select public.assert_true(
  (select count(*) > 0
          and bool_and(actor_account_id is not null)
          and bool_and(created_at is not null)
          and bool_and(correlation_id is not null)
          and bool_and(after ? 'amountMinor')
     from admin.audit_log
    where action = 'withdrawal.approved'),
  'S10: a withdrawal decision carries its actor, instant, correlation id and amount');

select public.assert_true(
  (select count(*) > 0
          and bool_and(actor_account_id is not null)
          and bool_and(created_at is not null)
          and bool_and(correlation_id is not null)
          and bool_and(after ? 'state' and after ->> 'state' = 'paid')
     from admin.audit_log
    where action = 'withdrawal.paid'),
  'S10: a payout carries its actor, instant, correlation id and the state it recorded');

select public.assert_true(
  (select count(*) = 1
          and bool_and(created_at is not null)
          and bool_and(after ->> 'references' is not null)
     from admin.audit_log
    where action = 'reconciliation.variance'),
  'S10: the reconciliation variance names its affected references and its instant');

-- ---------------------------------------------------------------- S12: nothing left open
select public.assert_true(
  (select count(*) = 0 from ledger.entries where amount_minor <= 0),
  'S12: no zero-amount entry exists — the boundary fix''s rule');

select public.assert_true(
  (select count(*) = 0 from payments.refunds r
     join orders.orders o on o.id = r.order_id
    where o.idempotency_key like 'fin-hardening-%' and r.state in ('requested', 'approved')),
  'S12: this suite leaves no refund open');

select public.assert_true(
  (select count(*) = 0 from orders.orders
    where idempotency_key like 'fin-hardening-%' and state in ('created', 'pending')),
  'S12: this suite leaves no order payable or pending');

select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'S12: gross = commission + net holds on every earning in the database');
