-- P11-6 slice C (SN-REF-001 §4.6, §4.9, §6 D8/D9/D15, §7 S5–S7, S10; SN-FS-PAY-001 §4 F10,
-- §7 SN-BR-612, §12, §14; SN-DBD-001 §7.4/§12).
--
-- Three acts over the row slice B created: finance approves or rejects it, finance records the
-- provider's refund reference, and a provider-side failure is recorded without losing the approval.
-- Each is one transaction, each refuses to overwrite a decision, and each writes one audit row with
-- the actor, instant, correlation and before/after that §14 names.
--
-- The money is slice D's. This slice moves the row to `processed` and records the reference the
-- provider statement will be reconciled against (D8: recorded, not initiated); the reversal, the
-- earning state, the order state and the entitlement revocation are written by slice D inside
-- `process_refund`'s same transaction, so no state here claims money before the entries exist.
--
-- D15: a failure writes no notice. The row stays approved and the refund will be retried, so a
-- learner told "failed" would be told something that is not final. The audit row is finance's
-- record, and the learner hears the decision and the processing (D14).

-- ------------------------------------------------------------------ 1. approve or reject (F10)
--
-- Finance only, and never the requester: a finance officer who also bought the course cannot decide
-- their own refund, the same refusal P11-5's `decide_withdrawal` makes. A rejection carries a reason
-- the learner is shown; an approval does not need one. The row moves once — a second decision is a
-- conflict, not an overwrite (S6).
create or replace function payments.decide_refund(
  p_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns payments.refund_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_refund payments.refunds;
  v_order orders.orders;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_state payments.refund_state;
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_refund from payments.refunds where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- S5: the requester cannot decide their own request, whatever role they hold.
  if v_refund.requested_by = v_actor then
    raise exception 'self_decision' using errcode = '42501';
  end if;

  if v_refund.state <> 'requested' then
    raise exception 'already_decided' using errcode = '23505',
      detail = v_refund.state::text;
  end if;

  if not p_approve and v_reason is null then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  v_state := case when p_approve then 'approved' else 'rejected' end::payments.refund_state;

  update payments.refunds
  set state = v_state,
      decided_by = v_actor,
      decided_at = now(),
      decision_reason = v_reason
  where id = v_refund.id;

  select * into v_order from orders.orders where id = v_refund.order_id;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor,
    case when p_approve then 'refund.approved' else 'refund.rejected' end,
    'payments.refund', v_refund.id::text,
    jsonb_build_object('state', v_refund.state),
    jsonb_build_object(
      'state', v_state,
      'amountMinor', v_refund.amount_minor,
      'currency', v_refund.currency,
      'orderReference', v_order.reference,
      'decisionReason', v_reason
    ),
    v_refund.id::text
  );

  -- §14's notice to the learner, in-app only. The reason is on it when there is one, so a rejection
  -- is actionable without opening the console.
  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_refund.requested_by,
    'refund_notice',
    case when p_approve then 'Refund approved' else 'Refund rejected' end,
    case
      when p_approve then
        'Your refund of ' || v_refund.currency || ' ' || v_refund.amount_minor || ' has been approved.'
      else
        'Your refund request was rejected: ' || v_reason
    end,
    '/dashboard/purchases/' || v_order.reference
  );

  return v_state;
end;
$$;

revoke all on function payments.decide_refund(uuid, boolean, text) from public;
grant execute on function payments.decide_refund(uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------------ 2. record the refund (F10, D8)
--
-- Approved only (S7). The financial write is slice D's; this slice records that the provider
-- processed the refund, with the reference P11-7 reconciles. A replay against a processed row is a
-- no-op (S10): no second audit row and no rewrite of the reference the first recording made.
create or replace function payments.process_refund(
  p_id uuid,
  p_provider_reference text
)
returns payments.refund_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_refund payments.refunds;
  v_order orders.orders;
  v_reference text := nullif(btrim(coalesce(p_provider_reference, '')), '');
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_refund from payments.refunds where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- S10: the row is already processed, so the call is a replay of the recording, not a second one.
  if v_refund.state = 'processed' then
    return v_refund.state;
  end if;

  -- S7: only an approved refund is processed; `requested` and `rejected` both answer for approval.
  if v_refund.state <> 'approved' then
    raise exception 'approval_required' using errcode = '42501';
  end if;

  if v_reference is null then
    raise exception 'invalid_reference' using errcode = '22023';
  end if;

  select * into v_order from orders.orders where id = v_refund.order_id;

  update payments.refunds
  set state = 'processed',
      processed_at = now(),
      provider_reference = v_reference
  where id = v_refund.id;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'refund.processed', 'payments.refund', v_refund.id::text,
    jsonb_build_object('state', v_refund.state),
    jsonb_build_object(
      'state', 'processed',
      'amountMinor', v_refund.amount_minor,
      'currency', v_refund.currency,
      'orderReference', v_order.reference,
      'providerReference', v_reference
    ),
    v_refund.id::text
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_refund.requested_by,
    'refund_notice',
    'Refund processed',
    'Your refund of ' || v_refund.currency || ' ' || v_refund.amount_minor
      || ' has been processed. Reference ' || v_reference || '.',
    '/dashboard/purchases/' || v_order.reference
  );

  return 'processed'::payments.refund_state;
