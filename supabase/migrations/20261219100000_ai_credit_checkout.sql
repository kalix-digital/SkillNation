-- P15-5 (SN-FS-AIC-001 F01–F13, SN-API-163, SN-DBD-001 §13.3): AI credit packages through
-- checkout, purchase fulfilment into the credit ledger, receipts and the staff credit ledger view.
--
-- One order table carries both products. A course order keeps `course_id`; a credit order carries
-- `credit_package_id` plus the package name and credit amount copied at creation, and `course_id`
-- stays null. The snapshot is what fulfilment grants and what the provider amount is compared
-- against, so a later package edit cannot change an existing order.
--
-- No cash-out or transfer path is added: a credit purchase writes one 12-month purchase lot and
-- the platform's commission entry; a refund marks that lot reversed and records the remaining
-- credits as `refund_reversal`. Credits are never converted back to money.

-- ---------------------------------------------------------------- 1. packages on sale
-- The three approved packages from SN-FS-AIC-001 §4.1 ship inactive in P15-2 and go on sale now.
update ai.credit_packages
set is_active = true
where id in (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003'
)
  and is_active = false;

-- ---------------------------------------------------------------- 2. order shape
alter table orders.orders
  alter column course_id drop not null,
  add column credit_package_id uuid references ai.credit_packages (id) on delete restrict,
  add column credit_credits int,
  add column credit_package_name text;

-- Exactly one product: either a course or a credit snapshot. The credit snapshot is positive and
-- named; the course form carries no credit fields; a credit order carries no commission rate
-- because no instructor is paid on it (the whole amount is platform revenue).
alter table orders.orders
  add constraint orders_product_shape check (
    (course_id is not null
      and credit_package_id is null and credit_credits is null and credit_package_name is null)
    or
    (course_id is null
      and credit_package_id is not null
      and credit_credits is not null and credit_credits > 0
      and credit_package_name is not null
      and char_length(btrim(credit_package_name)) between 2 and 80)
  ),
  add constraint orders_credit_no_commission check (
    credit_package_id is null or commission_bps = 0
  );

create index idx_orders_credit_package on orders.orders (credit_package_id)
  where credit_package_id is not null;

-- ---------------------------------------------------------------- 3. create a credit order
create or replace function orders.create_credit_order(
  p_package uuid,
  p_idempotency_key text,
  p_correlation text default null
)
returns orders.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing orders.orders;
  v_package ai.credit_packages;
  v_row orders.orders;
  v_reference text;
  v_expiry_minutes int;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if v_key is null or char_length(v_key) not between 8 and 200 then
    raise exception 'invalid_idempotency_key' using errcode = '22023';
  end if;

  if p_package is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- The same live key returns the same order, so a double click is harmless.
  select * into v_existing
  from orders.orders
  where account_id = v_actor
    and idempotency_key = v_key
    and state in ('created', 'pending')
    and expires_at > now()
  for update;

  if found then
    return v_existing;
  end if;

  select * into v_package from ai.credit_packages where id = p_package;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if not v_package.is_active or v_package.price_minor <= 0 or v_package.credits <= 0 then
    raise exception 'not_purchasable' using errcode = '22023';
  end if;

  v_expiry_minutes := orders.setting_int('order_expiry_minutes', 30);
  v_reference := 'ord_' || lower(replace(gen_random_uuid()::text, '-', ''));

  insert into orders.orders (
    reference, account_id, course_id, credit_package_id, credit_credits, credit_package_name,
    amount_minor, currency, commission_bps, idempotency_key, expires_at
  )
  values (
    v_reference, v_actor, null, v_package.id, v_package.credits, v_package.name,
    v_package.price_minor, v_package.currency, 0, v_key,
    now() + make_interval(mins => v_expiry_minutes)
  )
  returning * into v_row;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, after, correlation_id
  )
  values (
    v_actor, 'order.created', 'orders.order', v_row.reference,
    jsonb_build_object(
      'state', v_row.state,
      'amountMinor', v_row.amount_minor,
      'currency', v_row.currency,
      'creditPackageId', v_row.credit_package_id,
      'creditPackageName', v_row.credit_package_name,
      'creditCredits', v_row.credit_credits,
      'expiresAt', v_row.expires_at
    ),
    p_correlation
  );

  return v_row;
