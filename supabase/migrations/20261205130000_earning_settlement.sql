-- P11-4 slice B (SN-SET-001 §4.1–§4.4, §6 D1–D12, §7 S1–S12; SN-FS-PAY-001 §5 F22/F26,
-- §7 SN-BR-601/607, §11 `settlement_days`; SN-DBD-001 §8.3, §12; SN-FS-PAY-001 §13/§14).
--
-- P11-3 derived a balance from `posted − pending − reserved` and read an earning's two settlement
-- columns, and left them writable for exactly this step, but nothing ever moved an earning
-- `pending → available`: every earning a fulfilment wrote stayed pending, so `available` existed only
-- in the suite's own fixtures. This migration adds the one transition: an earning is promotable when
-- it is `pending`, its order is `fulfilled`, and its window has elapsed — `settlement_days` (7, D2)
-- after the order's `paid_at`. `available_at` is stamped as that same instant, not as `now()`, so a
-- late run cannot move a settlement date that has already passed.
--
-- Recorded as a deviation (D5, Q1): SN-BR-601 says balances exist only after the *provider* has
-- settled, and Paystack's transfer schedule is not exposed to us, so the trigger is our contract
-- window instead. Q1 asks the Product Owner whether a provider settlement feed is required.
--
-- The function writes nothing else: no withdrawal (P11-5), no reservation (`reserved` stays zero), no
-- provider call, no refund reversal (P11-6), no reconciliation (P11-7), no `posted` figure and no
-- change to `gross = commission + net`. It never promotes a `withdrawn` or `reversed` earning (D12),
-- and it is closed to every browser role — the job runs as the connection owner, which is the only
-- path the forced-RLS ledger tables are closed to (D1).

create or replace function ledger.promote_earnings(p_limit int default 100)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- D2: the window is the finance policy's, read here rather than hard-coded, so the console's
  -- setting is what the statement already implies.
  v_days int := orders.setting_int('settlement_days', 7);
  -- §14's correlation: one id for the run, shared by every audit row the batch writes.
  v_correlation text := gen_random_uuid()::text;
  v_promoted int;
begin
  -- SN-API-052's 1–500, refused rather than silently clamped (D11).
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023',
      detail = coalesce(p_limit::text, 'null');
  end if;

  with ready as (
    -- D3/D6: the window starts at the order's `paid_at`, and the batch is locked with
    -- `skip locked` so two runs (a manual retry and the schedule) take the next rows rather than
    -- fighting over one. The `order by` is on the instant and then the id, so a page is stable.
    select e.id, e.order_id, e.instructor_profile_id, o.reference, o.paid_at
    from ledger.earnings e
    join orders.orders o on o.id = e.order_id
    where e.state = 'pending'
      and o.state = 'fulfilled'
      and o.paid_at is not null
      and o.paid_at + make_interval(days => v_days) <= now()
    order by o.paid_at, e.id
    limit p_limit
    for update of e skip locked
  ),
  promoted as (
    -- D4: the settlement date is the contract's instant, never the run's.
    update ledger.earnings e
    set state = 'available',
        available_at = r.paid_at + make_interval(days => v_days)
    from ready r
    where e.id = r.id
    returning e.id, e.order_id, e.instructor_profile_id, e.available_at
  ),
  audited as (
    -- §14: one row per earning, in the same transaction as the state change, with the actor null
    -- because the system is the actor and the run's correlation id (D7).
    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    select null, 'earning.settled', 'orders.order', o.reference,
           jsonb_build_object('state', 'pending'),
           jsonb_build_object('state', 'available', 'availableAt', p.available_at),
           v_correlation
    from promoted p
    join orders.orders o on o.id = p.order_id
  ),
  noticed as (
    -- D7: the instructor's news, in-app only — the email copy is still P11-2's Q4.
    insert into notify.notifications (account_id, kind, title, body, link_path)
    select ip.account_id, 'settlement_notice', 'Your earnings are available',
           'The money from ' || o.reference || ' is now available to withdraw.',
           '/instructor/earnings'
    from promoted p
    join orders.orders o on o.id = p.order_id
    join instructor.instructor_profiles ip on ip.id = p.instructor_profile_id
  )
  -- One statement, one transaction (§4.3): a crash mid-batch rolls the whole batch back, and the
  -- `state = 'pending'` predicate is the idempotency, so a replay writes no second audit row and no
  -- second notice.
  select count(*) into v_promoted from promoted;

  return v_promoted;
end;
$$;

revoke all on function ledger.promote_earnings(int) from public;
