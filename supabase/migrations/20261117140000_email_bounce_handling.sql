-- 0021 bounce and complaint handling (SN-MOD-015, SN-NFR-015, P7-6)
--
-- Provider delivery events (hard bounces, complaints) are recorded and, after repeated hard bounces or
-- any complaint, the account's outbound mail is suppressed. The worker resolves the recipient at send
-- time and skips suppressed addresses, so no further sends are attempted once suppression is recorded.
-- The intake endpoint records events idempotently by provider event id.

create table notify.email_suppressions (
  account_id uuid primary key references identity.accounts (id) on delete cascade,
  hard_bounce_count int not null default 0 check (hard_bounce_count >= 0),
  complaint_count int not null default 0 check (complaint_count >= 0),
  suppressed_at timestamptz,
  suppression_reason text check (suppression_reason in ('hard_bounce', 'complaint')),
  last_event_at timestamptz,
  updated_at timestamptz not null default now()
);

create table notify.email_provider_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text unique,
  provider_message_id text,
  event_type text not null,
  recipient_hash text,
  account_id uuid references identity.accounts (id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index email_provider_events_message_idx
  on notify.email_provider_events (provider_message_id)
  where provider_message_id is not null;

alter table notify.email_suppressions enable row level security;
alter table notify.email_provider_events enable row level security;

-- Delivery/suppression state is never exposed through learner-facing APIs.
revoke all on notify.email_suppressions, notify.email_provider_events from anon, authenticated;

grant usage on schema notify to authenticated;

-- Read-only suppression check for the owner-connection worker/dispatch path is done via direct table
-- access (owner bypasses RLS). No client policies are required.
