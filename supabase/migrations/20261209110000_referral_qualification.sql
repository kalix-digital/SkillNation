-- P12-1 slice C (SN-RFL-001 §4.4–§4.5, §6 D5–D6, §7 S5–S8; SN-FS-REF-001 F04–F05, §6's eight
-- conditions; SN-BR-501, SN-BR-502, SN-BR-510).
--
-- Attribution and qualification. Registration is Supabase auth plus `identity.provision_account`, so
-- `referral.claim` is a second call in the registration action (D5): it writes one `pending` row and
-- never fails the registration, because the account already exists by the time it runs. Qualification
-- is server-side and runs from two places (SN-BR-502, D6): the trigger on the verification transition,
-- and `referral.qualify_pending` on the daily job, which catches a condition switched on later, a
-- suspension lifted, or a verification the trigger could not finish.
--
-- The five mandatory conditions of §6 are checked here and nothing else is trusted: the code must be
-- the referrer's, the referred must be verified, the two accounts must differ, the referrer must be
-- active at qualification time, and the account must have been created after the code existed. The
-- two optional conditions (7 lesson activity, 8 different network) are read from `admin.settings` and
-- are off at launch (Q4).

create or replace function referral.setting_bool(p_key text, p_default boolean)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::boolean from admin.settings where key = p_key),
    p_default
  );
$$;

revoke all on function referral.setting_bool(text, boolean) from public;
revoke all on function referral.setting_bool(text, boolean) from anon, authenticated;

