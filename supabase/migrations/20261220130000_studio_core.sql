-- P16-2 (SN-FS-STU-001, SN-DSS-001 §3, §7, §8, §9; SN-DBD-001 §14; SN-API-001 §3.12 SN-API-171…174).
--
-- AI Design Studio core: `studio` schema (projects, versions, assets, jobs, protected regions,
-- exports, templates, fonts, pricing, reports), owner-guarded security-definer functions for
-- project management, version history, asset registration and credit metering against the shared
-- ai credit ledger. Every table enables and forces RLS and closes direct writes. `feature_studio`
-- is seeded false and stays false until the SN-QG-001 §5.6 gate is signed.
--
-- Credits: studio jobs reserve credits through `ai.credit_holds` and the append-only
-- `ai.credit_entries` ledger. To hold against a Studio job rather than an AI run, `ai.credit_holds`
-- gains a nullable `studio_job_id` and `run_id` becomes nullable; exactly one of the two is set.
-- Studio pricing starts inactive at zero cost (SN-DEC-046) until prices are set through the
-- audited studio.save_pricing function.

-- ---------------------------------------------------------------- settings and schema
insert into admin.settings (key, value)
values ('feature_studio', 'false'::jsonb)
on conflict (key) do nothing;

create schema if not exists studio;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema studio to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema studio to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema studio to service_role';
  end if;
end $$;

-- ---------------------------------------------------------------- tables
create table studio.projects (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  title text not null,
  mode text not null,
  design_type text,
  current_version_id uuid,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint studio_projects_title_check check (char_length(btrim(title)) between 1 and 120),
  constraint studio_projects_mode_check check (mode in ('create', 'analyse', 'edit', 'reference', 'consult')),
  constraint studio_projects_status_check check (status in ('active', 'deleted')),
  constraint studio_projects_deleted_check check ((status = 'deleted') = (deleted_at is not null))
);

create index idx_studio_projects_owner on studio.projects (account_id, updated_at desc);

create trigger trg_studio_projects_updated
  before update on studio.projects
  for each row execute function identity.touch_updated_at();

create table studio.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references studio.projects (id) on delete cascade,
  version int not null check (version >= 1),
  document jsonb not null,
  document_hash text not null,
  note text,
  created_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint studio_project_versions_unique unique (project_id, version),
  constraint studio_project_versions_hash_check check (document_hash ~ '^[0-9a-f]{64}$'),
  constraint studio_project_versions_note_check check (note is null or char_length(note) <= 500)
);

create index idx_studio_project_versions_project on studio.project_versions (project_id, version desc);

create table studio.assets (
  id uuid primary key,
  project_id uuid references studio.projects (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  kind text not null,
  storage_path text not null,
  sha256 text not null,
  mime text not null,
  width int,
  height int,
  bytes bigint not null,
  source text,
  rights_attested_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint studio_assets_kind_check check (kind in ('upload', 'reference', 'generated', 'mask', 'export')),
  constraint studio_assets_mime_check check (mime in ('image/png', 'image/jpeg', 'image/webp')),
  constraint studio_assets_sha_check check (sha256 ~ '^[0-9a-f]{64}$'),
  constraint studio_assets_bytes_check check (bytes > 0 and bytes <= 20971520),
  constraint studio_assets_dimensions_check check (
    (width is null or (width > 0 and width <= 6000))
    and (height is null or (height > 0 and height <= 6000))
  ),
  constraint studio_assets_source_check check (source is null or source in ('user', 'ai', 'worker'))
);

create index idx_studio_assets_owner on studio.assets (account_id, created_at desc);
create index idx_studio_assets_project on studio.assets (project_id, created_at desc);

create table studio.jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references studio.projects (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  kind text not null,
  status text not null default 'queued',
  idempotency_key text not null,
  payload jsonb not null default '{}'::jsonb,
  attempts int not null default 0,
  max_attempts int not null default 2,
  credit_hold_id uuid,
  provider_run_id uuid references ai.runs (id) on delete set null,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz,
  constraint studio_jobs_kind_check check (kind in ('generate', 'analyze', 'edit', 'export', 'render_check', 'purge')),
  constraint studio_jobs_status_check check (
    status in ('queued', 'dispatched', 'running', 'succeeded', 'failed', 'cancelled', 'expired')
  ),
  constraint studio_jobs_idem unique (account_id, idempotency_key),
  constraint studio_jobs_key_check check (char_length(btrim(idempotency_key)) between 3 and 120),
  constraint studio_jobs_attempts_check check (attempts >= 0 and max_attempts between 1 and 5),
  constraint studio_jobs_payload_check check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 65536)
);

create index idx_studio_jobs_owner on studio.jobs (account_id, created_at desc);
create index idx_studio_jobs_project on studio.jobs (project_id, created_at desc);

create trigger trg_studio_jobs_updated
  before update on studio.jobs
  for each row execute function identity.touch_updated_at();

