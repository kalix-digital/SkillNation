-- P16-7: Studio Mode 3 precision editing and protected regions (SN-FS-STU-001 F10/F11/F12,
-- SN-API-001 §3.12 SN-API-177/180).
--
-- Covers: region save/read grants and SECURITY DEFINER, element class rows and normalised rect
-- and polygon regions with the confirming owner, replace semantics, invalid class/geometry/
-- element/limit refusals, edit job with the edit hold and delivered version, owner-only region
-- reads and writes. Leaves feature_studio false and pricing inactive. Own accounts 191 (owner),
-- 192 (other). Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/studio_mode3.sql

-- Studio hold arithmetic assumes no daily free grant (P15-7); AI14 in ai_platform.sql covers it.
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000191', 'studio-mode3@example.test', '{"display_name":"Studio Mode3"}'),
  ('00000000-0000-0000-0000-000000000192', 'studio-mode3-other@example.test', '{"display_name":"Studio Mode3 Other"}');
update identity.accounts set email_verified_at = now()
where id in ('00000000-0000-0000-0000-000000000191', '00000000-0000-0000-0000-000000000192');
insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000191', '1990-01-01'),
  ('00000000-0000-0000-0000-000000000192', '1990-01-01');

reset role;
update admin.settings set value = 'true'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 10, is_active = true where operation = 'edit';
insert into ai.credit_accounts (account_id) values ('00000000-0000-0000-0000-000000000191');
insert into ai.credit_lots (account_id, source, granted_at, expires_at, granted_credits, remaining_credits, status)
values ('00000000-0000-0000-0000-000000000191', 'adjustment', now(), now() + interval '12 months', 30, 30, 'active');

select public.assert_true(
  (select has_function_privilege('authenticated', 'studio.list_regions(uuid)', 'execute')
      and has_function_privilege('authenticated', 'studio.save_regions(uuid, jsonb)', 'execute'))
  and exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'studio' and p.proname = 'list_regions' and p.prosecdef and p.provolatile = 's'
  )
  and not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where n.nspname = 'studio' and p.proname in ('list_regions', 'save_regions')
      and a.grantee = 0 and a.privilege_type = 'EXECUTE'
  )
  and not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'studio' and p.proname in ('list_regions', 'save_regions')
      and p.prosecdef is false
  ),
  'P16-7 region functions are SECURITY DEFINER, executable by authenticated and not public');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000191';
select set_config('test.studio_m3_p1', studio.create_project('Mode 3 flyer', 'edit', 'event_flyer')::text, false);

do $$
declare
  v_p1 uuid := current_setting('test.studio_m3_p1')::uuid;
  v_layer1 uuid := '11111111-1111-4111-8111-111111111113';
  v_layer2 uuid := '11111111-1111-4111-8111-111111111114';
  v_doc jsonb;
  v_out jsonb;
  v_job uuid;
  v_hold uuid;
  v_ver uuid;
