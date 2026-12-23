-- 0022 self-service age audit fix
--
-- `admin.record_audit` is restricted to staff roles, so the owner-facing
-- `ai.record_own_age_details` could not write its audit row and failed with
-- `forbidden`. Add an audit helper that any authenticated account may use for
-- its own audited self-service actions, and point the age function at it.

create or replace function admin.record_user_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_before jsonb default null,
  p_after jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
  values (v_actor, p_action, p_target_type, p_target_id, p_before, p_after)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function admin.record_user_audit(text, text, text, jsonb, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function admin.record_user_audit(text, text, text, jsonb, jsonb) to authenticated';
  end if;
end $$;

create or replace function ai.record_own_age_details(
  p_date_of_birth date,
  p_guardian_consent boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_before ai.account_age%rowtype;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.email_verified() then
    raise exception 'email_unverified' using errcode = '42501';
  end if;

  perform 1 from identity.accounts where id = v_account and status = 'active';
  if not found then
    raise exception 'account_inactive' using errcode = '42501';
  end if;

  if p_date_of_birth is not null and p_date_of_birth > current_date then
    raise exception 'Date of birth cannot be in the future.' using errcode = '22023';
  end if;

  select * into v_before from ai.account_age where account_id = v_account;

  insert into ai.account_age (account_id, date_of_birth, guardian_consent_at)
  values (v_account, p_date_of_birth,
          case when p_guardian_consent is true then now() else null end)
  on conflict (account_id) do update
    set date_of_birth = excluded.date_of_birth,
        guardian_consent_at = excluded.guardian_consent_at;

  perform admin.record_user_audit(
    'ai.age_details_recorded', 'account_age', v_account::text,
    case when v_before.account_id is null then null
         else jsonb_build_object('date_of_birth', v_before.date_of_birth,
                                 'guardian_consent_at', v_before.guardian_consent_at) end,
    jsonb_build_object('date_of_birth', p_date_of_birth, 'guardian_consent', p_guardian_consent)
  );
end;
$$;

revoke all on function ai.record_own_age_details(date, boolean) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.record_own_age_details(date, boolean) to authenticated';
  end if;
end $$;
