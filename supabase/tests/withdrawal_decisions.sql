-- Withdrawal decisions, payouts and failures (P11-5 slice C, SN-WDR-001 §4.3, §7 S6–S10).
--
-- Runs after withdrawal_requests.sql, whose rows this suite decides: account 2 (profile a2) holds a
-- 500000 request and a 767500 request, posted is 1395000 and pending 127500. Account 11 is the
-- finance controller (ledger_balances.sql). `public.assert_true` is defined by rls_smoke.sql and
-- `public.assert_raises` by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/withdrawal_decisions.sql

select public.assert_true(
  (select count(*) = 2
          and bool_and(state = 'requested')
          and sum(amount_minor) = 1267500
     from ledger.withdrawals),
  'the suite starts from the two requested withdrawals slice B left behind');

select public.assert_true(
  (select count(*) = 1 from identity.role_assignments
    where account_id = '00000000-0000-0000-0000-000000000011' and role = 'finance'),
  'account 11 is the finance controller this suite decides with');

-- A test helper: the functions are called under `authenticated`, which cannot read the table, so the
-- row ids are resolved by the owner here. `p_state` disambiguates the rows that share an amount.
create or replace function public.withdrawal_id(p_amount bigint, p_state text default null)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from ledger.withdrawals
  where amount_minor = p_amount
    and (p_state is null or state = p_state::ledger.withdrawal_state)
  order by requested_at desc, id
  limit 1;
$$;

grant execute on function public.withdrawal_id(bigint, text) to authenticated;

-- ------------------------------------------------------------ S6: who may decide
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select ledger.decide_withdrawal(
      public.withdrawal_id(500000, 'requested'), true)$$,
  '42501',
  'an instructor cannot decide a withdrawal');

reset role;

-- D14: the requester cannot approve their own money even holding a finance role.
insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000002', 'finance');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $$select ledger.decide_withdrawal(
      public.withdrawal_id(500000, 'requested'), true)$$,
  '42501',
  'a finance officer cannot decide their own withdrawal');

reset role;

delete from identity.role_assignments
where account_id = '00000000-0000-0000-0000-000000000002' and role = 'finance';

-- ------------------------------------------------------------ F33: approve and reject
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.decide_withdrawal(
      public.withdrawal_id(500000, 'requested'), true) = 'approved'),
  'finance approves the 500000 request');

reset role;

select public.assert_true(
  (select state = 'approved'
          and decided_by = '00000000-0000-0000-0000-000000000011'
          and decided_at is not null
          and decision_reason is null
     from ledger.withdrawals where amount_minor = 500000),
  'the approved row records who decided and when, with no reason');

select public.assert_true(
  (select count(*) = 1
          and bool_and(actor_account_id = '00000000-0000-0000-0000-000000000011')
          and bool_and(before ->> 'state' = 'requested')
          and bool_and(after ->> 'state' = 'approved')
     from admin.audit_log where action = 'withdrawal.approved'),
  'the approval writes one audit row with the transition');

-- S6: a second decision on a decided row is a conflict, not an overwrite.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select ledger.decide_withdrawal(
      public.withdrawal_id(500000, 'approved'), false, 'late')$$,
  '23505',
  'a second decision on a decided withdrawal is refused');

-- F33: a rejection needs a reason, and the reason is what the instructor is told.
select public.assert_raises(
  $$select ledger.decide_withdrawal(
      public.withdrawal_id(767500), false)$$,
  '22023',
  'a rejection without a reason is refused');

select public.assert_true(
  (select ledger.decide_withdrawal(
      public.withdrawal_id(767500), false,
      '  Account name does not match  ') = 'rejected'),
  'finance rejects the 767500 request with a reason');

reset role;

select public.assert_true(
  (select state = 'rejected' and decision_reason = 'Account name does not match'
     from ledger.withdrawals where amount_minor = 767500),
  'the rejection stores the reason, trimmed');

select public.assert_true(
  (select count(*) = 2
          and bool_and(account_id = '00000000-0000-0000-0000-000000000002')
          and bool_and(kind = 'withdrawal_notice')
          and bool_and(link_path = '/instructor/withdrawals')
     from notify.notifications
    where kind = 'withdrawal_notice'),
  'each decision writes one in-app notice for the instructor');

select public.assert_true(
  (select count(*) = 1 and bool_and(body like '%Account name does not match%')
     from notify.notifications
    where kind = 'withdrawal_notice' and title = 'Withdrawal rejected'),
  'the rejection notice carries the reason');

