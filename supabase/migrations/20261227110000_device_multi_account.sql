-- Owner request 27 December 2026: a device may be used by more than one account, so the login and
-- registration flows must not refuse a second account on the same device. The per-device daily free
-- credit dedup (20261227100000) still limits one grant per device per UTC day, so multi-account
-- farming of free credits is still blocked.
--
-- 1) Drop the unique constraint on identity.device_bindings.device_hash so several accounts can
--    share one device fingerprint.
-- 2) Rewrite identity.bind_device to stop raising device_in_use; it still raises device_mismatch
--    (one account, one device), device_required (malformed hash) and email_unverified.

alter table identity.device_bindings
  drop constraint if exists identity_device_bindings_device_hash_key;
alter table identity.device_bindings
  drop constraint if exists device_bindings_device_hash_key;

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

  -- One account still binds to one device only. A device may now be shared by several accounts.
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
