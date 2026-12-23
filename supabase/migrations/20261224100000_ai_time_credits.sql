-- P15-8 (SN-FS-AIC-001 §4, §5, §6, SN-DEC-055): time-based AI credit billing.
--
-- 1 credit = 1 second of provider answer time. A completed AI Assistant run is charged
-- `greatest(1, ceil(latency_ms / 1000))` credits, rounded up to a whole second with a minimum of
-- 1 credit. The hold is `ai.hold_seconds` credits (default 60, one minute). The daily free grant
-- default becomes 300 credits (5 minutes) and the Administrator control range becomes 0–86400.
-- Provider cost is still recorded in USD micros for cost and margin reports, but token counts no
-- longer set the credit charge.

-- ---------------------------------------------------------------- settings
insert into admin.settings (key, value)
values ('ai.hold_seconds', '60'::jsonb)
on conflict (key) do nothing;

-- Move the shipped default (5 credits) to the time-based default (300 credits = 5 minutes).
update admin.settings
set value = '300'::jsonb, updated_at = now()
where key = 'ai.daily_free_credits' and (value #>> '{}') = '5';

-- ---------------------------------------------------------------- daily free default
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
    'ai.hold_seconds', 'ai.margin_pct', 'ai.fx_ngn_per_usd', 'ai.rate_per_minute',
    'ai.rate_per_hour', 'ai.rate_per_day', 'ai.max_active_runs'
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
  elsif p_key in ('ai.under18_daily_credits', 'ai.daily_free_credits', 'ai.hold_seconds',
                  'ai.rate_per_minute', 'ai.rate_per_hour', 'ai.rate_per_day', 'ai.max_active_runs') then
    if v_text !~ '^[0-9]+$' then
      raise exception '% must be a whole number.', p_key using errcode = '22023';
    end if;
    if p_key not in ('ai.under18_daily_credits', 'ai.daily_free_credits') and v_text::int < 1 then
      raise exception '% must be at least 1.', p_key using errcode = '22023';
    end if;
    if p_key = 'ai.daily_free_credits' and v_text::int > 86400 then
      raise exception 'ai.daily_free_credits must be at most 86400.' using errcode = '22023';
    end if;
    if p_key = 'ai.hold_seconds' and v_text::int > 3600 then
      raise exception 'ai.hold_seconds must be at most 3600.' using errcode = '22023';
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

-- ---------------------------------------------------------------- run estimate adds hold seconds
create or replace function ai.run_estimate(p_conversation uuid, p_estimated_input_tokens int)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_conv ai.conversations%rowtype;
  v_preset ai.presets%rowtype;
  v_model ai.models%rowtype;
  v_rate ai.credit_rate_card%rowtype;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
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
  select * into v_model from ai.models m
  where m.role = v_preset.default_model_role and m.is_enabled
  order by m.created_at asc, m.id asc limit 1;
  if not found then
    raise exception 'model_unavailable' using errcode = 'P0001';
  end if;
  select * into v_rate from ai.credit_rate_card rc
  where rc.model_id = v_model.id and rc.effective_from <= now()
  order by rc.effective_from desc limit 1;

  return jsonb_build_object(
    'presetKey', v_preset.key,
    'presetName', v_preset.name,
    'modelRole', v_model.role,
    'modelRowId', v_model.id,
    'modelId', v_model.model_id,
    'provider', v_model.provider,
    'maxInputTokens', v_preset.max_input_tokens,
    'maxOutputTokens', least(v_preset.max_output_tokens, v_model.max_output_tokens),
    'estimatedInputTokens', greatest(coalesce(p_estimated_input_tokens, 0), 0),
    'holdSeconds', greatest(1, floor(ai.setting_numeric('ai.hold_seconds', 60))::int),
    'inputUsdPerMillion', v_model.input_usd_per_million,
    'outputUsdPerMillion', v_model.output_usd_per_million,
    'imageUsdPerUnit', v_model.image_usd_per_unit,
    'fxNgnPerUsd', ai.setting_numeric('ai.fx_ngn_per_usd', 1600),
    'marginPct', ai.setting_numeric('ai.margin_pct', 50),
    'rateCard', case when v_rate.id is null then null else jsonb_build_object(
      'inputCreditsPer1k', v_rate.input_credits_per_1k,
      'outputCreditsPer1k', v_rate.output_credits_per_1k,
      'imageCreditsPerUnit', v_rate.image_credits_per_unit
    ) end
  );
end;
$$;

-- ---------------------------------------------------------------- time-based capture
-- Charge = greatest(1, ceil(latency_ms / 1000)) credits (1 credit = 1 second). Token counts and
-- provider cost are still recorded for cost and margin reports, but they no longer set the charge.
create or replace function ai.complete_run(
  p_run uuid,
  p_input_tokens int,
  p_output_tokens int,
  p_image_units int,
  p_latency_ms int,
  p_provider_cost_usd_micros bigint,
  p_provider_request_id text default null
)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run ai.runs%rowtype;
  v_hold ai.credit_holds%rowtype;
  v_fx numeric := ai.setting_numeric('ai.fx_ngn_per_usd', 1600);
  v_margin numeric := ai.setting_numeric('ai.margin_pct', 50);
  v_actual int := 0;
  v_total_remaining int;
  v_other_holds int;
  v_available int;
  v_charge int;
  v_unused int := 0;
  v_lot record;
  v_take int;
  v_remaining_to_debit int;
begin
  select * into v_run from ai.runs where id = p_run for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if auth.uid() is not null and auth.uid() <> v_run.account_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_run.status not in ('reserved', 'running') then
    raise exception 'Run is already settled.' using errcode = '55000';
  end if;
  if p_input_tokens is null or p_input_tokens < 0 or p_output_tokens is null or p_output_tokens < 0 then
    raise exception 'Token counts must be zero or more.' using errcode = '22023';
  end if;
  if p_latency_ms is null or p_latency_ms < 0 then
    raise exception 'Latency must be zero or more.' using errcode = '22023';
  end if;

  v_actual := greatest(1, ceil(p_latency_ms::numeric / 1000)::int);

  select * into v_hold from ai.credit_holds where run_id = p_run for update;
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || v_run.account_id::text));

  select coalesce(sum(remaining_credits), 0)::int into v_total_remaining
  from ai.credit_lots
  where account_id = v_run.account_id and status = 'active' and expires_at > now();

  select coalesce(sum(amount_credits), 0)::int into v_other_holds
  from ai.credit_holds
  where account_id = v_run.account_id and state = 'held' and run_id <> p_run;

  v_available := greatest(0, v_total_remaining - v_other_holds);
  v_charge := least(v_actual, v_available);
  v_remaining_to_debit := v_charge;

  for v_lot in
    select id, remaining_credits from ai.credit_lots
    where account_id = v_run.account_id and status = 'active'
      and expires_at > now() and remaining_credits > 0
    order by expires_at asc, granted_at asc, id asc
    for update
  loop
    exit when v_remaining_to_debit <= 0;
    v_take := least(v_lot.remaining_credits, v_remaining_to_debit);
    update ai.credit_lots set remaining_credits = remaining_credits - v_take where id = v_lot.id;
    insert into ai.credit_entries (account_id, lot_id, kind, amount_credits, idempotency_key, run_id)
    values (v_run.account_id, v_lot.id, 'capture', v_take,
            'run:' || p_run::text || ':lot:' || v_lot.id::text, p_run);
    v_remaining_to_debit := v_remaining_to_debit - v_take;
  end loop;

  if v_hold.id is not null then
    if v_hold.amount_credits > v_charge then
      v_unused := v_hold.amount_credits - v_charge;
      insert into ai.credit_entries (account_id, kind, amount_credits, idempotency_key, run_id, reason)
      values (v_run.account_id, 'release', v_unused, 'run:' || p_run::text, p_run, 'unused_hold')
      on conflict (idempotency_key, kind) do nothing;
    end if;
    update ai.credit_holds set state = 'captured', settled_at = now() where id = v_hold.id;
  end if;

  update ai.runs
  set status = 'completed',
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      image_units = coalesce(p_image_units, 0),
      latency_ms = p_latency_ms,
      provider_cost_usd_micros = p_provider_cost_usd_micros,
      credit_charged = v_charge,
      fx_ngn_per_usd = v_fx,
      margin_pct = v_margin,
      provider_request_id = p_provider_request_id,
      completed_at = now()
  where id = p_run;

  return v_charge;
end;
$$;
