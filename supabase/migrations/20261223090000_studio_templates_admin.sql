-- P16-8 (SN-FS-STU-001 §2, §5, §9 F24; SN-DSS-001 §9, §10; SN-API-001 §3.12 SN-API-183/184/185;
-- SN-UIS-001 §3.11 and §8).
--
-- Templates and Admin Studio management:
--   studio.get_published_template(uuid)  — signed-in 18+ read of one published template document
--   studio.use_template(uuid, text)      — copies a published template into a new owned project
--   studio.admin_list_templates()        — Administrator list of every template with its document
--   studio.save_template(...)            — Administrator create/edit/publish/archive/reorder, audited
--   studio.admin_studio_overview()       — Administrator/Finance/read-only staff overview
--   studio.set_feature_studio(boolean)   — Administrator Studio kill switch, audited
--   studio.set_font_enabled(text, bool)  — Administrator font enable switch, licence evidence checked, audited
--
-- No table or column changes are needed. `studio.templates`, `studio.fonts` and `studio.pricing`
-- stay read-only to clients; every write goes through the audited security-definer functions.

-- ---------------------------------------------------------------- published template document
create or replace function studio.get_published_template(p_template uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_out jsonb;
begin
  select jsonb_build_object(
    'id', t.id, 'title', t.title, 'slug', t.slug, 'category', t.category,
    'previewAssetId', t.preview_asset_id, 'position', t.position,
    'document', t.document, 'createdAt', t.created_at, 'updatedAt', t.updated_at
  ) into v_out
  from studio.templates t where t.id = p_template and t.status = 'published';
  if v_out is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------- use a template
create or replace function studio.use_template(p_template uuid, p_title text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_title text := btrim(coalesce(p_title, ''));
  v_tpl studio.templates%rowtype;
  v_id uuid;
  v_ver uuid;
  v_hash text;
  v_type text;
begin
  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'Project title must be 1 to 120 characters.' using errcode = '22023';
  end if;
  select * into v_tpl from studio.templates where id = p_template and status = 'published';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform studio.validate_document(v_tpl.document);
  v_type := btrim(coalesce(v_tpl.document ->> 'designType', ''));
  if char_length(v_type) < 2 or char_length(v_type) > 60 then
    v_type := null;
  end if;
  insert into studio.projects (account_id, title, mode, design_type)
  values (v_uid, v_title, 'create', v_type)
  returning id into v_id;
  v_hash := encode(sha256(convert_to(v_tpl.document::text, 'UTF8')), 'hex');
  insert into studio.project_versions (project_id, version, document, document_hash, note, created_by)
  values (v_id, 1, v_tpl.document, v_hash, 'Created from template: ' || v_tpl.title, v_uid)
  returning id into v_ver;
  update studio.projects set current_version_id = v_ver where id = v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- admin templates
create or replace function studio.admin_list_templates()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := studio.require_admin();
  v_out jsonb;
begin
  select jsonb_agg(jsonb_build_object(
    'id', t.id, 'title', t.title, 'slug', t.slug, 'category', t.category,
    'previewAssetId', t.preview_asset_id, 'document', t.document, 'status', t.status,
    'position', t.position, 'createdAt', t.created_at, 'updatedAt', t.updated_at
  ) order by t.position asc, t.title asc, t.id asc) into v_out
  from studio.templates t;
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

create or replace function studio.save_template(
  p_id uuid,
  p_title text,
  p_slug text,
  p_category text,
  p_document jsonb,
  p_status text,
  p_position int,
  p_preview_asset_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := studio.require_admin();
  v_title text := btrim(coalesce(p_title, ''));
  v_slug text := btrim(coalesce(p_slug, ''));
  v_category text := btrim(coalesce(p_category, ''));
  v_status text := coalesce(nullif(btrim(coalesce(p_status, '')), ''), 'draft');
  v_position int := coalesce(p_position, 0);
  v_before studio.templates%rowtype;
  v_id uuid;
  v_row studio.templates%rowtype;
begin
  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'Template title must be 1 to 120 characters.' using errcode = '22023';
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$' then
    raise exception 'Template slug must be 3 to 80 lowercase letters, digits and single hyphens.' using errcode = '22023';
  end if;
  if char_length(v_category) < 1 or char_length(v_category) > 60 then
    raise exception 'Template category must be 1 to 60 characters.' using errcode = '22023';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'Template status must be draft, published or archived.' using errcode = '22023';
  end if;
  if v_position < 0 or v_position > 100000 then
    raise exception 'Template position must be 0 to 100000.' using errcode = '22023';
  end if;
  perform studio.validate_document(p_document);
  if p_preview_asset_id is not null then
    perform 1 from studio.assets a
    where a.id = p_preview_asset_id and a.deleted_at is null and a.kind in ('upload', 'generated', 'mask');
    if not found then
      raise exception 'The template preview must be an existing Studio image asset.' using errcode = '22023';
    end if;
  end if;

  if p_id is not null then
    select * into v_before from studio.templates where id = p_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  if exists (
    select 1 from studio.templates t
    where t.slug = v_slug and (p_id is null or t.id <> p_id)
  ) then
    raise exception 'conflict: another template uses that slug.' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into studio.templates (title, slug, category, preview_asset_id, document, status, position, created_by, updated_by)
    values (v_title, v_slug, v_category, p_preview_asset_id, p_document, v_status, v_position, v_actor, v_actor)
    returning id into v_id;
  else
    update studio.templates
    set title = v_title, slug = v_slug, category = v_category,
        preview_asset_id = p_preview_asset_id, document = p_document,
        status = v_status, position = v_position, updated_by = v_actor
    where id = p_id
    returning id into v_id;
  end if;
  select * into v_row from studio.templates where id = v_id;

  perform admin.record_audit(
    'studio.template_saved', 'studio_template', v_id::text,
    case when v_before.id is null then null else jsonb_build_object(
      'title', v_before.title, 'slug', v_before.slug, 'category', v_before.category,
      'status', v_before.status, 'position', v_before.position,
      'previewAssetId', v_before.preview_asset_id
    ) end,
    jsonb_build_object(
      'title', v_row.title, 'slug', v_row.slug, 'category', v_row.category,
      'status', v_row.status, 'position', v_row.position,
      'previewAssetId', v_row.preview_asset_id,
      'created', v_before.id is null
    )
  );
  return jsonb_build_object(
    'id', v_row.id, 'title', v_row.title, 'slug', v_row.slug, 'category', v_row.category,
    'previewAssetId', v_row.preview_asset_id, 'document', v_row.document,
    'status', v_row.status, 'position', v_row.position,
    'createdAt', v_row.created_at, 'updatedAt', v_row.updated_at
  );
end;
$$;

-- ---------------------------------------------------------------- admin overview (Admin or Finance read)
create or replace function studio.admin_studio_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_feature boolean;
  v_fonts jsonb;
  v_pricing jsonb;
  v_queue jsonb;
  v_failed jsonb;
  v_jobs jsonb;
  v_held int;
  v_captured int;
  v_released int;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce((select (s.value #>> '{}')::boolean from admin.settings s where s.key = 'feature_studio'), false)
    into v_feature;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'family', f.family, 'weight', f.weight, 'style', f.style,
    'scripts', f.scripts, 'filePath', f.file_path, 'licence', f.licence,
    'licenceSourceUrl', f.licence_source_url, 'version', f.version, 'isEnabled', f.is_enabled
  ) order by f.family, f.weight, f.id), '[]'::jsonb) into v_fonts
  from studio.fonts f;

  select coalesce(jsonb_agg(jsonb_build_object(
    'operation', p.operation, 'creditCost', p.credit_cost, 'isActive', p.is_active
  ) order by p.operation), '[]'::jsonb) into v_pricing
  from studio.pricing p;

  select jsonb_build_object(
    'total', count(*),
    'queued', count(*) filter (where j.status = 'queued'),
    'dispatched', count(*) filter (where j.status = 'dispatched'),
    'running', count(*) filter (where j.status = 'running'),
    'succeeded', count(*) filter (where j.status = 'succeeded'),
    'failed', count(*) filter (where j.status = 'failed'),
    'cancelled', count(*) filter (where j.status = 'cancelled'),
    'expired', count(*) filter (where j.status = 'expired')
  ) into v_queue
  from studio.jobs j;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', x.id, 'projectId', x.project_id, 'kind', x.kind, 'status', x.status,
    'errorCode', x.error_code, 'updatedAt', x.updated_at
  ) order by x.updated_at desc), '[]'::jsonb) into v_failed
  from (
    select j.id, j.project_id, j.kind, j.status, j.error_code, j.updated_at
    from studio.jobs j where j.status = 'failed'
    order by j.updated_at desc limit 10
  ) x;

  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', c.kind, 'status', c.status, 'count', c.count
  ) order by c.kind, c.status), '[]'::jsonb) into v_jobs
  from (
    select j.kind, j.status, count(*)::int as count
    from studio.jobs j group by j.kind, j.status
  ) c;

  select coalesce(sum(h.amount_credits), 0)::int into v_held
  from ai.credit_holds h
  where h.studio_job_id is not null and h.state = 'held';

  select coalesce(sum(e.amount_credits), 0)::int into v_captured
  from ai.credit_entries e
  join studio.jobs j on j.id::text = split_part(e.idempotency_key, ':', 2)
  where e.idempotency_key like 'studio:%' and e.kind = 'capture';

  select coalesce(sum(e.amount_credits), 0)::int into v_released
  from ai.credit_entries e
  join studio.jobs j on j.id::text = split_part(e.idempotency_key, ':', 2)
  where e.idempotency_key like 'studio:%' and e.kind = 'release';

  return jsonb_build_object(
    'featureStudio', v_feature,
    'fonts', v_fonts,
    'pricing', v_pricing,
    'queue', v_queue,
    'usage', jsonb_build_object(
      'jobsByKind', v_jobs,
      'creditsHeld', v_held,
      'creditsCaptured', v_captured,
      'creditsReleased', v_released,
      'providerCostMicros', null,
      'providerMarginMinor', null,
      'costNote', 'Studio provider calls do not yet record ai.runs cost and margin rows (SN-DEC-048 to SN-DEC-051); provider cost and margin cannot be attributed in this build. Finance reads the overview read-only.'
    )
  );
