-- P16-2: AI Design Studio core (SN-FS-STU-001 F01, F02, F03, F04, F15, F16, F18, F22; SN-DSS-001 §3,
-- §7, §9; SN-DBD-001 §14; SN-TEST-291, 292, 293, 310, 311, 313, 316).
--
-- Covers: `feature_studio` gate and flag-off refusal; 18+ age gate (under-18, missing age, unverified);
-- project create/list/get/rename/duplicate/delete; cross-owner isolation and RLS; version save with
-- schema v1 validation, immutable history, restore-as-new-version and invalid document refusals;
-- asset registration with rights attestation, type/size/quota guards and owner check; job creation
-- limits, idempotency and the shared credit ledger hold/capture/release metering with audited pricing.
-- Own accounts 161–166; reuses Admin 134 from ai_platform.sql. Leaves feature_studio false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/studio_core.sql

-- ---------------------------------------------------------------- fixtures
-- Studio hold arithmetic assumes no daily free grant (P15-7); AI14 in ai_platform.sql covers it.
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000161', 'studio-a@example.test', '{"display_name":"Studio A"}'),
  ('00000000-0000-0000-0000-000000000162', 'studio-b@example.test', '{"display_name":"Studio B"}'),
  ('00000000-0000-0000-0000-000000000163', 'studio-minor@example.test', '{"display_name":"Studio Minor"}'),
  ('00000000-0000-0000-0000-000000000164', 'studio-unverified@example.test', '{"display_name":"Studio Unverified"}'),
  ('00000000-0000-0000-0000-000000000165', 'studio-noage@example.test', '{"display_name":"Studio No Age"}'),
  ('00000000-0000-0000-0000-000000000166', 'studio-admin@example.test', '{"display_name":"Studio Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000161',
  '00000000-0000-0000-0000-000000000162',
  '00000000-0000-0000-0000-000000000163',
  '00000000-0000-0000-0000-000000000165',
  '00000000-0000-0000-0000-000000000166'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000166', 'admin');

insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000161', '1990-01-01'),
  ('00000000-0000-0000-0000-000000000162', '1992-02-02'),
  ('00000000-0000-0000-0000-000000000163', '2015-01-01'),
  ('00000000-0000-0000-0000-000000000166', '1988-08-08');

select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false',
  'P16-2 feature_studio is seeded false');

-- ---------------------------------------------------------------- flag off and anon refusal
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';
do $$
begin
  begin
    perform studio.create_project('Blocked project', 'create');
    raise exception 'ASSERT FAILED: a project was created while feature_studio is off';
  exception when others then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
end $$;
reset role;

set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform studio.list_my_projects(10, null, null);
    raise exception 'ASSERT FAILED: anon executed a Studio function';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select public.assert_true(
  not has_table_privilege('anon', 'studio.projects', 'select')
  and not has_table_privilege('authenticated', 'studio.projects', 'insert')
  and not has_table_privilege('authenticated', 'studio.project_versions', 'update')
  and (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'studio.projects'::regclass)
  and (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'studio.pricing'::regclass),
  'P16-2 studio tables use forced RLS, closed direct writes and no anon grant');

-- ---------------------------------------------------------------- open the flag for the suite
update admin.settings set value = 'true'::jsonb where key = 'feature_studio';

-- unverified account
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000164';
do $$
begin
  begin
    perform studio.create_project('Unverified project', 'create');
    raise exception 'ASSERT FAILED: an unverified account created a project';
  exception when others then
    if sqlerrm not like 'email_verification_required%' then raise; end if;
  end;
end $$;

-- under-18 account
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000163';
do $$
begin
  begin
    perform studio.create_project('Minor project', 'create');
    raise exception 'ASSERT FAILED: an under-18 account created a project';
  exception when others then
    if sqlerrm not like 'under_age%' then raise; end if;
  end;
end $$;

-- no recorded age
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000165';
do $$
begin
  begin
    perform studio.create_project('No age project', 'create');
    raise exception 'ASSERT FAILED: an account with no age record created a project';
  exception when others then
    if sqlerrm not like 'age_verification_required%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- projects
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';
select set_config('test.studio_p1', studio.create_project('Ramadan lecture flyer', 'create', 'event_flyer')::text, false);