begin
  v_doc := jsonb_build_object(
    'schemaVersion', 1, 'id', v_p1, 'title', 'Mode 3 flyer', 'designType', 'event_flyer',
    'canvas', jsonb_build_object('width', 1080, 'height', 1350, 'background', '#0B3D2E', 'bleed', 0),
    'direction', 'auto', 'palette', jsonb_build_array('#0B3D2E', '#C9A227', '#FFFFFF'),
    'layers', jsonb_build_array(
      jsonb_build_object(
        'id', v_layer1, 'type', 'text', 'name', 'Venue', 'text', 'Old Hall',
        'x', 100, 'y', 500, 'width', 880, 'height', 90,
        'fontId', 'inter-400', 'fontSize', 32, 'lineHeight', 1.2, 'letterSpacing', 0,
        'color', '#FFFFFF', 'align', 'start', 'direction', 'auto',
        'z', 1, 'locked', false, 'hidden', false, 'protection', 'editable'
      ),
      jsonb_build_object(
        'id', v_layer2, 'type', 'text', 'name', 'Organisation', 'text', 'Nur Centre',
        'x', 100, 'y', 100, 'width', 880, 'height', 80,
        'fontId', 'inter-700', 'fontSize', 40, 'lineHeight', 1.2, 'letterSpacing', 0,
        'color', '#FFFFFF', 'align', 'start', 'direction', 'auto',
        'z', 2, 'locked', false, 'hidden', false, 'protection', 'protected'
      )
    )
  );
  perform studio.save_version(v_p1, v_doc, 'Test version 1');

  v_out := studio.list_regions(v_p1);
  perform public.assert_true(v_out = '[]'::jsonb, 'P16-7 a new project has no protection regions');

  v_out := studio.save_regions(v_p1, jsonb_build_array(
    jsonb_build_object('elementId', v_layer2, 'class', 'protected'),
    jsonb_build_object('class', 'editable', 'shape', 'rect',
      'geometry', jsonb_build_object('x', 0.05, 'y', 0.37, 'width', 0.9, 'height', 0.07)),
    jsonb_build_object('class', 'optional', 'shape', 'polygon',
      'geometry', jsonb_build_object('points', jsonb_build_array(
        jsonb_build_array(0.1, 0.1), jsonb_build_array(0.4, 0.1), jsonb_build_array(0.4, 0.3))))
  ));
  perform public.assert_true(
    jsonb_array_length(v_out) = 3
    and exists (
      select 1 from jsonb_array_elements(v_out) r
      where (r ->> 'elementId')::uuid = v_layer2
        and r ->> 'class' = 'protected'
        and r ->> 'confirmedBy' = '00000000-0000-0000-0000-000000000191'
    )
    and exists (
      select 1 from jsonb_array_elements(v_out) r
      where r ->> 'class' = 'editable' and r ->> 'shape' = 'rect'
        and (r -> 'geometry' ->> 'width')::numeric = 0.9
    )
    and exists (
      select 1 from jsonb_array_elements(v_out) r
      where r ->> 'class' = 'optional' and r ->> 'shape' = 'polygon'
        and jsonb_array_length(r -> 'geometry' -> 'points') = 3
    ),
    'P16-7 save_regions stores element classes and normalised rect and polygon regions with the owner');

  -- replace semantics: saving again replaces the project's regions
  v_out := studio.save_regions(v_p1, jsonb_build_array(jsonb_build_object('elementId', v_layer1, 'class', 'editable')));
  perform public.assert_true(
    jsonb_array_length(v_out) = 1
    and (v_out -> 0 ->> 'elementId')::uuid = v_layer1
    and (v_out -> 0 -> 'geometry' ->> 'width')::numeric = 1
    and (v_out -> 0 -> 'geometry' ->> 'height')::numeric = 1,
    'P16-7 save_regions replaces earlier regions and defaults an element class to a full-canvas rect');

  begin
    perform studio.save_regions(v_p1, '[{"class":"public"}]'::jsonb);
    raise exception 'ASSERT FAILED: save_regions accepted an invalid class';
  exception when others then
    if sqlerrm not like 'Region class must be%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, '[{"class":"editable","shape":"rect","geometry":{"x":0.8,"y":0,"width":0.5,"height":0.1}}]'::jsonb);
    raise exception 'ASSERT FAILED: save_regions accepted a rect outside 0-1';
  exception when others then
    if sqlerrm not like 'Rect geometry%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, '[{"class":"editable","shape":"polygon","geometry":{"points":[[0.1,0.1],[0.2,0.2]]}}]'::jsonb);
    raise exception 'ASSERT FAILED: save_regions accepted a two-point polygon';
  exception when others then
    if sqlerrm not like 'A polygon region needs 3%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, '[{"class":"protected","elementId":"11111111-1111-4111-8111-111111111999"}]'::jsonb);
    raise exception 'ASSERT FAILED: save_regions accepted an element not in the design';
  exception when others then
    if sqlerrm not like 'The region element is not in%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, '[{"class":"editable","shape":"rect","geometry":{"x":0,"y":0,"width":1,"height":1},"assetId":"44444444-4444-4444-8444-444444444499"}]'::jsonb);
    raise exception 'ASSERT FAILED: save_regions accepted an asset not in the project';
  exception when others then
    if sqlerrm not like 'The region image is not in%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, (
      select jsonb_agg(jsonb_build_object('class', 'editable', 'shape', 'rect',
        'geometry', jsonb_build_object('x', 0, 'y', 0, 'width', 1, 'height', 1)))
      from generate_series(1, 101)
    ));
    raise exception 'ASSERT FAILED: save_regions accepted more than 100 regions';
  exception when others then
    if sqlerrm not like 'A project may hold at most 100%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, '[{"class":"editable","shape":"rect","geometry":{"x":0,"y":0,"width":1,"height":1},"extra":true}]'::jsonb);
    raise exception 'ASSERT FAILED: save_regions accepted an unknown region field';
  exception when others then
    if sqlerrm not like 'Unknown region field%' then raise; end if;
  end;

  -- Mode 3 edit job: edit hold, delivered version, capture
  v_job := (studio.create_job(v_p1, 'edit', 'mode3-job-1',
    '{"mode":"edit","instruction":"Change the venue to New Hall","assetId":null,"confirmOptional":[],"confirmProtected":[],"regionCount":1}'::jsonb) ->> 'id')::uuid;
  v_hold := studio.place_job_hold(v_job, 'edit');
  perform public.assert_true(
    v_hold is not null
    and (studio.get_job(v_job) ->> 'kind') = 'edit'
    and (studio.get_job(v_job) ->> 'creditOutcome') = 'held'
    and ai.my_credit_balance() = 20,
    'P16-7 an edit job holds the edit price');

  v_ver := (studio.save_version(v_p1, v_doc, 'AI-assisted: precision edit') ->> 'id')::uuid;
  v_out := studio.finish_job(v_job, 'succeeded', v_ver,
    '{"mode":"edit","aiAssisted":true,"edited":true,"diffFlags":[]}'::jsonb, null);
  perform public.assert_true(
    v_out ->> 'status' = 'succeeded'
    and (v_out ->> 'resultVersionId')::uuid = v_ver
    and v_out -> 'result' ->> 'mode' = 'edit',
    'P16-7 a succeeded edit job links its delivered version');
  perform studio.capture_job_hold(v_job);
  perform public.assert_true(
    (studio.get_job(v_job) ->> 'creditOutcome') = 'captured' and ai.my_credit_balance() = 20,
    'P16-7 captured edit hold stays charged');
end $$;

-- another account cannot read or save the owner's regions
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000192';
do $$
declare
  v_p1 uuid := current_setting('test.studio_m3_p1')::uuid;
begin
  begin
    perform studio.list_regions(v_p1);
    raise exception 'ASSERT FAILED: another account read Studio regions';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform studio.save_regions(v_p1, '[]'::jsonb);
    raise exception 'ASSERT FAILED: another account saved Studio regions';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- cleanup (soft delete keeps append-only versions intact)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000191';
select studio.delete_project(current_setting('test.studio_m3_p1')::uuid);
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 0, is_active = false, updated_by = null where operation = 'edit';
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false'
  and (select is_active = false and credit_cost = 0 from studio.pricing where operation = 'edit'),
  'P16-7 leaves feature_studio false and edit pricing inactive');
