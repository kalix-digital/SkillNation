-- P11-1 slice B (SN-ORD-001 §4.1–§4.4/§4.6, SN-FS-PAY-001 §4 F01/F09, §7 SN-BR-601/602/605, §10).
--
-- The browser sends a course id and an idempotency key and nothing else: the amount, the currency
-- and the commission are copied from the catalogue row and the settings at creation, so a price change
-- afterwards cannot move what an existing order charges (SN-BR-605, D2/D3). Fulfilment, the ledger,
-- receipts and the provider call are other slices and other steps; `paid`, `fulfilled` and `refunded`
-- are never written here.

create schema if not exists orders;

-- SN-FS-PAY-001 §10: created → pending → paid → fulfilled → refunded, with expired/abandoned beside
-- them. Slice B writes `created` and the lazy `expired` transition only.
create type orders.order_state as enum
  ('created', 'pending', 'paid', 'fulfilled', 'refunded', 'expired', 'abandoned');

create table orders.orders (
  id uuid primary key default gen_random_uuid(),
  -- Server-generated, unique, and the only handle the client hands back (plan §4.2).
  reference text not null unique check (reference ~ '^ord_[a-z0-9]{20,40}$'),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete restrict,
  state orders.order_state not null default 'created',
  -- Minor units, copied at creation (SN-BR-601/602).
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  commission_bps int not null check (commission_bps between 0 and 10000),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 200),
  provider_reference text,
  checkout_url text,
  -- Written at creation; an order past this instant reads as expired (D5: lazy, no scheduler).
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- D4: the idempotency key is required, and the live row it belongs to is what a repeat returns. The
-- index is partial because plan §4.2 lets the same key open a new order once the old one has ended;
-- an ended order is not a duplicate, so it must not block the retry.
create unique index uq_orders_idempotency
  on orders.orders (account_id, idempotency_key)
  where state in ('created', 'pending');

create index idx_orders_account on orders.orders (account_id, created_at desc);
create index idx_orders_course on orders.orders (course_id);
create index idx_orders_expiry on orders.orders (expires_at)
  where state in ('created', 'pending');

create trigger trg_orders_updated
  before update on orders.orders
  for each row execute function identity.touch_updated_at();

-- ------------------------------------------------------------------ 2. the table is closed
--
-- S7/S9: every write goes through a guarded function, so the order table carries no INSERT, UPDATE
-- or DELETE policy and the trigger refuses direct DML from a browser role outright — an empty policy
-- set would answer "0 rows" for an update, which reads like success.

create or replace function orders.guard_orders()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;

  raise exception 'orders_are_managed' using errcode = '42501';
end;
$$;

revoke all on function orders.guard_orders() from public;

create trigger trg_orders_managed
  before insert or update or delete on orders.orders
  for each row execute function orders.guard_orders();

-- ------------------------------------------------------------------ 3. settings, read once

-- The order reads its own settings rather than trusting a caller's: the commission rate is
-- snapshotted, and the price bounds are the ones the seed writes (20261116090008_seed.sql).
create or replace function orders.setting_int(p_key text, p_default int)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::int from admin.settings where key = p_key),
    p_default
  );
$$;

revoke all on function orders.setting_int(text, int) from public;

-- ------------------------------------------------------------------ 4. create (F01, SN-API-030)

