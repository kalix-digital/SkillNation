-- P11-8 slice B (SN-FIN-001 §4.2, §6 D1; SN-QG-001 §3.3 F1; SN-FS-PAY-001 §7 SN-BR-606).
--
-- Defect found by the boundary matrix in `supabase/tests/financial_hardening.sql`: a sale whose
-- commission rounds to zero could not be fulfilled at all. `payments.fulfil_order` appended the
-- commission credit unconditionally, and `ledger.entries.amount_minor` is `check (amount_minor > 0)`,
-- so a 0 bps rate or a one-minor-unit gross raised `23514` inside the fulfilment instead of recording
-- the sale. That is exactly the boundary F1 names, and no earlier case exercised it because every one
-- of them used 2500 bps of 100000.
--
-- The fix is the rule the earning credit already followed: an entry exists only when it carries
-- money. A zero commission is recorded by the earning row (`commission_minor = 0`) and by the split
-- summing to the gross, not by a zero-amount entry — a row that says money moved when none did is
-- worse than the absence of a row. The arithmetic is unchanged: `round(amount * bps / 10000)`, net by
-- subtraction, and `commission + net = gross` at every boundary.
--
-- The body is the current definition (20261204190000: fulfilment plus §8's receipt and sale notice),
-- not the P11-2 original, so the notices are kept. No table, column, grant or trigger changes here;
-- only the function body.

create or replace function payments.fulfil_order(
  p_event_id uuid,
  p_status text,
  p_amount_minor bigint,
  p_currency text,
  p_method text,
  p_paid_at timestamptz
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event payments.provider_events;
  v_order orders.orders;
  v_course catalogue.courses;
  v_currency char(3) := upper(coalesce(p_currency, ''));
  v_commission bigint;
  v_net bigint;
  v_platform uuid;
  v_payable uuid;
  v_instructor uuid;
  v_earning uuid;
begin
  select * into v_event from payments.provider_events where id = p_event_id for update;
  if not found then
    return 'unknown_event';
  end if;

  select * into v_order
  from orders.orders
  where reference = v_event.provider_reference
  for update;

  if not found then
    update payments.provider_events
    set outcome = 'unknown_reference', processed_at = now()
    where id = p_event_id;
    return 'unknown_reference';
  end if;

  -- Already paid, fulfilled or refunded: the delivery is a replay, and a second entitlement or
  -- ledger set would be a double credit (S4, SN-BR-603/604).
  if v_order.state in ('paid', 'fulfilled', 'refunded') then
    update payments.provider_events
    set outcome = 'fulfilled', processed_at = now()
    where id = p_event_id;
    return 'settled';
  end if;

  -- §8 step 3: the provider's answer is recorded, the order stays payable, and no ledger entry is
  -- written (SN-BR-613).
  if p_status is distinct from 'success' then
    update orders.orders
    set provider_status = p_status,
        method = coalesce(p_method, method),
        paid_at = coalesce(p_paid_at, paid_at)
    where id = v_order.id;

    update payments.provider_events
    set outcome = 'received', processed_at = now()
    where id = p_event_id;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null, 'order.provider_answer', 'orders.order', v_order.reference,
      jsonb_build_object('state', v_order.state),
      jsonb_build_object('state', v_order.state, 'providerStatus', p_status),
      v_event.id::text
    );

    return 'not_success';
  end if;

  -- §8 step 4, SN-BR-606: the order's own snapshot is what the provider is compared against, so a
  -- webhook cannot set the price (S11). A mismatch is recorded and alerted, and fulfils nothing.
  -- The order itself is left alone: `provider_status` carries the provider's own five-state answer
  -- (20261204150000), not our anomaly, so the mismatch lives on the event and in the audit row
  -- (D13). Nothing is paid, and the order stays payable.
  if p_amount_minor is distinct from v_order.amount_minor
     or v_currency is distinct from v_order.currency then
    update payments.provider_events
    set outcome = 'amount_mismatch', processed_at = now()
    where id = p_event_id;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null, 'order.amount_mismatch', 'orders.order', v_order.reference,
      jsonb_build_object('amountMinor', v_order.amount_minor, 'currency', v_order.currency),
      jsonb_build_object(
        'receivedAmountMinor', p_amount_minor,
        'receivedCurrency', p_currency,
        'eventId', v_event.id
      ),
      v_event.id::text
    );

    return 'amount_mismatch';
  end if;

  select * into v_course from catalogue.courses where id = v_order.course_id;

  -- F21: a platform-owned course earns the platform everything, and no earning row is written.
  if v_course.owner_type = 'platform' then
    v_commission := v_order.amount_minor;
    v_net := 0;
  else
    -- SN-BR-606: the split is computed once from the order's own snapshot; the net is the
    -- subtraction, never a second rounding, so the two always sum to the gross.
    v_commission := round(v_order.amount_minor::numeric * v_order.commission_bps / 10000)::bigint;
    v_net := v_order.amount_minor - v_commission;
  end if;

  v_platform := ledger.account('platform_revenue', null, v_order.currency::text);

  if v_net > 0 then
    select account_id into v_instructor
    from instructor.instructor_profiles
    where id = v_course.instructor_profile_id;

    v_payable := ledger.account('instructor_payable', v_instructor, v_order.currency::text);
  end if;

  update orders.orders set state = 'paid' where id = v_order.id;

  -- SN-BR-604: the entitlement and its ledger entries are written inside this transaction, and the
  -- active-entitlement index makes a second grant for the same course a no-op (S4).
  insert into enrolment.entitlements (account_id, course_id, source, order_id)
  values (v_order.account_id, v_order.course_id, 'purchase', v_order.id)
  on conflict (account_id, course_id) where revoked_at is null do nothing;

  if v_net > 0 then
    insert into ledger.earnings (
      instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
      commission_rate_bps, currency
    )
    values (
      v_course.instructor_profile_id, v_order.id, v_order.amount_minor, v_commission, v_net,
      v_order.commission_bps, v_order.currency
    )
    on conflict (order_id, instructor_profile_id) do nothing
    returning id into v_earning;
  end if;

  -- Boundary fix (this migration's subject): an entry is written only when it carries money. A
  -- commission of zero is recorded by the earning's `commission_minor` and by the split summing to
  -- the gross; a zero-amount entry would both violate the table's check and claim a movement that
  -- did not happen.
  if v_commission > 0 then
    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description
    )
    values (
      v_platform, 'commission', 'credit', v_commission, v_order.currency, v_order.id, null,
      'platform commission for ' || v_order.reference
    );
  end if;

  if v_net > 0 then
    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description
    )
    values (
      v_payable, 'earning', 'credit', v_net, v_order.currency, v_order.id, v_earning,
      'instructor share for ' || v_order.reference
    );
  end if;

  update orders.orders
  set state = 'fulfilled',
      provider_status = 'success',
      method = coalesce(p_method, method),
      paid_at = coalesce(p_paid_at, now())
  where id = v_order.id;

  update payments.provider_events
  set outcome = 'fulfilled', processed_at = now()
  where id = p_event_id;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    null, 'order.fulfilled', 'orders.order', v_order.reference,
    jsonb_build_object('state', 'paid'),
    jsonb_build_object(
      'state', 'fulfilled',
      'commissionMinor', v_commission,
      'netMinor', v_net,
      'earningId', v_earning,
      'eventId', v_event.id
    ),
    v_event.id::text
  );

  -- §8's closing step. The learner's receipt carries no money of its own: the order's own reference
  -- is the link. The instructor's notice is only written for an instructor-owned course, because a
  -- platform-owned one writes no earning to announce (F21).
  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_order.account_id, 'purchase_receipt', 'Purchase complete',
    'Your payment for "' || v_course.title || '" was received. The course is ready to start.',
    '/dashboard/purchases/' || v_order.reference
  );

  if v_net > 0 and v_instructor is not null then
    insert into notify.notifications (account_id, kind, title, body, link_path)
    values (
      v_instructor, 'sale_notice', 'You made a sale',
      'A learner bought "' || v_course.title || '". Your share is recorded in your earnings.',
      '/instructor'
    );
  end if;

  return 'fulfilled';
end;
$$;

-- Server-only: the intake runs on the connection owner, never on a browser role (S10, §8).
revoke all on function payments.fulfil_order(uuid, text, bigint, text, text, timestamptz) from public;
