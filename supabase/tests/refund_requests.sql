-- Refund requests (P11-6 slice B, SN-REF-001 §4.1–§4.2, §6 D1–D7, §7 S1–S5).
--
-- Runs after the withdrawal reads suite and builds its own fixtures, so no earlier order, balance or
-- count moves: four paid courses with their own progress rows, seven orders and one earning.
-- Account 1 is the learner who asks, account 2 the instructor who owns the courses, account 3 a
-- second learner, and account 11 the finance controller (ledger_balances.sql). `public.assert_true`
-- is defined by rls_smoke.sql, `public.assert_raises` by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/refund_requests.sql

-- ---------------------------------------------------------------- fixtures
-- Four paid courses, because progress is per learner and course: one order per policy scenario needs
-- one course each. A fifth order reuses the first course's order with a state that is not refundable.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000e1', 'refund-eligible', 'Refund Eligible',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000e2', 'refund-window-passed', 'Refund Window Passed',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000e3', 'refund-progress-passed', 'Refund Progress Passed',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, currency, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000e4', 'refund-request-target', 'Refund Request Target',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2',
       'paid', 1250000, 'NGN', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

-- One order per scenario. `paid_at` is what the window is measured from, so every settled order
-- carries it; the `refunded` and `created` orders exist to prove the state gate comes first.
insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at, paid_at)
values
  ('ord_refundeligible0000000001', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e1', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-eligible', now() + interval '30 minutes', now() - interval '5 days'),
  ('ord_refundwindow000000000002', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e2', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-window', now() + interval '30 minutes', now() - interval '10 days'),
  ('ord_refundprogress0000000003', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e3', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-progress', now() + interval '30 minutes', now() - interval '2 days'),
  ('ord_refundrequest00000000004', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e4', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-request', now() + interval '30 minutes', now() - interval '2 days'),
  ('ord_refundalreadydone0000005', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e1', 'refunded', 1250000, 'NGN', 2500,
   'refund-key-refunded', now() + interval '30 minutes', now() - interval '20 days'),
  ('ord_refundcreated00000000006', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-0000000000e1', 'created', 1250000, 'NGN', 2500,
   'refund-key-created', now() + interval '30 minutes', null),
  ('ord_refundforeignowner000007', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-0000000000e4', 'fulfilled', 1250000, 'NGN', 2500,
   'refund-key-foreign', now() + interval '30 minutes', now() - interval '2 days');

-- The progress the policy reads: inside the limit, inside it again, over it, and none at all.
insert into enrolment.course_progress
  (account_id, course_id, completed_lessons, total_lessons, percent)
values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 1, 10, 10),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e2', 1, 10, 10),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e3', 10, 10, 100),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e4', 0, 10, 0);

-- The sale's earning, so S12 can prove a request marks no earning and writes no entry.
insert into ledger.earnings
  (instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
   commission_rate_bps, currency, state)
select '00000000-0000-0000-0000-0000000000a2', o.id, 1250000, 250000, 1000000,
       2500, 'NGN', 'pending'
from orders.orders o
where o.reference = 'ord_refundrequest00000000004';

select public.assert_true(
  (select count(*) = 0 from payments.refunds),
  'no refund exists before this suite asks for one');

-- A refusal helper that keeps the DETAIL: `assert_raises` proves the SQLSTATE, and the policy's
-- reason lives in the detail, which the surfaces show. It is not security definer, so the dynamic
-- SQL runs as the role the suite set — `authenticated`, with its claim.
create or replace function public.assert_refusal(
  p_sql text,
  p_state text,
  p_detail_like text,
  p_message text
)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_state text;
  v_detail text;
begin
  begin
    execute p_sql;
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_detail = pg_exception_detail;
  end;

  if v_state is distinct from p_state then
    raise exception 'ASSERT FAILED: % (SQLSTATE %, wanted %)',
      p_message, coalesce(v_state, 'none'), p_state;
  end if;

  if p_detail_like is not null
     and (v_detail is null or v_detail not like p_detail_like) then
    raise exception 'ASSERT FAILED: % (detail % does not contain %)',
      p_message, coalesce(v_detail, 'none'), p_detail_like;
  end if;
end;
$$;

grant execute on function public.assert_refusal(text, text, text, text) to authenticated;

