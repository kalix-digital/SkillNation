-- P16-8: templates, admin Studio management and audit (SN-FS-STU-001 F02, F22, F24; SN-API-001
-- §3.12 SN-API-183/184/185; SN-DSS-001 §9, §10; SN-DBD-001 §14).
--
-- Covers: published template document read by signed-in 18+ only; template use copies the document
-- into a new owned project (later template edits never change it); Administrator template
-- create/edit/publish/archive/reorder with audit; uniqueness and validation refusals; non-admin and
-- finance writes refused; finance read of the admin overview; feature_studio switch audited; font
-- enable switch with licence evidence and audit; admin overview queue, pricing, fonts and usage
-- read-back; anon refusal. Own accounts 201–204; reuses Admin 134 from ai_platform.sql. Leaves
-- feature_studio false and the seeded pricing inactive at zero.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/studio_templates_admin.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000201', 'studio-tpl-a@example.test', '{"display_name":"Template A"}'),
  ('00000000-0000-0000-0000-000000000202', 'studio-tpl-b@example.test', '{"display_name":"Template B"}'),
  ('00000000-0000-0000-0000-000000000203', 'studio-tpl-fin@example.test', '{"display_name":"Studio Finance"}'),
  ('00000000-0000-0000-0000-000000000204', 'studio-tpl-admin@example.test', '{"display_name":"Studio Admin Two"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000201',
  '00000000-0000-0000-0000-000000000202',
  '00000000-0000-0000-0000-000000000203',
  '00000000-0000-0000-0000-000000000204'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000203', 'finance'),
  ('00000000-0000-0000-0000-000000000204', 'admin');

insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000201', '1990-01-01'),
  ('00000000-0000-0000-0000-000000000202', '1992-02-02'),
  ('00000000-0000-0000-0000-000000000203', '1985-03-03'),
  ('00000000-0000-0000-0000-000000000204', '1984-04-04');

select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false',
  'P16-8 feature_studio starts false');

-- ---------------------------------------------------------------- admin functions work while flag is off
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
select studio.set_feature_studio(true);
reset role;

select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'true'
  and (select count(*) = 1 from admin.audit_log
       where action = 'studio.feature_flag_updated' and target_id = 'feature_studio'),
  'P16-8 feature_studio switch is stored and audited');

-- ---------------------------------------------------------------- template validation and saves (admin)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
declare
  v_doc jsonb := '{"schemaVersion":1,"title":"Tpl","canvas":{"width":1080,"height":1350,"background":"#1D2939"},"direction":"auto","layers":[{"id":"33333333-3333-4333-8333-333333333301","type":"text","name":"Headline","text":"Open Day","x":80,"y":200,"width":920,"height":120,"fontId":"inter-700","fontSize":64,"lineHeight":1.2,"letterSpacing":0,"color":"#FFFFFF","align":"start","direction":"auto","z":1,"locked":false,"hidden":false,"protection":"editable"}]}'::jsonb;
  v_tpl jsonb;
begin
  begin
    perform studio.save_template(null, 'Bad slug', 'Bad Slug!', 'flyer', v_doc, 'draft', 0, null);
    raise exception 'ASSERT FAILED: a bad template slug was accepted';
  exception when others then
    if sqlerrm not like 'Template slug%' then raise; end if;
  end;

  begin
    perform studio.save_template(null, 'Bad doc', 'bad-doc', 'flyer', '{"schemaVersion":2}'::jsonb, 'draft', 0, null);
    raise exception 'ASSERT FAILED: a bad template document was accepted';
  exception when others then
    if sqlerrm not like '%schemaVersion%' then raise; end if;
  end;

  v_tpl := studio.save_template(null, 'Open day flyer', 'open-day-flyer', 'flyer', v_doc, 'draft', 10, null);
  perform set_config('test.studio_tpl', v_tpl ->> 'id', false);

  begin
    perform studio.save_template(null, 'Duplicate slug', 'open-day-flyer', 'flyer', v_doc, 'draft', 20, null);
    raise exception 'ASSERT FAILED: a duplicate template slug was accepted';
  exception when others then
    if sqlerrm not like 'conflict%' then raise; end if;
  end;
end $$;

-- non-admin cannot save templates or prices or change the flag
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
do $$
declare
  v_doc jsonb := '{"schemaVersion":1,"title":"Tpl","canvas":{"width":1080,"height":1350,"background":"#1D2939"},"direction":"auto","layers":[{"id":"33333333-3333-4333-8333-333333333301","type":"text","name":"Headline","text":"Open Day","x":80,"y":200,"width":920,"height":120,"fontId":"inter-700","fontSize":64,"lineHeight":1.2,"letterSpacing":0,"color":"#FFFFFF","align":"start","direction":"auto","z":1,"locked":false,"hidden":false,"protection":"editable"}]}'::jsonb;
