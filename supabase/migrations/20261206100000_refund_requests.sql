-- P11-6 slice B (SN-REF-001 §4.1–§4.2, §6 D1–D7, §7 S1–S5; SN-FS-PAY-001 §4 F10, §7 SN-BR-602/610,
-- §11 `refund_window_days`/`refund_max_progress_percent`, §12, §14; SN-DBD-001 §7.4/§12).
--
-- A refund is a row that moves requested → approved → rejected or requested → approved → processed.
-- This slice writes the first state only. Nothing else moves when a learner asks: no ledger entry, no
-- earning state, no order state. A request is not a refund, and the ledger describes money that moved.
--
-- §12's shorthand is served by guarded functions rather than by policies, for the same reason P11-3's
-- reads and P11-5's withdrawals are: the table is forced-RLS with no policy, so no browser role reads
-- or writes it directly. An insert policy would let a browser choose the amount, which SN-BR-602
-- forbids — the amount is the order's own, copied by the function.

create type payments.refund_state as enum
  ('requested', 'approved', 'rejected', 'processed');

-- §7.4's columns, less `payment_id` (D5: `payments.payments` was never built, so the refund joins the
-- order and the provider reference the order already carries), plus D4's four: the decision's actor,
-- instant and reason, and `created_at` beside the request's own instant.
create table payments.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders.orders (id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  -- The learner's reason for asking. F10's validation is the policy, but the console has to show why
  -- the request was made, so an empty one is refused rather than stored.
  reason text not null check (char_length(btrim(reason)) between 1 and 1000),
  requested_by uuid not null references identity.accounts (id) on delete restrict,
  requested_at timestamptz not null default now(),
  state payments.refund_state not null default 'requested',
  decided_by uuid references identity.accounts (id) on delete set null,
  decided_at timestamptz,
  decision_reason text,
  processed_at timestamptz,
  provider_reference text,
  created_at timestamptz not null default now(),
  -- A decision is never half-written: both states carry their actor and instant, and a rejection
  -- carries the reason the learner is shown.
  constraint refunds_decision_complete check (
    state not in ('approved', 'rejected')
    or (decided_by is not null and decided_at is not null)
  ),
  constraint refunds_rejection_reason check (
    state <> 'rejected'
    or (decision_reason is not null and char_length(btrim(decision_reason)) between 1 and 1000)
  ),
  constraint refunds_processed_instant check (state <> 'processed' or processed_at is not null)
);

-- D6: one open refund per order. Two open requests would each pass the policy check, so the index is
-- what makes the second one impossible rather than merely unlikely.
create unique index uq_refunds_open
  on payments.refunds (order_id)
  where state in ('requested', 'approved');

-- The order's history, newest first, and the finance queue's read in slice C.
create index idx_refunds_order on payments.refunds (order_id, requested_at desc);
create index idx_refunds_queue on payments.refunds (requested_at)
  where state = 'requested';

-- ------------------------------------------------------------------ SN-BR-610's ceiling
--
-- The cumulative check §7.4 asks for: the processed refunds of one order can never exceed what was
-- paid. D1 also makes this slice's refund the whole paid amount, and the trigger enforces that too —
-- the policy is not a property of one caller's path. Both branches only apply once a row is being
-- written as `processed`, which is slice C's transition; a request moves no money and is not checked
-- against a ceiling it does not claim.
create or replace function payments.check_refund_ceiling()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_paid bigint;
  v_refunded bigint;
begin
  if new.state <> 'processed' then
    return new;
  end if;

  select o.amount_minor into v_paid
  from orders.orders o
  where o.id = new.order_id;

  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  -- D1: a refund is the whole paid amount, never a part of it.
  if new.amount_minor <> v_paid then
    raise exception 'partial_refund_unsupported' using errcode = '23514',
      detail = jsonb_build_object(
        'paidMinor', v_paid,
        'amountMinor', new.amount_minor
      )::text;
  end if;

  select coalesce(sum(r.amount_minor), 0)::bigint into v_refunded
  from payments.refunds r
  where r.order_id = new.order_id
    and r.state = 'processed'
    and r.id <> new.id;

  -- SN-BR-610: the cumulative figure is the refusal, not just this row.
  if v_refunded + new.amount_minor > v_paid then
    raise exception 'refund_exceeds_paid' using errcode = '23514',
      detail = jsonb_build_object(
        'paidMinor', v_paid,
        'refundedMinor', v_refunded,
        'amountMinor', new.amount_minor
      )::text;
  end if;

  return new;