-- ------------------------------------------------------------ S7: no payout before approval
-- The rejection released its reservation, so 767500 is available again and a third request fits.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select ledger.request_withdrawal(500000, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'the rejected reservation was released, so a new request fits');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select ledger.record_payout(
      public.withdrawal_id(500000, 'requested'), 'TRF-000', 'bank_transfer')$$,
  '42501',
  'a payout on an unapproved request is refused');

select public.assert_raises(
  $$select ledger.fail_payout(
      public.withdrawal_id(500000, 'requested'), 'no approval')$$,
  '42501',
  'a failure on an unapproved request is refused');

reset role;

select public.assert_true(
  (select count(*) = 0
     from ledger.entries en join ledger.withdrawals w on w.id = en.withdrawal_id),
  'neither refusal wrote a ledger entry');

select public.assert_true(
  (select state = 'requested' from ledger.withdrawals
    where state = 'requested' and amount_minor = 500000),
  'the unapproved request is still waiting for a decision');

-- ------------------------------------------------------------ F34: the recorded payout
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.record_payout(
      public.withdrawal_id(500000, 'approved'),
      '  TRF-100 ', 'bank_transfer') is not null),
  'finance records the payout of the approved 500000 request');

reset role;

select public.assert_true(
  (select state = 'paid'
          and payout_reference = 'TRF-100'
          and payout_method = 'bank_transfer'
          and paid_at is not null
     from ledger.withdrawals where amount_minor = 500000 and state = 'paid'),
  'the paid row carries its reference, method and instant');

select public.assert_true(
  (select count(*) = 1
          and bool_and(entry_type = 'payout')
          and bool_and(direction = 'debit')
          and bool_and(amount_minor = 500000)
          and bool_and(currency = 'NGN')
     from ledger.entries
    where withdrawal_id = public.withdrawal_id(500000, 'paid')),
  'the payout writes exactly one debit entry carrying the withdrawal id');

-- D11: the oldest available earnings became withdrawn, and no pending or reversed one moved.
select public.assert_true(
  (select count(*) = 3 and bool_and(e.state = 'withdrawn')
     from ledger.earnings e
    where e.id in (
      select e2.id from ledger.earnings e2
      join orders.orders o on o.id = e2.order_id
      where o.idempotency_key in ('settlement-key-c', 'settlement-key-a', 'withdrawal-key-fund')
    )),
  'the three oldest available earnings became withdrawn, in available_at order');

select public.assert_true(
  (select bool_and(state = 'available')
     from ledger.earnings e
    where e.id in (
      select e2.id from ledger.earnings e2
      join orders.orders o on o.id = e2.order_id
      where o.idempotency_key in ('ledger-balances-key-one', 'settlement-key-f')
    )),
  'the newer available earnings stay available, because FIFO stops when the payout is covered');

select public.assert_true(
  (select bool_and(state <> 'withdrawn')
     from ledger.earnings e
    where e.state in ('pending', 'reversed')),
  'no pending or reversed earning was marked withdrawn');

select public.assert_true(
  (select count(*) = 1
          and bool_and(before ->> 'state' = 'approved')
          and bool_and(after ->> 'state' = 'paid')
          and bool_and(after ->> 'payoutReference' = 'TRF-100')
          and bool_and((after ->> 'earningsWithdrawn')::int = 3)
     from admin.audit_log where action = 'withdrawal.paid'),
  'the payout writes one audit row naming the reference and the earnings it consumed');

select public.assert_true(
  (select count(*) = 1 and bool_and(body like '%TRF-100%')
     from notify.notifications
    where kind = 'withdrawal_notice' and title = 'Withdrawal paid'),
  'the payout notifies the instructor in-app');

-- The debit is the only thing that moved posted: 1395000 − 500000.
select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor
                   else -en.amount_minor end) = 895000
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.kind = 'instructor_payable'),
  'the payout debit leaves the posted balance at 895000');

-- ------------------------------------------------------------ S10: a replay changes nothing
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.record_payout(
      public.withdrawal_id(500000, 'paid'),
      'TRF-OTHER', 'cash') is null),
  'a replayed payout is a no-op');

reset role;

select public.assert_true(
  (select count(*) = 1 from ledger.entries
    where withdrawal_id = public.withdrawal_id(500000, 'paid')),
  'the replay wrote no second entry');

select public.assert_true(
  (select payout_reference = 'TRF-100' and payout_method = 'bank_transfer'
     from ledger.withdrawals where amount_minor = 500000 and state = 'paid'),
  'the replay did not rewrite the reference the recording made');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log where action = 'withdrawal.paid'),
  'the replay wrote no second audit row');

-- SN-BR-603's shape: one payout reference maps to one withdrawal.
begin;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select ledger.decide_withdrawal(
  public.withdrawal_id(500000, 'requested'), true);

