-- P11-1 slice E (SN-FS-PAY-001 §4 F08, SN-ORD-001 §5 slice E).
--
-- Until slice C the provider's answer lived only in `admin.audit_log`, which a learner cannot read.
-- The receipt (F08: reference, course, amount, method, timestamp) needs the method and the paid time
-- on the order itself, so `record_verification` now stores the answer beside the audit row and
-- `read_order` returns it with the rest of the row. The state still does not move: `paid` and
-- `fulfilled` belong to P11-2's fulfilment transaction (D10).

alter table orders.orders
  add column provider_status text
    check (provider_status in ('success', 'failed', 'pending', 'abandoned', 'unknown')),
  add column method text,
  add column paid_at timestamptz;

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

  -- The answer the provider gave, kept where the learner's own read can return it. `coalesce`
  -- keeps the first method and instant when a second check answers without them.
  update orders.orders
  set provider_status = p_provider_status,
      method = coalesce(nullif(btrim(p_method), ''), method),
      paid_at = coalesce(p_paid_at, paid_at)
  where id = v_row.id
  returning * into v_row;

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

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function orders.record_verification(text, text, text, bigint, text, text, timestamptz, text) to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function orders.record_verification(text, text, text, bigint, text, text, timestamptz, text) from anon';
  end if;
end;
$$;
