-- P16-4: Studio Mode 1 job result, completion, cancel and model lookup (SN-FS-STU-001 F08/F18/F19,
-- SN-API-001 §3.12 SN-API-175/178/179).
--
-- Covers: owner-only job reads, succeeded job links its result version, failure stores
-- clarifying questions and releases the hold in full, cancel releases the hold, repeated finish
-- is idempotent, invalid statuses are refused, and grants are authenticated-only. Leaves
-- feature_studio false and pricing inactive.
-- Own accounts 171 (owner), 172 (other), 173 (admin). Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/studio_mode1.sql

-- Studio hold arithmetic assumes no daily free grant (P15-7); AI14 in ai_platform.sql covers it.
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000171', 'studio-mode1@example.test', '{"display_name":"Studio Mode1"}'),
  ('00000000-0000-0000-0000-000000000172', 'studio-mode1-other@example.test', '{"display_name":"Studio Mode1 Other"}');
update identity.accounts set email_verified_at = now()
where id in ('00000000-0000-0000-0000-000000000171', '00000000-0000-0000-0000-000000000172');
insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000171', '1990-01-01'),
  ('00000000-0000-0000-0000-000000000172', '1990-01-01');

reset role;
update admin.settings set value = 'true'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 10, is_active = true where operation = 'create';
insert into ai.credit_accounts (account_id) values ('00000000-0000-0000-0000-000000000171');
insert into ai.credit_lots (account_id, source, granted_at, expires_at, granted_credits, remaining_credits, status)
values ('00000000-0000-0000-0000-000000000171', 'adjustment', now(), now() + interval '12 months', 30, 30, 'active');

select public.assert_true(
  (select has_function_privilege('authenticated', 'studio.get_job(uuid)', 'execute')
      and has_function_privilege('authenticated', 'studio.finish_job(uuid, text, uuid, jsonb, text)', 'execute')
      and has_function_privilege('authenticated', 'studio.cancel_job(uuid)', 'execute')
      and has_function_privilege('authenticated', 'studio.design_model()', 'execute'))
  and not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'studio'
      and p.proname in ('get_job', 'finish_job', 'cancel_job', 'design_model')
      and p.prosecdef is false
  ),
  'P16-4 job functions are SECURITY DEFINER and executable by authenticated');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select set_config('test.studio_m1_p1', studio.create_project('Mode 1 flyer', 'create', 'event_flyer')::text, false);

do $$
declare
  v_p1 uuid := current_setting('test.studio_m1_p1')::uuid;
  v_doc jsonb := '{"schemaVersion":1,"id":"11111111-1111-4111-8111-111111111111","title":"Mode 1 flyer","designType":"event_flyer","canvas":{"width":1080,"height":1350,"background":"#0B3D2E","bleed":0},"direction":"auto","palette":["#0B3D2E","#C9A227","#FFFFFF"],"layers":[]}'::jsonb;
  v_job uuid;
  v_job2 uuid;
  v_job3 uuid;
  v_ver uuid;
  v_hold uuid;
  v_out jsonb;