end;
$$;

revoke all on function payments.check_refund_ceiling() from public;

create trigger trg_refunds_ceiling
  before insert or update on payments.refunds
  for each row execute function payments.check_refund_ceiling();

-- ------------------------------------------------------------------ closed to client roles
alter table payments.refunds enable row level security;
alter table payments.refunds force row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on payments.refunds from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on payments.refunds from anon';
  end if;
end;
$$;

-- ------------------------------------------------------------------ the policy read (F10)
--
-- The two surfaces have to state the answer before the caller tries, and `admin.settings` is not
-- granted to any browser role, so the policy is derived here (D7). The read resolves the caller — the
-- order's owner, or staff holding finance/admin/super_admin — and answers `not_found` for a learner's
-- foreign reference rather than confirming that it exists (S2).
--
-- The order of the reasons is the order of the gates: an order that is no longer refundable, then one
-- that already has a refund, then the window, then the progress limit.
create or replace function payments.refund_eligibility(p_reference text)
returns table (
  order_id uuid,
  amount_minor bigint,
  currency char(3),
  paid_at timestamptz,
  window_days int,
  progress_percent int,
  max_progress_percent int,
  refund_id uuid,
  refund_state payments.refund_state,
  requested_at timestamptz,
  decided_at timestamptz,
  decision_reason text,
  processed_at timestamptz,
  provider_reference text,
  eligible boolean,
  reason text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_staff boolean;
  v_order orders.orders;
  v_window int;
  v_max_progress int;
  v_progress int;
  v_refund payments.refunds;
  v_blocking payments.refund_state;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  v_staff := identity.is_staff(
    array['finance', 'admin', 'super_admin']::identity.staff_role[]
  );

  select * into v_order
  from orders.orders o
  where o.reference = p_reference;

  -- S2: a learner's foreign reference answers the same not_found as a reference that does not exist.
  if not found or (not v_staff and v_order.account_id <> v_actor) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_window := orders.setting_int('refund_window_days', 7);
  v_max_progress := orders.setting_int('refund_max_progress_percent', 30);

  select coalesce(p.percent, 0) into v_progress
  from enrolment.course_progress p
  where p.account_id = v_order.account_id
    and p.course_id = v_order.course_id;

  if v_progress is null then
    v_progress := 0;
  end if;

  -- The latest refund of any state: an open one blocks a second request, a processed one closes the
  -- order, and a rejected one leaves the policy free to answer again.
  select * into v_refund
  from payments.refunds r
  where r.order_id = v_order.id
  order by r.requested_at desc, r.id
  limit 1;

  -- A rejected refund is history the surface may show, but it does not block a new request; an open
  -- or processed one does.
  select r.state into v_blocking
  from payments.refunds r
  where r.order_id = v_order.id
    and r.state in ('requested', 'approved', 'processed')
  order by r.requested_at desc, r.id
  limit 1;

  return query
  select
    v_order.id,
    v_order.amount_minor,
    v_order.currency,
    v_order.paid_at,
    v_window,
    v_progress,
    v_max_progress,
    v_refund.id,
    v_refund.state,
    v_refund.requested_at,
    v_refund.decided_at,
    v_refund.decision_reason,
    v_refund.processed_at,
    v_refund.provider_reference,
    (v_order.state in ('paid', 'fulfilled')
      and v_order.paid_at is not null
      and v_blocking is null
      and v_order.paid_at + make_interval(days => v_window) >= now()
      and v_progress <= v_max_progress) as eligible,
    case
      when v_order.state not in ('paid', 'fulfilled') then 'order_not_refundable'
      when v_blocking = 'processed' then 'already_refunded'
      when v_blocking is not null then 'already_requested'
      when v_order.paid_at is null then 'payment_instant_unknown'
      when v_order.paid_at + make_interval(days => v_window) < now() then 'outside_window'
      when v_progress > v_max_progress then 'progress_exceeds_policy'
      else null
    end;
end;
$$;

revoke all on function payments.refund_eligibility(text) from public;
grant execute on function payments.refund_eligibility(text) to authenticated;

-- ------------------------------------------------------------------ the request (F10)
--
-- One transaction: resolve the order for the caller, require it to be paid or fulfilled, re-derive the
-- window and the progress limit here (never trust the read's answer or a client's), refuse a second
-- request, then insert the row with the order's own amount (SN-BR-602) and one audit row (§14). No
-- ledger entry, no earning state, no order state: a request is not a refund.
create or replace function payments.request_refund(
  p_reference text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_staff boolean;
  v_order orders.orders;
  v_window int;
  v_max_progress int;
  v_progress int;
  v_refund payments.refunds;
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) > 1000 then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  v_staff := identity.is_staff(
    array['finance', 'admin', 'super_admin']::identity.staff_role[]
  );

  -- S2: the order is locked for the caller before anything else is decided, so two requests for the
  -- same order cannot both find it open.
  select * into v_order
  from orders.orders o
  where o.reference = p_reference
  for update;

  if not found or (not v_staff and v_order.account_id <> v_actor) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- SN-BR-610's ceiling is the paid amount, so only a settled order can be refunded at all.
  if v_order.state not in ('paid', 'fulfilled') or v_order.paid_at is null then
    raise exception 'order_not_refundable' using errcode = '23514',
      detail = jsonb_build_object(
        'orderState', v_order.state,
        'reason', case
          when v_order.state not in ('paid', 'fulfilled') then 'order_not_refundable'
          else 'payment_instant_unknown'
        end
      )::text;
  end if;

  -- D6: an open or processed refund refuses a second request; a rejected one does not.
  select * into v_refund
  from payments.refunds r
  where r.order_id = v_order.id
    and r.state in ('requested', 'approved', 'processed')
  order by r.requested_at desc, r.id
  limit 1;

  if found then
    raise exception 'refund_already_requested' using errcode = '23505',
      detail = jsonb_build_object('refundState', v_refund.state)::text;
  end if;

  v_window := orders.setting_int('refund_window_days', 7);
  v_max_progress := orders.setting_int('refund_max_progress_percent', 30);

  if v_order.paid_at + make_interval(days => v_window) < now() then
    raise exception 'refund_not_eligible' using errcode = '23514',
      detail = jsonb_build_object(
        'reason', 'outside_window',
        'paidAt', v_order.paid_at,
        'windowDays', v_window
      )::text;
  end if;

  select coalesce(p.percent, 0) into v_progress
  from enrolment.course_progress p
  where p.account_id = v_order.account_id
    and p.course_id = v_order.course_id;

  if coalesce(v_progress, 0) > v_max_progress then
    raise exception 'refund_not_eligible' using errcode = '23514',
      detail = jsonb_build_object(
        'reason', 'progress_exceeds_policy',
        'progressPercent', v_progress,
        'maxProgressPercent', v_max_progress
      )::text;
  end if;

  insert into payments.refunds (
    order_id, amount_minor, currency, reason, requested_by
  )
  values (
    v_order.id, v_order.amount_minor, v_order.currency, v_reason, v_actor
  )
  returning id into v_id;

  -- §14: actor, instant, correlation (the refund's own id) and the state this row was created in.
  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'refund.requested', 'payments.refund', v_id::text, null,
    jsonb_build_object(
      'state', 'requested',
      'amountMinor', v_order.amount_minor,
      'currency', v_order.currency,
      'orderId', v_order.id,
      'orderReference', v_order.reference,
      'reason', v_reason
    ),
    v_id::text
  );

  return v_id;
end;
$$;

revoke all on function payments.request_refund(text, text) from public;
grant execute on function payments.request_refund(text, text) to authenticated;