end;
$$;

revoke all on function orders.create_credit_order(uuid, text, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function orders.create_credit_order(uuid, text, text) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function orders.create_credit_order(uuid, text, text) from anon';
  end if;
end
$$;

-- ---------------------------------------------------------------- 4. fulfilment
-- Extends P11-4/P11-7's server-only fulfilment. The course branch is unchanged. The credit branch
-- writes, in one transaction with the order state: the purchase lot (12-month expiry), the
-- `purchase` credit entry linked to the order, the platform's commission ledger credit for the
-- full amount (so reconciliation totals stay balanced) and the learner's receipt notice.
-- Replays return `settled` before any of this runs; a failed or mismatched payment grants nothing.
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
  v_lot uuid;
  v_now timestamptz := now();
  v_expires timestamptz;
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

  if v_order.state in ('paid', 'fulfilled', 'refunded') then
    update payments.provider_events
    set outcome = 'fulfilled', processed_at = now()
    where id = p_event_id;
    return 'settled';
  end if;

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

  v_platform := ledger.account('platform_revenue', null, v_order.currency::text);

  -- ------------------------------------------------------------ credit package order
  if v_order.credit_package_id is not null then
    perform ai.ensure_credit_account(v_order.account_id);

    v_expires := v_now + interval '12 months';
    insert into ai.credit_lots (
      account_id, source, source_reference, granted_at, expires_at,
      granted_credits, remaining_credits, status
    )
    values (
      v_order.account_id, 'purchase', v_order.reference, v_now, v_expires,
      v_order.credit_credits, v_order.credit_credits, 'active'
    )
    returning id into v_lot;

    insert into ai.credit_entries (
      account_id, lot_id, kind, amount_credits, idempotency_key, order_id, reason
    )
    values (
      v_order.account_id, v_lot, 'purchase', v_order.credit_credits,
      'order:' || v_order.id::text, v_order.id,
      'AI credit package purchase ' || v_order.reference
    );

    update orders.orders set state = 'paid' where id = v_order.id;

    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, description
    )
    values (
      v_platform, 'commission', 'credit', v_order.amount_minor, v_order.currency, v_order.id,
      'platform commission for ' || v_order.reference
    );

    update orders.orders
    set state = 'fulfilled',
        provider_status = 'success',
        method = coalesce(p_method, method),
        paid_at = coalesce(p_paid_at, v_now)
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
        'commissionMinor', v_order.amount_minor,
        'netMinor', 0,
        'creditLotId', v_lot,
        'creditCredits', v_order.credit_credits,
        'creditExpiresAt', v_expires,
        'eventId', v_event.id
      ),
      v_event.id::text
    );

    insert into notify.notifications (account_id, kind, title, body, link_path)
    values (
      v_order.account_id, 'purchase_receipt', 'AI credits added',
      v_order.credit_credits || ' AI credits from "' || v_order.credit_package_name
        || '" are in your wallet. They expire on ' || to_char(v_expires, 'DD Mon YYYY') || '.',
      '/ai/credits'
    );

    return 'fulfilled';
  end if;

  -- ------------------------------------------------------------ course order (unchanged)
  select * into v_course from catalogue.courses where id = v_order.course_id;

  if v_course.owner_type = 'platform' then
    v_commission := v_order.amount_minor;
    v_net := 0;
  else
    v_commission := round(v_order.amount_minor::numeric * v_order.commission_bps / 10000)::bigint;
    v_net := v_order.amount_minor - v_commission;
  end if;

  if v_net > 0 then
    select account_id into v_instructor
    from instructor.instructor_profiles
    where id = v_course.instructor_profile_id;

    v_payable := ledger.account('instructor_payable', v_instructor, v_order.currency::text);
  end if;

  update orders.orders set state = 'paid' where id = v_order.id;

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