create or replace function orders.create_order(
  p_course uuid,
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
  v_course catalogue.courses;
  v_entitlement enrolment.entitlements;
  v_row orders.orders;
  v_reference text;
  v_commission int;
  v_min bigint;
  v_max bigint;
  v_expiry_minutes int;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if v_key is null or char_length(v_key) not between 8 and 200 then
    raise exception 'invalid_idempotency_key' using errcode = '22023';
  end if;

  -- §4.2: the same key returns the same live order, so a double click is harmless without a client
  -- lock. An order that has already ended is not returned here — the plan lets its key open a new one.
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

  -- S4: only a published, approved, undeleted course can be ordered. D1 asks for the caller's own
  -- visibility; this function is SECURITY DEFINER because S7 closes the table to direct writes, so the
  -- same two predicates the catalogue's read rule applies are repeated here, and a course the learner
  -- could not see answers not_found before its price is read.
  select * into v_course
  from catalogue.courses
  where id = p_course
    and deleted_at is null
    and lifecycle_state = 'published'
    and moderation_state = 'approved';

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_course.access_type = 'free' then
    raise exception 'course_is_free' using errcode = '22023';
  end if;

  -- S2: an account that already holds access never gets a second entitlement through an order. The
  -- source rides in DETAIL so the route can say which grant it is, without prose parsing.
  select * into v_entitlement
  from enrolment.entitlements
  where account_id = v_actor
    and course_id = p_course
    and revoked_at is null
    and (expires_at is null or expires_at > now());

  if found then
    raise exception 'already_entitled' using errcode = '23505',
      detail = v_entitlement.source::text;
  end if;

  -- S10: the same prohibition SN-BR-209 places on review, applied to a purchase.
  if v_course.owner_account_id = v_actor then
    raise exception 'self_purchase' using errcode = '42501';
  end if;

  v_min := orders.setting_int('min_price_minor', 100000);
  v_max := orders.setting_int('max_price_minor', 50000000);

  if v_course.price_minor <= 0
     or v_course.price_minor < v_min
     or v_course.price_minor > v_max then
    raise exception 'not_purchasable' using errcode = '22023';
  end if;

  v_commission := orders.setting_int('commission_rate_bps', 2500);
  v_expiry_minutes := orders.setting_int('order_expiry_minutes', 30);
  v_reference := 'ord_' || lower(replace(gen_random_uuid()::text, '-', ''));

  insert into orders.orders (
    reference, account_id, course_id, amount_minor, currency, commission_bps,
    idempotency_key, expires_at
  )
  values (
    v_reference, v_actor, p_course, v_course.price_minor, v_course.currency,
    v_commission, v_key, now() + make_interval(mins => v_expiry_minutes)
  )
  returning * into v_row;

  -- S12: the audit row rides in the same transaction; the learner cannot call admin.record_audit
  -- (it is staff-only), so the function writes the row directly, with the actor and correlation id.
  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, after, correlation_id
  )
  values (
    v_actor, 'order.created', 'orders.order', v_row.reference,
    jsonb_build_object(
      'state', v_row.state,
      'amountMinor', v_row.amount_minor,
      'currency', v_row.currency,
      'commissionBps', v_row.commission_bps,
      'expiresAt', v_row.expires_at
    ),
    p_correlation
  );

  return v_row;
end;
$$;

revoke all on function orders.create_order(uuid, text, text) from public;

-- ------------------------------------------------------------------ 5. reads and lazy expiry
--
-- D5: a read evaluates `expires_at`, stores `expired` and writes its audit row on the way out, so R3
-- needs no scheduler. `order_for_verify` keeps the same read but answers order_expired instead of the
-- row, so the verify path can report the instant it passed.

create or replace function orders.read_order(p_reference text)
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

  select * into v_row
  from orders.orders
  where reference = p_reference
    and account_id = v_actor
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_row.state in ('created', 'pending') and v_row.expires_at <= now() then
    update orders.orders
    set state = 'expired'
    where id = v_row.id
    returning * into v_row;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      v_actor, 'order.expired', 'orders.order', v_row.reference,
      jsonb_build_object('state', 'pending'),
      jsonb_build_object('state', v_row.state, 'expiresAt', v_row.expires_at),
      null
    );
  end if;

  return v_row;
end;
$$;

revoke all on function orders.read_order(text) from public;

create or replace function orders.order_for_verify(p_reference text)
returns orders.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row orders.orders;
begin
  v_row := orders.read_order(p_reference);

  if v_row.state = 'expired' then
    raise exception 'order_expired' using errcode = '22023',
      detail = v_row.expires_at;
  end if;

  return v_row;
end;
$$;

revoke all on function orders.order_for_verify(text) from public;

create or replace function orders.list_orders()
returns setof orders.orders
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select *
  from orders.orders
  where account_id = auth.uid()
  order by created_at desc;
$$;

revoke all on function orders.list_orders() from public;

-- ------------------------------------------------------------------ 6. RLS and grants

alter table orders.orders enable row level security;
alter table orders.orders force row level security;

-- S6/S11: a learner reads only their own orders; staff read them all through their own policy, and
-- no policy admits a write, so the table's only write path is the guarded functions above.
create policy orders_self_read on orders.orders
  for select using (account_id = auth.uid());

create policy orders_staff_read on orders.orders
  for select using (
    identity.is_staff(array['admin', 'course_manager', 'finance', 'super_admin']::identity.staff_role[])
  );

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema orders to authenticated';
    execute 'grant select on orders.orders to authenticated';
    execute 'grant execute on function orders.create_order(uuid, text, text) to authenticated';
    execute 'grant execute on function orders.read_order(text) to authenticated';
    execute 'grant execute on function orders.order_for_verify(text) to authenticated';
    execute 'grant execute on function orders.list_orders() to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on orders.orders from anon';
    execute 'revoke all on function orders.create_order(uuid, text, text) from anon';
    execute 'revoke all on function orders.read_order(text) from anon';
    execute 'revoke all on function orders.order_for_verify(text) from anon';
    execute 'revoke all on function orders.list_orders() from anon';
  end if;
end;
$$;
