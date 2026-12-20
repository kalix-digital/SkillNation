-- P15-6 follow-up: AI daily spend alerts at 70% and 90% (SN-FS-AI-001 F15, SN-FS-AIC-001 §6.4)
-- and the guarded support diagnostics read with audit (SN-FS-AI-001 F20, SN-FS-AIC-001 F14,
-- SN-TEST-279, SN-FS-AI-001 §2 Support Agent).
--
-- Spend alerts: the daily provider spend is compared with ai.daily_spend_cap_usd. At 70% and 90%
-- the platform writes one admin.audit_log row (action ai.spend_alert, target YYYY-MM-DD:<threshold>)
-- and one in-app notice plus one queued email (template ai_spend_alert@1) for each active account
-- holding admin, finance or super_admin. Each threshold fires once per UTC day: the advisory lock
-- and the existing audit row make a retry or a second run on the same day silent. The alert is
-- evaluated when a run completes and records provider cost; the cap check in ai.begin_run is
-- unchanged and still stops calls before the cap is reached.
--
-- Support diagnostics: ai.support_diagnostics(account, ticket, include_content) returns balance,
-- live lots, recent credit entries and recent run status for a ticket. Conversation text is not
-- returned by default; requesting it returns the latest messages and writes a second audit row
-- (ai.support_content_viewed). Every read writes ai.support_diagnostics with the actor, account,
-- ticket and counts. The guard admits support_agent, admin and super_admin; no write is performed.

-- ---------------------------------------------------------------- role guard
create or replace function ai.require_support()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin', 'super_admin', 'support_agent']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;

-- ---------------------------------------------------------------- spend alerts
-- Evaluates one day's spend against the cap and writes the alert rows that have not fired yet.
-- Internal: no execute grant to anon or authenticated. Returns the number of thresholds emitted.
create or replace function ai.evaluate_spend_alert(
  p_day date,
  p_spend_micros bigint,
  p_cap_micros numeric
)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_threshold int;
  v_spend numeric := greatest(coalesce(p_spend_micros, 0), 0);
  v_notified int := 0;
  v_key text;
  v_account record;
begin
  if p_day is null then
    raise exception 'invalid_day' using errcode = '22023';
  end if;
  if p_cap_micros is null or p_cap_micros <= 0 then
    return 0;
  end if;

  foreach v_threshold in array array[70, 90] loop
    if v_spend * 100 < p_cap_micros * v_threshold then
      continue;
    end if;

    v_key := p_day::text || ':' || v_threshold::text;
    perform pg_advisory_xact_lock(hashtext('ai_spend_alert:' || v_key));

    if exists (
      select 1 from admin.audit_log
      where action = 'ai.spend_alert'
        and target_type = 'ai_spend_alert'
        and target_id = v_key
    ) then
      continue;
    end if;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null,
      'ai.spend_alert',
      'ai_spend_alert',
      v_key,
      null,
      jsonb_build_object(
        'day', p_day::text,
        'thresholdPercent', v_threshold,
        'spendUsdMicros', v_spend::bigint,
        'capUsdMicros', round(p_cap_micros)::bigint
      ),
      gen_random_uuid()::text
    );

    for v_account in
      select distinct a.id, a.email
      from identity.role_assignments ra
      join identity.accounts a on a.id = ra.account_id
      where ra.role in ('admin', 'finance', 'super_admin'::identity.staff_role)
        and a.deleted_at is null
        and a.status = 'active'
      order by a.email
    loop
      insert into notify.notifications (account_id, kind, title, body, link_path)
      values (
        v_account.id,
        'ai_spend_alert',
        'AI daily spend reached ' || v_threshold::text || '% of the daily cap',
        'Provider spend on ' || p_day::text || ' reached ' || v_threshold::text
          || '% of the daily cap: $' || to_char((v_spend / 1000000)::numeric, 'FM999999990.00')
          || ' of $' || to_char((p_cap_micros / 1000000)::numeric, 'FM999999990.00')
          || '. New AI calls stop when the cap is reached.',
        '/admin/ai/credits'
      );

      insert into notify.email_deliveries (account_id, template, recipient_hash, payload)
      values (
        v_account.id,
        'ai_spend_alert@1',
        encode(sha256(convert_to(lower(v_account.email::text), 'UTF8')), 'hex'),
        jsonb_build_object(
          'day', p_day::text,
          'thresholdPercent', v_threshold,
          'spendUsdMicros', v_spend::bigint,
          'capUsdMicros', round(p_cap_micros)::bigint
        )
      );
    end loop;

    v_notified := v_notified + 1;
  end loop;

  return v_notified;
end;
$$;

-- Computes today's (UTC) completed provider spend and the configured cap, then evaluates alerts.
create or replace function ai.check_spend_alerts()
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_day date := (now() at time zone 'UTC')::date;
  v_cap numeric := ai.setting_numeric('ai.daily_spend_cap_usd', 50) * 1000000;
  v_spend bigint;
begin
  if v_cap <= 0 then
    return 0;
  end if;
  select coalesce(sum(provider_cost_usd_micros), 0)
    into v_spend
    from ai.runs
   where started_at >= v_day::timestamptz
     and started_at < (v_day + 1)::timestamptz
     and provider_cost_usd_micros is not null;
  return ai.evaluate_spend_alert(v_day, v_spend, v_cap);
end;
$$;

-- Fires after a run records completed provider cost (the same transaction as ai.complete_run).
create or replace function ai.alert_on_completed_run()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.check_spend_alerts();
  return new;
