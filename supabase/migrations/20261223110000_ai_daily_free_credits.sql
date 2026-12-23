-- P15-7 (SN-FS-AIC-001 §4, §5, SN-DEC-053): daily free AI credits.
--
-- Every account receives a fixed amount of free credits (default 5) once per UTC day. The grant is
-- lazy and idempotent: `ai.grant_daily_free_credits(account)` writes one `daily_free` lot and one
-- `daily_free` entry keyed `daily_free:<account>:<UTC day>`, so a repeat call on the same day returns
-- the same lot. A daily free lot expires at the end of its UTC day, so unused free credits do not
-- carry over and the next day starts with a fresh 5. The daily expiry job (`ai.expire_due_lots`)
-- appends the `expiry` entry for an unused balance. Free credits are usage credits only: no cash
-- value, no transfer, no withdrawal. `ai.daily_free_credits` is an audited Administrator control
-- (0 disables the grant). The grant runs inside `ai.begin_run` and `studio.place_job_hold` before
-- the hold check, and the owner function `ai.claim_daily_free_credits()` claims it when a learner
-- reads their balance (`/ai/credits`, `/api/v1/ai/credits`, `/api/v1/ai/usage`).

-- ---------------------------------------------------------------- setting
insert into admin.settings (key, value)
values ('ai.daily_free_credits', '5'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- source, kind and expiry checks
alter table ai.credit_lots drop constraint credit_lots_source_check;
alter table ai.credit_lots add constraint credit_lots_source_check
  check (source in ('purchase', 'promotional', 'adjustment', 'daily_free'));

alter table ai.credit_lots drop constraint ai_credit_lots_expiry_check;
alter table ai.credit_lots add constraint ai_credit_lots_expiry_check
  check (
    (source = 'daily_free' and expires_at = date_trunc('day', granted_at, 'UTC') + interval '1 day')
    or (source <> 'daily_free' and expires_at = granted_at + interval '12 months')
  );

alter table ai.credit_entries drop constraint credit_entries_kind_check;
alter table ai.credit_entries add constraint credit_entries_kind_check
  check (kind in (
    'purchase', 'promotional', 'adjustment_credit', 'daily_free',
    'hold', 'capture', 'release', 'expiry', 'refund_reversal'
  ));

-- ---------------------------------------------------------------- daily free grant
create or replace function ai.grant_daily_free_credits(p_account uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_amount int := greatest(0, floor(ai.setting_numeric('ai.daily_free_credits', 5))::int);
  v_now timestamptz := now();
  v_day date := (v_now at time zone 'UTC')::date;
  v_key text := 'daily_free:' || p_account::text || ':' || v_day::text;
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
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || p_account::text));

  -- Idempotent per account per UTC day: a repeat call returns today's lot.
  select lot_id into v_lot from ai.credit_entries
  where idempotency_key = v_key and kind = 'daily_free';
  if v_lot is not null then
    return v_lot;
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

  return v_lot;
end;
$$;

create or replace function ai.claim_daily_free_credits()
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  return ai.grant_daily_free_credits(v_uid);
end;
$$;