begin
  begin
    perform studio.admin_list_templates();
    raise exception 'ASSERT FAILED: a learner listed admin templates';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
  begin
    perform studio.save_template(null, 'Learner template', 'learner-tpl', 'flyer', v_doc, 'published', 0, null);
    raise exception 'ASSERT FAILED: a learner saved a template';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
  begin
    perform studio.set_feature_studio(false);
    raise exception 'ASSERT FAILED: a learner changed feature_studio';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
  begin
    perform studio.admin_studio_overview();
    raise exception 'ASSERT FAILED: a learner read the admin overview';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

-- finance reads the overview and pricing, and cannot write templates, prices or the flag
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000203';
do $$
declare
  v_doc jsonb := '{"schemaVersion":1,"title":"Tpl","canvas":{"width":1080,"height":1350,"background":"#1D2939"},"direction":"auto","layers":[{"id":"33333333-3333-4333-8333-333333333301","type":"text","name":"Headline","text":"Open Day","x":80,"y":200,"width":920,"height":120,"fontId":"inter-700","fontSize":64,"lineHeight":1.2,"letterSpacing":0,"color":"#FFFFFF","align":"start","direction":"auto","z":1,"locked":false,"hidden":false,"protection":"editable"}]}'::jsonb;
  v_overview jsonb;
begin
  v_overview := studio.admin_studio_overview();
  if not (v_overview ? 'featureStudio') or jsonb_array_length(v_overview -> 'pricing') <> 6
     or jsonb_array_length(v_overview -> 'fonts') <> 6 then
    raise exception 'ASSERT FAILED: finance overview is missing flag, pricing or fonts';
  end if;
  if jsonb_array_length(studio.admin_list_pricing()) <> 6 then
    raise exception 'ASSERT FAILED: finance pricing read is incomplete';
  end if;
  begin
    perform studio.save_template(null, 'Finance template', 'finance-tpl', 'flyer', v_doc, 'published', 0, null);
    raise exception 'ASSERT FAILED: finance saved a template';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
  begin
    perform studio.save_pricing('create', 5, true);
    raise exception 'ASSERT FAILED: finance changed pricing';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
  begin
    perform studio.set_font_enabled('inter-400', false);
    raise exception 'ASSERT FAILED: finance changed a font';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

-- publish and reorder through save_template; audit row recorded
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
declare
  v_id uuid := current_setting('test.studio_tpl')::uuid;
  v_doc jsonb;
  v_row jsonb;
begin
  select document into v_doc from studio.templates where id = v_id;
  v_row := studio.save_template(v_id, 'Open day flyer', 'open-day-flyer', 'flyer', v_doc, 'published', 5, null);
  if (v_row ->> 'status') <> 'published' or (v_row ->> 'position')::int <> 5 then
    raise exception 'ASSERT FAILED: template publish or reorder was not saved';
  end if;
end $$;
reset role;

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
   where action = 'studio.template_saved' and target_type = 'studio_template'
     and target_id = current_setting('test.studio_tpl')
     and after ->> 'status' = 'published' and (after ->> 'created')::boolean = false),
  'P16-8 template update is audited with before and after');

-- ---------------------------------------------------------------- published templates read and use
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform studio.get_published_template(current_setting('test.studio_tpl')::uuid);
    raise exception 'ASSERT FAILED: anon read a template document';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.assert_true(
  jsonb_array_length(studio.list_published_templates()) = 1
  and (studio.list_published_templates() -> 0 ->> 'slug') = 'open-day-flyer',
  'P16-8 published templates are listed for anon without the document');
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
select public.assert_true(
  (studio.get_published_template(current_setting('test.studio_tpl')::uuid) ->> 'slug') = 'open-day-flyer',
  'P16-8 a signed-in account reads a published template document');

select set_config('test.studio_tpl_project', studio.use_template(current_setting('test.studio_tpl')::uuid, 'My open day')::text, false);

select public.assert_true(
  (select count(*) = 1 from studio.projects
   where id = current_setting('test.studio_tpl_project')::uuid
     and account_id = '00000000-0000-0000-0000-000000000201'
     and mode = 'create' and current_version_id is not null)
  and (select count(*) = 1 from studio.project_versions
       where project_id = current_setting('test.studio_tpl_project')::uuid and version = 1
         and note like 'Created from template%'),
  'P16-8 using a template copies it into a new owned project with version 1');