-- ------------------------------------------------------------ F10: the policy read
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select eligible and reason is null
          and amount_minor = 1250000
          and currency = 'NGN'
          and progress_percent = 10
          and window_days = 7
          and max_progress_percent = 30
          and refund_id is null
          and refund_state is null
     from payments.refund_eligibility('ord_refundeligible0000000001')),
  'an order inside the window and the progress limit is eligible, with the policy figures');

-- S3: the window, measured from the order's own paid instant and the console's setting.
select public.assert_true(
  (select not eligible and reason = 'outside_window'
     from payments.refund_eligibility('ord_refundwindow000000000002')),
  'a paid order past refund_window_days answers outside_window');

select public.assert_true(
  (select not eligible and reason = 'progress_exceeds_policy' and progress_percent = 100
     from payments.refund_eligibility('ord_refundprogress0000000003')),
  'an order above refund_max_progress_percent answers progress_exceeds_policy');

select public.assert_true(
  (select not eligible and reason = 'order_not_refundable'
     from payments.refund_eligibility('ord_refundalreadydone0000005')),
  'a refunded order is not refundable');

-- S2: a learner's foreign reference answers not_found, never that the order exists.
select public.assert_raises(
  $$select * from payments.refund_eligibility('ord_refundforeignowner000007')$$,
  'P0002',
  'a learner reading another learner''s order is refused not_found');

-- Staff may read any order; account 11 holds `finance`.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select eligible and amount_minor = 1250000
     from payments.refund_eligibility('ord_refundforeignowner000007')),
  'a finance officer reads another learner''s order through the guarded read');

reset role;

-- ------------------------------------------------------------ S3: the write refuses the same policy
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_refusal(
  $$select payments.request_refund('ord_refundwindow000000000002', 'Changed my mind')$$,
  '23514',
  '%outside_window%',
  'a request outside the window is refused with its reason');

select public.assert_refusal(
  $$select payments.request_refund('ord_refundprogress0000000003', 'Changed my mind')$$,
  '23514',
  '%progress_exceeds_policy%',
  'a request past the progress limit is refused with its reason');

select public.assert_refusal(
  $$select payments.request_refund('ord_refundcreated00000000006', 'Changed my mind')$$,
  '23514',
  '%order_not_refundable%',
  'an order that was never paid is refused');

select public.assert_refusal(
  $$select payments.request_refund('ord_refundalreadydone0000005', 'Changed my mind')$$,
  '23514',
  '%order_not_refundable%',
  'an order already refunded is refused');

select public.assert_refusal(
  $$select payments.request_refund('ord_refundrequest00000000004', '   ')$$,
  '22023',
  null,
  'a request without a reason is refused');

select public.assert_refusal(
  $$select payments.request_refund('ord_refundforeignowner000007', 'Changed my mind')$$,
  'P0002',
  null,
  'a request against another learner''s order is refused not_found');

reset role;

select public.assert_true(
  (select count(*) = 0 from payments.refunds),
  'none of the refusals wrote a refund');

select public.assert_true(
  (select count(*) = 0 from admin.audit_log where action = 'refund.requested'),
  'none of the refusals wrote an audit row');

-- ------------------------------------------------------------ F10: the request lands
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select payments.request_refund(
     'ord_refundrequest00000000004', 'The course is not what I expected'
   ) is not null),
  'a request inside the policy is accepted');

reset role;

-- SN-BR-602: the amount is the order's own; the caller never supplies one.
select public.assert_true(
  (select count(*) = 1
          and bool_and(amount_minor = 1250000)
          and bool_and(currency = 'NGN')
          and bool_and(state = 'requested')
          and bool_and(requested_by = '00000000-0000-0000-0000-000000000001')
          and bool_and(reason = 'The course is not what I expected')
          and bool_and(requested_at is not null)
          and bool_and(decided_by is null and decided_at is null and decision_reason is null)
          and bool_and(processed_at is null and provider_reference is null)
     from payments.refunds),
  'the request is one requested row carrying the order''s amount and currency');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000001')
          and bool_and(target_type = 'payments.refund')
          and bool_and(correlation_id = target_id)
          and bool_and(before is null)
          and bool_and(after ->> 'state' = 'requested')
          and bool_and((after ->> 'amountMinor')::bigint = 1250000)
          and bool_and(after ->> 'orderReference' = 'ord_refundrequest00000000004')
          and bool_and(after ->> 'reason' = 'The course is not what I expected')
     from admin.audit_log
    where action = 'refund.requested'),
  'one audit row names the actor, the amount, the order and the request''s state');