end;
$$;

revoke all on function payments.process_refund(uuid, text) from public;
grant execute on function payments.process_refund(uuid, text) to authenticated;

-- ------------------------------------------------------------------ 3. a failed refund (D9)
--
-- The provider refused or failed the refund. §7.4's enum has no failed state and this step does not
-- invent one (D9): the approval stands, the reason goes on the audit row, no ledger entry is written,
-- and the same approved row can be processed once the provider succeeds. No notice (D15).
create or replace function payments.fail_refund(
  p_id uuid,
  p_reason text
)
returns payments.refund_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_refund payments.refunds;
  v_order orders.orders;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_refund from payments.refunds where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- A processed refund cannot fail: the money is already recorded as returned.
  if v_refund.state = 'processed' then
    raise exception 'already_processed' using errcode = '23514', detail = v_refund.state::text;
  end if;

  if v_refund.state <> 'approved' then
    raise exception 'approval_required' using errcode = '42501';
  end if;

  if v_reason is null then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  select * into v_order from orders.orders where id = v_refund.order_id;

  -- D9: the state does not move, so the before and after state are both `approved`; the reason is
  -- the fact this row records, and the correlation is the refund's own id like every other act.
  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'refund.failed', 'payments.refund', v_refund.id::text,
    jsonb_build_object('state', v_refund.state),
    jsonb_build_object(
      'state', v_refund.state,
      'amountMinor', v_refund.amount_minor,
      'currency', v_refund.currency,
      'orderReference', v_order.reference,
      'failureReason', v_reason
    ),
    v_refund.id::text
  );

  return v_refund.state;
end;
$$;

revoke all on function payments.fail_refund(uuid, text) from public;
grant execute on function payments.fail_refund(uuid, text) to authenticated;

-- ------------------------------------------------------------------ 4. the finance queue
--
-- The console's read, the same shape P11-5's `ledger.finance_withdrawals` gave its queue: one row per
-- refund, newest first, optionally one state, bounded so a page cannot ask for the whole table. It
-- is a guarded read because `payments.refunds` is forced-RLS with no policy — finance never selects
-- the table directly.
--
-- The row carries what the decision needs: the order and its course, the learner and their progress
-- (the policy's own figure), the request's reason and instant, and the decision and processing facts
-- so a decided row still reads as history.
create or replace function payments.finance_refunds(
  p_state payments.refund_state default null,
  p_limit int default 50
)
returns table (
  id uuid,
  order_id uuid,
  order_reference text,
  course_title text,
  learner_account_id uuid,
  learner_display_name text,
  amount_minor bigint,
  currency char(3),
  state payments.refund_state,
  reason text,
  requested_by uuid,
  requested_at timestamptz,
  progress_percent int,
  decided_by uuid,
  decided_at timestamptz,
  decision_reason text,
  processed_at timestamptz,
  provider_reference text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select r.id,
           r.order_id,
           o.reference,
           c.title,
           o.account_id,
           pr.display_name,
           r.amount_minor,
           r.currency,
           r.state,
           r.reason,
           r.requested_by,
           r.requested_at,
           coalesce(p.percent, 0),
           r.decided_by,
           r.decided_at,
           r.decision_reason,
           r.processed_at,
           r.provider_reference
    from payments.refunds r
    join orders.orders o on o.id = r.order_id
    join catalogue.courses c on c.id = o.course_id
    left join identity.profiles pr on pr.account_id = o.account_id
    left join enrolment.course_progress p
      on p.account_id = o.account_id and p.course_id = o.course_id
    where p_state is null or r.state = p_state
    order by r.requested_at desc, r.id desc
    limit p_limit;
end;
$$;

revoke all on function payments.finance_refunds(payments.refund_state, int) from public;
grant execute on function payments.finance_refunds(payments.refund_state, int) to authenticated;