-- ---------------------------------------------------------------- control whitelist
create or replace function ai.set_control(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_before jsonb;
  v_text text;
begin
  if p_key is null or p_key not in (
    'feature_ai', 'ai.daily_spend_cap_usd', 'ai.under18_daily_credits', 'ai.daily_free_credits',
    'ai.margin_pct', 'ai.fx_ngn_per_usd', 'ai.rate_per_minute', 'ai.rate_per_hour',
    'ai.rate_per_day', 'ai.max_active_runs'
  ) then
    raise exception 'Unknown AI control.' using errcode = '22023';
  end if;
  if p_value is null then
    raise exception 'A value is required.' using errcode = '22023';
  end if;
  v_text := p_value #>> '{}';

  if p_key = 'feature_ai' then
    if jsonb_typeof(p_value) <> 'boolean' then
      raise exception 'feature_ai must be true or false.' using errcode = '22023';
    end if;
  elsif p_key in ('ai.under18_daily_credits', 'ai.daily_free_credits', 'ai.rate_per_minute',
                  'ai.rate_per_hour', 'ai.rate_per_day', 'ai.max_active_runs') then
    if v_text !~ '^[0-9]+$' then
      raise exception '% must be a whole number.', p_key using errcode = '22023';
    end if;
    if p_key not in ('ai.under18_daily_credits', 'ai.daily_free_credits') and v_text::int < 1 then
      raise exception '% must be at least 1.', p_key using errcode = '22023';
    end if;
    if p_key = 'ai.daily_free_credits' and v_text::int > 1000 then
      raise exception 'ai.daily_free_credits must be at most 1000.' using errcode = '22023';
    end if;
  else
    if v_text is null or v_text !~ '^[0-9]+(\.[0-9]+)?$' then
      raise exception '% must be a non-negative number.', p_key using errcode = '22023';
    end if;
    if p_key in ('ai.daily_spend_cap_usd', 'ai.fx_ngn_per_usd') and v_text::numeric <= 0 then
      raise exception '% must be greater than zero.', p_key using errcode = '22023';
    end if;
    if p_key = 'ai.margin_pct' and v_text::numeric > 500 then
      raise exception 'ai.margin_pct must be at most 500.' using errcode = '22023';
    end if;
  end if;

  select value into v_before from admin.settings where key = p_key;
  insert into admin.settings (key, value, updated_by)
  values (p_key, p_value, v_actor)
  on conflict (key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();

  perform admin.record_audit(
    'setting.ai_control', 'setting', p_key,
    case when v_before is null then null else jsonb_build_object('value', v_before) end,
    jsonb_build_object('value', p_value)
  );
  -- `feature_ai` is also written with the shared audit action used by other hub switches.
  if p_key = 'feature_ai' then
    perform admin.record_audit(
      'setting.ai_visibility', 'setting', 'feature_ai',
      case when v_before is null then null else jsonb_build_object('enabled', v_before #>> '{}') end,
      jsonb_build_object('enabled', p_value #>> '{}')
    );
  end if;
end;
$$;

-- ---------------------------------------------------------------- orchestrator pre-call gate
-- Same gate as 20261218110000_ai_platform.sql, plus the daily free grant before the hold check.
create or replace function ai.begin_run(
  p_conversation uuid,
  p_estimated_credits int,
  p_idempotency_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_conv ai.conversations%rowtype;
  v_preset ai.presets%rowtype;
  v_model uuid;
  v_prompt_version uuid;
  v_age ai.account_age%rowtype;
  v_age_years int;
  v_under18 boolean := false;
  v_spend_micros bigint;
  v_cap_micros numeric;
  v_count int;
  v_under18_used int;
  v_ceiling int;
  v_holds int;
  v_run uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not ai.setting_bool('feature_ai', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  perform 1 from identity.accounts a
  where a.id = v_uid and a.status = 'active';
  if not found then
    raise exception 'account_inactive' using errcode = 'P0001';
  end if;
  perform 1 from identity.accounts a where a.id = v_uid and a.email_verified_at is not null;
  if not found then
    raise exception 'email_verification_required' using errcode = 'P0001';
  end if;

  select * into v_age from ai.account_age where account_id = v_uid;
  if v_age.account_id is null or v_age.date_of_birth is null then
    raise exception 'age_verification_required' using errcode = 'P0001';
  end if;
  v_age_years := extract(year from age(current_date, v_age.date_of_birth))::int;
  if v_age_years < 13 then
    raise exception 'under_age' using errcode = 'P0001';
  end if;
  if v_age_years < 18 then
    if v_age.guardian_consent_at is null then
      raise exception 'guardian_consent_required' using errcode = 'P0001';
    end if;
    v_under18 := true;
  end if;

  select * into v_conv from ai.conversations
  where id = p_conversation and account_id = v_uid and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_preset from ai.presets where id = v_conv.preset_id;
  if not found or not v_preset.is_enabled then
    raise exception 'preset_disabled' using errcode = 'P0001';
  end if;
  if v_under18 then
    if v_preset.default_model_role in ('image', 'vision')
       or v_preset.key in ('image', 'document', 'design') then
      raise exception 'under18_restricted' using errcode = 'P0001';
    end if;
  end if;

  select m.id into v_model from ai.models m
  where m.role = v_preset.default_model_role and m.is_enabled
  order by m.created_at asc, m.id asc limit 1;
  if v_model is null then
    raise exception 'model_unavailable' using errcode = 'P0001';
  end if;

  if v_preset.active_prompt_id is not null then
    select pv.id into v_prompt_version from ai.prompt_versions pv
    where pv.prompt_id = v_preset.active_prompt_id and pv.status = 'published'
    order by pv.version desc limit 1;
  end if;

  -- Global daily provider spend cap (USD -> micros).
  v_cap_micros := ai.setting_numeric('ai.daily_spend_cap_usd', 50) * 1000000;
  select coalesce(sum(provider_cost_usd_micros), 0) into v_spend_micros
  from ai.runs
  where started_at >= current_date::timestamptz;
  if v_spend_micros >= v_cap_micros then
    raise exception 'spend_cap_reached' using errcode = 'P0001';
  end if;

  -- Rate limits: minute, hour, day.
  select count(*) into v_count from ai.runs
  where account_id = v_uid and started_at >= now() - interval '1 minute';
  if v_count >= ai.setting_numeric('ai.rate_per_minute', 10) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_count from ai.runs
  where account_id = v_uid and started_at >= now() - interval '1 hour';
  if v_count >= ai.setting_numeric('ai.rate_per_hour', 60) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_count from ai.runs
  where account_id = v_uid and started_at >= current_date::timestamptz;
  if v_count >= ai.setting_numeric('ai.rate_per_day', 200) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if v_under18 then
    v_ceiling := ai.setting_numeric('ai.under18_daily_credits', 50)::int;
    select coalesce(sum(credit_charged), 0) + coalesce((
      select sum(amount_credits) from ai.credit_holds
      where account_id = v_uid and state = 'held' and created_at >= current_date::timestamptz
    ), 0)
    into v_under18_used
    from ai.runs
    where account_id = v_uid and started_at >= current_date::timestamptz;
    if v_under18_used + p_estimated_credits > v_ceiling then
      raise exception 'under18_ceiling' using errcode = 'P0001';
    end if;
  end if;

  -- Concurrency: one active hold at a time by default.
  select count(*) into v_holds from ai.credit_holds
  where account_id = v_uid and state = 'held';
  if v_holds >= ai.setting_numeric('ai.max_active_runs', 1) then
    raise exception 'concurrency_limit' using errcode = 'P0001';
  end if;

  if p_estimated_credits is null or p_estimated_credits <= 0 then
    raise exception 'A credit estimate of at least one credit is required.' using errcode = '22023';
  end if;

  -- Daily free credits for today, granted once per account per UTC day (SN-DEC-053).
  perform ai.grant_daily_free_credits(v_uid);

  insert into ai.runs (
    account_id, conversation_id, preset_id, prompt_version_id, model_id, status, started_at
  )
  values (
    v_uid, p_conversation, v_preset.id, v_prompt_version, v_model, 'reserved', now()
  )
  returning id into v_run;

  perform ai.place_hold(v_uid, v_run, p_estimated_credits);
  update ai.runs set credit_hold = p_estimated_credits where id = v_run;

  return v_run;
end;
$$;

-- ---------------------------------------------------------------- Studio job hold
-- Same function as 20261220130000_studio_core.sql, plus the daily free grant before the balance check.
create or replace function studio.place_job_hold(p_job uuid, p_operation text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_job studio.jobs%rowtype;
  v_price studio.pricing%rowtype;
  v_hold uuid;
begin
  select * into v_job from studio.jobs
  where id = p_job and account_id = v_uid
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_job.credit_hold_id is not null then
    return v_job.credit_hold_id;
  end if;
  if v_job.status <> 'queued' then
    raise exception 'job_not_queued' using errcode = 'P0001';
  end if;
  select * into v_price from studio.pricing where operation = p_operation and is_active;
  if not found then
    raise exception 'pricing_unavailable' using errcode = 'P0001';
  end if;
  if v_price.credit_cost = 0 then
    return null;
  end if;
  perform ai.ensure_credit_account(v_uid);
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || v_uid::text));
  -- Daily free credits for today, granted once per account per UTC day (SN-DEC-053).
  perform ai.grant_daily_free_credits(v_uid);
  if ai.credit_balance(v_uid) < v_price.credit_cost then
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;
  insert into ai.credit_holds (account_id, studio_job_id, amount_credits, state)
  values (v_uid, p_job, v_price.credit_cost, 'held')
  returning id into v_hold;
  insert into ai.credit_entries (account_id, kind, amount_credits, idempotency_key)
  values (v_uid, 'hold', v_price.credit_cost, 'studio:' || p_job::text);
  update studio.jobs set credit_hold_id = v_hold where id = p_job;
  return v_hold;
end;
$$;

-- ---------------------------------------------------------------- grants
revoke all on function ai.grant_daily_free_credits(uuid) from public;
revoke all on function ai.claim_daily_free_credits() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.claim_daily_free_credits() to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function ai.claim_daily_free_credits() from anon';
    execute 'revoke all on function ai.grant_daily_free_credits(uuid) from anon';
  end if;
end $$;