end;
$$;

-- ---------------------------------------------------------------- admin flag, font and pricing
create or replace function studio.set_feature_studio(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := studio.require_admin();
  v_before jsonb;
begin
  if p_enabled is null then
    raise exception 'feature_studio must be true or false.' using errcode = '22023';
  end if;
  select value into v_before from admin.settings where key = 'feature_studio';
  insert into admin.settings (key, value, updated_by)
  values ('feature_studio', to_jsonb(p_enabled), v_actor)
  on conflict (key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  perform admin.record_audit(
    'studio.feature_flag_updated', 'setting', 'feature_studio',
    case when v_before is null then null else jsonb_build_object('enabled', v_before #>> '{}') end,
    jsonb_build_object('enabled', p_enabled::text)
  );
end;
$$;

create or replace function studio.set_font_enabled(p_id text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := studio.require_admin();
  v_before studio.fonts%rowtype;
begin
  if p_enabled is null then
    raise exception 'enabled must be true or false.' using errcode = '22023';
  end if;
  select * into v_before from studio.fonts where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_enabled and (btrim(coalesce(v_before.licence_source_url, '')) = ''
                    or v_before.licence not in ('OFL-1.1', 'Apache-2.0')) then
    raise exception 'A font needs recorded licence evidence before it can be enabled.' using errcode = '22023';
  end if;
  update studio.fonts set is_enabled = p_enabled where id = p_id;
  perform admin.record_audit(
    'studio.font_updated', 'studio_font', p_id,
    jsonb_build_object('isEnabled', v_before.is_enabled),
    jsonb_build_object('isEnabled', p_enabled)
  );
end;
$$;

create or replace function studio.admin_list_pricing()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_out jsonb;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'operation', p.operation, 'creditCost', p.credit_cost, 'isActive', p.is_active
  ) order by p.operation), '[]'::jsonb) into v_out
  from studio.pricing p;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------- execute grants
revoke all on function studio.get_published_template(uuid) from public;
revoke all on function studio.use_template(uuid, text) from public;
revoke all on function studio.admin_list_templates() from public;
revoke all on function studio.save_template(uuid, text, text, text, jsonb, text, int, uuid) from public;
revoke all on function studio.admin_studio_overview() from public;
revoke all on function studio.set_feature_studio(boolean) from public;
revoke all on function studio.set_font_enabled(text, boolean) from public;
revoke all on function studio.admin_list_pricing() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function studio.get_published_template(uuid) to authenticated';
    execute 'grant execute on function studio.use_template(uuid, text) to authenticated';
    execute 'grant execute on function studio.admin_list_templates() to authenticated';
    execute 'grant execute on function studio.save_template(uuid, text, text, text, jsonb, text, int, uuid) to authenticated';
    execute 'grant execute on function studio.admin_studio_overview() to authenticated';
    execute 'grant execute on function studio.set_feature_studio(boolean) to authenticated';
    execute 'grant execute on function studio.set_font_enabled(text, boolean) to authenticated';
    execute 'grant execute on function studio.admin_list_pricing() to authenticated';
  end if;
end $$;