do $$
declare
  v_uid uuid := '00000000-0000-0000-0000-000000000161';
begin
  begin
    perform studio.create_project('', 'create');
    raise exception 'ASSERT FAILED: an empty title was accepted';
  exception when others then
    if sqlerrm not like 'Project title must be%' then raise; end if;
  end;
  begin
    perform studio.create_project('Bad mode', 'draw');
    raise exception 'ASSERT FAILED: an invalid mode was accepted';
  exception when others then
    if sqlerrm not like 'Choose a Studio mode%' then raise; end if;
  end;
  perform public.assert_true(
    (select count(*) = 1 from studio.projects where account_id = v_uid and status = 'active'),
    'P16-2 create_project stores one active project');
end $$;

select public.assert_true(
  (studio.get_project(current_setting('test.studio_p1')::uuid) ->> 'title') = 'Ramadan lecture flyer'
  and (studio.get_project(current_setting('test.studio_p1')::uuid) ->> 'mode') = 'create'
  and (studio.get_project(current_setting('test.studio_p1')::uuid) ->> 'designType') = 'event_flyer'
  and jsonb_array_length(studio.list_my_projects(20, null, null)) = 1,
  'P16-2 a project reads back and lists for its owner');

select studio.rename_project(current_setting('test.studio_p1')::uuid, 'Ramadan flyer v2');
select public.assert_true(
  (studio.get_project(current_setting('test.studio_p1')::uuid) ->> 'title') = 'Ramadan flyer v2',
  'P16-2 rename_project renames the owned project');

-- another owner cannot read, rename, delete or list the project
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000162';
do $$
declare
  v_p1 uuid := current_setting('test.studio_p1')::uuid;
begin
  begin
    perform studio.get_project(v_p1);
    raise exception 'ASSERT FAILED: another account read the project';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform studio.rename_project(v_p1, 'Stolen');
    raise exception 'ASSERT FAILED: another account renamed the project';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform studio.delete_project(v_p1);
    raise exception 'ASSERT FAILED: another account deleted the project';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  perform public.assert_true(
    (select count(*) = 0 from studio.projects where id = v_p1)
    and jsonb_array_length(studio.list_my_projects(20, null, null)) = 0,
    'P16-2 owner RLS hides the project from another account');
end $$;

-- ---------------------------------------------------------------- versions
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';
select set_config('test.studio_v1', (
  studio.save_version(
    current_setting('test.studio_p1')::uuid,
    '{"schemaVersion":1,"title":"Ramadan flyer v2","canvas":{"width":1080,"height":1350,"background":"#0B3D2E"},"direction":"auto","layers":[{"id":"00000000-0000-4000-8000-000000000001","type":"text","text":"Hello","protection":"editable","x":10,"y":10,"width":200,"height":60}]}'::jsonb,
    'First manual save'
  ) ->> 'id'
)::text, false);

do $$
declare
  v_p1 uuid := current_setting('test.studio_p1')::uuid;
  v_v1 uuid := current_setting('test.studio_v1')::uuid;
  v_v2 uuid;
  v_v3 uuid;
  v_doc1 jsonb;
