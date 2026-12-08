-- Reconciliation (P11-7 slice B, SN-REC-001 §4.1–§4.5, §6 D1–D4/D8–D9, §7 S1–S6, S9–S11).
--
-- The report is a read, so this suite builds controlled datasets in a quiet week of March 2025 — every
-- earlier suite writes `now()`, so no earlier row falls inside these periods and every figure below is
-- this suite's own. Each day is one case:
--
--   2025-03-10  a complete sale, its refund and its payout — zero variance, no references (S3)
--   2025-03-11  a sale whose earning credit is missing            (S4)
--   2025-03-12  a processed refund with no reversal debits        (S5)
--   2025-03-13  a paid withdrawal with no payout debit            (S5, D8)
--   2025-03-14  an order entry that names no order                (S6)
--
-- Account 1 is the learner, account 11 the finance controller, account 6 a course manager and
-- account 30 the instructor whose sale, refund and payout these cases reconcile.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/reconciliation.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000030', 'reconciliation-instructor@example.test');

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-000000000030',
        'reconciliation-instructor', 'approved', now());

insert into instructor.bank_accounts
  (id, instructor_profile_id, bank_code, bank_name, account_number_enc,
   account_number_last4, account_name, verified_at)
values
  ('00000000-0000-0000-0000-0000000000bc', '00000000-0000-0000-0000-0000000000b0',
   '058', 'Guaranty Trust Bank', 'enc:reconciliation', '0030', 'Reconciliation Instructor', now());

-- ------------------------------------------------------------ 2025-03-10: the clean day (S3)
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, provider_status, method, paid_at)
values
  ('ord_reconciliationclean0001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000c1', 'fulfilled', 1250000, 'NGN', 2500,
   'reconcile-key-clean', now() + interval '30 minutes', 'success', 'card',
   '2025-03-10 10:00:00+00');

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state)
select '00000000-0000-0000-0000-0000000000b0', o.id, 1250000, 250000, 1000000,
       2500, 'NGN', 'available'
from orders.orders o
where o.reference = 'ord_reconciliationclean0001';

select ledger.account('platform_revenue', null, 'NGN') as platform,
       ledger.account('instructor_payable', '00000000-0000-0000-0000-000000000030', 'NGN')
         as payable
\gset

-- The two credits fulfilment writes, with the order's own instants.
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description, created_at)
select :'platform'::uuid, 'commission', 'credit', 250000, 'NGN', o.id,
       'platform commission for ' || o.reference, '2025-03-10 10:00:00+00'
from orders.orders o
where o.reference = 'ord_reconciliationclean0001';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id,
   description, created_at)
select :'payable'::uuid, 'earning', 'credit', 1000000, 'NGN', o.id, e.id,
       'instructor share for ' || o.reference, '2025-03-10 10:00:00+00'
from orders.orders o
join ledger.earnings e on e.order_id = o.id
where o.reference = 'ord_reconciliationclean0001';

-- The refund finance recorded as processed, and the two reversal debits behind it.
insert into payments.refunds
  (order_id, amount_minor, currency, reason, requested_by, requested_at, state,
   decided_by, decided_at, decision_reason, processed_at, provider_reference)
select o.id, 1250000, 'NGN', 'Changed my mind', '00000000-0000-0000-0000-000000000001',
       '2025-03-10 11:00:00+00', 'processed', '00000000-0000-0000-0000-000000000011',
       '2025-03-10 11:30:00+00', 'Approved', '2025-03-10 12:00:00+00', 'PSK-REFUND-RECON-1'
from orders.orders o
where o.reference = 'ord_reconciliationclean0001';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description,
   reverses_entry_id, created_at)
select e.account_id, 'reversal', 'debit', e.amount_minor, 'NGN', e.order_id,
       'reversal of ' || e.description, e.id, '2025-03-10 12:00:00+00'
from ledger.entries e
join orders.orders o on o.id = e.order_id
where o.reference = 'ord_reconciliationclean0001'
  and e.entry_type in ('commission', 'earning');

