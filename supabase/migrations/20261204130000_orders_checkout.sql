-- P11-1 slice C (SN-ORD-001 §4.4/§4.5, SN-FS-PAY-001 §4 F02/F07, §7 SN-BR-601/604).
--
-- Two guarded functions the routes need: one records the provider initialisation (the only place a
-- `created` order becomes `pending` in this step) and one records what the provider said when asked
-- to verify. Neither writes `paid` or `fulfilled`: SN-BR-604 puts the entitlement and the ledger in
-- one transaction, and that transaction is P11-2's fulfilment function (D10).

-- ------------------------------------------------------------------ 1. initialise (F02/SN-API-031)

create or replace function orders.record_initialised(
  p_reference text,
  p_provider_reference text,
  p_checkout_url text
)
returns orders.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row orders.orders;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- read_order owns the ownership check and the lazy expiry, so both are not repeated here.
  v_row := orders.read_order(p_reference);

  if v_row.state = 'expired' then
    raise exception 'order_expired' using errcode = '22023', detail = v_row.expires_at;
  end if;

  -- S9: `paid`, `fulfilled` and `refunded` are written by fulfilment and the ledger, never by a
  -- client-triggered handoff. A settled order cannot be sent to the provider again.
  if v_row.state not in ('created', 'pending') then
    raise exception 'order_not_payable' using errcode = '42501', detail = v_row.state;
  end if;

  update orders.orders
  set state = 'pending',
      provider_reference = coalesce(p_provider_reference, provider_reference),
      checkout_url = coalesce(p_checkout_url, checkout_url)
  where id = v_row.id
  returning * into v_row;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'order.initialised', 'orders.order', v_row.reference,
    jsonb_build_object('state', 'created'),
    jsonb_build_object(
      'state', v_row.state,
      'providerReference', v_row.provider_reference,
      'checkoutUrl', v_row.checkout_url
    ),
    null
  );

  return v_row;
end;
$$;

revoke all on function orders.record_initialised(text, text, text) from public;

-- ------------------------------------------------------------------ 2. verification (F07/SN-API-034)

-- The provider's answer is recorded, not trusted as a settlement: F07 asks for a server-side
-- re-check, and D10 keeps the paid transition out of this step. The amount and currency the provider
-- reports must match the order, or the answer is refused rather than stored (SN-BR-601/602).
create or replace function orders.record_verification(
  p_reference text,
  p_provider_reference text,
  p_provider_status text,
  p_amount_minor bigint,
  p_currency text,
  p_method text,
  p_paid_at timestamptz,
  p_correlation text default null
)
returns orders.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row orders.orders;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  v_row := orders.read_order(p_reference);

  if v_row.state = 'expired' then
    raise exception 'order_expired' using errcode = '22023', detail = v_row.expires_at;
  end if;

  if v_row.state not in ('created', 'pending') then
    raise exception 'order_not_payable' using errcode = '42501', detail = v_row.state;
  end if;

  if p_provider_status = 'success'
     and (p_amount_minor is distinct from v_row.amount_minor
          or upper(btrim(coalesce(p_currency, ''))) <> btrim(v_row.currency)) then
    raise exception 'amount_mismatch' using errcode = '22023',
      detail = jsonb_build_object(
        'expectedAmountMinor', v_row.amount_minor,
        'receivedAmountMinor', p_amount_minor,
        'expectedCurrency', btrim(v_row.currency),
        'receivedCurrency', upper(btrim(coalesce(p_currency, '')))
      )::text;
  end if;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'order.verification_recorded', 'orders.order', v_row.reference,
    jsonb_build_object('state', v_row.state),
    jsonb_build_object(
      'state', v_row.state,
      'providerStatus', p_provider_status,
      'providerReference', coalesce(p_provider_reference, v_row.provider_reference),
      'amountMinor', p_amount_minor,
      'currency', upper(btrim(coalesce(p_currency, ''))),
      'method', p_method,
      'paidAt', p_paid_at
    ),
    p_correlation
  );

  return v_row;
end;
$$;

revoke all on function orders.record_verification(
  text, text, text, bigint, text, text, timestamptz, text
) from public;

-- ------------------------------------------------------------------ 3. grants

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function orders.record_initialised(text, text, text) to authenticated';
    execute 'grant execute on function orders.record_verification(text, text, text, bigint, text, text, timestamptz, text) to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function orders.record_initialised(text, text, text) from anon';
    execute 'revoke all on function orders.record_verification(text, text, text, bigint, text, text, timestamptz, text) from anon';
  end if;
end;
$$;