revoke all on function payments.fulfil_order(uuid, text, bigint, text, text, timestamptz) from public;

-- ---------------------------------------------------------------- 5. refund reversal
-- Extends P11-6's guarded refund. For a credit order the purchase lot is marked reversed, any
-- remaining credits are recorded as a `refund_reversal` entry (no money moves out; credits do not
-- convert to cash) and the platform commission ledger credit is reversed as before. Course
-- reversal is unchanged.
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
  v_original record;
  v_entry uuid;
  v_entries uuid[] := '{}';
  v_earnings int := 0;
  v_entitlements int := 0;
  v_lot uuid;
  v_credit int := 0;
  v_credit_entries uuid[] := '{}';
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_refund from payments.refunds where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_refund.state = 'processed' then
    return v_refund.state;
  end if;

  if v_refund.state <> 'approved' then
    raise exception 'approval_required' using errcode = '42501';
  end if;

  if v_reference is null then
    raise exception 'invalid_reference' using errcode = '22023';
  end if;

  select * into v_order from orders.orders where id = v_refund.order_id for update;

  update ledger.earnings
  set state = 'reversed'
  where order_id = v_order.id and state <> 'reversed';

  get diagnostics v_earnings = row_count;

  for v_original in
    select en.id, en.account_id, en.amount_minor, en.currency, en.earning_id
    from ledger.entries en
    where en.order_id = v_order.id
      and en.direction = 'credit'
      and en.entry_type in ('commission', 'earning')
      and not exists (
        select 1 from ledger.entries rv where rv.reverses_entry_id = en.id
      )
    order by en.sequence
  loop
    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency,
      order_id, earning_id, reverses_entry_id, description
    )
    values (
      v_original.account_id, 'reversal', 'debit', v_original.amount_minor, v_original.currency,
      v_order.id, v_original.earning_id, v_original.id,
      'refund reversal for ' || v_order.reference
    )
    returning id into v_entry;

    v_entries := array_append(v_entries, v_entry);
  end loop;

  -- Credit order: take back whatever is left in the purchase lot and record it in the credit
  -- ledger. A fully spent lot has no remaining credits, so it is reversed without an entry.
  if v_order.credit_package_id is not null then
    select l.id, l.remaining_credits into v_lot, v_credit
    from ai.credit_lots l
    where l.account_id = v_order.account_id
      and l.source = 'purchase'
      and l.source_reference = v_order.reference
    for update;

    if found then
      update ai.credit_lots
      set status = 'reversed', remaining_credits = 0
      where id = v_lot;

      if v_credit > 0 then
        insert into ai.credit_entries (
          account_id, lot_id, kind, amount_credits, idempotency_key, order_id, actor_id, reason
        )
        values (
          v_order.account_id, v_lot, 'refund_reversal', v_credit,
          'refund:' || v_refund.id::text, v_order.id, v_actor,
          'Refund reversal for ' || v_order.reference
        )
        returning id into v_entry;

        v_credit_entries := array_append(v_credit_entries, v_entry);
      end if;
    end if;
  end if;

  update enrolment.entitlements
  set revoked_at = now(),
      revocation_reason = 'refund'
  where order_id = v_order.id
    and revoked_at is null;

  get diagnostics v_entitlements = row_count;

  update orders.orders
  set state = 'refunded'
  where id = v_order.id;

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
    jsonb_build_object('state', v_refund.state, 'orderState', v_order.state),
    jsonb_build_object(
      'state', 'processed',
      'amountMinor', v_refund.amount_minor,
      'currency', v_refund.currency,
      'orderReference', v_order.reference,
      'providerReference', v_reference,
      'orderState', 'refunded',
      'earningState', case when v_earnings > 0 then 'reversed' else null end,
      'reversalEntryIds', to_jsonb(v_entries),
      'revokedEntitlements', v_entitlements,
      'creditLotId', v_lot,
      'reversedCredits', v_credit,
      'creditReversalEntryIds', to_jsonb(v_credit_entries)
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

-- ---------------------------------------------------------------- 6. refund queue label
-- Finance reads credit-order refunds too; the product label falls back to the credit package name.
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
           coalesce(c.title, o.credit_package_name, 'AI credits')::text,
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
    left join catalogue.courses c on c.id = o.course_id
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

-- ---------------------------------------------------------------- 7. staff ledger view reads
-- Finance cannot read identity.profiles through RLS, so the staff read view is a guarded definer
-- function. Each one calls ai.require_reader(): admin, finance, super_admin only.

create or replace function ai.staff_credit_accounts(p_limit int default 100)
returns table (
  account_id uuid,
  display_name text,
  email text,
  balance_credits int,
  held_credits int,
  live_lots int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.require_reader();
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  return query
    select ca.account_id,
           pr.display_name,
           a.email::text,
           ai.credit_balance(ca.account_id),
           coalesce((
             select sum(h.amount_credits)::int from ai.credit_holds h
             where h.account_id = ca.account_id and h.state = 'held'
           ), 0),
           (
             select count(*)::int from ai.credit_lots l
             where l.account_id = ca.account_id and l.status = 'active' and l.expires_at > now()
           )
    from ai.credit_accounts ca
    left join identity.accounts a on a.id = ca.account_id
    left join identity.profiles pr on pr.account_id = ca.account_id
    order by coalesce(pr.display_name, a.email::text, ''), ca.account_id
    limit p_limit;
end;
$$;

create or replace function ai.staff_credit_entries(p_limit int default 200)
returns table (
  id uuid,
  account_id uuid,
  display_name text,
  email text,
  lot_id uuid,
  kind text,
  amount_credits int,
  order_id uuid,
  order_reference text,
  run_id uuid,
  reason text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.require_reader();
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  return query
    select e.id,
           e.account_id,
           pr.display_name,
           a.email::text,
           e.lot_id,
           e.kind,
           e.amount_credits,
           e.order_id,
           o.reference,
           e.run_id,
           e.reason,
           e.created_at
    from ai.credit_entries e
    left join identity.accounts a on a.id = e.account_id
    left join identity.profiles pr on pr.account_id = e.account_id
    left join orders.orders o on o.id = e.order_id
    order by e.created_at desc, e.id desc
    limit p_limit;
end;
$$;

create or replace function ai.staff_usage_summary(p_limit int default 200)
returns table (
  day text,
  model_name text,
  preset_key text,
  runs int,
  input_tokens bigint,
  output_tokens bigint,
  image_units bigint,
  provider_cost_usd_micros bigint,
  credits_charged bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.require_reader();
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  return query
    select to_char(u.day, 'YYYY-MM-DD'), m.display_name, p.key, u.runs, u.input_tokens, u.output_tokens,
           u.image_units, u.provider_cost_usd_micros, u.credits_charged
    from ai.usage_daily u
    join ai.models m on m.id = u.model_id
    join ai.presets p on p.id = u.preset_id
    order by u.day desc, m.display_name, p.key
    limit p_limit;
end;
$$;

revoke all on function ai.staff_credit_accounts(int) from public;
revoke all on function ai.staff_credit_entries(int) from public;
revoke all on function ai.staff_usage_summary(int) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.staff_credit_accounts(int) to authenticated';
    execute 'grant execute on function ai.staff_credit_entries(int) to authenticated';
    execute 'grant execute on function ai.staff_usage_summary(int) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function ai.staff_credit_accounts(int) from anon';
    execute 'revoke all on function ai.staff_credit_entries(int) from anon';
    execute 'revoke all on function ai.staff_usage_summary(int) from anon';
  end if;
end
$$;