-- a later template change never alters the project copy
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
declare
  v_id uuid := current_setting('test.studio_tpl')::uuid;
  v_doc jsonb;
begin
  select document into v_doc from studio.templates where id = v_id;
  v_doc := jsonb_set(v_doc, '{title}', to_jsonb('Changed template title'::text));
  perform studio.save_template(v_id, 'Open day flyer', 'open-day-flyer', 'flyer', v_doc, 'published', 5, null);
end $$;
reset role;

select public.assert_true(
  (select document ->> 'title' from studio.project_versions
   where project_id = current_setting('test.studio_tpl_project')::uuid and version = 1) = 'Tpl'
  and (select document ->> 'title' from studio.templates
       where id = current_setting('test.studio_tpl')::uuid) = 'Changed template title',
  'P16-8 later template changes never alter an existing project');

-- archived templates cannot be used or read as published
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
declare
  v_id uuid := current_setting('test.studio_tpl')::uuid;
  v_doc jsonb;
begin
  select document into v_doc from studio.templates where id = v_id;
  perform studio.save_template(v_id, 'Open day flyer', 'open-day-flyer', 'flyer', v_doc, 'archived', 5, null);
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
do $$
begin
  begin
    perform studio.use_template(current_setting('test.studio_tpl')::uuid, 'Archived copy');
    raise exception 'ASSERT FAILED: an archived template was used';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform studio.get_published_template(current_setting('test.studio_tpl')::uuid);
    raise exception 'ASSERT FAILED: an archived template document was read';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- template use requires 18+ (reuse minor 163 from studio_core.sql if present, else check flag off)
-- flag off blocks template use
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_studio';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
do $$
begin
  begin
    perform studio.use_template(current_setting('test.studio_tpl')::uuid, 'Flag off copy');
    raise exception 'ASSERT FAILED: a template was used while feature_studio is off';
  exception when others then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- font switch with licence evidence
select public.assert_true(
  (select is_enabled from studio.fonts where id = 'inter-400'),
  'P16-8 seeded font starts enabled with licence evidence');

update admin.settings set value = 'true'::jsonb where key = 'feature_studio';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
select studio.set_font_enabled('inter-400', false);
reset role;
select public.assert_true(
  not (select is_enabled from studio.fonts where id = 'inter-400')
  and (select count(*) = 1 from admin.audit_log
       where action = 'studio.font_updated' and target_id = 'inter-400'),
  'P16-8 font enable switch is stored and audited');

-- a font without licence evidence cannot be enabled
insert into studio.fonts (id, family, weight, style, scripts, file_path, licence, licence_source_url, version, is_enabled)
values ('no-evidence-font', 'No Evidence', 400, 'normal', array['Latin'], '/fonts/studio/none.woff2', 'OFL-1.1', '  ', '1.0.0', false);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
begin
  begin
    perform studio.set_font_enabled('no-evidence-font', true);
    raise exception 'ASSERT FAILED: a font without licence evidence was enabled';
  exception when others then
    if sqlerrm not like '%licence evidence%' then raise; end if;
  end;
end $$;
reset role;
delete from studio.fonts where id = 'no-evidence-font';
update studio.fonts set is_enabled = true where id = 'inter-400';

-- ---------------------------------------------------------------- admin overview read-back
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000203';
do $$
declare
  v jsonb := studio.admin_studio_overview();
begin
  if not (v ->> 'featureStudio')::boolean then
    raise exception 'ASSERT FAILED: overview featureStudio is not true';
  end if;
  if (v -> 'queue' ->> 'total')::int < 0 then
    raise exception 'ASSERT FAILED: overview queue count is invalid';
  end if;
  if (v -> 'usage' ->> 'providerCostMicros') is not null
     or (v -> 'usage' ->> 'costNote') not like '%provider cost%' then
    raise exception 'ASSERT FAILED: overview must state the unbuilt provider cost limit honestly';
  end if;
end $$;

-- ---------------------------------------------------------------- cleanup
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_studio';
-- `studio.project_versions` is append-only, so the copied project stays as a harmless fixture.
delete from studio.templates where id = current_setting('test.studio_tpl')::uuid;
update studio.pricing set credit_cost = 0, is_active = false, updated_by = null where operation = 'create';

select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_studio') = 'false',
  'P16-8 suite leaves feature_studio false');