begin
  v_doc1 := (select document from studio.project_versions where id = v_v1);
  perform public.assert_true(
    (select version = 1 and document_hash ~ '^[0-9a-f]{64}$' and note = 'First manual save'
       and created_by = '00000000-0000-0000-0000-000000000161'
     from studio.project_versions where id = v_v1)
    and (select current_version_id = v_v1 from studio.projects where id = v_p1),
    'P16-2 save_version writes immutable version 1 with a sha256 hash and sets it current');

  v_v2 := (studio.save_version(
    v_p1,
    jsonb_set(v_doc1, '{title}', '"Ramadan flyer final"'),
    'Second save'
  ) ->> 'id')::uuid;
  perform public.assert_true(
    (select version = 2 from studio.project_versions where id = v_v2)
    and jsonb_array_length(studio.list_versions(v_p1)) = 2
    and (studio.list_versions(v_p1)->0->>'version')::int = 2,
    'P16-2 a second save writes version 2 and versions list newest first');

  -- restore version 1 writes a new version 3 and keeps versions 1 and 2 unchanged
  v_v3 := (studio.restore_version(v_p1, v_v1, null) ->> 'id')::uuid;
  perform public.assert_true(
    (select version = 3 and document = v_doc1 and note = 'Restored from version 1'
     from studio.project_versions where id = v_v3)
    and (select document_hash = (select document_hash from studio.project_versions where id = v_v1)
           from studio.project_versions where id = v_v3)
    and (select current_version_id = v_v3 from studio.projects where id = v_p1)
    and (select count(*) = 3 from studio.project_versions where project_id = v_p1)
    and (select document = v_doc1 from studio.project_versions where id = v_v1),
    'P16-2 restore_version writes a new version and leaves earlier versions unchanged');

  -- P16-8 R7 review fix D1: a shape layer with strokeWidth saves
  perform studio.save_version(v_p1, '{"schemaVersion":1,"canvas":{"width":1080,"height":1350},"layers":[{"id":"00000000-0000-4000-8000-000000000001","type":"shape","shape":"rect","fill":"#C9A227","stroke":null,"strokeWidth":0,"radius":0,"protection":"editable"}]}'::jsonb, 'Rectangle');
  perform public.assert_true(
    (select document -> 'layers' -> 0 ->> 'strokeWidth' = '0' from studio.project_versions where project_id = v_p1 order by version desc limit 1),
    'P16-8 R7 fix D1 a rectangle layer with strokeWidth saves');

  -- invalid documents are refused
  begin
    perform studio.save_version(v_p1, '{"schemaVersion":1,"canvas":{"width":1080,"height":1350},"layers":[],"extra":true}'::jsonb, null);
    raise exception 'ASSERT FAILED: an unknown document field was accepted';
  exception when others then
    if sqlerrm not like 'Unknown document field%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, '{"schemaVersion":1,"canvas":{"width":1080,"height":1350},"layers":[{"id":"00000000-0000-4000-8000-000000000001","type":"text","text":"<script>alert(1)</script>","protection":"editable"}]}'::jsonb, null);
    raise exception 'ASSERT FAILED: a script was accepted in a document';
  exception when others then
    if sqlerrm not like 'Scripts and HTML%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, '{"schemaVersion":1,"canvas":{"width":1080,"height":1350},"layers":[{"id":"00000000-0000-4000-8000-000000000001","type":"image","assetId":"00000000-0000-4000-8000-000000000002","url":"https://example.test/a.png","protection":"editable"}]}'::jsonb, null);
    raise exception 'ASSERT FAILED: a remote image URL was accepted';
  exception when others then
    if sqlerrm not like 'Unknown layer field%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, jsonb_build_object(
      'schemaVersion', 1,
      'canvas', jsonb_build_object('width', 1080, 'height', 1350),
      'layers', (select jsonb_agg(jsonb_build_object('id', '00000000-0000-4000-8000-000000000001', 'type', 'shape', 'protection', 'editable')) from generate_series(1, 301))
    ), null);
    raise exception 'ASSERT FAILED: 301 layers were accepted';
  exception when others then
    if sqlerrm not like 'A design may hold at most 300 layers%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, jsonb_build_object(
      'schemaVersion', 1,
      'canvas', jsonb_build_object('width', 1080, 'height', 1350),
      'layers', jsonb_build_array(jsonb_build_object('id', '00000000-0000-4000-8000-000000000001', 'type', 'text', 'protection', 'editable', 'text', repeat('a', 20001)))
    ), null);
    raise exception 'ASSERT FAILED: more than 20,000 text characters were accepted';
  exception when others then
    if sqlerrm not like 'Total text in a design%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, jsonb_build_object(
      'schemaVersion', 1,
      'canvas', jsonb_build_object('width', 1080, 'height', 1350),
      'layers', jsonb_build_array(jsonb_build_object('id', '00000000-0000-4000-8000-000000000001', 'type', 'shape', 'protection', 'editable', 'name', repeat('a', 2100000)))
    ), null);
    raise exception 'ASSERT FAILED: a document over 2 MB was accepted';
  exception when others then
    if sqlerrm not like 'The design document exceeds 2 MB%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, '{"schemaVersion":2,"canvas":{"width":1080,"height":1350},"layers":[]}'::jsonb, null);
    raise exception 'ASSERT FAILED: schemaVersion 2 was accepted';
  exception when others then
    if sqlerrm not like 'schemaVersion must be 1%' then raise; end if;
  end;
  begin
    perform studio.save_version(v_p1, '{"schemaVersion":1,"canvas":{"width":10,"height":1350},"layers":[]}'::jsonb, null);
    raise exception 'ASSERT FAILED: a canvas below 64 px was accepted';
  exception when others then
    if sqlerrm not like 'Canvas width and height must be 64 to 6000%' then raise; end if;
  end;
