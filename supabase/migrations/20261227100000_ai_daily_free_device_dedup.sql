-- P15-7 follow-up (owner request, 27 December 2026): daily free credits are granted at most
-- once per device per UTC day, no matter how many accounts log in on that device. The grant still
-- goes to the account that triggers it first; an account that moves to another device keeps its
-- already-granted credits (account-level lots) and gets no second grant the same day.
--
-- Adds `ai.device_daily_free_grants` to record which device received the grant on which UTC day,
-- and rewrites `ai.grant_daily_free_credits(uuid)` to consult it. `ai.claim_daily_free_credits()`,
-- `ai.begin_run` and `studio.place_job_hold` are unchanged because they call the grant by account.

-- ---------------------------------------------------------------- device grant ledger
create table ai.device_daily_free_grants (
  device_hash text not null,
  grant_date date not null,
  account_id uuid not null references identity.accounts (id),
  lot_id uuid references ai.credit_lots (id),
  created_at timestamptz not null default now(),
  primary key (device_hash, grant_date)
);

alter table ai.device_daily_free_grants enable row level security;
alter table ai.device_daily_free_grants force row level security;
revoke all on ai.device_daily_free_grants from public, anon, authenticated;

-- ---------------------------------------------------------------- grant rewrite
create or replace function ai.grant_daily_free_credits(p_account uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_amount int := greatest(0, floor(ai.setting_numeric('ai.daily_free_credits', 300))::int);
  v_now timestamptz := now();
  v_day date := (v_now at time zone 'UTC')::date;
  v_key text := 'daily_free:' || p_account::text || ':' || v_day::text;
  v_device text;
  v_lot uuid;
begin
  if p_account is null then
    raise exception 'An account is required.' using errcode = '22023';
  end if;
  if v_amount <= 0 then
    return null;
  end if;
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform ai.ensure_credit_account(p_account);

  -- Resolve the device bound to this account (if any). Unbound accounts keep per-account behaviour.
  select device_hash into v_device from identity.device_bindings where account_id = p_account;

  -- Advisory locks: per account, and per device when bound, to close the race between accounts.
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || p_account::text));
  if v_device is not null then
    perform pg_advisory_xact_lock(hashtext('ai_credit_device:' || v_device));
  end if;

  -- Idempotent per account per UTC day: a repeat call returns today's lot.
  select lot_id into v_lot from ai.credit_entries
  where idempotency_key = v_key and kind = 'daily_free';
  if v_lot is not null then
    return v_lot;
  end if;

  -- Device-level dedup: one grant per device per UTC day across all accounts.
  if v_device is not null and exists (
    select 1 from ai.device_daily_free_grants where device_hash = v_device and grant_date = v_day
  ) then
    return null;
  end if;

  insert into ai.credit_lots (
    account_id, source, source_reference, granted_at, expires_at, granted_credits, remaining_credits, status
  )
  values (
    p_account, 'daily_free', v_day::text, v_now,
    date_trunc('day', v_now, 'UTC') + interval '1 day', v_amount, v_amount, 'active'
  )
  returning id into v_lot;

  insert into ai.credit_entries (
    account_id, lot_id, kind, amount_credits, idempotency_key, reason
  )
  values (p_account, v_lot, 'daily_free', v_amount, v_key, 'Daily free credits for ' || v_day::text);

  if v_device is not null then
    insert into ai.device_daily_free_grants (device_hash, grant_date, account_id, lot_id)
    values (v_device, v_day, p_account, v_lot)
    on conflict (device_hash, grant_date) do nothing;
  end if;

  return v_lot;
end;
$$;

revoke all on function ai.grant_daily_free_credits(uuid) from public;
revoke all on function ai.grant_daily_free_credits(uuid) from anon;
-- internal: no client execute (unchanged)