-- The payout that reached paid, and its debit.
insert into ledger.withdrawals
  (id, instructor_profile_id, amount_minor, currency, bank_account_id, state,
   requested_at, decided_by, decided_at, payout_reference, payout_method, paid_at)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b0',
   1000000, 'NGN', '00000000-0000-0000-0000-0000000000bc', 'paid',
   '2025-03-09 09:00:00+00', '00000000-0000-0000-0000-000000000011',
   '2025-03-09 10:00:00+00', 'PSK-PAYOUT-RECON-1', 'bank_transfer', '2025-03-10 13:00:00+00');

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, withdrawal_id, description, created_at)
values
  (:'payable'::uuid, 'payout', 'debit', 1000000, 'NGN', '00000000-0000-0000-0000-0000000000d1',
   'payout PSK-PAYOUT-RECON-1', '2025-03-10 13:00:00+00');

-- ------------------------------------------------------------ 2025-03-11: the missing earning credit (S4)
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, provider_status, method, paid_at)
values
  ('ord_reconciliationmissing0001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000c1', 'fulfilled', 1250000, 'NGN', 2500,
   'reconcile-key-missing', now() + interval '30 minutes', 'success', 'card',
   '2025-03-11 10:00:00+00');

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description, created_at)
select :'platform'::uuid, 'commission', 'credit', 250000, 'NGN', o.id,
       'platform commission for ' || o.reference, '2025-03-11 10:00:00+00'
from orders.orders o
where o.reference = 'ord_reconciliationmissing0001';

-- ------------------------------------------------------------ 2025-03-12: the refund without its reversal (S5)
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, provider_status, method, paid_at)
values
  ('ord_reconciliationunreversed1', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000c1', 'refunded', 1250000, 'NGN', 2500,
   'reconcile-key-unreversed', now() + interval '30 minutes', 'success', 'transfer',
   '2025-03-12 10:00:00+00');

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state)
select '00000000-0000-0000-0000-0000000000b0', o.id, 1250000, 250000, 1000000,
       2500, 'NGN', 'reversed'
from orders.orders o
where o.reference = 'ord_reconciliationunreversed1';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description, created_at)
select :'platform'::uuid, 'commission', 'credit', 250000, 'NGN', o.id,
       'platform commission for ' || o.reference, '2025-03-12 10:00:00+00'
from orders.orders o
where o.reference = 'ord_reconciliationunreversed1';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id,
   description, created_at)
select :'payable'::uuid, 'earning', 'credit', 1000000, 'NGN', o.id, e.id,
       'instructor share for ' || o.reference, '2025-03-12 10:00:00+00'
from orders.orders o
join ledger.earnings e on e.order_id = o.id
where o.reference = 'ord_reconciliationunreversed1';

insert into payments.refunds
  (order_id, amount_minor, currency, reason, requested_by, requested_at, state,
   decided_by, decided_at, decision_reason, processed_at, provider_reference)
select o.id, 1250000, 'NGN', 'The course is not for me',
       '00000000-0000-0000-0000-000000000001', '2025-03-12 11:00:00+00', 'processed',
       '00000000-0000-0000-0000-000000000011', '2025-03-12 11:30:00+00', 'Approved',
       '2025-03-12 12:00:00+00', 'PSK-REFUND-RECON-2'
from orders.orders o
where o.reference = 'ord_reconciliationunreversed1';

-- ------------------------------------------------------------ 2025-03-13: the paid withdrawal without its debit (S5, D8)
insert into ledger.withdrawals
  (id, instructor_profile_id, amount_minor, currency, bank_account_id, state,
   requested_at, decided_by, decided_at, payout_reference, payout_method, paid_at)
values
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000b0',
   1000000, 'NGN', '00000000-0000-0000-0000-0000000000bc', 'paid',
   '2025-03-12 09:00:00+00', '00000000-0000-0000-0000-000000000011',
   '2025-03-12 10:00:00+00', 'PSK-PAYOUT-RECON-2', 'bank_transfer', '2025-03-13 13:00:00+00');

