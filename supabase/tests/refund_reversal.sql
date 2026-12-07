-- Refund reversal (P11-6 slice D, SN-REF-001 §4.3–§4.4, §4.7, §6 D3/D10/D11, §7 S8–S12).
--
-- Runs after the decisions suite, whose two processed refunds touched orders that never had a sale
-- written for them. This suite builds a complete sale for each case — the two credits fulfilment
-- writes — and processes the refund through the guarded functions, so slice D's reversal is what
-- moves the ledger and never a hand-written entry.
--
-- Two instructors keep the balance arithmetic exact and independent of every earlier suite:
-- account 20 owns a withdrawn sale whose payout has already left, so the reversal leaves `available`
-- negative and unclamped (SN-BR-611); account 21 owns an available sale, so the reversal lowers
-- `available` by exactly the net. Account 1 is the learner, account 11 the finance controller.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/refund_reversal.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000020', 'refund-instructor-twenty@example.test'),
  ('00000000-0000-0000-0000-000000000021', 'refund-instructor-twentyone@example.test');

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at) values
  ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-000000000020',
   'refund-instructor-twenty', 'approved', now()),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-000000000021',
   'refund-instructor-twentyone', 'approved', now());

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000e9', 'refund-reversal-withdrawn', 'Refund Reversal Withdrawn',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000020',
       '00000000-0000-0000-0000-0000000000a8',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000ea', 'refund-reversal-available', 'Refund Reversal Available',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000021',
       '00000000-0000-0000-0000-0000000000a9',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, paid_at)
values
  ('ord_refundwithdrawn0000002', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e9', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-reversal-withdrawn', now() + interval '30 minutes', now() - interval '2 days'),
  ('ord_refundreversal000000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000ea', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-reversal-available', now() + interval '30 minutes', now() - interval '2 days');

-- What a purchase leaves: the entitlement, the enrolment and the progress the policy read.
insert into enrolment.entitlements (account_id, course_id, source, order_id)
select '00000000-0000-0000-0000-000000000001', o.course_id, 'purchase', o.id
from orders.orders o
where o.reference in ('ord_refundwithdrawn0000002', 'ord_refundreversal000000001');

insert into enrolment.enrolments (account_id, course_id, source)
select '00000000-0000-0000-0000-000000000001', o.course_id, 'purchase'
from orders.orders o
where o.reference in ('ord_refundwithdrawn0000002', 'ord_refundreversal000000001');

insert into enrolment.course_progress
  (account_id, course_id, completed_lessons, total_lessons, percent)
select '00000000-0000-0000-0000-000000000001', o.course_id, 1, 10, 10
from orders.orders o
where o.reference in ('ord_refundwithdrawn0000002', 'ord_refundreversal000000001');

-- The two credits fulfilment writes for each sale, and the earnings they carry.
select ledger.account('platform_revenue', null, 'NGN') as platform,
       ledger.account('instructor_payable', '00000000-0000-0000-0000-000000000020', 'NGN')
         as payable_twenty,
       ledger.account('instructor_payable', '00000000-0000-0000-0000-000000000021', 'NGN')
         as payable_twentyone
\gset

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state)
select '00000000-0000-0000-0000-0000000000a8', o.id, 1250000, 250000, 1000000,
       2500, 'NGN', 'withdrawn'
from orders.orders o
where o.reference = 'ord_refundwithdrawn0000002';

insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state)
select '00000000-0000-0000-0000-0000000000a9', o.id, 1250000, 250000, 1000000,
       2500, 'NGN', 'available'
from orders.orders o
where o.reference = 'ord_refundreversal000000001';

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, description)
select :'platform'::uuid, 'commission', 'credit', 250000, 'NGN', o.id,
       'platform commission for ' || o.reference
from orders.orders o
where o.reference in ('ord_refundwithdrawn0000002', 'ord_refundreversal000000001');

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description)
select a.id, 'earning', 'credit', 1000000, 'NGN', o.id, e.id,
       'instructor share for ' || o.reference
from orders.orders o
join ledger.earnings e on e.order_id = o.id
join instructor.instructor_profiles p on p.id = e.instructor_profile_id
join ledger.accounts a on a.owner_account_id = p.account_id
  and a.kind = 'instructor_payable'
where o.reference in ('ord_refundwithdrawn0000002', 'ord_refundreversal000000001');