-- A request is a row, not money: the sale's entries, the earning and the order do not move.
select public.assert_true(
  (select count(*) = 0
     from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.reference = 'ord_refundrequest00000000004'),
  'a request writes no ledger entry');

select public.assert_true(
  (select count(*) = 1 and bool_and(e.state = 'pending')
     from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.reference = 'ord_refundrequest00000000004'),
  'a request leaves the sale''s earning pending');

select public.assert_true(
  (select state = 'fulfilled'
     from orders.orders where reference = 'ord_refundrequest00000000004'),
  'a request leaves the order fulfilled');

-- The read now answers with the open refund, and a second request is refused (D6).
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_true(
  (select not eligible and reason = 'already_requested'
          and refund_state = 'requested' and refund_id is not null
     from payments.refund_eligibility('ord_refundrequest00000000004')),
  'the read answers with the open refund and already_requested');

select public.assert_refusal(
  $$select payments.request_refund('ord_refundrequest00000000004', 'Asking again')$$,
  '23505',
  '%requested%',
  'a second request on an open refund is refused');

reset role;

select public.assert_true(
  (select count(*) = 1 from payments.refunds),
  'the refused second request left the first row untouched');

-- ------------------------------------------------------------ S1: no browser path
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $$select count(*) from payments.refunds$$,
  '42501',
  'authenticated cannot select the refunds table');

select public.assert_raises(
  $sql$insert into payments.refunds
         (order_id, amount_minor, currency, reason, requested_by)
       select id, 100, 'NGN', 'Mine', '00000000-0000-0000-0000-000000000001'
       from orders.orders where reference = 'ord_refundeligible0000000001'$sql$,
  '42501',
  'authenticated cannot insert a refund of its own choosing');

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select payments.request_refund('ord_refundeligible0000000001', 'Changed my mind')$$,
  '42501',
  'anon cannot execute the request function');

select public.assert_raises(
  $$select * from payments.refund_eligibility('ord_refundeligible0000000001')$$,
  '42501',
  'anon cannot execute the policy read');

select public.assert_raises(
  $$select count(*) from payments.refunds$$,
  '42501',
  'anon cannot select the refunds table');

reset role;

-- ------------------------------------------------------------ SN-BR-610: the ceiling and D1
-- The trigger is written now even though only slice C reaches `processed`. A part refund is refused
-- by D1, and two processed rows for one order exceed what was paid.
select public.assert_raises(
  $sql$insert into payments.refunds
         (order_id, amount_minor, currency, reason, requested_by, state, processed_at)
       select id, 1200000, 'NGN', 'A part of it',
              '00000000-0000-0000-0000-000000000001', 'processed', now()
       from orders.orders where reference = 'ord_refundcreated00000000006'$sql$,
  '23514',
  'a refund that is not the whole paid amount is refused');

insert into payments.refunds
  (order_id, amount_minor, currency, reason, requested_by, state, processed_at,
   decided_by, decided_at, decision_reason)
select id, 1250000, 'NGN', 'The whole sale',
       '00000000-0000-0000-0000-000000000001', 'processed', now(),
       '00000000-0000-0000-0000-000000000011', now(), 'Approved for the exercise'
from orders.orders where reference = 'ord_refundcreated00000000006';

select public.assert_raises(
  $sql$insert into payments.refunds
         (order_id, amount_minor, currency, reason, requested_by, state, processed_at,
          decided_by, decided_at, decision_reason)
       select id, 1250000, 'NGN', 'The whole sale again',
              '00000000-0000-0000-0000-000000000001', 'processed', now(),
              '00000000-0000-0000-0000-000000000011', now(), 'Approved for the exercise'
       from orders.orders where reference = 'ord_refundcreated00000000006'$sql$,
  '23514',
  'a second processed refund exceeds the paid amount');

-- The trigger's fixtures are this suite's own; they go so slice C starts from one requested row.
delete from payments.refunds where state = 'processed';

select public.assert_true(
  (select count(*) = 0 from payments.refunds where state = 'processed'),
  'the ceiling fixtures were removed');

-- ------------------------------------------------------------ S12: nothing else moves
select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');

select public.assert_true(
  (select count(*) = 1 and bool_and(state = 'requested') from payments.refunds),
  'the suite leaves exactly its one requested refund behind');