-- ------------------------------------------------------------ 2025-03-14: the entry with no order (S6)
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description, created_at)
values
  (:'platform'::uuid, 'commission', 'credit', 250000, 'NGN', null,
   'commission with no order behind it', '2025-03-14 10:00:00+00');

-- ------------------------------------------------------------ S3: the clean day is zero
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select provider_paid_minor, provider_refunded_minor, ledger_sale_minor, commission_minor,
       earning_minor, ledger_reversal_minor, payout_minor, payout_ledger_minor,
       adjustment_minor, variance_minor
from ledger.finance_summary('2025-03-10', '2025-03-10', 'NGN')
\gset

select public.assert_true(
  (:'provider_paid_minor'::bigint = 1250000
     and :'provider_refunded_minor'::bigint = 1250000
     and :'ledger_sale_minor'::bigint = 1250000
     and :'commission_minor'::bigint = 250000
     and :'earning_minor'::bigint = 1000000
     and :'ledger_reversal_minor'::bigint = 1250000
     and :'payout_minor'::bigint = 1000000
     and :'payout_ledger_minor'::bigint = 1000000
     and :'adjustment_minor'::bigint = 0),
  'the clean day reports the five totals the sale, refund and payout wrote');

select public.assert_true(
  (:'variance_minor'::bigint = 0),
  'the clean day reconciles to zero variance (SN-FS-PAY-001 §15 criterion 6)');

select public.assert_true(
  (select count(*) = 0 from ledger.reconciliation_detail('2025-03-10', '2025-03-10', 'NGN')),
  'the clean day names no failing reference');

-- S11: the summary is the entries' own sum, not a second arithmetic. The entries are read as the
-- owner, because the table is closed to every browser role (as `ledger_balances.sql` does).
reset role;

select public.assert_true(
  (select :'ledger_sale_minor'::bigint = sum(e.amount_minor)
     from ledger.entries e
    where e.direction = 'credit'
      and e.entry_type in ('commission', 'earning')
      and e.created_at >= '2025-03-10 00:00:00+00' and e.created_at < '2025-03-11 00:00:00+00'),
  'the reported sale total is the period''s credits summed');

select public.assert_true(
  (select :'payout_ledger_minor'::bigint = sum(e.amount_minor)
     from ledger.entries e
    where e.direction = 'debit' and e.entry_type = 'payout'
      and e.created_at >= '2025-03-10 00:00:00+00' and e.created_at < '2025-03-11 00:00:00+00'),
  'the reported payout total is the period''s payout debits summed');

-- ------------------------------------------------------------ S4: a missing earning credit
select variance_minor as d2_variance, ledger_sale_minor as d2_sale
from ledger.finance_summary('2025-03-11', '2025-03-11', 'NGN')
\gset

select kind as d2_kind, reference as d2_reference,
       expected_minor as d2_expected, actual_minor as d2_actual
from ledger.reconciliation_detail('2025-03-11', '2025-03-11', 'NGN')
\gset

select public.assert_true(
  (:'d2_variance'::bigint = 1000000 and :'d2_sale'::bigint = 250000),
  'a missing earning credit raises the variance by its own amount');

select public.assert_true(
  (:'d2_kind' = 'order'
     and :'d2_reference' = 'ord_reconciliationmissing0001'
     and :'d2_expected'::bigint = 1250000
     and :'d2_actual'::bigint = 250000),
  'the detail names the order and both figures');

-- ------------------------------------------------------------ S5: a refund with no reversal debits
select variance_minor as d3_variance, ledger_reversal_minor as d3_reversal
from ledger.finance_summary('2025-03-12', '2025-03-12', 'NGN')
\gset

select kind as d3_kind, expected_minor as d3_expected, actual_minor as d3_actual
from ledger.reconciliation_detail('2025-03-12', '2025-03-12', 'NGN')
\gset

select public.assert_true(
  (:'d3_variance'::bigint = -1250000 and :'d3_reversal'::bigint = 0),
  'a processed refund with no reversal debits makes the variance negative by its amount');

select public.assert_true(
  (:'d3_kind' = 'refund' and :'d3_expected'::bigint = 1250000 and :'d3_actual'::bigint = 0),
  'the detail names the refund and the debits it is missing');