begin
  -- create_job returns basic fields; get_job adds payload, result and credit outcome
  v_job := (studio.create_job(v_p1, 'generate', 'mode1-job-1', '{"brief":"Ramadan flyer","mode":"create"}'::jsonb) ->> 'id')::uuid;
  v_out := studio.get_job(v_job);
  perform public.assert_true(
    v_out ->> 'status' = 'queued'
    and v_out ->> 'kind' = 'generate'
    and v_out -> 'payload' ->> 'brief' = 'Ramadan flyer'
    and (v_out -> 'result') = 'null'::jsonb
    and (v_out -> 'resultVersionId') = 'null'::jsonb
    and (v_out -> 'creditOutcome') = 'null'::jsonb,
    'P16-4 a new job reads back queued with its payload and no result');

  v_hold := studio.place_job_hold(v_job, 'create');
  perform public.assert_true(
    v_hold = (studio.get_job(v_job) ->> 'creditHoldId')::uuid
    and (studio.get_job(v_job) ->> 'creditOutcome') = 'held',
    'P16-4 get_job reports the held credit outcome');

  v_ver := (studio.save_version(v_p1, v_doc, 'AI-assisted: created from text brief') ->> 'id')::uuid;
  v_out := studio.finish_job(v_job, 'succeeded', v_ver,
    '{"aiAssisted":true,"qualityReport":{"passed":true},"creditsCharged":10}'::jsonb, null);
  perform public.assert_true(
    v_out ->> 'status' = 'succeeded'
    and (v_out ->> 'resultVersionId')::uuid = v_ver
    and v_out -> 'result' ->> 'aiAssisted' = 'true'
    and v_out -> 'result' -> 'qualityReport' ->> 'passed' = 'true'
    and v_out ->> 'errorCode' is null,
    'P16-4 finish_job succeeded stores the result and links the delivered version');

  perform public.assert_true(
    studio.capture_job_hold(v_job) = 10
    and (studio.get_job(v_job) ->> 'creditOutcome') = 'captured',
    'P16-4 capture after success marks the credit outcome captured');

  v_out := studio.finish_job(v_job, 'failed', null, '{"other":true}'::jsonb, 'late_failure');
  perform public.assert_true(
    v_out ->> 'status' = 'succeeded'
    and (v_out ->> 'resultVersionId')::uuid = v_ver
    and v_out -> 'result' -> 'qualityReport' ->> 'passed' = 'true',
    'P16-4 a repeated finish on a finished job changes nothing');

  -- missing critical facts: job failed with questions, hold released in full, no new debit
  v_job2 := (studio.create_job(v_p1, 'generate', 'mode1-job-2', '{"brief":"business flyer"}'::jsonb) ->> 'id')::uuid;
  v_hold := studio.place_job_hold(v_job2, 'create');
  perform public.assert_true(ai.my_credit_balance() = 10, 'P16-4 second job holds the price');
  v_out := studio.finish_job(v_job2, 'failed', null,
    '{"stage":"brief","clarifyingQuestions":[{"field":"contact","question":"What contact details should appear?"}]}'::jsonb,
    'needs_clarification');
  perform public.assert_true(
    v_out ->> 'status' = 'failed'
    and v_out ->> 'errorCode' = 'needs_clarification'
    and v_out -> 'result' -> 'clarifyingQuestions' -> 0 ->> 'field' = 'contact'
    and v_out ->> 'creditOutcome' = 'released'
    and ai.my_credit_balance() = 20
    and (select count(*) = 1 from ai.credit_entries
          where account_id = '00000000-0000-0000-0000-000000000171' and kind = 'release'),
    'P16-4 failed job keeps its clarifying questions and releases the hold in full');

  -- cancel releases a held job and stores cancelled
  v_job3 := (studio.create_job(v_p1, 'export', 'mode1-job-3', '{}'::jsonb) ->> 'id')::uuid;
  v_hold := studio.place_job_hold(v_job3, 'create');
  v_out := studio.cancel_job(v_job3);
  perform public.assert_true(
    v_out ->> 'status' = 'cancelled'
    and v_out ->> 'errorCode' = 'cancelled'
    and v_out ->> 'creditOutcome' = 'released'
    and ai.my_credit_balance() = 20,
    'P16-4 cancel_job releases the hold in full and marks the job cancelled');
  perform public.assert_true(
    (studio.cancel_job(v_job3) ->> 'status') = 'cancelled',
    'P16-4 repeated cancel is idempotent');

  begin
    perform studio.finish_job(v_job3, 'running', null, null, null);
    raise exception 'ASSERT FAILED: finish_job accepted a non-terminal status';
  exception when others then
    if sqlerrm not like 'Job status must be%' then raise; end if;
  end;

  v_out := studio.design_model();
  perform public.assert_true(
    v_out is null or (jsonb_typeof(v_out) = 'object' and v_out ->> 'id' is not null
      and v_out ->> 'modelId' is not null and (v_out ->> 'maxOutputTokens')::int > 0),
    'P16-4 design_model returns the enabled text model routing fields or null');
end $$;

-- another account cannot read or finish the owner's job
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000172';
do $$
declare
  v_p1 uuid := current_setting('test.studio_m1_p1')::uuid;
  v_job uuid;
begin
  select id into v_job from studio.jobs where project_id = v_p1 limit 1;
  begin
    perform studio.get_job(v_job);
    raise exception 'ASSERT FAILED: another account read a Studio job';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform studio.finish_job(v_job, 'cancelled', null, null, 'x');
    raise exception 'ASSERT FAILED: another account finished a Studio job';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- cleanup (soft delete keeps append-only versions intact)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select studio.delete_project(current_setting('test.studio_m1_p1')::uuid);
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 0, is_active = false, updated_by = null where operation = 'create';
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false'
  and (select is_active = false and credit_cost = 0 from studio.pricing where operation = 'create'),
  'P16-4 leaves feature_studio false and pricing inactive');
