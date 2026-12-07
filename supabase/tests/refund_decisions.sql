-- Refund decisions (P11-6 slice C, SN-REF-001 §4.6, §4.9, §6 D8/D9/D15, §7 S5–S7, S10).
--
-- Runs after the refund requests suite and reads the one `requested` row it leaves (refund A). It
-- builds three more rows through the guarded functions: a second learner order, a learner who is also
-- a finance officer's own order (for the self-decision refusal), and the foreign-owner order slice B
-- created. Account 1 asks, 3 asks on their own order, 11 is the finance controller, 4 the admin and
-- 6 the course manager (who holds no finance role).
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/refund_decisions.sql

-- ---------------------------------------------------------------- fixtures
-- The self-decision order belongs to the finance officer, so account 11 can request a refund they
-- must then be refused the right to decide.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000e5', 'refund-self-decision', 'Refund Self Decision',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, paid_at)
values
  ('ord_refundselfdecision0001', '00000000-0000-0000-0000-000000000011',
   '00000000-0000-0000-0000-0000000000e5', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-self', now() + interval '30 minutes', now() - interval '2 days');

insert into enrolment.course_progress
  (account_id, course_id, completed_lessons, total_lessons, percent)
values
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000e5', 0, 10, 0);

-- The row the requests suite left behind: the target of the approve → process path.
select r.id as refund_a
from payments.refunds r
join orders.orders o on o.id = r.order_id
where o.reference = 'ord_refundrequest00000000004'
  and r.state = 'requested'
\gset

select public.assert_true(
  (select count(*) = 1 from payments.refunds where state = 'requested'),
  'the suite starts from the one requested refund the requests suite leaves');

-- ------------------------------------------------------------ S5: only finance decides
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  'select payments.decide_refund(''' || :'refund_a' || '''::uuid, true, null)',
  '42501',
  'a learner cannot decide their own refund');

select public.assert_raises(
  'select payments.process_refund(''' || :'refund_a' || '''::uuid, ''PSK-1'')',
  '42501',
  'a learner cannot process a refund');

select public.assert_raises(
  'select payments.fail_refund(''' || :'refund_a' || '''::uuid, ''declined'')',
  '42501',
  'a learner cannot record a failure');

select public.assert_raises(
  'select count(*) from payments.finance_refunds()',
  '42501',
  'a learner cannot read the finance queue');

-- The course manager is staff but not finance.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

select public.assert_raises(
  'select payments.decide_refund(''' || :'refund_a' || '''::uuid, true, null)',
  '42501',
  'course_manager holds no finance role to decide with');

reset role;

-- ------------------------------------------------------------ S5: the requester cannot decide
-- Account 11 is finance and also a learner: their own refund is requested through the same guarded
-- write, and deciding it is refused.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.request_refund('ord_refundselfdecision0001', 'Bought it twice') is not null),
  'a finance officer may request a refund on their own order');

reset role;

select r.id as refund_c
from payments.refunds r
join orders.orders o on o.id = r.order_id
where o.reference = 'ord_refundselfdecision0001'
\gset

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  'select payments.decide_refund(''' || :'refund_c' || '''::uuid, true, null)',
  '42501',
  'a finance officer cannot decide their own refund');

-- S7: a requested row is not processed.
select public.assert_raises(
  'select payments.process_refund(''' || :'refund_c' || '''::uuid, ''PSK-1'')',
  '42501',
  'a requested refund is refused processing until approved');

reset role;

-- ------------------------------------------------------------ S5: approve (F10)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.decide_refund(:'refund_a'::uuid, true, null) = 'approved'),
  'finance approves the requested refund');

reset role;

select public.assert_true(
  (select state = 'approved'
          and decided_by = '00000000-0000-0000-0000-000000000011'
          and decided_at is not null
          and decision_reason is null
     from payments.refunds where id = :'refund_a'::uuid),
  'the approval records its actor and instant and no reason');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000011')
          and bool_and(correlation_id = target_id)
          and bool_and(before ->> 'state' = 'requested')
          and bool_and(after ->> 'state' = 'approved')
          and bool_and((after ->> 'amountMinor')::bigint = 1250000)
          and bool_and(after ->> 'orderReference' = 'ord_refundrequest00000000004')
          and bool_and(after ->> 'decisionReason' is null)
     from admin.audit_log where action = 'refund.approved'),
  'the approval writes one audit row with the actor, the states and the order');

select public.assert_true(
  (select count(*) = 1
          and bool_and(kind = 'refund_notice')
          and bool_and(title = 'Refund approved')
          and bool_and(link_path = '/dashboard/purchases/ord_refundrequest00000000004')
     from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000001'
      and kind = 'refund_notice'),
  'the learner is told of the approval in-app');

-- S6: a second decision is a conflict, and the first one survives.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_refusal(
  'select payments.decide_refund(''' || :'refund_a' || '''::uuid, false, ''Changed our mind'')',
  '23505',
  '%approved%',
  'a second decision on a decided refund is refused');

reset role;

select public.assert_true(
  (select state = 'approved'
          and decided_by = '00000000-0000-0000-0000-000000000011'
          and decision_reason is null
     from payments.refunds where id = :'refund_a'::uuid),
  'the refused second decision left the approval untouched');

-- Staff without finance cannot decide a decided row either: the role gate comes first.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

select public.assert_raises(
  'select payments.decide_refund(''' || :'refund_a' || '''::uuid, true, null)',
  '42501',
  'course_manager cannot decide an already approved refund');

select public.assert_raises(
  'select payments.process_refund(''' || :'refund_a' || '''::uuid, ''PSK-1'')',
  '42501',
  'course_manager cannot process an approved refund');

reset role;

-- ------------------------------------------------------------ S10: process, then replay
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.process_refund(:'refund_a'::uuid, 'PSK-REFUND-0001') = 'processed'),
  'finance records the approved refund as processed with its provider reference');

-- S10: a replay changes nothing, not even the reference.
select public.assert_true(
  (select payments.process_refund(:'refund_a'::uuid, 'PSK-REFUND-9999') = 'processed'),
  'a replayed processing answers processed');

reset role;

select public.assert_true(
  (select state = 'processed'
          and processed_at is not null
          and provider_reference = 'PSK-REFUND-0001'
          and decided_by = '00000000-0000-0000-0000-000000000011'
     from payments.refunds where id = :'refund_a'::uuid),
  'the processed row keeps its decision and the first reference');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000011')
          and bool_and(before ->> 'state' = 'approved')
          and bool_and(after ->> 'state' = 'processed')
          and bool_and(after ->> 'providerReference' = 'PSK-REFUND-0001')
     from admin.audit_log where action = 'refund.processed'),
  'the processing writes one audit row and the replay writes none');

select public.assert_true(
  (select count(*) = 2
          and bool_and(kind = 'refund_notice')
     from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000001'
      and kind = 'refund_notice'),
  'the learner is told of the processing once');

-- A processed refund cannot be marked failed.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_refusal(
  'select payments.fail_refund(''' || :'refund_a' || '''::uuid, ''Too late'')',
  '23514',
  '%processed%',
  'a processed refund cannot be recorded as failed');

reset role;

-- ------------------------------------------------------------ S7: a rejection needs a reason
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select payments.request_refund('ord_refundeligible0000000001', 'Wrong course') is not null),
  'a second order inside the policy is requested');

reset role;

select r.id as refund_b
from payments.refunds r
join orders.orders o on o.id = r.order_id
where o.reference = 'ord_refundeligible0000000001'
\gset

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_refusal(
  'select payments.decide_refund(''' || :'refund_b' || '''::uuid, false, ''   '')',
  '22023',
  null,
  'a rejection without a reason is refused');

select public.assert_true(
  (select payments.decide_refund(:'refund_b'::uuid, false, 'Outside the stated policy') = 'rejected'),
  'finance rejects the refund with its reason');

-- S7: a rejected row cannot be processed.
select public.assert_refusal(
  'select payments.process_refund(''' || :'refund_b' || '''::uuid, ''PSK-2'')',
  '42501',
  null,
  'a rejected refund is refused processing');

-- The admin may decide the finance officer's own request.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_true(
  (select payments.decide_refund(:'refund_c'::uuid, false, 'Exercise: self-requested') = 'rejected'),
  'the admin rejects the finance officer''s own request');

reset role;

select public.assert_true(
  (select state = 'rejected'
          and decided_by = '00000000-0000-0000-0000-000000000011'
          and decision_reason = 'Outside the stated policy'
     from payments.refunds where id = :'refund_b'::uuid),
  'the rejection records its actor, instant and reason');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000011')
          and bool_and(before ->> 'state' = 'requested')
          and bool_and(after ->> 'state' = 'rejected')
          and bool_and(after ->> 'decisionReason' = 'Outside the stated policy')
     from admin.audit_log
    where action = 'refund.rejected' and target_id = :'refund_b'),
  'the rejection writes one audit row with its reason');

select public.assert_true(
  (select count(*) = 3
          and bool_and(kind = 'refund_notice')
     from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000001'
      and kind = 'refund_notice'),
  'the learner hears the rejection, third notice on that account');

select public.assert_true(
  (select count(*) = 1 and bool_and(title = 'Refund rejected' and body like '%Exercise: self-requested%')
     from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000011'
      and kind = 'refund_notice'),
  'the admin''s rejection tells the requester why');

-- ------------------------------------------------------------ D9: a failure keeps the approval
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_true(
  (select payments.request_refund('ord_refundforeignowner000007', 'Course withdrawn') is not null),
  'the order''s own learner requests a refund');

reset role;

select r.id as refund_d
from payments.refunds r
join orders.orders o on o.id = r.order_id
where o.reference = 'ord_refundforeignowner000007'
\gset

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.decide_refund(:'refund_d'::uuid, true, null) = 'approved'),
  'finance approves the third refund');

select public.assert_refusal(
  'select payments.fail_refund(''' || :'refund_d' || '''::uuid, ''  '')',
  '22023',
  null,
  'a failure without a reason is refused');

select public.assert_true(
  (select payments.fail_refund(
     :'refund_d'::uuid, 'Provider declined: insufficient merchant float'
   ) = 'approved'),
  'a failed attempt leaves the refund approved');

reset role;

select public.assert_true(
  (select state = 'approved' and processed_at is null and provider_reference is null
     from payments.refunds where id = :'refund_d'::uuid),
  'the failure moved neither the state nor the processing facts');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000011')
          and bool_and(before ->> 'state' = 'approved')
          and bool_and(after ->> 'state' = 'approved')
          and bool_and(after ->> 'failureReason' = 'Provider declined: insufficient merchant float')
     from admin.audit_log where action = 'refund.failed'),
  'the failure writes one audit row with its reason');

-- D9/D15: no entry and no notice — the approval stands and the attempt is repeatable.
select public.assert_true(
  (select count(*) = 0
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundforeignowner000007'),
  'a failed attempt writes no ledger entry');

select public.assert_true(
  (select count(*) = 1 and bool_and(title = 'Refund approved')
     from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000003'
      and kind = 'refund_notice'),
  'a failure writes no notice; the learner has only the approval');

-- The same approved row is processed once the provider succeeds.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select payments.process_refund(:'refund_d'::uuid, 'PSK-REFUND-0002') = 'processed'),
  'the approved refund is processed after its failed attempt');

reset role;

select public.assert_true(
  (select count(*) = 2
          and bool_and(title in ('Refund approved', 'Refund processed'))
     from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000003'
      and kind = 'refund_notice'),
  'the learner hears the processing after the approval');

-- ------------------------------------------------------------ S5: an unknown id is not_found
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select payments.decide_refund('00000000-0000-0000-0000-0000000000ff', true, null)$$,
  'P0002',
  'an unknown refund id is refused not_found by decide');

select public.assert_raises(
  $$select payments.process_refund('00000000-0000-0000-0000-0000000000ff', 'PSK-3')$$,
  'P0002',
  'an unknown refund id is refused not_found by process');

select public.assert_raises(
  $$select payments.fail_refund('00000000-0000-0000-0000-0000000000ff', 'declined')$$,
  'P0002',
  'an unknown refund id is refused not_found by fail');

-- ------------------------------------------------------------ the finance queue
select public.assert_true(
  (select count(*) = 4 from payments.finance_refunds()),
  'finance reads every refund in the queue');

select public.assert_true(
  (select count(*) = 2 and bool_and(state = 'processed')
     from payments.finance_refunds('processed')),
  'the queue filters by state');

select public.assert_true(
  (select count(*) = 2 and bool_and(state = 'rejected')
     from payments.finance_refunds('rejected')),
  'the queue filters rejected refunds too');

select public.assert_true(
  (select count(*) = 0 from payments.finance_refunds('approved')),
  'no refund is left open after the suite');

select public.assert_true(
  (select bool_and(amount_minor = 1250000)
          and bool_and(currency = 'NGN')
          and bool_and(order_reference is not null)
          and bool_and(course_title is not null)
     from payments.finance_refunds()),
  'each queue row names the order and its course with the order''s amount');

select public.assert_true(
  (select learner_account_id = '00000000-0000-0000-0000-000000000001'
          and learner_display_name is not null
          and provider_reference = 'PSK-REFUND-0001'
          and progress_percent = 0
     from payments.finance_refunds()
    where order_reference = 'ord_refundrequest00000000004'),
  'the queue shows the learner, the reference and the policy''s progress figure');

select public.assert_refusal(
  $$select * from payments.finance_refunds(null, 0)$$,
  '22023',
  null,
  'a page of zero rows is refused');

select public.assert_refusal(
  $$select * from payments.finance_refunds(null, 201)$$,
  '22023',
  null,
  'a page above the bound is refused');

reset role;

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select count(*) from payments.finance_refunds()$$,
  '42501',
  'anon cannot read the finance queue');

select public.assert_raises(
  $$select payments.decide_refund('00000000-0000-0000-0000-0000000000ff', true, null)$$,
  '42501',
  'anon cannot execute decide');

select public.assert_raises(
  $$select payments.process_refund('00000000-0000-0000-0000-0000000000ff', 'PSK-4')$$,
  '42501',
  'anon cannot execute process');

select public.assert_raises(
  $$select payments.fail_refund('00000000-0000-0000-0000-0000000000ff', 'declined')$$,
  '42501',
  'anon cannot execute fail');

select public.assert_raises(
  $$select count(*) from payments.refunds$$,
  '42501',
  'anon still cannot select the refunds table');

reset role;

-- ------------------------------------------------------------ S12: the step's arithmetic holds
select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');

select public.assert_true(
  (select count(*) = 4
          and count(*) filter (where state = 'processed') = 2
          and count(*) filter (where state = 'rejected') = 2
     from payments.refunds),
  'the suite leaves four decided refunds and no open row');

select public.assert_true(
  (select count(*) = 0
     from payments.refunds
    where state in ('requested', 'approved')),
  'no refund of this suite is left open');