-- ------------------------------------------------------------ S5/D8: a paid withdrawal with no debit
select payout_minor as d4_payout, payout_ledger_minor as d4_payout_ledger,
       variance_minor as d4_variance
from ledger.finance_summary('2025-03-13', '2025-03-13', 'NGN')
\gset

select kind as d4_kind, expected_minor as d4_expected, actual_minor as d4_actual
from ledger.reconciliation_detail('2025-03-13', '2025-03-13', 'NGN')
\gset

select public.assert_true(
  (:'d4_payout'::bigint = 1000000 and :'d4_payout_ledger'::bigint = 0
     and :'d4_variance'::bigint = 0),
  'a payout is reported without moving the order-flow variance');

select public.assert_true(
  (:'d4_kind' = 'payout' and :'d4_expected'::bigint = 1000000 and :'d4_actual'::bigint = 0),
  'the detail names the paid withdrawal and the debit it is missing');

-- ------------------------------------------------------------ S6: an order entry with no order
select variance_minor as d5_variance from ledger.finance_summary('2025-03-14', '2025-03-14', 'NGN')
\gset

select kind as d5_kind, expected_minor as d5_expected, actual_minor as d5_actual
from ledger.reconciliation_detail('2025-03-14', '2025-03-14', 'NGN')
\gset

select public.assert_true(
  (:'d5_variance'::bigint = -250000 and :'d5_kind' = 'entry'
     and :'d5_expected'::bigint = 0 and :'d5_actual'::bigint = 250000),
  'an order entry naming no order is named in the detail and moves the variance');

-- ------------------------------------------------------------ S7: the snapshot, and the replay
select public.assert_true(
  (select count(*) = 1 from ledger.run_reconciliation('2025-03-10', 'NGN')),
  'the job writes one snapshot for the day and currency');

select id as snapshot_id, variance_minor as snapshot_variance,
       reference_count as snapshot_references
from ledger.reconciliation_snapshots
where day = '2025-03-10' and currency = 'NGN'
\gset

select public.assert_true(
  (:'snapshot_variance'::bigint = 0 and :'snapshot_references'::int = 0),
  'the stored snapshot carries the day''s variance and its reference count');

select public.assert_true(
  (select count(*) = 1 from ledger.run_reconciliation('2025-03-10', 'NGN')),
  'a replay returns the row the first run wrote');

select public.assert_true(
  (select count(*) = 1 from ledger.reconciliation_snapshots
    where day = '2025-03-10' and currency = 'NGN'
      and id = :'snapshot_id'::uuid),
  'a replay writes no second snapshot and rewrites none');

select public.assert_true(
  (select count(*) = 0 from ledger.reconciliation_snapshots
    where day = '2025-03-11' and currency = 'NGN'),
  'a day the job was not run for has no snapshot');

-- ------------------------------------------------------------ S8: the variance alerts finance
select public.assert_true(
  (select count(*) = 1 from ledger.run_reconciliation('2025-03-11', 'NGN')),
  'the job snapshots the variance day');

select count(distinct ra.account_id) as finance_count
from identity.role_assignments ra
join identity.accounts a on a.id = ra.account_id
where ra.role in ('finance', 'super_admin') and a.deleted_at is null
\gset

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'reconciliation.variance'
      and target_id = '2025-03-11:NGN'),
  'the variance writes one audit row naming the day and currency');

select public.assert_true(
  (select after ->> 'references' like '%ord_reconciliationmissing0001%'
     from admin.audit_log
    where action = 'reconciliation.variance' and target_id = '2025-03-11:NGN'),
  'the audit row carries the affected reference');

select public.assert_true(
  (select count(*) = :'finance_count'::int
     from notify.notifications
    where kind = 'reconciliation_variance'),
  'one in-app notice per finance account');

select public.assert_true(
  (select count(*) = :'finance_count'::int
     from notify.email_deliveries
    where template = 'reconciliation_variance@1'),
  'one queued email per finance account');