-- The withdrawn sale's payout already left the platform: a paid withdrawal and its debit. The
-- reversal must leave both exactly as they are.
insert into instructor.bank_accounts
  (id, instructor_profile_id, bank_code, bank_name, account_number_enc,
   account_number_last4, account_name, verified_at)
values
  ('00000000-0000-0000-0000-0000000000ba', '00000000-0000-0000-0000-0000000000a8',
   '058', 'Guaranty Trust Bank', 'enc:refund-reversal', '0001', 'Refund Instructor', now());

insert into ledger.withdrawals
  (id, instructor_profile_id, amount_minor, currency, bank_account_id, state,
   requested_at, decided_by, decided_at, payout_reference, payout_method, paid_at)
values
  ('00000000-0000-0000-0000-0000000000db', '00000000-0000-0000-0000-0000000000a8',
   1000000, 'NGN', '00000000-0000-0000-0000-0000000000ba', 'paid',
   now() - interval '1 day', '00000000-0000-0000-0000-000000000011',
   now() - interval '1 day', 'PSK-PAYOUT-REVERSAL-1', 'bank_transfer', now() - interval '1 day');

insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, withdrawal_id, description)
values
  (:'payable_twenty'::uuid, 'payout', 'debit', 1000000, 'NGN',
   '00000000-0000-0000-0000-0000000000db', 'payout PSK-PAYOUT-REVERSAL-1');

-- ------------------------------------------------------------ S9: the balances before
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000020';

select posted_minor as w_posted_before,
       pending_minor as w_pending_before,
       available_minor as w_available_before
from ledger.instructor_balance()
where currency = 'NGN'
\gset

select public.assert_true(
  (:'w_posted_before'::bigint = 0
     and :'w_pending_before'::bigint = 0
     and :'w_available_before'::bigint = 0),
  'the withdrawn sale and its payout leave the instructor at zero before the refund');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';

select posted_minor as p_posted_before,
       pending_minor as p_pending_before,
       available_minor as p_available_before
from ledger.instructor_balance()
where currency = 'NGN'
\gset

select public.assert_true(
  (:'p_posted_before'::bigint = 1000000
     and :'p_pending_before'::bigint = 0
     and :'p_available_before'::bigint = 1000000),
  'the available sale posts its net before the refund');

reset role;

-- ------------------------------------------------------------ the requests and the approvals
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select payments.request_refund('ord_refundwithdrawn0000002', 'Changed my mind') is not null),
  'the learner requests the refund of the withdrawn sale');

select public.assert_true(
  (select payments.request_refund('ord_refundreversal000000001', 'The course is not for me') is not null),
  'the learner requests the refund of the available sale');

reset role;

select r.id as refund_w
from payments.refunds r
join orders.orders o on o.id = r.order_id
where o.reference = 'ord_refundwithdrawn0000002'
\gset

select r.id as refund_p
from payments.refunds r
join orders.orders o on o.id = r.order_id
where o.reference = 'ord_refundreversal000000001'
\gset

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.decide_refund(:'refund_w'::uuid, true, null) = 'approved'),
  'finance approves the withdrawn sale''s refund');

select public.assert_true(
  (select payments.decide_refund(:'refund_p'::uuid, true, null) = 'approved'),
  'finance approves the available sale''s refund');

reset role;

-- A decision is still not money: the sale's two entries stand and the order is untouched.
select public.assert_true(
  (select count(*) = 2
          and bool_and(entry_type in ('commission', 'earning') and direction = 'credit')
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'the approval wrote no reversal entry');

select public.assert_true(
  (select state = 'fulfilled' from orders.orders where reference = 'ord_refundwithdrawn0000002'),
  'the approval leaves the order fulfilled');

select public.assert_true(
  (select count(*) = 0 from ledger.entries where entry_type = 'reversal'),
  'no reversal exists before any processing');

-- ------------------------------------------------------------ S8/S9/S11: process the withdrawn sale
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.process_refund(:'refund_w'::uuid, 'PSK-REFUND-REVERSAL-W') = 'processed'),
  'finance records the withdrawn sale''s refund as processed');

reset role;