end $$;

-- duplicate copies the current version into a new project
select set_config('test.studio_dup', studio.create_project('Copied flyer', 'create', null, current_setting('test.studio_p1')::uuid)::text, false);
select public.assert_true(
  (studio.get_project(current_setting('test.studio_dup')::uuid) ->> 'title') = 'Copied flyer'
  and (studio.get_project(current_setting('test.studio_dup')::uuid) -> 'currentVersion' ->> 'version') = '1'
  and (studio.get_project(current_setting('test.studio_dup')::uuid) -> 'currentVersion' ->> 'documentHash')
      = (studio.get_project(current_setting('test.studio_p1')::uuid) -> 'currentVersion' ->> 'documentHash')
  and (select count(*) = 1 from studio.project_versions where project_id = current_setting('test.studio_dup')::uuid),
  'P16-2 duplicate_project copies the current version into a new project');
select public.assert_true(
  (studio.get_project(current_setting('test.studio_dup')::uuid) -> 'currentVersion' ->> 'note') = 'Duplicated from Ramadan flyer v2',
  'P16-2 the duplicated version records its source');

-- ---------------------------------------------------------------- assets
do $$
declare
  v_p1 uuid := current_setting('test.studio_p1')::uuid;
  v_aid uuid := '00000000-0000-4000-8000-0000000000a1';
  v_hash text := repeat('a', 64);
  v_out jsonb;
begin
  v_out := studio.create_asset(v_aid, v_p1, 'reference', v_hash, 'image/png', 1200, 800, 102400, 'user', true);
  perform public.assert_true(
    (v_out ->> 'id') = v_aid::text
    and (v_out ->> 'storagePath') = '00000000-0000-0000-0000-000000000161/' || v_p1::text || '/' || v_aid::text || '/' || v_hash || '.png'
    and (v_out ->> 'rightsAttestedAt') is not null
    and jsonb_array_length(studio.list_assets(v_p1)) = 1,
    'P16-2 create_asset stores metadata, derives the private path and records rights attestation');
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000162';
do $$
declare
  v_p1 uuid := current_setting('test.studio_p1')::uuid;
begin
  begin
    perform studio.create_asset(gen_random_uuid(), v_p1, 'upload', repeat('b', 64), 'image/png', 100, 100, 10, 'user', true);
    raise exception 'ASSERT FAILED: another account added an asset to the project';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';
do $$
declare
  v_p1 uuid := current_setting('test.studio_p1')::uuid;
begin
  begin
    perform studio.create_asset(gen_random_uuid(), v_p1, 'upload', repeat('b', 64), 'image/png', 100, 100, 10, 'user', false);
    raise exception 'ASSERT FAILED: an upload without rights attestation was accepted';
  exception when others then
    if sqlerrm not like 'rights_required%' then raise; end if;
  end;
  begin
    perform studio.create_asset(gen_random_uuid(), v_p1, 'upload', repeat('b', 64), 'image/svg+xml', 100, 100, 10, 'user', true);
    raise exception 'ASSERT FAILED: an SVG upload was accepted';
  exception when others then
    if sqlerrm not like 'upload_type_not_allowed%' then raise; end if;
  end;
  begin
    perform studio.create_asset(gen_random_uuid(), v_p1, 'upload', repeat('b', 64), 'image/png', 100, 100, 20971521, 'user', true);
    raise exception 'ASSERT FAILED: an upload over 20 MB was accepted';
  exception when others then
    if sqlerrm not like 'upload_too_large%' then raise; end if;
  end;
  begin
    perform studio.create_asset(gen_random_uuid(), v_p1, 'upload', repeat('b', 64), 'image/png', 6001, 100, 10, 'user', true);
    raise exception 'ASSERT FAILED: an image over 6000 px was accepted';
  exception when others then
    if sqlerrm not like 'image_too_large%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- jobs and credit metering
