-- 0021 self-service age details (onboarding / profile)
--
-- SN-FS-AI-001 §7.4 keeps `ai.account_age` as the single age record, written only through an
-- audited function. Registration and onboarding now let the account holder record their own date
-- of birth (and guardian consent), so a second, Administrator-only step is no longer required.
-- This function is the owner-facing counterpart of `ai.record_age_details`: it writes the same
-- row, runs the same checks, and writes the same audit entry, but acts as `auth.uid()` and
-- refuses anyone whose email is not yet verified.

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

  perform admin.record_audit(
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
