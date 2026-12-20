-- P15-6: AI cost dashboard reads (SN-FS-AI-001 F19, SN-FS-AIC-001 F12, §6.4, SN-API-168).
--
-- Covers: daily cost, credit revenue and margin from completed runs at each run's recorded FX;
-- failed/refused runs excluded; negative-margin runs listed; reader role guard (learner, anon
-- refused; Admin and Finance allowed); limit validation; no message text in either read.
-- Own account 151; reuses Admin 134 and Finance 135 from ai_platform.sql and the seeded `study`
-- preset. Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ai_cost_dashboard.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000151', 'ai-p156-cost@example.test', '{"display_name":"AI P156 Learner"}');

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000151';

insert into ai.models (role, provider, model_id, display_name, context_window, max_output_tokens,
  input_usd_per_million, output_usd_per_million)
values ('fast_text', 'openai', 'gpt-p156-cost-test', 'P156 Cost Fast', 128000, 4000, 0.15, 0.60)
on conflict (role, provider, model_id) do nothing;

select id as p156_model from ai.models where model_id = 'gpt-p156-cost-test' \gset
select id as p156_study from ai.presets where key = 'study' \gset

-- Runs on one UTC day (2026-12-19): a healthy run, a negative-margin run and a failed run that
-- must be excluded from both reads.
insert into ai.runs (id, account_id, preset_id, model_id, status, input_tokens, output_tokens,
  latency_ms, provider_cost_usd_micros, credit_hold, credit_charged, fx_ngn_per_usd, margin_pct,
  started_at, completed_at)
values
  ('00000000-0000-4000-8000-000000000151', '00000000-0000-0000-0000-000000000151',
   :'p156_study'::uuid, :'p156_model'::uuid, 'completed', 2000, 500, 120, 600, 5, 2, 1600, 50,
   '2026-12-19 10:00:00+00', '2026-12-19 10:00:01+00'),
  ('00000000-0000-4000-8000-000000000152', '00000000-0000-0000-0000-000000000151',
   :'p156_study'::uuid, :'p156_model'::uuid, 'completed', 1000000, 0, 900, 1000000, 2000, 100, 1600, 50,
   '2026-12-19 11:00:00+00', '2026-12-19 11:00:02+00'),
  ('00000000-0000-4000-8000-000000000153', '00000000-0000-0000-0000-000000000151',
   :'p156_study'::uuid, :'p156_model'::uuid, 'failed', null, null, 50, 500000, 5, 0, 1600, 50,
   '2026-12-19 12:00:00+00', null);

-- ---------------------------------------------------------------- anon and learner refused
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform 1 from ai.staff_cost_daily(10);
    raise exception 'ASSERT FAILED: anon read the cost dashboard';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.staff_negative_margin_runs(10);
    raise exception 'ASSERT FAILED: anon read negative-margin runs';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000151';
do $$
begin
  begin
    perform 1 from ai.staff_cost_daily(10);
    raise exception 'ASSERT FAILED: a learner read the cost dashboard';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.staff_negative_margin_runs(10);
    raise exception 'ASSERT FAILED: a learner read negative-margin runs';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- Admin and Finance read
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select public.assert_true(
  (select count(*) = 1
          and bool_and(day = '2026-12-19' and runs = 2
                       and provider_cost_usd_micros = 1000600
                       and provider_cost_minor = 160096
                       and credits_charged = 102
                       and credit_revenue_minor = 10200
                       and margin_minor = -149896
                       and negative_margin_runs = 1)
     from ai.staff_cost_daily(366)
    where day = '2026-12-19'),
  'P15-6 admin reads the daily cost, credit revenue and margin for the run day');

select public.assert_true(
  (select count(*) = 1
          and bool_and(run_id = '00000000-0000-4000-8000-000000000152'
                       and model_name = 'P156 Cost Fast'
                       and preset_key = 'study'
                       and credits_charged = 100
                       and provider_cost_usd_micros = 1000000
                       and fx_ngn_per_usd = 1600
                       and margin_minor = -150000)
     from ai.staff_negative_margin_runs(500)
    where run_id in ('00000000-0000-4000-8000-000000000151', '00000000-0000-4000-8000-000000000152')),
  'P15-6 the admin read lists only the run whose credit charge is below its provider cost');

do $$
begin
  begin
    perform 1 from ai.staff_cost_daily(0);
    raise exception 'ASSERT FAILED: cost daily accepted a zero limit';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform 1 from ai.staff_negative_margin_runs(501);
    raise exception 'ASSERT FAILED: negative-margin runs accepted an over-limit request';
  exception when invalid_parameter_value then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000135';
select public.assert_true(
  (select count(*) >= 1 from ai.staff_cost_daily(10) where day = '2026-12-19'),
  'P15-6 finance reads the daily cost, credit revenue and margin');
select public.assert_true(
  (select count(*) >= 1 from ai.staff_negative_margin_runs(10)
    where run_id = '00000000-0000-4000-8000-000000000152'),
  'P15-6 finance reads the negative-margin run list');

-- Neither read exposes message text or account contact details.
select public.assert_true(
  (select count(*) = 2
          and bool_and(pg_get_function_result(p.oid) !~* 'content|email|message|prompt')
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ai'
      and p.proname in ('staff_cost_daily', 'staff_negative_margin_runs')),
  'P15-6 cost reads return aggregate columns only, with no content or contact fields');

reset role;
set request.jwt.claim.sub = '';