reset role;
insert into ai.credit_accounts (account_id) values ('00000000-0000-0000-0000-000000000161');
insert into ai.credit_lots (account_id, source, granted_at, expires_at, granted_credits, remaining_credits, status)
values ('00000000-0000-0000-0000-000000000161', 'adjustment', now(), now() + interval '12 months', 20, 20, 'active');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000162';
do $$
begin
  begin
    perform studio.save_pricing('create', 10, true);
    raise exception 'ASSERT FAILED: a non-admin changed Studio pricing';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000166';
select studio.save_pricing('create', 10, true);
select public.assert_true(
  (select credit_cost = 10 and is_active and updated_by = '00000000-0000-0000-0000-000000000166'
     from studio.pricing where operation = 'create')
  and (select count(*) = 1 from admin.audit_log
        where action = 'studio.pricing_updated' and target_id = 'create'
          and after ->> 'creditCost' = '10'),
  'P16-2 admin pricing change is stored and audited');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';
select set_config('test.studio_job1', studio.create_job(current_setting('test.studio_p1')::uuid, 'generate', 'studio-test-job-1', '{"brief":"flyer"}'::jsonb)::text, false);
select public.assert_true(
  (studio.create_job(current_setting('test.studio_p1')::uuid, 'generate', 'studio-test-job-1', '{}'::jsonb) ->> 'id') = (current_setting('test.studio_job1')::jsonb ->> 'id'),
  'P16-2 a repeated idempotency key returns the same job');

do $$
declare
  v_p1 uuid := current_setting('test.studio_p1')::uuid;
  v_j1 uuid := (current_setting('test.studio_job1')::jsonb ->> 'id')::uuid;
  v_j3 uuid;
  v_j4 uuid;
  v_j5 uuid;
  v_j6 uuid;
  v_hold uuid;
  v_hold2 uuid;
  v_charged int;
