-- P20-1: learner country/time zone and one-device account binding (SN-DEC-057; SN-DBD-001 §3.2,
-- §3.6; SN-API-001 §3.1, SN-FS-SM-001).
--
-- Covers: the new profile columns and constraints; the audited own-region function (normalisation,
-- validation, unverified refusal); the forced-RLS, read-own device binding table; one account = one
-- device and one device = one account; the unverified and malformed refusals; direct-select
-- isolation; and the audited Administrator device reset. Own accounts 191–194.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/identity_region_device.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000191', 'region-learner-a@example.test', '{"display_name":"Region Learner A"}'),
  ('00000000-0000-0000-0000-000000000192', 'region-learner-b@example.test', '{"display_name":"Region Learner B"}'),
  ('00000000-0000-0000-0000-000000000193', 'region-unverified@example.test', '{"display_name":"Region Unverified"}'),
  ('00000000-0000-0000-0000-000000000194', 'region-admin@example.test', '{"display_name":"Region Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000191',
  '00000000-0000-0000-0000-000000000192',
  '00000000-0000-0000-0000-000000000194'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000194', 'admin');

-- ---------------------------------------------------------------- schema and RLS posture
select public.assert_true(
  exists (select 1 from information_schema.columns
          where table_schema = 'identity' and table_name = 'profiles' and column_name = 'timezone')
  and exists (select 1 from pg_constraint where conname = 'identity_profiles_country_code_check')
  and exists (select 1 from pg_constraint where conname = 'identity_profiles_timezone_check'),
  'P20-1 profile region columns and checks exist');

select public.assert_true(
  (select c.relrowsecurity and c.relforcerowsecurity from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'identity' and c.relname = 'device_bindings'),
  'P20-1 identity.device_bindings uses forced RLS');

select public.assert_true(
  not has_table_privilege('authenticated', 'identity.device_bindings', 'insert')
  and not has_table_privilege('authenticated', 'identity.device_bindings', 'update')
  and not has_table_privilege('authenticated', 'identity.device_bindings', 'delete')
  and not has_table_privilege('anon', 'identity.device_bindings', 'select')
  and has_table_privilege('authenticated', 'identity.device_bindings', 'select'),
  'P20-1 direct writes to device bindings are closed and anon cannot read');

-- ---------------------------------------------------------------- record_own_region
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000193';
do $$
begin
  begin
    perform identity.record_own_region('NG', 'Africa/Lagos');
    raise exception 'ASSERT FAILED: unverified account recorded a region';
  exception when others then
    if sqlerrm not like 'email_unverified%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000191';
select identity.record_own_region('ng', 'Africa/Lagos');
do $$
begin
  begin
    perform identity.record_own_region('NGA', 'Africa/Lagos');
    raise exception 'ASSERT FAILED: invalid country was accepted';
  exception when others then
    if sqlerrm not like 'invalid_country%' then raise; end if;
  end;
  begin
    perform identity.record_own_region('NG', 'Africa/Lagos; drop');
    raise exception 'ASSERT FAILED: invalid time zone was accepted';
  exception when others then
    if sqlerrm not like 'invalid_timezone%' then raise; end if;
  end;
end $$;

reset role;
select public.assert_true(
  (select country_code::text = 'NG' and timezone = 'Africa/Lagos'
   from identity.profiles where account_id = '00000000-0000-0000-0000-000000000191'),
  'P20-1 the own region is stored with the country code normalised');

select public.assert_true(
  (select count(*) from admin.audit_log
   where action = 'identity.region_recorded'
     and target_type = 'profile'
     and target_id = '00000000-0000-0000-0000-000000000191'
     and actor_account_id = '00000000-0000-0000-0000-000000000191') = 1,
  'P20-1 recording a region writes one audit row');

-- ---------------------------------------------------------------- bind_device
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000191';
select identity.bind_device(repeat('a', 64), 'Device A');
select identity.bind_device(repeat('a', 64), 'Device A');
do $$
begin
  begin
    perform identity.bind_device(repeat('b', 64), 'Device A');
    raise exception 'ASSERT FAILED: account bound to a second device';
  exception when others then
    if sqlerrm not like 'device_mismatch%' then raise; end if;
  end;
  begin
    perform identity.bind_device('not-a-hash', 'Device A');
    raise exception 'ASSERT FAILED: malformed device hash was accepted';
  exception when others then
    if sqlerrm not like 'device_required%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000192';
do $$
begin
  begin
    perform identity.bind_device(repeat('a', 64), 'Device B');
    raise exception 'ASSERT FAILED: a second account used the same device';
  exception when others then
    if sqlerrm not like 'device_in_use%' then raise; end if;
  end;
end $$;
select identity.bind_device(repeat('b', 64), 'Device B');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000193';
do $$
begin
  begin
    perform identity.bind_device(repeat('c', 64), 'Device C');
    raise exception 'ASSERT FAILED: unverified account bound a device';
  exception when others then
    if sqlerrm not like 'email_unverified%' then raise; end if;
  end;
end $$;

-- Direct select shows only the caller's own binding.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000191';
do $$
begin
  perform public.assert_true(
    (select count(*) from identity.device_bindings) = 1,
    'P20-1 a learner reads only their own device binding');
end $$;

set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform (select count(*) from identity.device_bindings);
    raise exception 'ASSERT FAILED: anon read device bindings';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- administrator reset
reset role;
select public.assert_true(
  (select count(*) from identity.device_bindings
   where account_id = '00000000-0000-0000-0000-000000000191'
     and device_hash = repeat('a', 64)) = 1,
  'P20-1 a repeat bind keeps one device row');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000192';
do $$
begin
  begin
    perform identity.admin_reset_device('00000000-0000-0000-0000-000000000191');
    raise exception 'ASSERT FAILED: a learner reset another account device';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000194';
select identity.admin_reset_device('00000000-0000-0000-0000-000000000191');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000191';
select identity.bind_device(repeat('c', 64), 'Device C');
reset role;

select public.assert_true(
  (select count(*) from identity.device_bindings
   where account_id = '00000000-0000-0000-0000-000000000191'
     and device_hash = repeat('c', 64)) = 1,
  'P20-1 a reset account can bind to a new device');

select public.assert_true(
  (select count(*) from admin.audit_log
   where action = 'identity.device_reset'
     and target_type = 'account'
     and target_id = '00000000-0000-0000-0000-000000000191'
     and actor_account_id = '00000000-0000-0000-0000-000000000194') = 1,
  'P20-1 an administrator device reset is audited');