select public.assert_raises(
  $$select ledger.record_payout(
      public.withdrawal_id(500000, 'approved'),
      'TRF-100', 'bank_transfer')$$,
  '23505',
  'a reference already used by another withdrawal is refused');

rollback;

-- ------------------------------------------------------------ F35: the failed payout
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.decide_withdrawal(
      public.withdrawal_id(500000, 'requested'),
      true) = 'approved'),
  'finance approves the third request');

select public.assert_raises(
  $$select ledger.fail_payout(
      public.withdrawal_id(500000, 'approved'),
      '   ')$$,
  '22023',
  'a failure without a reason is refused');

select public.assert_true(
  (select ledger.fail_payout(
      public.withdrawal_id(500000, 'approved'),
      'Bank rejected the transfer') = 'failed'),
  'finance records the failed payout with its reason');

reset role;

select public.assert_true(
  (select state = 'failed' and failure_reason = 'Bank rejected the transfer'
     from ledger.withdrawals where failure_reason is not null),
  'the failed row stores the reason');

select public.assert_true(
  (select count(*) = 0 from ledger.entries
    where withdrawal_id = (select id from ledger.withdrawals where state = 'failed')),
  'a failed payout writes no ledger entry');

select public.assert_true(
  (select count(*) = 1
          and bool_and(before ->> 'state' = 'approved')
          and bool_and(after ->> 'state' = 'failed')
          and bool_and(after ->> 'failureReason' = 'Bank rejected the transfer')
     from admin.audit_log where action = 'withdrawal.failed'),
  'the failure writes one audit row with the reason');

select public.assert_true(
  (select count(*) = 1 and bool_and(body like '%Bank rejected the transfer%')
     from notify.notifications
    where kind = 'withdrawal_notice' and title = 'Withdrawal failed'),
  'the failure notice carries the reason');

-- S10: a replay against a failed row changes nothing.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_true(
  (select ledger.fail_payout(
      public.withdrawal_id(500000, 'failed'), 'again') = 'failed'),
  'a replayed failure is a no-op');

reset role;

select public.assert_true(
  (select failure_reason = 'Bank rejected the transfer'
     from ledger.withdrawals where state = 'failed'),
  'the replay did not rewrite the reason');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log where action = 'withdrawal.failed'),
  'the replay wrote no second audit row');

-- D12: the release is arithmetic — the money never left, so posted never moved for the failure.
select public.assert_true(
  (select sum(case when en.direction = 'credit' then en.amount_minor
                   else -en.amount_minor end) = 895000
     from ledger.entries en
     join ledger.accounts a on a.id = en.account_id
    where a.kind = 'instructor_payable'),
  'the failure left the posted balance where the payout put it');

-- The released reservation is spendable again: 895000 − 127500 pending = 767500 available.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_true(
  (select ledger.request_withdrawal(767500, '00000000-0000-0000-0000-0000000000b1')
          is not null),
  'a failed payout releases its reservation, so the whole available balance can be requested');

reset role;

-- A state that is neither approved nor requested cannot be paid or failed.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';

select public.assert_raises(
  $$select ledger.record_payout(
      public.withdrawal_id(767500, 'rejected'), 'TRF-200', 'bank_transfer')$$,
  '23514',
  'a rejected withdrawal cannot be paid');

select public.assert_raises(
  $$select ledger.fail_payout(public.withdrawal_id(767500, 'rejected'), 'x')$$,
  '23514',
  'a rejected withdrawal cannot fail a payout');

reset role;

-- ------------------------------------------------------------ S1: no browser path
set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select ledger.decide_withdrawal('00000000-0000-0000-0000-000000000000'::uuid, true)$$,
  '42501',
  'anon cannot decide');

select public.assert_raises(
  $$select ledger.record_payout('00000000-0000-0000-0000-000000000000'::uuid, 'x', 'y')$$,
  '42501',
  'anon cannot record a payout');

select public.assert_raises(
  $$select ledger.fail_payout('00000000-0000-0000-0000-000000000000'::uuid, 'x')$$,
  '42501',
  'anon cannot record a failure');

reset role;

-- ------------------------------------------------------------ the arithmetic still sums
select public.assert_true(
  (select bool_and(gross_minor = commission_minor + net_minor) from ledger.earnings),
  'gross = commission + net still holds on every earning');

select public.assert_true(
  (select count(*) = 3 from ledger.withdrawals
    where state in ('paid', 'rejected', 'failed')),
  'the suite leaves one paid, one rejected and one failed withdrawal behind');

select public.assert_true(
  (select count(*) = 1 and sum(amount_minor) = 767500 from ledger.withdrawals
    where state = 'requested'),
  'and one open request for the whole available balance');
