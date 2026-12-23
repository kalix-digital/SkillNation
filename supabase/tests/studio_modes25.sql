-- P16-5: Studio Mode 2 analysis and Mode 5 consultation (SN-FS-STU-001 F09/F14/F18/F19,
-- SN-API-001 §3.12 SN-API-176).
--
-- Covers: analysis_model lookup grants and safe fields, analyze jobs with analyse and consult
-- holds, a succeeded analysis stores its report without a version, a failed consultation releases
-- the hold in full, owner-only job reads and grants. Leaves feature_studio false and pricing
-- inactive. Own accounts 181 (owner), 182 (other). Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/studio_modes25.sql

-- Studio hold arithmetic assumes no daily free grant (P15-7); AI14 in ai_platform.sql covers it.
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000181', 'studio-mode25@example.test', '{"display_name":"Studio Mode25"}'),
  ('00000000-0000-0000-0000-000000000182', 'studio-mode25-other@example.test', '{"display_name":"Studio Mode25 Other"}');
update identity.accounts set email_verified_at = now()
where id in ('00000000-0000-0000-0000-000000000181', '00000000-0000-0000-0000-000000000182');
insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000181', '1990-01-01'),
  ('00000000-0000-0000-0000-000000000182', '1990-01-01');

reset role;
update admin.settings set value = 'true'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 10, is_active = true where operation in ('analyse', 'consult');
insert into ai.credit_accounts (account_id) values ('00000000-0000-0000-0000-000000000181');
insert into ai.credit_lots (account_id, source, granted_at, expires_at, granted_credits, remaining_credits, status)
values ('00000000-0000-0000-0000-000000000181', 'adjustment', now(), now() + interval '12 months', 30, 30, 'active');

select public.assert_true(
  (select has_function_privilege('authenticated', 'studio.analysis_model()', 'execute'))
  and exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'studio' and p.proname = 'analysis_model' and p.prosecdef and p.provolatile = 's'
  )
  and not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where n.nspname = 'studio' and p.proname = 'analysis_model'
      and a.grantee = 0 and a.privilege_type = 'EXECUTE'
  ),
  'P16-5 analysis_model is SECURITY DEFINER, stable, executable by authenticated and not public');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000181';
select set_config('test.studio_m25_p1', studio.create_project('Mode 2 flyer', 'analyse', 'event_flyer')::text, false);
select set_config('test.studio_m25_p2', studio.create_project('Mode 5 consult', 'consult', 'event_flyer')::text, false);

do $$
declare
  v_p1 uuid := current_setting('test.studio_m25_p1')::uuid;
  v_p2 uuid := current_setting('test.studio_m25_p2')::uuid;
  v_job uuid;
  v_job2 uuid;
  v_hold uuid;
  v_out jsonb;
begin
  -- Mode 2: analyze job, analyse hold, capture, succeeded with report and no result version
  v_job := (studio.create_job(v_p1, 'analyze', 'mode25-job-1',
    '{"mode":"analyse","assetId":"44444444-4444-4444-8444-444444444444","question":null}'::jsonb) ->> 'id')::uuid;
  v_out := studio.get_job(v_job);
  perform public.assert_true(
    v_out ->> 'status' = 'queued' and v_out ->> 'kind' = 'analyze'
    and v_out -> 'payload' ->> 'mode' = 'analyse',
    'P16-5 an analyze job reads back queued with its mode payload');

  v_hold := studio.place_job_hold(v_job, 'analyse');
  perform public.assert_true(
    v_hold is not null and (studio.get_job(v_job) ->> 'creditOutcome') = 'held' and ai.my_credit_balance() = 20,
    'P16-5 place_job_hold(analyse) holds the analyse price');

  perform studio.capture_job_hold(v_job);
  perform public.assert_true(ai.my_credit_balance() = 20, 'P16-5 captured analyse hold stays charged');

  v_out := studio.finish_job(v_job, 'succeeded', null,
    '{"mode":"analyse","aiAssisted":true,"edited":false,"creditsCharged":10,"report":{"kind":"analysis","title":"Flyer analysis","overview":"ok","sections":[],"priorities":[],"aiAssisted":true,"edited":false,"limits":["The image and the project were not changed."]}}'::jsonb,
    null);
  perform public.assert_true(
    v_out ->> 'status' = 'succeeded'
    and (v_out ->> 'resultVersionId') is null
    and (v_out -> 'result' ->> 'mode') = 'analyse'
    and (v_out -> 'result' -> 'report' ->> 'kind') = 'analysis'
    and (v_out -> 'result' ->> 'edited') = 'false'
    and (v_out ->> 'creditOutcome') = 'captured'
    and not exists (select 1 from studio.project_versions where project_id = v_p1),
    'P16-5 a succeeded analysis stores its report with no version and no image edit');

  -- Mode 5: consult job; a failed call releases the consult hold in full
  v_job2 := (studio.create_job(v_p2, 'analyze', 'mode25-job-2',
    '{"mode":"consult","assetId":null,"question":"Is this colour combination suitable?"}'::jsonb) ->> 'id')::uuid;
  v_hold := studio.place_job_hold(v_job2, 'consult');
  perform public.assert_true(
    v_hold is not null and ai.my_credit_balance() = 10,
    'P16-5 place_job_hold(consult) holds the consult price');
  v_out := studio.finish_job(v_job2, 'failed', null,
    '{"errorCode":"provider_unavailable"}'::jsonb, 'provider_unavailable');
  perform public.assert_true(
    v_out ->> 'status' = 'failed'
    and v_out ->> 'errorCode' = 'provider_unavailable'
    and v_out ->> 'creditOutcome' = 'released'
    and (v_out ->> 'resultVersionId') is null
    and ai.my_credit_balance() = 20,
    'P16-5 a failed consultation releases the hold in full and saves no version');

  -- model lookup returns only safe routing fields or null
  v_out := studio.analysis_model();
  perform public.assert_true(
    v_out is null or (
      jsonb_typeof(v_out) = 'object'
      and v_out ->> 'id' is not null and v_out ->> 'modelId' is not null
      and (v_out ->> 'maxOutputTokens')::int > 0
      and v_out ->> 'role' in ('vision', 'fast_text')
      and (select array_agg(k) from jsonb_object_keys(v_out) k)
        <@ array['id','provider','modelId','displayName','maxOutputTokens','role']
    ),
    'P16-5 analysis_model returns safe routing fields or null');
end $$;

-- another account cannot read the owner's analyze job
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000182';
do $$
declare
  v_p1 uuid := current_setting('test.studio_m25_p1')::uuid;
  v_job uuid;
begin
  select id into v_job from studio.jobs where project_id = v_p1 limit 1;
  begin
    perform studio.get_job(v_job);
    raise exception 'ASSERT FAILED: another account read a Studio analyze job';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- cleanup (soft delete keeps append-only versions intact)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000181';
select studio.delete_project(current_setting('test.studio_m25_p1')::uuid);
select studio.delete_project(current_setting('test.studio_m25_p2')::uuid);
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 0, is_active = false, updated_by = null where operation in ('analyse', 'consult');
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false'
  and (select bool_and(is_active = false and credit_cost = 0) from studio.pricing where operation in ('analyse', 'consult')),
  'P16-5 leaves feature_studio false and analyse/consult pricing inactive');