create table studio.protected_regions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references studio.projects (id) on delete cascade,
  asset_id uuid references studio.assets (id) on delete set null,
  element_id uuid,
  class text not null,
  shape text not null,
  geometry jsonb not null,
  mask_asset_id uuid references studio.assets (id) on delete set null,
  confirmed_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint studio_protected_regions_class_check check (class in ('editable', 'protected', 'optional')),
  constraint studio_protected_regions_shape_check check (shape in ('rect', 'polygon')),
  constraint studio_protected_regions_geometry_check check (jsonb_typeof(geometry) = 'object')
);

create index idx_studio_protected_regions_project on studio.protected_regions (project_id);

create table studio.exports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references studio.projects (id) on delete cascade,
  version_id uuid not null references studio.project_versions (id) on delete cascade,
  format text not null,
  scale int not null,
  storage_path text,
  width int,
  height int,
  bytes bigint,
  status text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint studio_exports_format_check check (format in ('png', 'jpg', 'pdf')),
  constraint studio_exports_scale_check check (scale in (1, 2, 3)),
  constraint studio_exports_status_check check (status in ('queued', 'running', 'ready', 'failed', 'expired'))
);

create index idx_studio_exports_project on studio.exports (project_id, created_at desc);

create table studio.templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null,
  preview_asset_id uuid references studio.assets (id) on delete set null,
  document jsonb not null,
  status text not null default 'draft',
  position int not null default 0,
  created_by uuid references identity.accounts (id) on delete set null,
  updated_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studio_templates_status_check check (status in ('draft', 'published', 'archived')),
  constraint studio_templates_title_check check (char_length(btrim(title)) between 1 and 120),
  constraint studio_templates_slug_check check (slug ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$')
);

create index idx_studio_templates_status on studio.templates (status, position, title);

create trigger trg_studio_templates_updated
  before update on studio.templates
  for each row execute function identity.touch_updated_at();

create table studio.fonts (
  id text primary key,
  family text not null,
  weight int not null check (weight between 100 and 900),
  style text not null check (style in ('normal', 'italic')),
  scripts text[] not null,
  file_path text not null,
  licence text not null check (licence in ('OFL-1.1', 'Apache-2.0')),
  licence_source_url text not null,
  version text not null,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studio_fonts_id_check check (id ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$')
);

create trigger trg_studio_fonts_updated
  before update on studio.fonts
  for each row execute function identity.touch_updated_at();

create table studio.pricing (
  operation text primary key check (operation in ('create', 'analyse', 'edit', 'reference', 'consult', 'export')),
  credit_cost int not null check (credit_cost >= 0 and credit_cost <= 100000),
  is_active boolean not null default true,
  updated_by uuid references identity.accounts (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into studio.pricing (operation, credit_cost, is_active)
values
  ('create', 0, false),
  ('analyse', 0, false),
  ('edit', 0, false),
  ('reference', 0, false),
  ('consult', 0, false),
  ('export', 0, false)
on conflict (operation) do nothing;

create table studio.project_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references studio.projects (id) on delete cascade,
  reporter_account_id uuid not null references identity.accounts (id) on delete cascade,
  category text not null,
  note text,
  status text not null default 'open',
  reviewed_by uuid references identity.accounts (id) on delete set null,
  reviewed_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studio_project_reports_status_check check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  constraint studio_project_reports_note_check check (note is null or char_length(note) <= 1000)
);

create trigger trg_studio_project_reports_updated
  before update on studio.project_reports
  for each row execute function identity.touch_updated_at();

alter table studio.projects
  add constraint studio_projects_current_version_fk
  foreign key (current_version_id) references studio.project_versions (id) on delete set null;

-- ---------------------------------------------------------------- credit hold linkage
-- A hold belongs either to an AI run (existing path) or to a Studio job (this path).
alter table ai.credit_holds alter column run_id drop not null;
alter table ai.credit_holds add column studio_job_id uuid unique references studio.jobs (id) on delete cascade;
alter table ai.credit_holds
  add constraint ai_credit_holds_target_check check ((run_id is not null) <> (studio_job_id is not null));

-- ---------------------------------------------------------------- append-only guard
create or replace function studio.reject_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'studio.% is append-only: % is not permitted', tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;

create trigger trg_studio_project_versions_no_update
  before update on studio.project_versions
  for each row execute function studio.reject_mutation();

create trigger trg_studio_project_versions_no_delete
  before delete on studio.project_versions
  for each row execute function studio.reject_mutation();

-- ---------------------------------------------------------------- RLS and grants
alter table studio.projects enable row level security;
alter table studio.projects force row level security;
alter table studio.project_versions enable row level security;
alter table studio.project_versions force row level security;
alter table studio.assets enable row level security;
alter table studio.assets force row level security;
alter table studio.jobs enable row level security;
alter table studio.jobs force row level security;
alter table studio.protected_regions enable row level security;
alter table studio.protected_regions force row level security;
alter table studio.exports enable row level security;
alter table studio.exports force row level security;
alter table studio.templates enable row level security;
alter table studio.templates force row level security;
alter table studio.fonts enable row level security;
alter table studio.fonts force row level security;
alter table studio.pricing enable row level security;
alter table studio.pricing force row level security;
alter table studio.project_reports enable row level security;
alter table studio.project_reports force row level security;

revoke all on studio.projects, studio.project_versions, studio.assets, studio.jobs,
  studio.protected_regions, studio.exports, studio.templates, studio.fonts,
  studio.pricing, studio.project_reports
  from public, anon, authenticated;

-- Owner reads (no direct writes) and staff reads where the specification allows them.
grant select on studio.projects, studio.project_versions, studio.assets, studio.jobs,
  studio.protected_regions, studio.exports, studio.project_reports to authenticated;
grant select on studio.templates, studio.fonts, studio.pricing to authenticated;

create policy studio_projects_owner_read on studio.projects
  for select to authenticated using (account_id = auth.uid());
create policy studio_project_versions_owner_read on studio.project_versions
  for select to authenticated using (exists (
    select 1 from studio.projects p where p.id = project_id and p.account_id = auth.uid()
  ));
create policy studio_assets_owner_read on studio.assets
  for select to authenticated using (account_id = auth.uid());
create policy studio_jobs_owner_read on studio.jobs
  for select to authenticated using (account_id = auth.uid());
create policy studio_protected_regions_owner_read on studio.protected_regions
  for select to authenticated using (exists (
    select 1 from studio.projects p where p.id = project_id and p.account_id = auth.uid()
  ));
create policy studio_exports_owner_read on studio.exports
  for select to authenticated using (exists (
    select 1 from studio.projects p where p.id = project_id and p.account_id = auth.uid()
  ));
create policy studio_project_reports_reporter_read on studio.project_reports
  for select to authenticated using (reporter_account_id = auth.uid());
create policy studio_project_reports_staff_read on studio.project_reports
  for select using (identity.is_staff(array['moderator', 'admin']::identity.staff_role[]));

create policy studio_templates_public_read on studio.templates
  for select to anon, authenticated using (status = 'published');
create policy studio_templates_admin_read on studio.templates
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));