begin
  begin
    perform studio.create_job(v_p1, 'generate', 'studio-test-job-2', '{}'::jsonb);
    raise exception 'ASSERT FAILED: a second concurrent heavy job was accepted';
  exception when others then
    if sqlerrm not like 'concurrency_limit%' then raise; end if;
  end;
  begin
    perform studio.create_job(v_p1, 'purge', 'studio-test-job-x', '{}'::jsonb);
    raise exception 'ASSERT FAILED: an owner created a purge job';
  exception when others then
    if sqlerrm not like 'Job kind is not valid%' then raise; end if;
  end;

  v_hold := studio.place_job_hold(v_j1, 'create');
  perform public.assert_true(
    v_hold is not null
    and (select studio_job_id = v_j1 and state = 'held' and amount_credits = 10
           from ai.credit_holds where id = v_hold)
    and ai.my_credit_balance() = 10
    and (select credit_hold_id = v_hold from studio.jobs where id = v_j1),
    'P16-2 place_job_hold reserves credits in the shared ledger and links the job');

  perform public.assert_true(
    studio.place_job_hold(v_j1, 'create') = v_hold,
    'P16-2 a repeated hold returns the existing hold');

  v_charged := studio.capture_job_hold(v_j1);
  perform public.assert_true(
    v_charged = 10
    and ai.my_credit_balance() = 10
    and (select remaining_credits = 10 from ai.credit_lots where account_id = '00000000-0000-0000-0000-000000000161')
    and (select state = 'captured' from ai.credit_holds where id = v_hold)
    and (select count(*) = 1 from ai.credit_entries
          where account_id = '00000000-0000-0000-0000-000000000161' and kind = 'capture')
    and (select count(*) = 1 from ai.credit_entries
          where account_id = '00000000-0000-0000-0000-000000000161' and kind = 'hold'),
    'P16-2 capture_job_hold debits the held price exactly once');

  perform public.assert_true(
    studio.capture_job_hold(v_j1) = 10
    and (select count(*) = 1 from ai.credit_entries
          where account_id = '00000000-0000-0000-0000-000000000161' and kind = 'capture'),
    'P16-2 a repeated capture is idempotent');

  -- second job holds the remaining 10 credits, then is cancelled and released in full
  v_j3 := (studio.create_job(v_p1, 'export', 'studio-test-job-3', '{}'::jsonb) ->> 'id')::uuid;
  v_hold2 := studio.place_job_hold(v_j3, 'create');
  perform public.assert_true(
    ai.my_credit_balance() = 0,
    'P16-2 a held price reduces the available balance');
  perform studio.release_job_hold(v_j3, 'cancelled', 'test_cancel');
  perform public.assert_true(
    ai.my_credit_balance() = 10
    and (select state = 'released' from ai.credit_holds where id = v_hold2)
    and (select status = 'cancelled' and error_code = 'test_cancel' from studio.jobs where id = v_j3)
    and (select count(*) = 1 from ai.credit_entries
          where account_id = '00000000-0000-0000-0000-000000000161' and kind = 'release'),
    'P16-2 release_job_hold releases the hold in full and cancels the job');
  perform studio.release_job_hold(v_j3, 'cancelled', 'twice');
  perform public.assert_true(
    (select count(*) = 1 from ai.credit_entries
      where account_id = '00000000-0000-0000-0000-000000000161' and kind = 'release'),
    'P16-2 a repeated release writes no second release entry');

  -- inactive operation is refused
  v_j6 := (studio.create_job(v_p1, 'export', 'studio-test-job-6', '{}'::jsonb) ->> 'id')::uuid;
  begin
    perform studio.place_job_hold(v_j6, 'edit');
    raise exception 'ASSERT FAILED: an inactive price was used for a hold';
  exception when others then
    if sqlerrm not like 'pricing_unavailable%' then raise; end if;
  end;

  -- overspend: hold the 10 remaining credits, then another hold is refused
  v_j4 := (studio.create_job(v_p1, 'export', 'studio-test-job-4', '{}'::jsonb) ->> 'id')::uuid;
  v_j5 := (studio.create_job(v_p1, 'export', 'studio-test-job-5', '{}'::jsonb) ->> 'id')::uuid;
  perform studio.place_job_hold(v_j4, 'create');
  begin
    perform studio.place_job_hold(v_j5, 'create');
    raise exception 'ASSERT FAILED: a hold overdraws the balance';
  exception when others then
    if sqlerrm not like 'insufficient_credits%' then raise; end if;
  end;
  perform public.assert_true(
    ai.my_credit_balance() = 0,
    'P16-2 concurrent holds cannot overdraw the balance');
  perform studio.release_job_hold(v_j4, 'cancelled', 'test_cleanup');
end $$;

-- ---------------------------------------------------------------- templates and delete
reset role;
insert into studio.templates (title, slug, category, document, status)
values ('Blank flyer', 'blank-flyer', 'flyer',
  '{"schemaVersion":1,"canvas":{"width":1080,"height":1350,"background":"#FFFFFF"},"layers":[]}'::jsonb, 'published');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';
select public.assert_true(
  jsonb_array_length(studio.list_published_templates()) = 1
  and (studio.list_published_templates()->0->>'slug') = 'blank-flyer',
  'P16-2 published templates are listed');
reset role;
delete from studio.templates where slug = 'blank-flyer';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000161';

select studio.delete_project(current_setting('test.studio_p1')::uuid);
select public.assert_true(
  (select status = 'deleted' and deleted_at is not null from studio.projects where id = current_setting('test.studio_p1')::uuid)
  and jsonb_array_length(studio.list_my_projects(20, null, null)) = 1,
  'P16-2 delete_project soft-deletes and hides the project from the list');

-- ---------------------------------------------------------------- cleanup
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_studio';
update studio.pricing set credit_cost = 0, is_active = false, updated_by = null where operation = 'create';
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false',
  'P16-2 suite leaves feature_studio false');
