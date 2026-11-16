-- 0018 notification delivery
--
-- SN-DB-001 s11.1 and s11.2 specify `notify.notifications` and `notify.email_deliveries`; neither
-- schema nor table existed yet. SN-ADR-010 turns the deliveries table into the outbox: the intent is
-- written inside the same transaction as the business change, a scheduled worker claims due rows with
-- FOR UPDATE SKIP LOCKED, and a row is dead-lettered after five attempts.
--
-- Two additions to the specified shape are required by that decision: `payload` carries the template
-- variables (so the worker never re-reads business tables), `next_attempt_at` schedules the retry, and
-- `dead_letter` is added to `delivery_status`, which s11.2 lists without it.
--
-- `recipient_hash` stores a digest rather than the address (s11.2), so the worker resolves the address
-- from `identity.accounts` at send time and no email sits in the queue table.

create schema if not exists notify;

create type notify.delivery_status as enum (
  'queued',
  'sent',
  'delivered',
  'bounced',
  'failed',
  'dead_letter'
);

create table notify.notifications (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_account_read_idx on notify.notifications (account_id, read_at desc);

create table notify.email_deliveries (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references identity.accounts (id) on delete set null,
  template text not null,
  recipient_hash text not null,
  status notify.delivery_status not null default 'queued',
  attempts int not null default 0,
  last_error text,
  provider_message_id text,
  payload jsonb not null default '{}'::jsonb,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Only queued rows are ever claimed, so the due index is partial.
create index email_deliveries_due_idx
  on notify.email_deliveries (next_attempt_at)
  where status = 'queued';

alter table notify.notifications enable row level security;
alter table notify.email_deliveries enable row level security;

-- SN-DB-001 s12: notifications are "select/update own, insert via service". The application writes
-- through the owner connection, which bypasses RLS, so no insert policy is defined for either role.
create policy notifications_self_read on notify.notifications
  for select to authenticated
  using (account_id = auth.uid());

create policy notifications_self_update on notify.notifications
  for update to authenticated
  using (account_id = auth.uid())
  with check (account_id = auth.uid());

grant usage on schema notify to authenticated;
grant select, update on notify.notifications to authenticated;

-- Delivery rows carry no learner-facing data and are never exposed through the API.
revoke all on notify.email_deliveries from anon, authenticated;

-- "Insert via service" (SN-DB-001 s12), narrowed to the caller's own account so the authenticated
-- role cannot queue mail or notices for anyone else. Security definer, because the application runs
-- every learner write as the authenticated role and must not hold an insert grant itself.
create function notify.enqueue(
  p_account uuid,
  p_template text,
  p_recipient_hash text,
  p_payload jsonb,
  p_kind text,
  p_title text,
  p_body text,
  p_link_path text
) returns void
language plpgsql
security definer
set search_path = notify, identity, pg_temp
as $$
begin
  if auth.uid() is null or auth.uid() <> p_account then
    raise exception 'notify_forbidden' using errcode = '42501';
  end if;

  insert into notify.email_deliveries (account_id, template, recipient_hash, payload)
  values (p_account, p_template, p_recipient_hash, coalesce(p_payload, '{}'::jsonb));

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (p_account, p_kind, p_title, p_body, p_link_path);
end;
$$;

revoke all on function notify.enqueue(uuid, text, text, jsonb, text, text, text, text) from public;
grant execute on function notify.enqueue(uuid, text, text, jsonb, text, text, text, text) to authenticated;
