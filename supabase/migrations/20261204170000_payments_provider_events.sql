-- P11-2 slice B (SN-FS-PAY-001 §4 F04, SN-FR-075, SN-DBD-001 §7.3, SN-BR-603, SN-SEC-003 §7).
--
-- The webhook intake needs somewhere to keep what the provider sent before it acts on it: the raw
-- payload, its hash, whether the signature was valid, and what was done with it. The hash is the
-- replay defence (`unique (provider, payload_hash, event_type)`), so a delivery repeated five times
-- writes one row.
--
-- The table is written by the intake on the server connection, never by a browser: there is no
-- insert, update or delete policy, and `anon` holds nothing at all. Staff read it for the F12
-- timeline, which is the one grant given out here.

create schema if not exists payments;

create table payments.provider_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('paystack', 'flutterwave')),
  event_type text not null check (char_length(event_type) between 1 and 120),
  provider_reference text,
  payload jsonb not null,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  signature_valid boolean not null,
  -- What the intake did with it: `received` still needs fulfilment, the other three are final.
  outcome text check (outcome in ('received', 'ignored', 'unknown_reference', 'amount_mismatch', 'fulfilled')),
  processed_at timestamptz,
  received_at timestamptz not null default now()
);

-- S4: a redelivery of the same body with the same event name is one row, whatever its reference.
create unique index uq_provider_events_hash
  on payments.provider_events (provider, payload_hash, event_type);

create index idx_provider_events_reference
  on payments.provider_events (provider_reference, received_at desc);

-- SN-BR-603: one provider reference maps to at most one order. The column has carried no
-- constraint since slice C, so the webhook is the first path that could have broken the rule.
create unique index uq_orders_provider_reference
  on orders.orders (provider_reference)
  where provider_reference is not null;

alter table payments.provider_events enable row level security;
alter table payments.provider_events force row level security;

-- S10: staff read for the timeline; no policy admits any write, so the intake's own connection
-- is the only writer and a browser role cannot forge or erase an event.
create policy provider_events_staff_read on payments.provider_events
  for select using (
    identity.is_staff(array['admin', 'course_manager', 'finance', 'super_admin']::identity.staff_role[])
  );

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema payments to authenticated';
    execute 'grant select on payments.provider_events to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on payments.provider_events from anon';
  end if;
end;
$$;