end;
$$;

drop trigger if exists trg_ai_runs_spend_alert on ai.runs;
create trigger trg_ai_runs_spend_alert
  after update of status, provider_cost_usd_micros on ai.runs
  for each row
  when (new.status = 'completed' and new.provider_cost_usd_micros is not null)
  execute function ai.alert_on_completed_run();

-- ---------------------------------------------------------------- support diagnostics
create or replace function ai.support_diagnostics(
  p_account uuid,
  p_ticket text,
  p_include_content boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_support();
  v_ticket text := nullif(btrim(coalesce(p_ticket, '')), '');
  v_account record;
  v_lots jsonb;
  v_entries jsonb;
  v_runs jsonb;
  v_content jsonb := null;
  v_message_count int := 0;
begin
  if p_account is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_ticket is null or char_length(v_ticket) < 3 or char_length(v_ticket) > 120 then
    raise exception 'invalid_ticket' using errcode = '22023';
  end if;

  select a.id, a.email::text as email, a.status::text as status,
         (a.email_verified_at is not null) as email_verified, pr.display_name
    into v_account
    from identity.accounts a
    left join identity.profiles pr on pr.account_id = a.id
   where a.id = p_account
     and a.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', l.id,
           'source', l.source,
           'expiresAt', l.expires_at,
           'remainingCredits', l.remaining_credits
         ) order by l.expires_at asc), '[]'::jsonb)
    into v_lots
    from (
      select id, source, expires_at, remaining_credits
        from ai.credit_lots
       where account_id = p_account and status = 'active' and expires_at > now()
       order by expires_at asc
       limit 20
    ) l;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', e.id,
           'kind', e.kind,
           'amountCredits', e.amount_credits,
           'runId', e.run_id,
           'orderReference', o.reference,
           'reason', e.reason,
           'createdAt', e.created_at
         ) order by e.created_at desc), '[]'::jsonb)
    into v_entries
    from (
      select ce.id, ce.kind, ce.amount_credits, ce.run_id, ce.order_id, ce.reason, ce.created_at
        from ai.credit_entries ce
       where ce.account_id = p_account
       order by ce.created_at desc
       limit 20
    ) e
    left join orders.orders o on o.id = e.order_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id,
           'status', r.status,
           'errorCode', r.error_code,
           'presetKey', p.key,
           'modelName', m.display_name,
           'startedAt', r.started_at,
           'completedAt', r.completed_at,
           'inputTokens', r.input_tokens,
           'outputTokens', r.output_tokens,
           'creditHold', r.credit_hold,
           'creditsCharged', r.credit_charged,
           'providerCostUsdMicros', r.provider_cost_usd_micros,
           'fxNgnPerUsd', r.fx_ngn_per_usd
         ) order by r.started_at desc), '[]'::jsonb)
    into v_runs
    from (
      select *
        from ai.runs
       where account_id = p_account
       order by started_at desc
       limit 20
    ) r
    join ai.presets p on p.id = r.preset_id
    join ai.models m on m.id = r.model_id;

  if coalesce(p_include_content, false) then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', x.id,
             'conversationId', x.conversation_id,
             'role', x.role,
             'content', x.content,
             'runId', x.run_id,
             'isFlagged', x.is_flagged,
             'createdAt', x.created_at
           ) order by x.created_at desc), '[]'::jsonb),
           count(*)
      into v_content, v_message_count
      from (
        select ms.id, ms.conversation_id, ms.role, ms.content, ms.run_id, ms.is_flagged, ms.created_at
          from ai.messages ms
          join ai.conversations c on c.id = ms.conversation_id
         where c.account_id = p_account
         order by ms.created_at desc
         limit 50
      ) x;
  end if;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor,
    'ai.support_diagnostics',
    'identity.account',
    p_account::text,
    null,
    jsonb_build_object(
      'ticket', v_ticket,
      'includeContent', coalesce(p_include_content, false),
      'lots', jsonb_array_length(v_lots),
      'entries', jsonb_array_length(v_entries),
      'runs', jsonb_array_length(v_runs)
    ),
    gen_random_uuid()::text
  );

  if coalesce(p_include_content, false) then
    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      v_actor,
      'ai.support_content_viewed',
      'identity.account',
      p_account::text,
      null,
      jsonb_build_object('ticket', v_ticket, 'messageCount', v_message_count),
      gen_random_uuid()::text
    );
  end if;

  return jsonb_build_object(
    'account', jsonb_build_object(
      'id', v_account.id,
      'displayName', v_account.display_name,
      'email', v_account.email,
      'status', v_account.status,
      'emailVerified', v_account.email_verified
    ),
    'balanceCredits', ai.credit_balance(p_account),
    'heldCredits', coalesce((
      select sum(h.amount_credits)::int from ai.credit_holds h
       where h.account_id = p_account and h.state = 'held'
    ), 0),
    'liveLots', jsonb_array_length(v_lots),
    'lots', v_lots,
    'entries', v_entries,
    'runs', v_runs,
    'content', v_content
  );
end;
$$;

-- ---------------------------------------------------------------- grants
revoke all on function ai.require_support() from public;
revoke all on function ai.evaluate_spend_alert(date, bigint, numeric) from public;
revoke all on function ai.check_spend_alerts() from public;
revoke all on function ai.alert_on_completed_run() from public;
revoke all on function ai.support_diagnostics(uuid, text, boolean) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.support_diagnostics(uuid, text, boolean) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function ai.support_diagnostics(uuid, text, boolean) from anon';
  end if;
end
$$;