select public.assert_true(
  (select bool_and(link_path = '/admin/ledger') and bool_and(body like '%reference(s)%')
     from notify.notifications
    where kind = 'reconciliation_variance'),
  'the notice names the affected references and links to the ledger screen');

select public.assert_true(
  (select count(*) = 0 from notify.notifications
    where kind = 'reconciliation_variance'
      and account_id = '00000000-0000-0000-0000-000000000006'),
  'a course manager is not alerted');

select public.assert_true(
  (select count(*) = 0 from admin.audit_log
    where action = 'reconciliation.variance' and target_id = '2025-03-10:NGN'),
  'a clean day alerts nobody');

-- S7 again: a replay of the variance day re-alerts nobody.
select public.assert_true(
  (select count(*) = 1 from ledger.run_reconciliation('2025-03-11', 'NGN')),
  'a replay of the variance day returns the same snapshot');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'reconciliation.variance' and target_id = '2025-03-11:NGN'),
  'a replay writes no second audit row');

select public.assert_true(
  (select count(*) = :'finance_count'::int
     from notify.notifications
    where kind = 'reconciliation_variance'),
  'a replay sends no second notice');

-- ------------------------------------------------------------ S9: the refusals
select public.assert_true(
  (select variance_minor = 0 and reference_count = 0
     from ledger.reconciliation_history('2025-03-10', '2025-03-10', 'NGN')),
  'finance reads the stored snapshot back');

select public.assert_raises(
  $$select * from ledger.finance_summary('2025-03-12', '2025-03-10')$$,
  '22023',
  'a reversed period is refused invalid_period');

select public.assert_raises(
  $$select * from ledger.finance_summary('2024-01-01', '2025-06-01')$$,
  '22023',
  'a period over 366 days is refused invalid_period');

select public.assert_raises(
  $$select * from ledger.finance_summary('2025-03-10', '2025-03-10', 'NG')$$,
  '22023',
  'a currency that is not three letters is refused invalid_currency');

select public.assert_raises(
  $$select * from ledger.run_reconciliation('2099-01-01', 'NGN')$$,
  '22023',
  'a day that has not happened is refused invalid_day');

select public.assert_raises(
  $$select * from ledger.run_reconciliation('2025-03-10', 'ngn')$$,
  '22023',
  'the job refuses a malformed currency');

-- S9 writes nothing: the refusals above left the snapshots exactly as they were.
select public.assert_true(
  (select count(*) = 2 from ledger.reconciliation_snapshots),
  'the refused calls wrote no snapshot');

-- ------------------------------------------------------------ S1/S2: the grants
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $$select * from ledger.finance_summary('2025-03-10', '2025-03-10', 'NGN')$$,
  '42501',
  'a learner is refused the financial summary');

select public.assert_raises(
  $$select * from ledger.reconciliation_detail('2025-03-10', '2025-03-10', 'NGN')$$,
  '42501',
  'a learner is refused the variance detail');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

select public.assert_raises(
  $$select * from ledger.finance_summary('2025-03-10', '2025-03-10', 'NGN')$$,
  '42501',
  'a course manager is refused the financial summary');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select count(*) from ledger.reconciliation_snapshots$$,
  '42501',
  'the snapshot table is closed to every browser role');

select public.assert_raises(
  $$select * from ledger.run_reconciliation('2025-03-10', 'NGN')$$,
  '42501',
  'the job function is executable by no browser role');

reset role;

set role anon;

select public.assert_raises(
  $$select * from ledger.finance_summary('2025-03-10', '2025-03-10', 'NGN')$$,
  '42501',
  'anon holds no grant on the reconciliation reads');

reset role;

-- ------------------------------------------------------------ S10: nothing was repaired
select public.assert_true(
  (select count(*) = 2
     from payments.refunds r
     join orders.orders o on o.id = r.order_id
    where o.reference in ('ord_reconciliationclean0001', 'ord_reconciliationunreversed1')
      and r.state = 'processed'),
  'this suite''s processed refunds still stand as they were written');

select public.assert_true(
  (select count(*) = 0 from ledger.entries
    where entry_type = 'adjustment' or entry_type = 'chargeback'),
  'the report wrote no correcting entry');

select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');
