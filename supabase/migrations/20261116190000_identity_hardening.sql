-- 0019 identity hardening: self-update lockout, rate-limit counters, data-export requests
--
-- Three gaps against SN-FR-014, SN-FR-017 and SN-FS-SM-F13:
--
-- 1. `identity.accounts` was granted `update` to `authenticated` alongside `accounts_self_update`,
--    so a signed-in learner could flip their own `status` from suspended/deactivated back to active
--    and rewrite `email` and `email_verified_at`. That defeats SN-FR-017 and SN-BR-106 outright.
--    The self-update policy is removed and `update` is narrowed to the `status` column only, which
--    the admin policy (identity.is_staff(['admin'])) still scopes to staff rows.
-- 2. Authentication attempts need per-IP and per-account counters (SN-SEC-005, SN-API-001 s5:
--    5 / 15 min). Counters live in Postgres because the app runs on serverless instances with no
--    shared memory.
-- 3. Data export requests must be recorded (SN-FS-SM-F13, SN-SEC-003 s8) and limited to one per 24 h.

create schema if not exists ops;

create table ops.rate_limit_counters (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);

create index rate_limit_counters_window_idx on ops.rate_limit_counters (window_start);

-- Infrastructure counters only: no client role may read or write them.
revoke all on ops.rate_limit_counters from anon, authenticated;

drop policy if exists accounts_self_update on identity.accounts;

revoke update on identity.accounts from authenticated;

-- Admins still change status; the row is scoped by `accounts_admin_update`, so learners match nothing.
grant update (status) on identity.accounts to authenticated;

create table identity.data_export_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  requested_at timestamptz not null default now(),
  format text not null default 'json'
);

create index data_export_requests_account_idx
  on identity.data_export_requests (account_id, requested_at desc);

alter table identity.data_export_requests enable row level security;

-- The learner may see their own export history; requests are recorded by the service on their behalf.
create policy data_export_requests_self_read on identity.data_export_requests
  for select to authenticated
  using (account_id = auth.uid());

revoke insert, update, delete on identity.data_export_requests from authenticated;
grant select on identity.data_export_requests to authenticated;
