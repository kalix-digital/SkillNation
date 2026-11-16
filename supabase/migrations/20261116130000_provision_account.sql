-- 0013 provision the application account on sign-up
--
-- Supabase Auth owns credentials (SN-ADR-013), so identity.accounts mirrors auth.users. Without a
-- trigger the application row would depend on the client calling an endpoint after sign-up, which
-- leaves accounts missing whenever that call fails. Creating both rows in the same transaction as
-- the auth user removes that failure mode.

create or replace function identity.provision_account()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_display_name text;
begin
  insert into identity.accounts (id, email, email_verified_at)
  values (new.id, new.email, new.email_confirmed_at)
  on conflict (id) do nothing;

  v_display_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if v_display_name is null or char_length(v_display_name) < 2 then
    v_display_name := split_part(coalesce(new.email, 'learner'), '@', 1);
  end if;
  -- profiles.display_name is constrained to 2–80 characters.
  v_display_name := left(v_display_name, 80);
  if char_length(v_display_name) < 2 then
    v_display_name := 'Learner';
  end if;

  insert into identity.profiles (account_id, display_name)
  values (new.id, v_display_name)
  on conflict (account_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_provision_account on auth.users;

create trigger trg_provision_account
  after insert on auth.users
  for each row execute function identity.provision_account();

-- Keep the mirrored email and verification time in step with the auth record.
create or replace function identity.sync_account_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update identity.accounts
  set email = new.email,
      email_verified_at = new.email_confirmed_at
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists trg_sync_account_email on auth.users;

create trigger trg_sync_account_email
  after update of email, email_confirmed_at on auth.users
  for each row execute function identity.sync_account_email();
