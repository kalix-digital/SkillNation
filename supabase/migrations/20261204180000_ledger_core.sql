-- P11-2 slice C (SN-FS-PAY-001 §4 F05/F06, §8 the normative fulfilment algorithm, §9.1,
-- SN-BR-604/606/613, SN-DBD-001 §8.1–§8.3, F21).
--
-- One transaction moves the order `pending → paid → fulfilled`, writes the one `purchase`
-- entitlement and appends the balanced ledger set (SN-BR-604 says an entitlement without its ledger
-- entries is not a settlement). Slice B deliberately waited for this: it stored the delivery and the
-- provider's answer, never a fulfilment.
--
-- The minimum the set needs is here — accounts, append-only entries and earnings (§8.1–§8.3).
-- Balances, statements, withdrawal reservations and reconciliation are P11-3's, which reads this.

create schema if not exists ledger;

create type ledger.account_kind as enum
  ('platform_revenue', 'instructor_payable', 'learner_receivable', 'adjustments');

create type ledger.entry_type as enum
  ('sale', 'commission', 'earning', 'refund', 'reversal', 'payout', 'adjustment', 'chargeback');

create type ledger.entry_direction as enum ('debit', 'credit');

create type ledger.earning_state as enum ('pending', 'available', 'withdrawn', 'reversed');

create table ledger.accounts (
  id uuid primary key default gen_random_uuid(),
  kind ledger.account_kind not null,
  -- Set for `instructor_payable` only, and it is the instructor's own user account, not the profile.
  owner_account_id uuid references identity.accounts (id) on delete cascade,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  constraint ledger_accounts_owner_kind
    check ((kind = 'instructor_payable' and owner_account_id is not null)
        or (kind <> 'instructor_payable' and owner_account_id is null))
);

-- §8.1's unique key, split in two because a platform account has no owner and `unique` treats two
-- nulls as distinct.
create unique index uq_ledger_accounts_platform
  on ledger.accounts (kind, currency)
  where owner_account_id is null;

create unique index uq_ledger_accounts_owned
  on ledger.accounts (kind, owner_account_id, currency)
  where owner_account_id is not null;

create table ledger.earnings (
  id uuid primary key default gen_random_uuid(),
  instructor_profile_id uuid not null references instructor.instructor_profiles (id) on delete restrict,
  order_id uuid not null references orders.orders (id) on delete restrict,
  gross_minor bigint not null check (gross_minor > 0),
  commission_minor bigint not null check (commission_minor >= 0),
  net_minor bigint not null check (net_minor >= 0),
  commission_rate_bps int not null check (commission_rate_bps between 0 and 10000),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  state ledger.earning_state not null default 'pending',
  available_at timestamptz,
  created_at timestamptz not null default now(),
  -- SN-BR-606: the two shares always sum to the gross, at every boundary amount.
  constraint earnings_split_sums check (gross_minor = commission_minor + net_minor)
);

-- One earning per order and instructor: the second delivery of one fulfilment writes none.
create unique index uq_earnings_order
  on ledger.earnings (order_id, instructor_profile_id);

create table ledger.entries (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references ledger.accounts (id) on delete restrict,
  entry_type ledger.entry_type not null,
  direction ledger.entry_direction not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  order_id uuid references orders.orders (id) on delete restrict,
  earning_id uuid references ledger.earnings (id) on delete restrict,
  withdrawal_id uuid,
  reverses_entry_id uuid references ledger.entries (id) on delete restrict,
  -- Monotonic, so an account's history has a stable order even inside one transaction.
  sequence bigint not null generated always as identity,
  description text not null,
  created_at timestamptz not null default now()
);

create index idx_ledger_entries_account on ledger.entries (account_id, sequence);
create index idx_ledger_entries_order on ledger.entries (order_id);

-- §8.2: entries are append-only. The trigger refuses for every role, so a rewrite needs a
-- migration rather than a mistake in a code path.
create or replace function ledger.reject_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'ledger_is_append_only' using errcode = '42501';
end;
$$;

revoke all on function ledger.reject_mutation() from public;

create trigger trg_ledger_entries_append_only
  before update or delete on ledger.entries
  for each row execute function ledger.reject_mutation();

-- ------------------------------------------------------------------ closed to client roles
-- RLS is enabled with no policy at all, and the grants are withdrawn: a browser role has neither
-- a read nor a write path (S10). P11-3's statement reads will add their own policy.
alter table ledger.accounts enable row level security;
alter table ledger.accounts force row level security;
alter table ledger.earnings enable row level security;
alter table ledger.earnings force row level security;
alter table ledger.entries enable row level security;
alter table ledger.entries force row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on ledger.accounts from authenticated';
    execute 'revoke all on ledger.entries from authenticated';
    execute 'revoke all on ledger.earnings from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on ledger.accounts from anon';
    execute 'revoke all on ledger.entries from anon';
    execute 'revoke all on ledger.earnings from anon';
  end if;
end;
$$;

-- The entitlement's order reference becomes real now that the order table exists (slice C's comment in
-- 0005 said the R3 migration that creates the orders table would add it).
alter table enrolment.entitlements
  add constraint entitlements_order_fk
  foreign key (order_id) references orders.orders (id) on delete set null;

-- ------------------------------------------------------------------ account resolution
-- §8.1's accounts are created on first use, keyed by kind, owner and currency. Two statements
-- because `on conflict` can only infer one of the two partial unique indexes at a time.
create or replace function ledger.account(p_kind ledger.account_kind, p_owner uuid, p_currency text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_currency char(3) := upper(p_currency);
  v_id uuid;
begin
  if p_owner is null then
    insert into ledger.accounts (kind, owner_account_id, currency)
    values (p_kind, null, v_currency)
    on conflict (kind, currency) where owner_account_id is null do nothing;

    select id into v_id from ledger.accounts
    where kind = p_kind and owner_account_id is null and currency = v_currency;
  else
    insert into ledger.accounts (kind, owner_account_id, currency)
    values (p_kind, p_owner, v_currency)
    on conflict (kind, owner_account_id, currency) where owner_account_id is not null do nothing;

    select id into v_id from ledger.accounts
    where kind = p_kind and owner_account_id = p_owner and currency = v_currency;
  end if;

  return v_id;
end;
$$;

revoke all on function ledger.account(ledger.account_kind, uuid, text) from public;

-- ------------------------------------------------------------------ fulfilment (F06, §8)
--
-- Takes the delivery's id and the provider's authoritative answer (F05 read it; the body was never
-- trusted). Runs as one transaction: the event row is locked, then the order row, so two deliveries of
-- one order serialise, and a replay finds the order settled and writes nothing (S4/S5).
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
    select account_id into v_payable
    from instructor.instructor_profiles
    where id = v_course.instructor_profile_id;

    v_payable := ledger.account('instructor_payable', v_payable, v_order.currency::text);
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

  insert into ledger.entries (
    account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description
  )
  values (
    v_platform, 'commission', 'credit', v_commission, v_order.currency, v_order.id, null,
    'platform commission for ' || v_order.reference
  );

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

  return 'fulfilled';
end;
$$;

-- Server-only: the intake runs on the connection owner, never on a browser role (S10, §8).
revoke all on function payments.fulfil_order(uuid, text, bigint, text, text, timestamptz) from public;