create policy studio_fonts_public_read on studio.fonts
  for select to anon, authenticated using (is_enabled);
create policy studio_fonts_admin_read on studio.fonts
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));

create policy studio_pricing_active_read on studio.pricing
  for select to authenticated using (is_active);
create policy studio_pricing_staff_read on studio.pricing
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

-- ---------------------------------------------------------------- guards and settings
create or replace function studio.require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_age ai.account_age%rowtype;
  v_years int;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not ai.setting_bool('feature_studio', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  perform 1 from identity.accounts a where a.id = v_uid and a.status = 'active';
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
  v_years := extract(year from age(current_date, v_age.date_of_birth))::int;
  if v_years < 18 then
    raise exception 'under_age' using errcode = 'P0001';
  end if;
  return v_uid;
end;
$$;

create or replace function studio.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- ---------------------------------------------------------------- design document validation (schema v1)
create or replace function studio.validate_document(p_document jsonb)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_key text;
  v_layer jsonb;
  v_lkey text;
  v_text_total int := 0;
  v_text text;
  v_n int;
  v_w jsonb;
  v_h jsonb;
  v_title jsonb;
begin
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'The design document must be a JSON object.' using errcode = '22023';
  end if;
  if octet_length(p_document::text) > 2097152 then
    raise exception 'The design document exceeds 2 MB.' using errcode = '22023';
  end if;

  select k into v_key from jsonb_object_keys(p_document) k
  where k not in ('schemaVersion', 'id', 'title', 'designType', 'canvas', 'direction', 'palette', 'layers')
  limit 1;
  if v_key is not null then
    raise exception 'Unknown document field: %', v_key using errcode = '22023';
  end if;

  if jsonb_typeof(p_document->'schemaVersion') is distinct from 'number'
     or (p_document->>'schemaVersion')::numeric <> 1 then
    raise exception 'schemaVersion must be 1.' using errcode = '22023';
  end if;

  if p_document ? 'title' then
    v_title := p_document->'title';
    if jsonb_typeof(v_title) <> 'string' or char_length(v_title #>> '{}') > 200 then
      raise exception 'title must be a string of at most 200 characters.' using errcode = '22023';
    end if;
  end if;

  if p_document ? 'direction' and (p_document->>'direction') not in ('auto', 'ltr', 'rtl') then
    raise exception 'direction must be auto, ltr or rtl.' using errcode = '22023';
  end if;

  if p_document ? 'palette' then
    if jsonb_typeof(p_document->'palette') <> 'array' then
      raise exception 'palette must be an array.' using errcode = '22023';
    end if;
    if jsonb_array_length(p_document->'palette') > 24 then
      raise exception 'palette may hold at most 24 colours.' using errcode = '22023';
    end if;
  end if;

  if p_document->'canvas' is null or jsonb_typeof(p_document->'canvas') <> 'object' then
    raise exception 'canvas is required.' using errcode = '22023';
  end if;
  select k into v_key from jsonb_object_keys(p_document->'canvas') k
  where k not in ('width', 'height', 'background', 'bleed')
  limit 1;
  if v_key is not null then
    raise exception 'Unknown canvas field: %', v_key using errcode = '22023';
  end if;
  v_w := p_document->'canvas'->'width';
  v_h := p_document->'canvas'->'height';
  if jsonb_typeof(v_w) is distinct from 'number' or jsonb_typeof(v_h) is distinct from 'number'
     or (v_w #>> '{}')::numeric <> trunc((v_w #>> '{}')::numeric)
     or (v_h #>> '{}')::numeric <> trunc((v_h #>> '{}')::numeric) then
    raise exception 'Canvas width and height must be integer pixels.' using errcode = '22023';
  end if;
  if (v_w #>> '{}')::numeric < 64 or (v_w #>> '{}')::numeric > 6000
     or (v_h #>> '{}')::numeric < 64 or (v_h #>> '{}')::numeric > 6000 then
    raise exception 'Canvas width and height must be 64 to 6000 pixels.' using errcode = '22023';
  end if;
  if p_document->'canvas' ? 'background' then
    if jsonb_typeof(p_document->'canvas'->'background') <> 'string'
       or (p_document->'canvas'->>'background') !~* '^#[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?$' then
      raise exception 'Canvas background must be a hex colour.' using errcode = '22023';
    end if;
  end if;

  if p_document->'layers' is null or jsonb_typeof(p_document->'layers') <> 'array' then
    raise exception 'layers must be an array.' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_document->'layers');
  if v_n > 300 then
    raise exception 'A design may hold at most 300 layers.' using errcode = '22023';
  end if;

  for v_layer in select value from jsonb_array_elements(p_document->'layers') loop
    if jsonb_typeof(v_layer) <> 'object' then
      raise exception 'Every layer must be an object.' using errcode = '22023';
    end if;
    select k into v_lkey from jsonb_object_keys(v_layer) k
    where k not in ('id', 'type', 'name', 'assetId', 'x', 'y', 'width', 'height', 'fit', 'crop',
      'opacity', 'radius', 'z', 'locked', 'hidden', 'protection', 'text', 'fontId', 'fontSize',
      'lineHeight', 'letterSpacing', 'color', 'align', 'direction', 'shape', 'fill', 'stroke',
      'shadow', 'blur', 'path', 'points', 'children', 'rotation', 'runs')
    limit 1;
    if v_lkey is not null then
      raise exception 'Unknown layer field: %', v_lkey using errcode = '22023';
    end if;
    if (v_layer->>'type') is null
       or (v_layer->>'type') not in ('text', 'image', 'shape', 'group', 'background') then
      raise exception 'Layer type must be text, image, shape, group or background.' using errcode = '22023';
    end if;
    if (v_layer->>'id') is null
       or (v_layer->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Every layer needs a UUID id.' using errcode = '22023';
    end if;
    if (v_layer->>'protection') is null
       or (v_layer->>'protection') not in ('editable', 'protected', 'optional') then
      raise exception 'Every layer needs protection editable, protected or optional.' using errcode = '22023';
    end if;
    if (v_layer->>'type') = 'text' then
      if jsonb_typeof(v_layer->'text') is distinct from 'string' then
        raise exception 'A text layer needs a text string.' using errcode = '22023';
      end if;
      v_text := v_layer->>'text';
      v_text_total := v_text_total + char_length(v_text);
    end if;
    if (v_layer->>'type') = 'image' then
      if (v_layer->>'assetId') is null
         or (v_layer->>'assetId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'An image layer needs an assetId UUID.' using errcode = '22023';
      end if;
    end if;
  end loop;

  if v_text_total > 20000 then
    raise exception 'Total text in a design may be at most 20,000 characters.' using errcode = '22023';
  end if;

  if p_document::text ~* '<\s*script|javascript:' then
    raise exception 'Scripts and HTML are not allowed in a design document.' using errcode = '22023';
  end if;
  if p_document::text ~* '"(url|src|href)"\s*:' then
    raise exception 'Remote URLs are not allowed in a design document.' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------- projects
create or replace function studio.create_project(
  p_title text,
  p_mode text,
  p_design_type text default null,
  p_duplicate_of uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_title text := btrim(coalesce(p_title, ''));
  v_source studio.projects%rowtype;
  v_id uuid;
  v_doc jsonb;
  v_hash text;
  v_note text;
  v_ver uuid;
begin
  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'Project title must be 1 to 120 characters.' using errcode = '22023';
  end if;
  if p_mode is null or p_mode not in ('create', 'analyse', 'edit', 'reference', 'consult') then
    raise exception 'Choose a Studio mode.' using errcode = '22023';
  end if;
  if p_design_type is not null and (char_length(btrim(p_design_type)) < 2 or char_length(p_design_type) > 60) then
    raise exception 'Design type must be 2 to 60 characters.' using errcode = '22023';
  end if;

  if p_duplicate_of is not null then
    select * into v_source from studio.projects
    where id = p_duplicate_of and account_id = v_uid and status = 'active';
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    insert into studio.projects (account_id, title, mode, design_type)
    values (v_uid, v_title, v_source.mode, coalesce(nullif(btrim(p_design_type), ''), v_source.design_type))
    returning id into v_id;
    if v_source.current_version_id is not null then
      select document, document_hash
        into v_doc, v_hash
      from studio.project_versions where id = v_source.current_version_id;
      v_note := 'Duplicated from ' || v_source.title;
      insert into studio.project_versions (project_id, version, document, document_hash, note, created_by)
      values (v_id, 1, v_doc, v_hash, v_note, v_uid)
      returning id into v_ver;
      update studio.projects set current_version_id = v_ver where id = v_id;
    end if;
    return v_id;
  end if;

  insert into studio.projects (account_id, title, mode, design_type)
  values (v_uid, v_title, p_mode, nullif(btrim(coalesce(p_design_type, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function studio.list_my_projects(
  p_limit int default 20,
  p_before_at timestamptz default null,
  p_before_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_limit int := coalesce(p_limit, 20);
  v_out jsonb;
begin
  if v_limit < 1 or v_limit > 50 then
    raise exception 'limit must be between 1 and 50.' using errcode = '22023';
  end if;
  select jsonb_agg(row_to_json(t) order by t."updatedAt" desc, t.id desc) into v_out
  from (
    select p.id, p.title, p.mode, p.design_type as "designType",
           p.current_version_id as "currentVersionId", p.status,
           p.created_at as "createdAt", p.updated_at as "updatedAt",
           (select v.version from studio.project_versions v where v.id = p.current_version_id) as "currentVersion",
           (select count(*)::int from studio.project_versions v where v.project_id = p.id) as "versionCount"
    from studio.projects p
    where p.account_id = v_uid
      and p.status = 'active'
      and (p_before_at is null
           or p.updated_at < p_before_at
           or (p.updated_at = p_before_at and p.id < p_before_id))
    order by p.updated_at desc, p.id desc
    limit v_limit
  ) t;
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

create or replace function studio.get_project(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_project studio.projects%rowtype;
  v_version jsonb;
begin
  select * into v_project from studio.projects
  where id = p_id and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_project.current_version_id is not null then
    select jsonb_build_object(
      'id', v.id, 'version', v.version, 'document', v.document,
      'documentHash', v.document_hash, 'note', v.note,
      'createdBy', v.created_by, 'createdAt', v.created_at
    ) into v_version
    from studio.project_versions v where v.id = v_project.current_version_id;
  end if;
  return jsonb_build_object(
    'id', v_project.id, 'title', v_project.title, 'mode', v_project.mode,
    'designType', v_project.design_type, 'currentVersionId', v_project.current_version_id,
    'status', v_project.status, 'createdAt', v_project.created_at,
    'updatedAt', v_project.updated_at, 'currentVersion', v_version
  );
end;
$$;

create or replace function studio.rename_project(p_id uuid, p_title text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_title text := btrim(coalesce(p_title, ''));
  v_row studio.projects%rowtype;
begin
  if char_length(v_title) < 1 or char_length(v_title) > 120 then
    raise exception 'Project title must be 1 to 120 characters.' using errcode = '22023';
  end if;
  select * into v_row from studio.projects
  where id = p_id and account_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update studio.projects set title = v_title where id = p_id;
  return jsonb_build_object('id', p_id, 'title', v_title);
end;
$$;

create or replace function studio.delete_project(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
begin
  perform 1 from studio.projects
  where id = p_id and account_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update studio.projects set status = 'deleted', deleted_at = now() where id = p_id;
end;
$$;

-- ---------------------------------------------------------------- versions
create or replace function studio.save_version(
  p_project uuid,
  p_document jsonb,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_next int;
  v_id uuid;
  v_hash text;
begin
  perform 1 from studio.projects
  where id = p_project and account_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform studio.validate_document(p_document);
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Version note may be at most 500 characters.' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_next
  from studio.project_versions where project_id = p_project;
  v_hash := encode(sha256(convert_to(p_document::text, 'UTF8')), 'hex');
  insert into studio.project_versions (project_id, version, document, document_hash, note, created_by)
  values (p_project, v_next, p_document, v_hash, v_note, v_uid)
  returning id into v_id;
  update studio.projects set current_version_id = v_id where id = p_project;
  return jsonb_build_object(
    'id', v_id, 'projectId', p_project, 'version', v_next,
    'documentHash', v_hash, 'note', v_note, 'createdAt', now()
  );
end;
$$;

create or replace function studio.restore_version(
  p_project uuid,
  p_version_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_old studio.project_versions%rowtype;
  v_note text;
  v_next int;
  v_id uuid;
begin
  perform 1 from studio.projects
  where id = p_project and account_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_old from studio.project_versions
  where id = p_version_id and project_id = p_project;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_note := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Restored from version ' || v_old.version);
  if char_length(v_note) > 500 then
    raise exception 'Version note may be at most 500 characters.' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_next
  from studio.project_versions where project_id = p_project;
  insert into studio.project_versions (project_id, version, document, document_hash, note, created_by)
  values (p_project, v_next, v_old.document, v_old.document_hash, v_note, v_uid)
  returning id into v_id;
  update studio.projects set current_version_id = v_id where id = p_project;
  return jsonb_build_object(
    'id', v_id, 'projectId', p_project, 'version', v_next,
    'documentHash', v_old.document_hash, 'note', v_note,
    'restoredFrom', v_old.version, 'createdAt', now()
  );
end;
$$;

create or replace function studio.list_versions(p_project uuid)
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
  perform 1 from studio.projects where id = p_project and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select jsonb_agg(jsonb_build_object(
    'id', v.id, 'projectId', v.project_id, 'version', v.version,
    'documentHash', v.document_hash, 'note', v.note,
    'createdBy', v.created_by, 'createdAt', v.created_at,
    'bytes', octet_length(v.document::text)
  ) order by v.version desc) into v_out
  from studio.project_versions v where v.project_id = p_project;
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

create or replace function studio.get_version(p_project uuid, p_version_id uuid)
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
  perform 1 from studio.projects where id = p_project and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select jsonb_build_object(
    'id', v.id, 'projectId', v.project_id, 'version', v.version, 'document', v.document,
    'documentHash', v.document_hash, 'note', v.note,
    'createdBy', v.created_by, 'createdAt', v.created_at
  ) into v_out
  from studio.project_versions v
  where v.id = p_version_id and v.project_id = p_project;
  if v_out is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------- assets
create or replace function studio.create_asset(
  p_asset uuid,
  p_project uuid,
  p_kind text,
  p_sha256 text,
  p_mime text,
  p_width int,
  p_height int,
  p_bytes bigint,
  p_source text default 'user',
  p_rights_attested boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_ext text;
  v_path text;
  v_used bigint;
  v_created timestamptz;
begin
  perform 1 from studio.projects
  where id = p_project and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_asset is null then
    raise exception 'An asset id is required.' using errcode = '22023';
  end if;
  if p_kind is null or p_kind not in ('upload', 'reference', 'generated', 'mask', 'export') then
    raise exception 'Asset kind is not valid.' using errcode = '22023';
  end if;
  v_ext := case p_mime
    when 'image/png' then 'png'
    when 'image/jpeg' then 'jpg'
    when 'image/webp' then 'webp'
    else null end;
  if v_ext is null then
    raise exception 'upload_type_not_allowed' using errcode = 'P0001';
  end if;
  if p_bytes is null or p_bytes <= 0 then
    raise exception 'Asset size is not valid.' using errcode = '22023';
  end if;
  if p_bytes > 20971520 then
    raise exception 'upload_too_large' using errcode = 'P0001';
  end if;
  if (p_width is not null and (p_width <= 0 or p_width > 6000))
     or (p_height is not null and (p_height <= 0 or p_height > 6000)) then
    raise exception 'image_too_large' using errcode = 'P0001';
  end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Asset hash is not valid.' using errcode = '22023';
  end if;
  if coalesce(p_source, 'user') not in ('user', 'ai', 'worker') then
    raise exception 'Asset source is not valid.' using errcode = '22023';
  end if;
  if p_kind in ('upload', 'reference') and coalesce(p_rights_attested, false) is not true then
    raise exception 'rights_required' using errcode = 'P0001';
  end if;
  v_path := v_uid::text || '/' || p_project::text || '/' || p_asset::text || '/' || p_sha256 || '.' || v_ext;

  select coalesce(sum(bytes), 0) into v_used
  from studio.assets where account_id = v_uid and deleted_at is null;
  if v_used + p_bytes > 209715200 then
    raise exception 'quota_exceeded' using errcode = 'P0001';
  end if;

  insert into studio.assets (
    id, project_id, account_id, kind, storage_path, sha256, mime, width, height, bytes, source,
    rights_attested_at
  )
  values (
    p_asset, p_project, v_uid, p_kind, v_path, p_sha256, p_mime, p_width, p_height, p_bytes,
    coalesce(p_source, 'user'),
    case when p_rights_attested is true then now() else null end
  )
  returning created_at into v_created;

  return jsonb_build_object(
    'id', p_asset, 'projectId', p_project, 'kind', p_kind, 'storagePath', v_path,
    'sha256', p_sha256, 'mime', p_mime, 'width', p_width, 'height', p_height,
    'bytes', p_bytes, 'source', coalesce(p_source, 'user'),
    'rightsAttestedAt', case when p_rights_attested is true then v_created else null end,
    'createdAt', v_created
  );
end;
$$;

create or replace function studio.list_assets(p_project uuid)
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
  perform 1 from studio.projects where id = p_project and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select jsonb_agg(jsonb_build_object(
    'id', a.id, 'projectId', a.project_id, 'kind', a.kind, 'storagePath', a.storage_path,
    'sha256', a.sha256, 'mime', a.mime, 'width', a.width, 'height', a.height,
    'bytes', a.bytes, 'source', a.source, 'rightsAttestedAt', a.rights_attested_at,
    'createdAt', a.created_at
  ) order by a.created_at desc) into v_out
  from studio.assets a where a.project_id = p_project and a.deleted_at is null;
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

create or replace function studio.delete_asset(p_asset uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
begin
  perform 1 from studio.assets
  where id = p_asset and account_id = v_uid and deleted_at is null
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update studio.assets set deleted_at = now() where id = p_asset;
end;
$$;

-- ---------------------------------------------------------------- jobs and credit metering
create or replace function studio.create_job(
  p_project uuid,
  p_kind text,
  p_idempotency_key text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_job studio.jobs%rowtype;
  v_hour int;
  v_day int;
begin
  perform 1 from studio.projects
  where id = p_project and account_id = v_uid and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_kind is null or p_kind not in ('generate', 'analyze', 'edit', 'export') then
    raise exception 'Job kind is not valid.' using errcode = '22023';
  end if;
  if char_length(v_key) < 3 or char_length(v_key) > 120 then
    raise exception 'Idempotency key must be 3 to 120 characters.' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 65536 then
    raise exception 'Job payload must be a JSON object of at most 64 KB.' using errcode = '22023';
  end if;

  select * into v_job from studio.jobs where account_id = v_uid and idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'id', v_job.id, 'projectId', v_job.project_id, 'kind', v_job.kind,
      'status', v_job.status, 'idempotencyKey', v_job.idempotency_key,
      'creditHoldId', v_job.credit_hold_id, 'createdAt', v_job.created_at
    );
  end if;

  select count(*) into v_hour from studio.jobs
  where account_id = v_uid and created_at > now() - interval '1 hour';
  if v_hour >= 30 then
    raise exception 'job_rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_day from studio.jobs
  where account_id = v_uid and created_at > now() - interval '24 hours';
  if v_day >= 200 then
    raise exception 'job_rate_limited' using errcode = 'P0001';
  end if;
  if p_kind in ('generate', 'edit') then
    perform 1 from studio.jobs
    where account_id = v_uid and kind in ('generate', 'edit')
      and status in ('queued', 'dispatched', 'running');
    if found then
      raise exception 'concurrency_limit' using errcode = 'P0001';
    end if;
  end if;

  insert into studio.jobs (project_id, account_id, kind, idempotency_key, payload)
  values (p_project, v_uid, p_kind, v_key, p_payload)
  returning * into v_job;

  return jsonb_build_object(
    'id', v_job.id, 'projectId', v_job.project_id, 'kind', v_job.kind,
    'status', v_job.status, 'idempotencyKey', v_job.idempotency_key,
    'creditHoldId', v_job.credit_hold_id, 'createdAt', v_job.created_at
  );
end;
$$;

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

create or replace function studio.capture_job_hold(p_job uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_hold ai.credit_holds%rowtype;
  v_total int;
  v_other int;
  v_available int;
  v_charge int;
  v_remaining int;
  v_take int;
  v_lot record;
begin
  perform 1 from studio.jobs where id = p_job and account_id = v_uid for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_hold from ai.credit_holds where studio_job_id = p_job for update;
  if not found then
    raise exception 'hold_not_found' using errcode = 'P0001';
  end if;
  if v_hold.state = 'captured' then
    return v_hold.amount_credits;
  end if;
  if v_hold.state <> 'held' then
    raise exception 'hold_released' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('ai_credit:' || v_uid::text));
  select coalesce(sum(remaining_credits), 0)::int into v_total
  from ai.credit_lots
  where account_id = v_uid and status = 'active' and expires_at > now();
  select coalesce(sum(amount_credits), 0)::int into v_other
  from ai.credit_holds
  where account_id = v_uid and state = 'held' and studio_job_id is distinct from p_job;
  v_available := greatest(0, v_total - v_other);
  v_charge := least(v_hold.amount_credits, v_available);
  v_remaining := v_charge;

  for v_lot in
    select id, remaining_credits from ai.credit_lots
    where account_id = v_uid and status = 'active' and expires_at > now() and remaining_credits > 0
    order by expires_at asc, granted_at asc, id asc
    for update
  loop
    exit when v_remaining <= 0;
    v_take := least(v_lot.remaining_credits, v_remaining);
    update ai.credit_lots set remaining_credits = remaining_credits - v_take where id = v_lot.id;
    insert into ai.credit_entries (account_id, lot_id, kind, amount_credits, idempotency_key)
    values (v_uid, v_lot.id, 'capture', v_take, 'studio:' || p_job::text || ':lot:' || v_lot.id::text);
    v_remaining := v_remaining - v_take;
  end loop;

  if v_hold.amount_credits > v_charge then
    insert into ai.credit_entries (account_id, kind, amount_credits, idempotency_key, reason)
    values (v_uid, 'release', v_hold.amount_credits - v_charge, 'studio:' || p_job::text, 'unused_hold')
    on conflict (idempotency_key, kind) do nothing;
  end if;
  update ai.credit_holds set state = 'captured', settled_at = now() where id = v_hold.id;
  return v_charge;
end;
$$;

create or replace function studio.release_job_hold(
  p_job uuid,
  p_status text default 'cancelled',
  p_error_code text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_hold ai.credit_holds%rowtype;
  v_job_status text;
begin
  if p_status not in ('failed', 'refused', 'cancelled') then
    raise exception 'Release status must be failed, refused or cancelled.' using errcode = '22023';
  end if;
  perform 1 from studio.jobs where id = p_job and account_id = v_uid for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_hold from ai.credit_holds where studio_job_id = p_job for update;
  if not found or v_hold.state <> 'held' then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || v_uid::text));
  insert into ai.credit_entries (account_id, kind, amount_credits, idempotency_key, reason)
  values (v_uid, 'release', v_hold.amount_credits, 'studio:' || p_job::text,
          coalesce(p_error_code, p_status))
  on conflict (idempotency_key, kind) do nothing;
  update ai.credit_holds set state = 'released', settled_at = now() where id = v_hold.id;
  v_job_status := case p_status when 'refused' then 'failed' else p_status end;
  update studio.jobs
  set status = v_job_status, error_code = coalesce(p_error_code, p_status)
  where id = p_job and status in ('queued', 'dispatched', 'running');
end;
$$;

create or replace function studio.save_pricing(
  p_operation text,
  p_credit_cost int,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := studio.require_admin();
  v_before studio.pricing%rowtype;
begin
  if p_operation is null or p_operation not in ('create', 'analyse', 'edit', 'reference', 'consult', 'export') then
    raise exception 'Studio operation is not valid.' using errcode = '22023';
  end if;
  if p_credit_cost is null or p_credit_cost < 0 or p_credit_cost > 100000 then
    raise exception 'Credit cost must be 0 to 100000.' using errcode = '22023';
  end if;
  select * into v_before from studio.pricing where operation = p_operation;
  insert into studio.pricing (operation, credit_cost, is_active, updated_by, updated_at)
  values (p_operation, p_credit_cost, coalesce(p_is_active, true), v_actor, now())
  on conflict (operation) do update
    set credit_cost = excluded.credit_cost,
        is_active = excluded.is_active,
        updated_by = excluded.updated_by,
        updated_at = now();
  perform admin.record_audit(
    'studio.pricing_updated', 'studio_pricing', p_operation,
    case when v_before.operation is null then null
         else jsonb_build_object('creditCost', v_before.credit_cost, 'isActive', v_before.is_active) end,
    jsonb_build_object('creditCost', p_credit_cost, 'isActive', coalesce(p_is_active, true))
  );
end;
$$;

create or replace function studio.list_pricing()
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
  select jsonb_agg(jsonb_build_object(
    'operation', p.operation, 'creditCost', p.credit_cost, 'isActive', p.is_active
  ) order by p.operation) into v_out
  from studio.pricing p where p.is_active;
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------- public templates (read-only)
create or replace function studio.list_published_templates()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_out jsonb;
begin
  select jsonb_agg(jsonb_build_object(
    'id', t.id, 'title', t.title, 'slug', t.slug, 'category', t.category,
    'previewAssetId', t.preview_asset_id, 'position', t.position
  ) order by t.position, t.title) into v_out
  from studio.templates t where t.status = 'published';
  return coalesce(v_out, '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------- execute grants
revoke all on function studio.reject_mutation() from public;
revoke all on function studio.require_user() from public;
revoke all on function studio.require_admin() from public;
revoke all on function studio.validate_document(jsonb) from public;

do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'studio.create_project(text, text, text, uuid)',
    'studio.list_my_projects(int, timestamptz, uuid)',
    'studio.get_project(uuid)',
    'studio.rename_project(uuid, text)',
    'studio.delete_project(uuid)',
    'studio.save_version(uuid, jsonb, text)',
    'studio.restore_version(uuid, uuid, text)',
    'studio.list_versions(uuid)',
    'studio.get_version(uuid, uuid)',
    'studio.create_asset(uuid, uuid, text, text, text, int, int, bigint, text, boolean)',
    'studio.list_assets(uuid)',
    'studio.delete_asset(uuid)',
    'studio.create_job(uuid, text, text, jsonb)',
    'studio.place_job_hold(uuid, text)',
    'studio.capture_job_hold(uuid)',
    'studio.release_job_hold(uuid, text, text)',
    'studio.save_pricing(text, int, boolean)',
    'studio.list_pricing()'
  ] loop
    execute format('revoke all on function %s from public', v_fn);
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('grant execute on function %s to authenticated', v_fn);
    end if;
  end loop;
end $$;

revoke all on function studio.list_published_templates() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function studio.list_published_templates() to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function studio.list_published_templates() to anon';
  end if;
end $$;