-- ---------------------------------------------------------------- F04: attribution (D5)
--
-- One `pending` row per referred account, and the unique index on `referred_account_id` is the guard
-- (SN-BR-501). A second claim by the same account answers its own row instead of erroring, because the
-- action that calls this is a retried form submit, not a probe.
--
-- A course-less link (Q2) writes a null `course_id` and counts toward no threshold. A course that is
-- not `free_referral` is treated the same way: the registration is still attributed, and the code
-- cannot be used to attach a referral to a paid course (SN-BR-506).
create or replace function referral.claim(p_code text, p_course uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_code text := referral.normalise_code(p_code);
  v_referrer uuid;
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if v_code is null then
    raise exception 'unknown_code' using errcode = 'P0002';
  end if;

  select c.account_id into v_referrer from referral.codes c where c.code = v_code;
  if not found then
    raise exception 'unknown_code' using errcode = 'P0002';
  end if;

  if v_referrer = v_actor then
    raise exception 'self_referral' using errcode = '42501';
  end if;

  select a.id into v_id
  from referral.attributions a
  where a.referred_account_id = v_actor;

  if found then
    return v_id;
  end if;

  if p_course is not null and not exists (
    select 1 from catalogue.courses c
    where c.id = p_course
      and c.access_type = 'free_referral'
      and c.deleted_at is null
  ) then
    p_course := null;
  end if;

  -- A suspended referrer still collects `pending` rows (S8); what SN-BR-510 stops is their
  -- qualification, which is `referral.qualify`'s condition 5.
  insert into referral.attributions (code, referrer_account_id, referred_account_id, course_id)
  values (v_code, v_referrer, v_actor, p_course)
  on conflict (referred_account_id) do nothing
  returning id into v_id;

  if v_id is null then
    select a.id into v_id
    from referral.attributions a
    where a.referred_account_id = v_actor;
  end if;

  return v_id;
end;
$$;

revoke all on function referral.claim(text, uuid) from public;

-- ---------------------------------------------------------------- F05: qualification (§6)
--
-- One pending attribution at a time. The function is idempotent: a `qualified` row is returned as it
-- is, and a row that fails a condition stays `pending` for the job to try again after the condition
-- changes. Nothing is stored but the state and its instant — the count is always derived (§4.6).
--
-- The optional conditions are inside the function rather than in a nightly recalculation, so a
-- setting switched on applies at the next evaluation and needs no migration (Q4).
create or replace function referral.qualify(p_attribution uuid)
returns referral.attribution_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row referral.attributions;
  v_code referral.codes;
  v_referrer identity.accounts;
  v_referred identity.accounts;
begin
  select * into v_row from referral.attributions a where a.id = p_attribution;
  if not found then
    raise exception 'unknown_attribution' using errcode = 'P0002';
  end if;

  if v_row.state <> 'pending' then
    return v_row.state;
  end if;

  select * into v_code from referral.codes c where c.code = v_row.code;
  select * into v_referrer from identity.accounts a where a.id = v_row.referrer_account_id;
  select * into v_referred from identity.accounts a where a.id = v_row.referred_account_id;

  -- Condition 1: the attribution was made with the referrer's own code.
  -- Condition 3: the two accounts differ.
  if v_code.account_id <> v_row.referrer_account_id or v_row.referrer_account_id = v_row.referred_account_id then
    return v_row.state;
  end if;

  -- Condition 2: the referred account is verified.
  if v_referred.email_verified_at is null then
    return v_row.state;
  end if;

  -- Condition 5: the referrer is active at qualification time (SN-BR-510).
  if v_referrer.status <> 'active' then
    return v_row.state;
  end if;

  -- Condition 6: the referred account existed after the code did, so a code cannot qualify an account
  -- that predates it.
  if v_referred.created_at < v_code.created_at then
    return v_row.state;
  end if;

  -- Condition 7 (optional, off at launch): the referred account has completed at least one lesson.
  if referral.setting_bool('referral_require_lesson', false) and not exists (
    select 1 from enrolment.lesson_progress lp
    where lp.account_id = v_row.referred_account_id
      and lp.completed_at is not null
  ) then
    return v_row.state;
  end if;

  -- Condition 8 (optional, off at launch): the attribution carries no same-network cluster signal.
  -- §9's cluster is the only network evidence the platform holds, so this is what "different network"
  -- can mean without storing a raw address (SN-BR-509).
  if referral.setting_bool('referral_block_same_network', false) and exists (
    select 1 from referral.fraud_signals s
    where s.attribution_id = v_row.id
      and s.signal = 'same_network_cluster'
  ) then
    return v_row.state;
  end if;

  update referral.attributions
  set state = 'qualified',
      qualified_at = now()
  where id = v_row.id
    and state = 'pending';

  return 'qualified'::referral.attribution_state;
end;
$$;

revoke all on function referral.qualify(uuid) from public;
revoke all on function referral.qualify(uuid) from anon, authenticated;

-- ---------------------------------------------------------------- F05: the daily sweep (D6)
--
-- The job's half of SN-BR-502. It walks the pending rows whose referred account is verified, oldest
-- first, and lets `qualify` decide each one, so the conditions are written once. A bounded page keeps
-- one run's work predictable; the schedule runs daily and the backlog is the exception, not the rule.
create or replace function referral.qualify_pending(p_limit int default 200)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row record;
  v_qualified int := 0;
begin
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  for v_row in
    select a.id
    from referral.attributions a
    join identity.accounts r on r.id = a.referred_account_id
    where a.state = 'pending'
      and r.email_verified_at is not null
    order by a.created_at
    limit p_limit
  loop
    if referral.qualify(v_row.id) = 'qualified' then
      v_qualified := v_qualified + 1;
    end if;
  end loop;

  return v_qualified;
end;
$$;

revoke all on function referral.qualify_pending(int) from public;
revoke all on function referral.qualify_pending(int) from anon, authenticated;

-- ---------------------------------------------------------------- the verification hook (SN-BR-502)
--
-- `identity.accounts.email_verified_at` moves from null when the auth record confirms the address
-- (`identity.sync_account_email`). The trigger qualifies that account's attribution in the same
-- transaction, so the common case needs no job run.
--
-- A failure here must not fail the verification: the learner's address is confirmed either way, and
-- the daily job retries what the trigger could not finish (D6). The swallowed error is reported as a
-- warning so it is visible in the logs rather than lost.
create or replace function referral.on_account_verified()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_attribution uuid;
begin
  select a.id into v_attribution
  from referral.attributions a
  where a.referred_account_id = new.id
    and a.state = 'pending';

  if found then
    begin
      perform referral.qualify(v_attribution);
    exception when others then
      raise warning 'referral qualification failed for attribution %: %', v_attribution, sqlerrm;
    end;
  end if;

  return null;
end;
$$;

revoke all on function referral.on_account_verified() from public;
revoke all on function referral.on_account_verified() from anon, authenticated;

drop trigger if exists trg_referral_on_account_verified on identity.accounts;

create trigger trg_referral_on_account_verified
  after update of email_verified_at on identity.accounts
  for each row
  when (old.email_verified_at is null and new.email_verified_at is not null)
  execute function referral.on_account_verified();

-- ---------------------------------------------------------------- the grants
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function referral.claim(text, uuid) to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function referral.claim(text, uuid) from anon';
  end if;
end $$;
