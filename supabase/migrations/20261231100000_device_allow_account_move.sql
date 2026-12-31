-- Owner request 31 December 2026: an account must be usable on the device the user is on, even if it
-- was first bound to another device (for example after reinstalling the mobile app or moving from web
-- to mobile). `identity.bind_device` therefore no longer raises `device_mismatch`; it re-binds the
-- account to the new device hash. The per-device daily free credit dedup (20261227100000) is
-- unchanged, so multi-account farming of free credits is still blocked at device level.
--
-- This supersedes the `device_mismatch` refusal in 20261224140000 and 20261227110000.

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

  -- An account may move to a new device: update (or insert) the binding without refusing.
  insert into identity.device_bindings (account_id, device_hash, user_agent)
  values (
    v_account,
    p_device_hash,
    nullif(left(btrim(coalesce(p_user_agent, '')), 300), '')
  )
  on conflict (account_id) do update
    set device_hash = excluded.device_hash,
        last_seen_at = now(),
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