-- S8: exactly two reversal debits, one per credit, each naming the row it cancels.
select public.assert_true(
  (select count(*) = 4
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'the order now has exactly its two sale credits and two reversal debits');

select public.assert_true(
  (select count(*) = 2
          and bool_and(entry_type = 'reversal')
          and bool_and(direction = 'debit')
          and bool_and(reverses_entry_id is not null)
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundwithdrawn0000002'
      and en.entry_type = 'reversal'),
  'the reversal is two debits, each with its original');

select public.assert_true(
  (select bool_and(src.direction = 'credit'
                   and src.account_id = rv.account_id
                   and src.amount_minor = rv.amount_minor
                   and src.currency = rv.currency
                   and src.order_id = rv.order_id)
     from ledger.entries rv
     join ledger.entries src on src.id = rv.reverses_entry_id
     join orders.orders o on o.id = rv.order_id
    where o.reference = 'ord_refundwithdrawn0000002'
      and rv.entry_type = 'reversal'),
  'each reversal debit points at the credit it cancels, on the same account and for the same amount');

select public.assert_true(
  (select array_agg(en.amount_minor order by en.amount_minor) = array[250000, 1000000]::bigint[]
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundwithdrawn0000002'
      and en.entry_type = 'reversal'),
  'the reversal carries the commission and the net of the sale');

select public.assert_true(
  (select sum(en.amount_minor) = 1250000
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundwithdrawn0000002'
      and en.direction = 'debit'),
  'the reversal''s debits sum to the order''s paid amount');

select public.assert_true(
  (not exists (
     select 1
     from ledger.entries rv
     join ledger.entries src on src.id = rv.reverses_entry_id
     where rv.entry_type = 'reversal' and src.entry_type = 'reversal'
   )),
  'no reversal reverses a reversal');

-- S9: the balance falls by the net and a withdrawn sale leaves it negative, unclamped.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000020';

select posted_minor as w_posted_after,
       pending_minor as w_pending_after,
       available_minor as w_available_after
from ledger.instructor_balance()
where currency = 'NGN'
\gset

reset role;

select public.assert_true(
  (:'w_posted_after'::bigint = -1000000
     and :'w_pending_after'::bigint = 0
     and :'w_available_after'::bigint = -1000000),
  'the reversal lowers posted by the net and leaves available negative, not clamped');

select public.assert_true(
  (:'w_available_after'::bigint = :'w_available_before'::bigint - 1000000),
  'available falls by exactly the earning''s net');

select public.assert_true(
  (select count(*) = 1
          and bool_and(entry_type = 'payout')
          and bool_and(direction = 'debit')
          and bool_and(amount_minor = 1000000)
     from ledger.entries
    where withdrawal_id = '00000000-0000-0000-0000-0000000000db'),
  'the payout''s debit is unchanged by the reversal');

select public.assert_true(
  (select state = 'paid'
          and payout_reference = 'PSK-PAYOUT-REVERSAL-1'
     from ledger.withdrawals
    where id = '00000000-0000-0000-0000-0000000000db'),
  'the payout row is unchanged by the reversal');

-- S11: the order, the earning and the entitlement, with the history kept.
select public.assert_true(
  (select state = 'refunded' from orders.orders where reference = 'ord_refundwithdrawn0000002'),
  'the order reads refunded');

select public.assert_true(
  (select e.state = 'reversed'
     from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'a withdrawn earning reads reversed');

select public.assert_true(
  (select count(*) = 1
          and bool_and(revoked_at is not null)
          and bool_and(revocation_reason = 'refund')
     from enrolment.entitlements e
     join orders.orders o on o.id = e.order_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'the purchase entitlement is revoked with the refund reason');

select public.assert_true(
  (select count(*) = 1
     from enrolment.enrolments en
     join orders.orders o on o.course_id = en.course_id and o.account_id = en.account_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'the enrolment survives as history');

select public.assert_true(
  (select count(*) = 1
     from enrolment.course_progress p
     join orders.orders o on o.course_id = p.course_id and o.account_id = p.account_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'the progress row survives as history');

-- S8: the entries stay append-only; an edit is refused by the trigger.
select en.id as reversal_w
from ledger.entries en
join orders.orders o on o.id = en.order_id
where o.reference = 'ord_refundwithdrawn0000002'
  and en.entry_type = 'reversal'
order by en.amount_minor
limit 1
\gset

select public.assert_raises(
  'update ledger.entries set amount_minor = 1 where id = ''' || :'reversal_w' || '''::uuid',
  '42501',
  'a reversal entry cannot be edited');

select public.assert_true(
  (select count(*) = 1
     from ledger.entries
    where id = :'reversal_w'::uuid and amount_minor = 250000),
  'the reversal keeps its amount');

-- S12: the audit row names the money as well as the state.
select public.assert_true(
  (select count(*) = 1
          and bool_and(after ->> 'state' = 'processed')
          and bool_and(after ->> 'orderState' = 'refunded')
          and bool_and(after ->> 'earningState' = 'reversed')
          and bool_and(jsonb_array_length(after -> 'reversalEntryIds') = 2)
          and bool_and((after ->> 'revokedEntitlements')::int = 1)
          and bool_and(before ->> 'orderState' = 'fulfilled')
     from admin.audit_log
    where action = 'refund.processed' and target_id = :'refund_w'),
  'the processing audit row records the order, earning and entitlement it changed');

-- S10: a replay writes nothing at all.
select e.revoked_at as revoked_w
from enrolment.entitlements e
join orders.orders o on o.id = e.order_id
where o.reference = 'ord_refundwithdrawn0000002'
\gset

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.process_refund(:'refund_w'::uuid, 'PSK-REFUND-REVERSAL-OTHER') = 'processed'),
  'a replayed processing answers processed');

reset role;

select public.assert_true(
  (select count(*) = 1 and bool_and(provider_reference = 'PSK-REFUND-REVERSAL-W')
     from payments.refunds where id = :'refund_w'::uuid),
  'the replay keeps the first reference');

select public.assert_true(
  (select count(*) = 1
     from admin.audit_log
    where action = 'refund.processed' and target_id = :'refund_w'),
  'the replay writes no second audit row');

select public.assert_true(
  (select count(*) = 2
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundwithdrawn0000002'
      and en.entry_type = 'reversal'),
  'the replay writes no second reversal');

select public.assert_true(
  (select e.revoked_at = :'revoked_w'::timestamptz
     from enrolment.entitlements e
     join orders.orders o on o.id = e.order_id
    where o.reference = 'ord_refundwithdrawn0000002'),
  'the replay does not re-revoke the entitlement');

-- ------------------------------------------------------------ S8/S9: process the available sale
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.process_refund(:'refund_p'::uuid, 'PSK-REFUND-REVERSAL-P') = 'processed'),
  'finance records the available sale''s refund as processed');

reset role;

select public.assert_true(
  (select count(*) = 2
          and bool_and(entry_type = 'reversal' and direction = 'debit')
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundreversal000000001'
      and en.reverses_entry_id is not null),
  'the available sale''s reversal is two debits referencing their originals');

select public.assert_true(
  (select e.state = 'reversed'
     from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.reference = 'ord_refundreversal000000001'),
  'an available earning reads reversed');

select public.assert_true(
  (select state = 'refunded'
     from orders.orders where reference = 'ord_refundreversal000000001'),
  'the available sale''s order reads refunded');

select public.assert_true(
  (select count(*) = 1
          and bool_and(revoked_at is not null and revocation_reason = 'refund')
     from enrolment.entitlements e
     join orders.orders o on o.id = e.order_id
    where o.reference = 'ord_refundreversal000000001'),
  'the available sale''s entitlement is revoked too');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';

select posted_minor as p_posted_after,
       pending_minor as p_pending_after,
       available_minor as p_available_after
from ledger.instructor_balance()
where currency = 'NGN'
\gset

reset role;

select public.assert_true(
  (:'p_posted_after'::bigint = 0
     and :'p_pending_after'::bigint = 0
     and :'p_available_after'::bigint = 0),
  'the available sale''s reversal lowers posted and available by the net');

select public.assert_true(
  (:'p_available_after'::bigint = :'p_available_before'::bigint - 1000000),
  'the available sale''s available falls by exactly the net');

-- S12: the finance total agrees with the append-only rows.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select posted_minor as fb_twenty
from ledger.finance_balances('NGN')
where owner_account_id = '00000000-0000-0000-0000-000000000020'
\gset

reset role;

select public.assert_true(
  (:'fb_twenty'::bigint = -1000000),
  'finance_balances reads the same negative figure the instructor reads');

select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor
                   else -en.amount_minor end) = -1000000
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.owner_account_id = '00000000-0000-0000-0000-000000000020'),
  'the entries themselves sum to the balance that was read');

-- ------------------------------------------------------------ the step's arithmetic holds
select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');

select public.assert_true(
  (select count(*) = 2
          and bool_and(state = 'processed')
          and bool_and(processed_at is not null)
     from payments.refunds
    where order_id in (
      select id from orders.orders
      where reference in ('ord_refundwithdrawn0000002', 'ord_refundreversal000000001')
    )),
  'both refunds of this suite are processed');

select public.assert_true(
  (select count(*) = 0 from payments.refunds where state in ('requested', 'approved')),
  'no refund is left open');
