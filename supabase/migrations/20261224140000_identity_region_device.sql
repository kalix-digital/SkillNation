-- P20-1 (owner direction 24 Dec 2026; SN-DEC-057): learner country and time zone, and one device
-- per account.
--
-- 1) identity.profiles gains `timezone` (IANA name) beside the existing `country_code`. The learner
--    records country and time zone during onboarding so dates and times are shown in their own
--    country (SN-FS-SM-001).
-- 2) identity.device_bindings maps one account to one device fingerprint hash and one device to one
--    account. The fingerprint is computed in the browser from stable device properties and hashed
--    by the application; only the hash is stored. One account = one device and one device = one
--    account, so a single phone cannot hold several accounts to collect daily free AI credits.

-- ---------------------------------------------------------------- profile region
alter table identity.profiles add column timezone text;

alter table identity.profiles
  add constraint identity_profiles_country_code_check
  check (country_code is null or country_code::text ~ '^[A-Z]{2}$');

alter table identity.profiles
  add constraint identity_profiles_timezone_check
  check (
    timezone is null
    or (
      char_length(timezone) between 1 and 64
      and timezone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$'
    )
  );

create or replace function identity.record_own_region(
  p_country_code text,
  p_timezone text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_country text;
  v_timezone text;
  v_before identity.profiles%rowtype;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.email_verified() then
    raise exception 'email_unverified' using errcode = '42501';
  end if;
  perform 1 from identity.accounts a where a.id = v_account and a.status = 'active';
  if not found then
    raise exception 'account_inactive' using errcode = '42501';
  end if;

  v_country := upper(btrim(coalesce(p_country_code, '')));
  if v_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid_country' using errcode = '22023';
  end if;

  v_timezone := btrim(coalesce(p_timezone, ''));
  if char_length(v_timezone) < 1 or char_length(v_timezone) > 64
     or v_timezone !~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$' then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;

  select * into v_before from identity.profiles where account_id = v_account for update;
  if not found then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;

  update identity.profiles
  set country_code = v_country::char(2), timezone = v_timezone
  where account_id = v_account;

  perform admin.record_user_audit(
    'identity.region_recorded', 'profile', v_account::text,
    jsonb_build_object('country_code', v_before.country_code, 'timezone', v_before.timezone),
    jsonb_build_object('country_code', v_country, 'timezone', v_timezone)
  );
end;
$$;

revoke all on function identity.record_own_region(text, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function identity.record_own_region(text, text) to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- device binding
create table identity.device_bindings (
  account_id uuid primary key references identity.accounts (id) on delete cascade,
  device_hash text not null unique,
  user_agent text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint identity_device_bindings_hash_check check (device_hash ~ '^[0-9a-f]{64}$')
);

alter table identity.device_bindings enable row level security;
alter table identity.device_bindings force row level security;

revoke all on identity.device_bindings from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on identity.device_bindings to authenticated';
  end if;
end $$;

create policy device_bindings_self_read on identity.device_bindings
  for select to authenticated using (account_id = auth.uid());

create or replace function identity.bind_device(
  p_device_hash text,
  p_user_agent text default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_other uuid;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.email_verified() then
    raise exception 'email_unverified' using errcode = '42501';
  end if;
  perform 1 from identity.accounts a where a.id = v_account and a.status = 'active';
  if not found then
    raise exception 'account_inactive' using errcode = '42501';
  end if;
  if p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'device_required' using errcode = '22023';
  end if;

  select d.account_id into v_other
  from identity.device_bindings d
  where d.device_hash = p_device_hash and d.account_id <> v_account
  limit 1;
  if v_other is not null then
    raise exception 'device_in_use' using errcode = '42501';
  end if;

  if exists (
    select 1 from identity.device_bindings d
    where d.account_id = v_account and d.device_hash <> p_device_hash
  ) then
    raise exception 'device_mismatch' using errcode = '42501';
  end if;

  insert into identity.device_bindings (account_id, device_hash, user_agent)
  values (
    v_account,
    p_device_hash,
    nullif(left(btrim(coalesce(p_user_agent, '')), 300), '')
  )
  on conflict (account_id) do update
    set last_seen_at = now(),
        user_agent = coalesce(excluded.user_agent, identity.device_bindings.user_agent);

  return 'ok';
end;
$$;

revoke all on function identity.bind_device(text, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function identity.bind_device(text, text) to authenticated';
  end if;
end $$;

create or replace function identity.admin_reset_device(p_account uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row identity.device_bindings%rowtype;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_row from identity.device_bindings where account_id = p_account;
  if not found then
    return jsonb_build_object('reset', false);
  end if;
  delete from identity.device_bindings where account_id = p_account;
  perform admin.record_audit(
    'identity.device_reset', 'account', p_account::text,
    jsonb_build_object('device_hash', v_row.device_hash), null
  );
  return jsonb_build_object('reset', true);
end;
$$;

revoke all on function identity.admin_reset_device(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function identity.admin_reset_device(uuid) to authenticated';
  end if;
end $$;
