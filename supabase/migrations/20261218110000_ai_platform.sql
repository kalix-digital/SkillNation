-- P15-2 (SN-FS-AI-001, SN-FS-AIC-001, SN-ADR-027…029, SN-DBD-001 §13, SN-API-001 §3.11).
--
-- SkillNation AI platform: configuration (models, presets, append-only prompt versions), conversations,
-- runs and usage metering, safety/report tables, and the separate prepaid AI credit ledger.
--
-- All tables live in schema `ai`, enable and force RLS, and close direct writes. Guards and credit
-- changes run through security-definer functions that take the actor from auth.uid(), check the role
-- in the database and write an audit row in the same transaction. `ai.credit_entries` and
-- `ai.prompt_versions` are append-only at the database level.
--
-- Credits are non-cash usage units: 1 credit = ₦1.00 of prepaid AI usage value. No transfer,
-- withdrawal or cash-out function exists. Every credit lot expires 12 months after grant.
--
-- `feature_ai` is seeded false and stays false until the SN-QG-001 §5.5 gate is met.

-- ---------------------------------------------------------------- settings and flag
insert into admin.settings (key, value)
values
  ('feature_ai', 'false'::jsonb),
  ('ai.daily_spend_cap_usd', '50'::jsonb),
  ('ai.under18_daily_credits', '50'::jsonb),
  ('ai.margin_pct', '50'::jsonb),
  ('ai.fx_ngn_per_usd', '1600'::jsonb),
  ('ai.rate_per_minute', '10'::jsonb),
  ('ai.rate_per_hour', '60'::jsonb),
  ('ai.rate_per_day', '200'::jsonb),
  ('ai.max_active_runs', '1'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- schema and grants
create schema if not exists ai;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema ai to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema ai to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema ai to service_role';
  end if;
end $$;

-- ---------------------------------------------------------------- settings helpers
create or replace function ai.setting_bool(p_key text, p_default boolean)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::boolean from admin.settings where key = p_key),
    p_default
  );
$$;

create or replace function ai.setting_numeric(p_key text, p_default numeric)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::numeric from admin.settings where key = p_key),
    p_default
  );
$$;

revoke all on function ai.setting_bool(text, boolean) from public;
revoke all on function ai.setting_numeric(text, numeric) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.setting_bool(text, boolean) to authenticated';
    execute 'grant execute on function ai.setting_numeric(text, numeric) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function ai.setting_bool(text, boolean) to anon';
  end if;
end $$;

-- ---------------------------------------------------------------- role guards
create or replace function ai.require_admin()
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
  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;

create or replace function ai.require_reader()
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
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;

create or replace function ai.require_reviewer()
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
  if not identity.is_staff(array['moderator', 'admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;

revoke all on function ai.require_admin() from public;
revoke all on function ai.require_reader() from public;
revoke all on function ai.require_reviewer() from public;

-- ---------------------------------------------------------------- configuration tables
create table ai.models (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  provider text not null,
  model_id text not null,
  display_name text not null,
  context_window int not null,
  max_output_tokens int not null,
  input_usd_per_million numeric(12,4) not null,
  output_usd_per_million numeric(12,4) not null,
  image_usd_per_unit numeric(12,4),
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_models_role_check check (role in ('fast_text', 'reasoning_text', 'vision', 'image')),
  constraint ai_models_provider_check check (provider in ('openai', 'gemini')),
  constraint ai_models_model_id_check check (char_length(btrim(model_id)) between 2 and 120),
  constraint ai_models_display_name_check check (char_length(btrim(display_name)) between 2 and 120),
  constraint ai_models_context_check check (context_window between 1000 and 10000000),
  constraint ai_models_output_check check (max_output_tokens between 1 and context_window),
  constraint ai_models_prices_check check (
    input_usd_per_million >= 0 and output_usd_per_million >= 0
    and (image_usd_per_unit is null or image_usd_per_unit >= 0)
  ),
  constraint ai_models_unique unique (role, provider, model_id)
);

create trigger trg_ai_models_updated
  before update on ai.models
  for each row execute function identity.touch_updated_at();

create table ai.presets (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text not null,
  icon_key text,
  default_model_role text not null,
  active_prompt_id uuid,
  max_input_tokens int not null,
  max_output_tokens int not null,
  allowed_attachment_types text[] not null default '{}',
  min_age int not null default 13,
  is_enabled boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_presets_key_check check (key in (
    'general', 'writing', 'study', 'mathematics', 'business', 'cv', 'presentation',
    'document', 'coding', 'research', 'translation', 'image', 'design'
  )),
  constraint ai_presets_name_check check (char_length(btrim(name)) between 2 and 80),
  constraint ai_presets_description_check check (char_length(btrim(description)) between 10 and 320),
  constraint ai_presets_role_check check (default_model_role in ('fast_text', 'reasoning_text', 'vision', 'image')),
  constraint ai_presets_tokens_check check (
    max_input_tokens between 100 and 2000000 and max_output_tokens between 1 and 100000
  ),
  constraint ai_presets_min_age_check check (min_age between 13 and 18),
  constraint ai_presets_position_check check (position >= 0),
  constraint ai_presets_attachments_check check (array_length(allowed_attachment_types, 1) is null
    or allowed_attachment_types <@ array['pdf', 'docx', 'pptx', 'xlsx', 'txt', 'image']::text[])
);

create trigger trg_ai_presets_updated
  before update on ai.presets
  for each row execute function identity.touch_updated_at();

create table ai.prompts (
  id uuid primary key default gen_random_uuid(),
  preset_id uuid not null references ai.presets (id) on delete cascade,
  name text not null,
  created_by uuid references identity.accounts (id),
  created_at timestamptz not null default now(),
  constraint ai_prompts_name_check check (char_length(btrim(name)) between 2 and 120)
);

alter table ai.presets
  add constraint ai_presets_active_prompt_fk
  foreign key (active_prompt_id) references ai.prompts (id);

create table ai.prompt_versions (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references ai.prompts (id) on delete cascade,
  version int not null check (version >= 1),
  content text not null,
  change_note text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  test_record jsonb,
  saved_by uuid references identity.accounts (id),
  saved_at timestamptz not null default now(),
  published_at timestamptz,
  constraint ai_prompt_versions_content_check check (char_length(btrim(content)) >= 10),
  constraint ai_prompt_versions_note_check check (char_length(btrim(change_note)) between 3 and 500),
  constraint ai_prompt_versions_unique unique (prompt_id, version),
  constraint ai_prompt_versions_published_check check (status <> 'published' or published_at is not null)
);

create index idx_ai_prompt_versions_prompt on ai.prompt_versions (prompt_id, version desc);

create or replace function ai.reject_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'ai.% is append-only: % is not permitted', tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;

create trigger trg_ai_prompt_versions_no_update
  before update on ai.prompt_versions
  for each row execute function ai.reject_mutation();

create trigger trg_ai_prompt_versions_no_delete
  before delete on ai.prompt_versions
  for each row execute function ai.reject_mutation();

-- Age gate data (SN-FS-AI-001 §7.4, SN-BR-431). Recorded by an Administrator or support.
create table ai.account_age (
  account_id uuid primary key references identity.accounts (id) on delete cascade,
  date_of_birth date,
  guardian_consent_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint ai_account_age_dob_check check (date_of_birth is null or date_of_birth <= current_date)
);

create trigger trg_ai_account_age_updated
  before update on ai.account_age
  for each row execute function identity.touch_updated_at();

-- ---------------------------------------------------------------- conversations and runs
create table ai.conversations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  preset_id uuid not null references ai.presets (id),
  title text not null,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint ai_conversations_title_check check (char_length(btrim(title)) between 2 and 120)
);

create index idx_ai_conversations_owner on ai.conversations (account_id, last_message_at desc);
create index idx_ai_conversations_created on ai.conversations (account_id, created_at desc);

create trigger trg_ai_conversations_updated
  before update on ai.conversations
  for each row execute function identity.touch_updated_at();

create table ai.runs (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id),
  conversation_id uuid references ai.conversations (id) on delete set null,
  preset_id uuid not null references ai.presets (id),
  prompt_version_id uuid references ai.prompt_versions (id),
  model_id uuid not null references ai.models (id),
  status text not null check (status in ('reserved', 'running', 'completed', 'refused', 'failed', 'cancelled')),
  input_tokens int,
  output_tokens int,
  image_units int,
  latency_ms int,
  provider_cost_usd_micros bigint,
  credit_hold int,
  credit_charged int,
  fx_ngn_per_usd numeric(12,4),
  margin_pct numeric(5,2),
  provider_request_id text,
  error_code text,
  correlation_id uuid not null default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint ai_runs_tokens_check check (
    (input_tokens is null or input_tokens >= 0)
    and (output_tokens is null or output_tokens >= 0)
    and (image_units is null or image_units >= 0)
    and (latency_ms is null or latency_ms >= 0)
    and (provider_cost_usd_micros is null or provider_cost_usd_micros >= 0)
    and (credit_hold is null or credit_hold > 0)
    and (credit_charged is null or credit_charged >= 0)
  )
);

create index idx_ai_runs_account on ai.runs (account_id, started_at desc);
create index idx_ai_runs_day on ai.runs (started_at);
create index idx_ai_runs_preset on ai.runs (preset_id, started_at desc);

create table ai.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  run_id uuid references ai.runs (id) on delete set null,
  token_count int,
  is_flagged boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_ai_messages_conversation on ai.messages (conversation_id, created_at);

create table ai.usage_daily (
  day date not null,
  model_id uuid not null references ai.models (id),
  preset_id uuid not null references ai.presets (id),
  runs int not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  image_units bigint not null default 0,
  provider_cost_usd_micros bigint not null default 0,
  credits_charged bigint not null default 0,
  primary key (day, model_id, preset_id)
);

create table ai.feedback (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references ai.runs (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  rating text not null check (rating in ('up', 'down')),
  comment text,
  created_at timestamptz not null default now(),
  constraint ai_feedback_comment_check check (comment is null or char_length(comment) <= 1000),
  constraint ai_feedback_unique unique (run_id, account_id)
);

create table ai.reports (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references ai.runs (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  category text not null,
  note text,
  status text not null default 'open' check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  reviewed_by uuid references identity.accounts (id),
  reviewed_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_reports_category_check check (char_length(btrim(category)) between 2 and 60),
  constraint ai_reports_note_check check (note is null or char_length(note) <= 2000)
);

create trigger trg_ai_reports_updated
  before update on ai.reports
  for each row execute function identity.touch_updated_at();

create table ai.safety_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references ai.runs (id) on delete set null,
  account_id uuid references identity.accounts (id) on delete set null,
  stage text not null check (stage in ('input', 'output')),
  category text not null,
  action text not null check (action in ('blocked', 'limited', 'flagged')),
  created_at timestamptz not null default now()
);

create index idx_ai_safety_events_created on ai.safety_events (created_at desc);

create table ai.provider_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references ai.runs (id) on delete set null,
  provider text not null,
  event_type text not null,
  request_id text,
  payload_summary jsonb,
  created_at timestamptz not null default now()
);

create index idx_ai_provider_events_run on ai.provider_events (run_id);

-- ---------------------------------------------------------------- credit ledger
create table ai.credit_accounts (
  account_id uuid primary key references identity.accounts (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table ai.credit_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  credits int not null check (credits > 0),
  price_minor bigint not null check (price_minor > 0),
  currency char(3) not null default 'NGN' check (currency = 'NGN'),
  is_active boolean not null default false,
  position int not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_credit_packages_name_check check (char_length(btrim(name)) between 2 and 80)
);

create trigger trg_ai_credit_packages_updated
  before update on ai.credit_packages
  for each row execute function identity.touch_updated_at();

-- Default packages from SN-FS-AIC-001 §4, seeded inactive until P15-5 sells them.
insert into ai.credit_packages (id, name, credits, price_minor, currency, is_active, position)
values
  ('00000000-0000-4000-8000-000000000001', 'Starter', 1000, 100000, 'NGN', false, 1),
  ('00000000-0000-4000-8000-000000000002', 'Standard', 5000, 500000, 'NGN', false, 2),
  ('00000000-0000-4000-8000-000000000003', 'Pro', 10000, 1000000, 'NGN', false, 3)
on conflict (id) do nothing;

create table ai.fx_rates (
  id uuid primary key default gen_random_uuid(),
  ngn_per_usd numeric(12,4) not null check (ngn_per_usd > 0),
  effective_from timestamptz not null,
  set_by uuid references identity.accounts (id),
  created_at timestamptz not null default now(),
  unique (effective_from)
);

create table ai.credit_rate_card (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references ai.models (id),
  effective_from timestamptz not null,
  input_credits_per_1k numeric(12,4) not null check (input_credits_per_1k >= 0),
  output_credits_per_1k numeric(12,4) not null check (output_credits_per_1k >= 0),
  image_credits_per_unit numeric(12,4) check (image_credits_per_unit is null or image_credits_per_unit >= 0),
  margin_pct numeric(5,2) not null check (margin_pct >= 0 and margin_pct <= 500),
  fx_ngn_per_usd numeric(12,4) not null check (fx_ngn_per_usd > 0),
  set_by uuid references identity.accounts (id),
  created_at timestamptz not null default now(),
  unique (model_id, effective_from)
);

create table ai.credit_lots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references ai.credit_accounts (account_id),
  source text not null check (source in ('purchase', 'promotional', 'adjustment')),
  source_reference text,
  granted_at timestamptz not null default now(),
  expires_at timestamptz not null,
  granted_credits int not null check (granted_credits > 0),
  remaining_credits int not null check (remaining_credits >= 0 and remaining_credits <= granted_credits),
  status text not null default 'active' check (status in ('active', 'expired', 'reversed')),
  created_at timestamptz not null default now(),
  constraint ai_credit_lots_expiry_check check (expires_at = granted_at + interval '12 months')
);

create index idx_ai_credit_lots_spend on ai.credit_lots (account_id, status, expires_at);

create table ai.credit_entries (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references ai.credit_accounts (account_id),
  lot_id uuid references ai.credit_lots (id),
  kind text not null check (kind in (
    'purchase', 'promotional', 'adjustment_credit', 'hold', 'capture', 'release', 'expiry', 'refund_reversal'
  )),
  amount_credits int not null check (amount_credits > 0),
  idempotency_key text not null,
  run_id uuid references ai.runs (id),
  order_id uuid references orders.orders (id),
  actor_id uuid references identity.accounts (id),
  reason text,
  created_at timestamptz not null default now(),
  constraint ai_credit_entries_idem unique (idempotency_key, kind)
);

create index idx_ai_credit_entries_account on ai.credit_entries (account_id, created_at desc);
create index idx_ai_credit_entries_run on ai.credit_entries (run_id);

create trigger trg_ai_credit_entries_no_update
  before update on ai.credit_entries
  for each row execute function ai.reject_mutation();

create trigger trg_ai_credit_entries_no_delete
  before delete on ai.credit_entries
  for each row execute function ai.reject_mutation();

create table ai.credit_holds (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references ai.credit_accounts (account_id),
  run_id uuid not null unique references ai.runs (id) on delete cascade,
  amount_credits int not null check (amount_credits > 0),
  state text not null default 'held' check (state in ('held', 'captured', 'released')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create index idx_ai_credit_holds_active on ai.credit_holds (account_id, state);

-- ---------------------------------------------------------------- RLS
alter table ai.models enable row level security;
alter table ai.models force row level security;
alter table ai.presets enable row level security;
alter table ai.presets force row level security;
alter table ai.prompts enable row level security;
alter table ai.prompts force row level security;
alter table ai.prompt_versions enable row level security;
alter table ai.prompt_versions force row level security;
alter table ai.account_age enable row level security;
alter table ai.account_age force row level security;
alter table ai.conversations enable row level security;
alter table ai.conversations force row level security;
alter table ai.runs enable row level security;
alter table ai.runs force row level security;
alter table ai.messages enable row level security;
alter table ai.messages force row level security;
alter table ai.usage_daily enable row level security;
alter table ai.usage_daily force row level security;
alter table ai.feedback enable row level security;
alter table ai.feedback force row level security;
alter table ai.reports enable row level security;
alter table ai.reports force row level security;
alter table ai.safety_events enable row level security;
alter table ai.safety_events force row level security;
alter table ai.provider_events enable row level security;
alter table ai.provider_events force row level security;
alter table ai.credit_accounts enable row level security;
alter table ai.credit_accounts force row level security;
alter table ai.credit_packages enable row level security;
alter table ai.credit_packages force row level security;
alter table ai.fx_rates enable row level security;
alter table ai.fx_rates force row level security;
alter table ai.credit_rate_card enable row level security;
alter table ai.credit_rate_card force row level security;
alter table ai.credit_lots enable row level security;
alter table ai.credit_lots force row level security;
alter table ai.credit_entries enable row level security;
alter table ai.credit_entries force row level security;
alter table ai.credit_holds enable row level security;
alter table ai.credit_holds force row level security;

revoke all on ai.models, ai.presets, ai.prompts, ai.prompt_versions, ai.account_age,
  ai.conversations, ai.runs, ai.messages, ai.usage_daily, ai.feedback, ai.reports,
  ai.safety_events, ai.provider_events, ai.credit_accounts, ai.credit_packages,
  ai.fx_rates, ai.credit_rate_card, ai.credit_lots, ai.credit_entries, ai.credit_holds
  from public, anon, authenticated;

-- Configuration reads
grant select on ai.models to authenticated;
grant select on ai.presets to anon, authenticated;
grant select on ai.prompts, ai.prompt_versions to authenticated;
grant select on ai.fx_rates, ai.credit_rate_card, ai.usage_daily to authenticated;
grant select on ai.safety_events, ai.provider_events to authenticated;
grant select on ai.credit_packages to anon, authenticated;

-- Owner reads and own-row conversation/feedback/report writes
grant select, insert, update, delete on ai.conversations to authenticated;
grant select, insert, update, delete on ai.messages to authenticated;
grant select on ai.runs to authenticated;
grant select, insert on ai.feedback to authenticated;
grant select, insert on ai.reports to authenticated;
grant select on ai.account_age to authenticated;
grant select on ai.credit_accounts, ai.credit_lots, ai.credit_entries, ai.credit_holds to authenticated;

-- Policies: configuration (staff-only reads, no direct writes)
create policy ai_models_admin_read on ai.models
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));
create policy ai_presets_public_read on ai.presets
  for select to anon, authenticated using (is_enabled);
create policy ai_presets_admin_read on ai.presets
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));
create policy ai_prompts_admin_read on ai.prompts
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));
create policy ai_prompt_versions_admin_read on ai.prompt_versions
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));
create policy ai_fx_rates_staff_read on ai.fx_rates
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));
create policy ai_rate_card_staff_read on ai.credit_rate_card
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));
create policy ai_usage_daily_staff_read on ai.usage_daily
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));
create policy ai_safety_events_staff_read on ai.safety_events
  for select using (identity.is_staff(array['moderator', 'admin']::identity.staff_role[]));
create policy ai_provider_events_admin_read on ai.provider_events
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));

create policy ai_credit_packages_public_read on ai.credit_packages
  for select to anon, authenticated using (is_active);
create policy ai_credit_packages_staff_read on ai.credit_packages
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

-- Policies: conversations and messages (owner only)
create policy ai_conversations_owner_all on ai.conversations
  for all to authenticated
  using (account_id = auth.uid())
  with check (account_id = auth.uid());

create policy ai_messages_owner_all on ai.messages
  for all to authenticated
  using (exists (
    select 1 from ai.conversations c
    where c.id = conversation_id and c.account_id = auth.uid() and c.deleted_at is null
  ))
  with check (exists (
    select 1 from ai.conversations c
    where c.id = conversation_id and c.account_id = auth.uid() and c.deleted_at is null
  ));

-- Policies: runs, feedback, reports
create policy ai_runs_owner_read on ai.runs
  for select to authenticated using (account_id = auth.uid());
create policy ai_runs_staff_read on ai.runs
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

create policy ai_feedback_owner_read on ai.feedback
  for select to authenticated using (account_id = auth.uid());
create policy ai_feedback_owner_insert on ai.feedback
  for insert to authenticated with check (
    account_id = auth.uid()
    and exists (select 1 from ai.runs r where r.id = run_id and r.account_id = auth.uid())
  );

create policy ai_reports_owner_read on ai.reports
  for select to authenticated using (account_id = auth.uid());
create policy ai_reports_owner_insert on ai.reports
  for insert to authenticated with check (
    account_id = auth.uid()
    and exists (select 1 from ai.runs r where r.id = run_id and r.account_id = auth.uid())
  );
create policy ai_reports_reviewer_read on ai.reports
  for select using (identity.is_staff(array['moderator', 'admin']::identity.staff_role[]));

-- Policies: age data and credit ledger (owner reads own; staff read all)
create policy ai_account_age_owner_read on ai.account_age
  for select to authenticated using (account_id = auth.uid());
create policy ai_account_age_admin_read on ai.account_age
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));

create policy ai_credit_accounts_owner_read on ai.credit_accounts
  for select to authenticated using (account_id = auth.uid());
create policy ai_credit_accounts_staff_read on ai.credit_accounts
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

create policy ai_credit_lots_owner_read on ai.credit_lots
  for select to authenticated using (account_id = auth.uid());
create policy ai_credit_lots_staff_read on ai.credit_lots
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

create policy ai_credit_entries_owner_read on ai.credit_entries
  for select to authenticated using (account_id = auth.uid());
create policy ai_credit_entries_staff_read on ai.credit_entries
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

create policy ai_credit_holds_owner_read on ai.credit_holds
  for select to authenticated using (account_id = auth.uid());
create policy ai_credit_holds_staff_read on ai.credit_holds
  for select using (identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]));

-- ---------------------------------------------------------------- admin configuration functions
create or replace function ai.save_model(
  p_role text,
  p_provider text,
  p_model_id text,
  p_display_name text,
  p_context_window int,
  p_max_output_tokens int,
  p_input_usd_per_million numeric,
  p_output_usd_per_million numeric,
  p_image_usd_per_unit numeric,
  p_is_enabled boolean
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_id uuid;
  v_before ai.models%rowtype;
begin
  if p_role is null or p_role not in ('fast_text', 'reasoning_text', 'vision', 'image') then
    raise exception 'Model role is not valid.' using errcode = '22023';
  end if;
  if p_provider is null or p_provider not in ('openai', 'gemini') then
    raise exception 'Provider must be openai or gemini.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_model_id, ''))) not between 2 and 120 then
    raise exception 'Model id is required.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 2 and 120 then
    raise exception 'Display name is required.' using errcode = '22023';
  end if;
  if p_is_enabled is null then
    raise exception 'Enabled state is required.' using errcode = '22023';
  end if;

  select * into v_before from ai.models
  where role = p_role and provider = p_provider and model_id = btrim(p_model_id);

  insert into ai.models (
    role, provider, model_id, display_name, context_window, max_output_tokens,
    input_usd_per_million, output_usd_per_million, image_usd_per_unit, is_enabled
  )
  values (
    p_role, p_provider, btrim(p_model_id), btrim(p_display_name), p_context_window, p_max_output_tokens,
    p_input_usd_per_million, p_output_usd_per_million, p_image_usd_per_unit, p_is_enabled
  )
  on conflict (role, provider, model_id) do update
    set display_name = excluded.display_name,
        context_window = excluded.context_window,
        max_output_tokens = excluded.max_output_tokens,
        input_usd_per_million = excluded.input_usd_per_million,
        output_usd_per_million = excluded.output_usd_per_million,
        image_usd_per_unit = excluded.image_usd_per_unit,
        is_enabled = excluded.is_enabled
  returning id into v_id;

  perform admin.record_audit(
    'ai.model_saved', 'ai_model', v_id::text,
    case when v_before.id is null then null else to_jsonb(v_before) end,
    jsonb_build_object(
      'role', p_role, 'provider', p_provider, 'model_id', btrim(p_model_id),
      'is_enabled', p_is_enabled, 'input_usd_per_million', p_input_usd_per_million,
      'output_usd_per_million', p_output_usd_per_million
    )
  );
  return v_id;
end;
$$;

create or replace function ai.set_model_enabled(p_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_before ai.models%rowtype;
begin
  if p_enabled is null then
    raise exception 'Enabled state is required.' using errcode = '22023';
  end if;
  select * into v_before from ai.models where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update ai.models set is_enabled = p_enabled where id = p_id;
  perform admin.record_audit(
    'ai.model_updated', 'ai_model', p_id::text,
    jsonb_build_object('is_enabled', v_before.is_enabled),
    jsonb_build_object('is_enabled', p_enabled)
  );
end;
$$;

create or replace function ai.save_preset(
  p_key text,
  p_name text,
  p_description text,
  p_icon_key text,
  p_default_model_role text,
  p_max_input_tokens int,
  p_max_output_tokens int,
  p_allowed_attachment_types text[],
  p_min_age int,
  p_is_enabled boolean,
  p_position int
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_id uuid;
  v_before ai.presets%rowtype;
begin
  if p_key is null or not (p_key = any (array[
    'general', 'writing', 'study', 'mathematics', 'business', 'cv', 'presentation',
    'document', 'coding', 'research', 'translation', 'image', 'design'
  ])) then
    raise exception 'Preset key is not one of the thirteen approved presets.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 80 then
    raise exception 'Preset name is required.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_description, ''))) not between 10 and 320 then
    raise exception 'Preset description must be 10–320 characters.' using errcode = '22023';
  end if;
  if p_default_model_role is null
     or p_default_model_role not in ('fast_text', 'reasoning_text', 'vision', 'image') then
    raise exception 'Model role is not valid.' using errcode = '22023';
  end if;
  if p_is_enabled is null then
    raise exception 'Enabled state is required.' using errcode = '22023';
  end if;

  select * into v_before from ai.presets where key = p_key;

  insert into ai.presets (
    key, name, description, icon_key, default_model_role, max_input_tokens, max_output_tokens,
    allowed_attachment_types, min_age, is_enabled, position
  )
  values (
    p_key, btrim(p_name), btrim(p_description), nullif(btrim(coalesce(p_icon_key, '')), ''),
    p_default_model_role, p_max_input_tokens, p_max_output_tokens,
    coalesce(p_allowed_attachment_types, '{}'), coalesce(p_min_age, 13), p_is_enabled, coalesce(p_position, 0)
  )
  on conflict (key) do update
    set name = excluded.name,
        description = excluded.description,
        icon_key = excluded.icon_key,
        default_model_role = excluded.default_model_role,
        max_input_tokens = excluded.max_input_tokens,
        max_output_tokens = excluded.max_output_tokens,
        allowed_attachment_types = excluded.allowed_attachment_types,
        min_age = excluded.min_age,
        is_enabled = excluded.is_enabled,
        position = excluded.position
  returning id into v_id;

  perform admin.record_audit(
    'ai.preset_saved', 'ai_preset', v_id::text,
    case when v_before.id is null then null else to_jsonb(v_before) end,
    jsonb_build_object('key', p_key, 'is_enabled', p_is_enabled, 'default_model_role', p_default_model_role)
  );
  return v_id;
end;
$$;

create or replace function ai.create_prompt(p_preset_key text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_preset uuid;
  v_id uuid;
begin
  select id into v_preset from ai.presets where key = p_preset_key;
  if v_preset is null then
    raise exception 'Preset not found.' using errcode = 'P0002';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 120 then
    raise exception 'Prompt name is required.' using errcode = '22023';
  end if;
  insert into ai.prompts (preset_id, name, created_by)
  values (v_preset, btrim(p_name), v_actor)
  returning id into v_id;
  perform admin.record_audit(
    'ai.prompt_created', 'ai_prompt', v_id::text, null,
    jsonb_build_object('preset_key', p_preset_key, 'name', btrim(p_name))
  );
  return v_id;
end;
$$;

create or replace function ai.save_prompt_draft(
  p_prompt_id uuid,
  p_content text,
  p_change_note text,
  p_test_record jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_next int;
  v_id uuid;
begin
  perform 1 from ai.prompts where id = p_prompt_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if char_length(btrim(coalesce(p_content, ''))) < 10 then
    raise exception 'Prompt content is required.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_change_note, ''))) not between 3 and 500 then
    raise exception 'A short change note is required.' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_next from ai.prompt_versions where prompt_id = p_prompt_id;
  insert into ai.prompt_versions (prompt_id, version, content, change_note, status, test_record, saved_by)
  values (p_prompt_id, v_next, p_content, btrim(p_change_note), 'draft', p_test_record, v_actor)
  returning id into v_id;
  perform admin.record_audit(
    'ai.prompt_draft_saved', 'ai_prompt', p_prompt_id::text, null,
    jsonb_build_object('version', v_next, 'change_note', btrim(p_change_note))
  );
  return v_id;
end;
$$;

-- The append-only trigger admits only the draft->published and published->archived status
-- transitions made by the guarded prompt functions; content can never be rewritten.
drop trigger trg_ai_prompt_versions_no_update on ai.prompt_versions;

create or replace function ai.guard_prompt_version_update()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'draft' and new.status in ('published', 'archived')
       and new.prompt_id = old.prompt_id and new.version = old.version
       and new.content = old.content and new.change_note = old.change_note
       and new.saved_by is not distinct from old.saved_by
       and new.saved_at = old.saved_at then
      return new;
    end if;
    if old.status = 'published' and new.status = 'archived'
       and new.prompt_id = old.prompt_id and new.version = old.version
       and new.content = old.content and new.change_note = old.change_note
       and new.saved_by is not distinct from old.saved_by
       and new.saved_at = old.saved_at then
      return new;
    end if;
  end if;
  raise exception 'ai.prompt_versions is append-only: % is not permitted', tg_op
    using errcode = 'restrict_violation';
end;
$$;

create trigger trg_ai_prompt_versions_guard
  before update on ai.prompt_versions
  for each row execute function ai.guard_prompt_version_update();

create or replace function ai.publish_prompt_version(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_version ai.prompt_versions%rowtype;
  v_preset uuid;
  v_previous uuid;
begin
  select * into v_version from ai.prompt_versions where id = p_version_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_version.status <> 'draft' then
    raise exception 'Only a draft prompt version can be published.' using errcode = '55000';
  end if;
  if v_version.test_record is null then
    raise exception 'A test run record is required before a prompt is published.' using errcode = '22023';
  end if;

  select id into v_previous from ai.prompt_versions
  where prompt_id = v_version.prompt_id and status = 'published'
  order by version desc limit 1;

  if v_previous is not null then
    update ai.prompt_versions set status = 'archived' where id = v_previous;
  end if;
  update ai.prompt_versions set status = 'published', published_at = now() where id = p_version_id;

  select preset_id into v_preset from ai.prompts where id = v_version.prompt_id;
  update ai.presets set active_prompt_id = v_version.prompt_id where id = v_preset;

  perform admin.record_audit(
    'ai.prompt_published', 'ai_prompt', v_version.prompt_id::text,
    case when v_previous is null then null else jsonb_build_object('previous_version_id', v_previous) end,
    jsonb_build_object('version_id', p_version_id, 'version', v_version.version)
  );
end;
$$;

create or replace function ai.archive_prompt_version(p_version_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_version ai.prompt_versions%rowtype;
  v_active uuid;
begin
  select * into v_version from ai.prompt_versions where id = p_version_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_version.status = 'archived' then
    return;
  end if;
  select active_prompt_id into v_active from ai.presets
  where id = (select preset_id from ai.prompts where id = v_version.prompt_id);
  if v_version.status = 'published' and v_active = v_version.prompt_id then
    raise exception 'Publish another version before archiving the active prompt.' using errcode = '55000';
  end if;
  update ai.prompt_versions set status = 'archived' where id = p_version_id;
  perform admin.record_audit(
    'ai.prompt_archived', 'ai_prompt', v_version.prompt_id::text,
    jsonb_build_object('version_id', p_version_id, 'status', v_version.status),
    jsonb_build_object('status', 'archived')
  );
end;
$$;

create or replace function ai.rollback_prompt(
  p_prompt_id uuid,
  p_to_version_id uuid,
  p_test_record jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_target ai.prompt_versions%rowtype;
  v_next int;
  v_id uuid;
  v_preset uuid;
begin
  select * into v_target from ai.prompt_versions where id = p_to_version_id and prompt_id = p_prompt_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_test_record is null then
    raise exception 'A test run record is required before a prompt is rolled back.' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_next from ai.prompt_versions where prompt_id = p_prompt_id;
  update ai.prompt_versions set status = 'archived'
  where prompt_id = p_prompt_id and status = 'published';
  insert into ai.prompt_versions (prompt_id, version, content, change_note, status, test_record, saved_by)
  values (p_prompt_id, v_next, v_target.content, 'Rollback to version ' || v_target.version, 'draft',
          p_test_record, v_actor)
  returning id into v_id;
  update ai.prompt_versions set status = 'published', published_at = now() where id = v_id;
  select preset_id into v_preset from ai.prompts where id = p_prompt_id;
  update ai.presets set active_prompt_id = p_prompt_id where id = v_preset;
  perform admin.record_audit(
    'ai.prompt_rolled_back', 'ai_prompt', p_prompt_id::text,
    jsonb_build_object('to_version_id', p_to_version_id, 'to_version', v_target.version),
    jsonb_build_object('version_id', v_id, 'version', v_next)
  );
  return v_id;
end;
$$;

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
    'feature_ai', 'ai.daily_spend_cap_usd', 'ai.under18_daily_credits', 'ai.margin_pct',
    'ai.fx_ngn_per_usd', 'ai.rate_per_minute', 'ai.rate_per_hour', 'ai.rate_per_day',
    'ai.max_active_runs'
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
  elsif p_key in ('ai.under18_daily_credits', 'ai.rate_per_minute', 'ai.rate_per_hour',
                  'ai.rate_per_day', 'ai.max_active_runs') then
    if v_text !~ '^[0-9]+$' then
      raise exception '% must be a whole number.', p_key using errcode = '22023';
    end if;
    if p_key <> 'ai.under18_daily_credits' and v_text::int < 1 then
      raise exception '% must be at least 1.', p_key using errcode = '22023';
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

create or replace function ai.save_credit_package(
  p_id uuid,
  p_name text,
  p_credits int,
  p_price_minor bigint,
  p_is_active boolean,
  p_position int
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_id uuid := p_id;
  v_before ai.credit_packages%rowtype;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 80 then
    raise exception 'Package name is required.' using errcode = '22023';
  end if;
  if p_credits is null or p_credits <= 0 then
    raise exception 'Credits must be greater than zero.' using errcode = '22023';
  end if;
  if p_price_minor is null or p_price_minor <= 0 then
    raise exception 'Price must be greater than zero.' using errcode = '22023';
  end if;
  if p_is_active is null then
    raise exception 'Active state is required.' using errcode = '22023';
  end if;
  if p_id is not null then
    select * into v_before from ai.credit_packages where id = p_id;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    update ai.credit_packages
    set name = btrim(p_name), credits = p_credits, price_minor = p_price_minor,
        is_active = p_is_active, position = coalesce(p_position, position)
    where id = p_id;
    v_id := p_id;
  else
    insert into ai.credit_packages (name, credits, price_minor, is_active, position)
    values (btrim(p_name), p_credits, p_price_minor, p_is_active, coalesce(p_position, 0))
    returning id into v_id;
  end if;
  perform admin.record_audit(
    'ai.credit_package_saved', 'ai_credit_package', v_id::text,
    case when v_before.id is null then null else to_jsonb(v_before) end,
    jsonb_build_object('name', btrim(p_name), 'credits', p_credits, 'price_minor', p_price_minor,
                       'is_active', p_is_active)
  );
  return v_id;
end;
$$;

create or replace function ai.set_rate_card(
  p_model_id uuid,
  p_effective_from timestamptz,
  p_input_credits_per_1k numeric,
  p_output_credits_per_1k numeric,
  p_image_credits_per_unit numeric,
  p_margin_pct numeric,
  p_fx_ngn_per_usd numeric
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_id uuid;
begin
  perform 1 from ai.models where id = p_model_id;
  if not found then
    raise exception 'Model not found.' using errcode = 'P0002';
  end if;
  if p_effective_from is null then
    raise exception 'Effective time is required.' using errcode = '22023';
  end if;
  if p_input_credits_per_1k is null or p_output_credits_per_1k is null
     or p_input_credits_per_1k < 0 or p_output_credits_per_1k < 0 then
    raise exception 'Rates must be zero or more.' using errcode = '22023';
  end if;
  if p_margin_pct is null or p_margin_pct < 0 or p_margin_pct > 500 then
    raise exception 'Margin must be between 0 and 500.' using errcode = '22023';
  end if;
  if p_fx_ngn_per_usd is null or p_fx_ngn_per_usd <= 0 then
    raise exception 'FX rate must be greater than zero.' using errcode = '22023';
  end if;
  insert into ai.credit_rate_card (
    model_id, effective_from, input_credits_per_1k, output_credits_per_1k,
    image_credits_per_unit, margin_pct, fx_ngn_per_usd, set_by
  )
  values (
    p_model_id, p_effective_from, p_input_credits_per_1k, p_output_credits_per_1k,
    p_image_credits_per_unit, p_margin_pct, p_fx_ngn_per_usd, v_actor
  )
  returning id into v_id;
  perform admin.record_audit(
    'ai.rate_card_set', 'ai_rate_card', v_id::text, null,
    jsonb_build_object('model_id', p_model_id, 'effective_from', p_effective_from,
                       'margin_pct', p_margin_pct, 'fx_ngn_per_usd', p_fx_ngn_per_usd)
  );
  return v_id;
end;
$$;

create or replace function ai.set_fx_rate(p_ngn_per_usd numeric, p_effective_from timestamptz)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_id uuid;
begin
  if p_ngn_per_usd is null or p_ngn_per_usd <= 0 then
    raise exception 'FX rate must be greater than zero.' using errcode = '22023';
  end if;
  if p_effective_from is null then
    raise exception 'Effective time is required.' using errcode = '22023';
  end if;
  insert into ai.fx_rates (ngn_per_usd, effective_from, set_by)
  values (p_ngn_per_usd, p_effective_from, v_actor)
  returning id into v_id;
  perform admin.record_audit(
    'ai.fx_rate_set', 'ai_fx_rate', v_id::text, null,
    jsonb_build_object('ngn_per_usd', p_ngn_per_usd, 'effective_from', p_effective_from)
  );
  return v_id;
end;
$$;

create or replace function ai.record_age_details(
  p_account uuid,
  p_date_of_birth date,
  p_guardian_consent boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_before ai.account_age%rowtype;
begin
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_date_of_birth is not null and p_date_of_birth > current_date then
    raise exception 'Date of birth cannot be in the future.' using errcode = '22023';
  end if;
  select * into v_before from ai.account_age where account_id = p_account;
  insert into ai.account_age (account_id, date_of_birth, guardian_consent_at)
  values (p_account, p_date_of_birth,
          case when p_guardian_consent is true then now() else null end)
  on conflict (account_id) do update
    set date_of_birth = excluded.date_of_birth,
        guardian_consent_at = excluded.guardian_consent_at;
  perform admin.record_audit(
    'ai.age_details_recorded', 'account_age', p_account::text,
    case when v_before.account_id is null then null
         else jsonb_build_object('date_of_birth', v_before.date_of_birth,
                                 'guardian_consent_at', v_before.guardian_consent_at) end,
    jsonb_build_object('date_of_birth', p_date_of_birth, 'guardian_consent', p_guardian_consent)
  );
end;
$$;

create or replace function ai.review_report(p_report_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_reviewer();
  v_before ai.reports%rowtype;
begin
  if p_status is null or p_status not in ('reviewed', 'actioned', 'dismissed') then
    raise exception 'Report status must be reviewed, actioned or dismissed.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'A resolution note is required.' using errcode = '22023';
  end if;
  select * into v_before from ai.reports where id = p_report_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update ai.reports
  set status = p_status, reviewed_by = v_actor, reviewed_at = now(),
      resolution_note = btrim(p_note)
  where id = p_report_id;
  perform admin.record_audit(
    'ai.report_reviewed', 'ai_report', p_report_id::text,
    jsonb_build_object('status', v_before.status),
    jsonb_build_object('status', p_status, 'note', btrim(p_note))
  );
end;
$$;

-- ---------------------------------------------------------------- credit ledger functions
create or replace function ai.ensure_credit_account(p_account uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into ai.credit_accounts (account_id) values (p_account)
  on conflict (account_id) do nothing;
end;
$$;

create or replace function ai.credit_balance(p_account uuid)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((
    select sum(remaining_credits)::int from ai.credit_lots
    where account_id = p_account and status = 'active' and expires_at > now()
  ), 0) - coalesce((
    select sum(amount_credits)::int from ai.credit_holds
    where account_id = p_account and state = 'held'
  ), 0);
$$;

create or replace function ai.my_credit_balance()
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case when auth.uid() is null then 0 else ai.credit_balance(auth.uid()) end;
$$;

create or replace function ai.staff_credit_balance(p_account uuid)
returns int
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.require_reader();
  return ai.credit_balance(p_account);
end;
$$;

create or replace function ai.grant_credit_lot(
  p_account uuid,
  p_source text,
  p_credits int,
  p_idempotency_key text,
  p_source_reference text default null,
  p_actor uuid default null,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_kind text;
  v_lot uuid;
  v_account uuid := p_account;
begin
  if p_source not in ('purchase', 'promotional', 'adjustment') then
    raise exception 'Credit source is not valid.' using errcode = '22023';
  end if;
  if p_credits is null or p_credits <= 0 then
    raise exception 'Credits must be greater than zero.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_idempotency_key, ''))) < 3 then
    raise exception 'An idempotency key is required.' using errcode = '22023';
  end if;
  v_kind := case p_source when 'purchase' then 'purchase'
                         when 'promotional' then 'promotional'
                         else 'adjustment_credit' end;

  perform ai.ensure_credit_account(v_account);

  -- Idempotent: a repeated key returns the lot already granted.
  select lot_id into v_lot from ai.credit_entries
  where idempotency_key = p_idempotency_key and kind = v_kind;
  if v_lot is not null then
    return v_lot;
  end if;

  insert into ai.credit_lots (
    account_id, source, source_reference, granted_at, expires_at, granted_credits, remaining_credits, status
  )
  values (
    v_account, p_source, p_source_reference, now(), now() + interval '12 months', p_credits, p_credits, 'active'
  )
  returning id into v_lot;

  insert into ai.credit_entries (
    account_id, lot_id, kind, amount_credits, idempotency_key, actor_id, reason
  )
  values (v_account, v_lot, v_kind, p_credits, p_idempotency_key, p_actor, p_reason);

  return v_lot;
end;
$$;

create or replace function ai.issue_promotional_credits(
  p_account uuid,
  p_credits int,
  p_reason text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_lot uuid;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required.' using errcode = '22023';
  end if;
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_lot := ai.grant_credit_lot(p_account, 'promotional', p_credits, p_idempotency_key, null, v_actor, btrim(p_reason));
  perform admin.record_audit(
    'ai.credits_promotional', 'ai_credit_lot', v_lot::text, null,
    jsonb_build_object('account_id', p_account, 'credits', p_credits, 'reason', btrim(p_reason))
  );
  return v_lot;
end;
$$;

create or replace function ai.adjust_credits(
  p_account uuid,
  p_credits int,
  p_reason text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := ai.require_admin();
  v_lot uuid;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required.' using errcode = '22023';
  end if;
  perform 1 from identity.accounts where id = p_account;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_lot := ai.grant_credit_lot(p_account, 'adjustment', p_credits, p_idempotency_key, null, v_actor, btrim(p_reason));
  perform admin.record_audit(
    'ai.credits_adjusted', 'ai_credit_lot', v_lot::text, null,
    jsonb_build_object('account_id', p_account, 'credits', p_credits, 'reason', btrim(p_reason))
  );
  return v_lot;
end;
$$;

create or replace function ai.place_hold(p_account uuid, p_run uuid, p_amount int)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hold uuid;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'A hold must be at least one credit.' using errcode = '22023';
  end if;
  perform ai.ensure_credit_account(p_account);
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || p_account::text));

  if ai.credit_balance(p_account) < p_amount then
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;

  insert into ai.credit_holds (account_id, run_id, amount_credits, state)
  values (p_account, p_run, p_amount, 'held')
  returning id into v_hold;

  insert into ai.credit_entries (account_id, kind, amount_credits, idempotency_key, run_id)
  values (p_account, 'hold', p_amount, 'run:' || p_run::text, p_run);

  return v_hold;
end;
$$;

create or replace function ai.release_hold(
  p_run uuid,
  p_status text,
  p_error_code text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hold ai.credit_holds%rowtype;
  v_run ai.runs%rowtype;
begin
  if p_status not in ('failed', 'refused', 'cancelled') then
    raise exception 'Release status must be failed, refused or cancelled.' using errcode = '22023';
  end if;
  select * into v_run from ai.runs where id = p_run;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if auth.uid() is not null and auth.uid() <> v_run.account_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_hold from ai.credit_holds where run_id = p_run for update;
  if not found or v_hold.state <> 'held' then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('ai_credit:' || v_hold.account_id::text));

  insert into ai.credit_entries (account_id, kind, amount_credits, idempotency_key, run_id, reason)
  values (v_hold.account_id, 'release', v_hold.amount_credits, 'run:' || p_run::text, p_run,
          coalesce(p_error_code, p_status))
  on conflict (idempotency_key, kind) do nothing;

  update ai.credit_holds set state = 'released', settled_at = now() where id = v_hold.id;
  update ai.runs
  set status = p_status, error_code = p_error_code, completed_at = now(), credit_charged = 0
  where id = p_run and status in ('reserved', 'running');
end;
$$;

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
  v_rate ai.credit_rate_card%rowtype;
  v_model ai.models%rowtype;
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

  select * into v_model from ai.models where id = v_run.model_id;
  select * into v_rate from ai.credit_rate_card
  where model_id = v_run.model_id and effective_from <= now()
  order by effective_from desc limit 1;

  if v_rate.id is not null then
    v_actual := ceil(
      (p_input_tokens::numeric / 1000) * v_rate.input_credits_per_1k
      + (p_output_tokens::numeric / 1000) * v_rate.output_credits_per_1k
      + (coalesce(p_image_units, 0)::numeric * coalesce(v_rate.image_credits_per_unit, 0))
    )::int;
    v_fx := v_rate.fx_ngn_per_usd;
    v_margin := v_rate.margin_pct;
  else
    v_actual := ceil((
      ((p_input_tokens::numeric / 1000000) * v_model.input_usd_per_million
       + (p_output_tokens::numeric / 1000000) * v_model.output_usd_per_million
       + coalesce(p_image_units, 0)::numeric * coalesce(v_model.image_usd_per_unit, 0))
      * v_fx * (1 + v_margin / 100)
    ))::int;
  end if;
  if v_actual < 1 then
    v_actual := 1;
  end if;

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

create or replace function ai.cancel_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  perform ai.release_hold(p_run, 'cancelled', 'cancelled');
end;
$$;

-- ---------------------------------------------------------------- orchestrator pre-call gate
-- Every limit runs in this function before a provider call can start: feature flag, account
-- status, verification, age and guardian consent, preset and model switches, spend cap, rate
-- limits, under-18 ceiling, concurrency and the credit hold. Any failure raises before a run row
-- or hold exists (the transaction rolls back).
create or replace function ai.begin_run(
  p_conversation uuid,
  p_estimated_credits int,
  p_idempotency_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_conv ai.conversations%rowtype;
  v_preset ai.presets%rowtype;
  v_model uuid;
  v_prompt_version uuid;
  v_age ai.account_age%rowtype;
  v_age_years int;
  v_under18 boolean := false;
  v_spend_micros bigint;
  v_cap_micros numeric;
  v_count int;
  v_under18_used int;
  v_ceiling int;
  v_holds int;
  v_run uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not ai.setting_bool('feature_ai', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  perform 1 from identity.accounts a
  where a.id = v_uid and a.status = 'active';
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
  v_age_years := extract(year from age(current_date, v_age.date_of_birth))::int;
  if v_age_years < 13 then
    raise exception 'under_age' using errcode = 'P0001';
  end if;
  if v_age_years < 18 then
    if v_age.guardian_consent_at is null then
      raise exception 'guardian_consent_required' using errcode = 'P0001';
    end if;
    v_under18 := true;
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
  if v_under18 then
    if v_preset.default_model_role in ('image', 'vision')
       or v_preset.key in ('image', 'document', 'design') then
      raise exception 'under18_restricted' using errcode = 'P0001';
    end if;
  end if;

  select m.id into v_model from ai.models m
  where m.role = v_preset.default_model_role and m.is_enabled
  order by m.created_at asc, m.id asc limit 1;
  if v_model is null then
    raise exception 'model_unavailable' using errcode = 'P0001';
  end if;

  if v_preset.active_prompt_id is not null then
    select pv.id into v_prompt_version from ai.prompt_versions pv
    where pv.prompt_id = v_preset.active_prompt_id and pv.status = 'published'
    order by pv.version desc limit 1;
  end if;

  -- Global daily provider spend cap (USD -> micros).
  v_cap_micros := ai.setting_numeric('ai.daily_spend_cap_usd', 50) * 1000000;
  select coalesce(sum(provider_cost_usd_micros), 0) into v_spend_micros
  from ai.runs
  where started_at >= current_date::timestamptz;
  if v_spend_micros >= v_cap_micros then
    raise exception 'spend_cap_reached' using errcode = 'P0001';
  end if;

  -- Rate limits: minute, hour, day.
  select count(*) into v_count from ai.runs
  where account_id = v_uid and started_at >= now() - interval '1 minute';
  if v_count >= ai.setting_numeric('ai.rate_per_minute', 10) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_count from ai.runs
  where account_id = v_uid and started_at >= now() - interval '1 hour';
  if v_count >= ai.setting_numeric('ai.rate_per_hour', 60) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_count from ai.runs
  where account_id = v_uid and started_at >= current_date::timestamptz;
  if v_count >= ai.setting_numeric('ai.rate_per_day', 200) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if v_under18 then
    v_ceiling := ai.setting_numeric('ai.under18_daily_credits', 50)::int;
    select coalesce(sum(credit_charged), 0) + coalesce((
      select sum(amount_credits) from ai.credit_holds
      where account_id = v_uid and state = 'held' and created_at >= current_date::timestamptz
    ), 0)
    into v_under18_used
    from ai.runs
    where account_id = v_uid and started_at >= current_date::timestamptz;
    if v_under18_used + p_estimated_credits > v_ceiling then
      raise exception 'under18_ceiling' using errcode = 'P0001';
    end if;
  end if;

  -- Concurrency: one active hold at a time by default.
  select count(*) into v_holds from ai.credit_holds
  where account_id = v_uid and state = 'held';
  if v_holds >= ai.setting_numeric('ai.max_active_runs', 1) then
    raise exception 'concurrency_limit' using errcode = 'P0001';
  end if;

  if p_estimated_credits is null or p_estimated_credits <= 0 then
    raise exception 'A credit estimate of at least one credit is required.' using errcode = '22023';
  end if;

  insert into ai.runs (
    account_id, conversation_id, preset_id, prompt_version_id, model_id, status, started_at
  )
  values (
    v_uid, p_conversation, v_preset.id, v_prompt_version, v_model, 'reserved', now()
  )
  returning id into v_run;

  perform ai.place_hold(v_uid, v_run, p_estimated_credits);
  update ai.runs set credit_hold = p_estimated_credits where id = v_run;

  return v_run;
end;
$$;

-- ---------------------------------------------------------------- jobs
create or replace function ai.expire_due_lots()
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lot ai.credit_lots%rowtype;
  v_count int := 0;
begin
  for v_lot in
    select * from ai.credit_lots
    where status = 'active' and expires_at <= now()
    order by expires_at asc
    for update
  loop
    if v_lot.remaining_credits > 0 then
      insert into ai.credit_entries (account_id, lot_id, kind, amount_credits, idempotency_key, reason)
      values (v_lot.account_id, v_lot.id, 'expiry', v_lot.remaining_credits,
              'expiry:' || v_lot.id::text, 'lot_expired')
      on conflict (idempotency_key, kind) do nothing;
    end if;
    update ai.credit_lots
    set remaining_credits = 0, status = 'expired'
    where id = v_lot.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function ai.refresh_usage_daily(p_day date)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count int;
begin
  if p_day is null then
    raise exception 'A day is required.' using errcode = '22023';
  end if;
  delete from ai.usage_daily where day = p_day;
  insert into ai.usage_daily (
    day, model_id, preset_id, runs, input_tokens, output_tokens, image_units,
    provider_cost_usd_micros, credits_charged
  )
  select p_day, model_id, preset_id, count(*),
         coalesce(sum(input_tokens), 0), coalesce(sum(output_tokens), 0),
         coalesce(sum(image_units), 0), coalesce(sum(provider_cost_usd_micros), 0),
         coalesce(sum(credit_charged), 0)
  from ai.runs
  where started_at >= p_day::timestamptz and started_at < (p_day + 1)::timestamptz
  group by model_id, preset_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Server-side run context for the orchestrator. Never granted to anon; the owner check uses auth.uid.
create or replace function ai.run_context(p_run uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'runId', r.id,
    'modelRowId', m.id,
    'modelId', m.model_id,
    'provider', m.provider,
    'role', m.role,
    'displayName', m.display_name,
    'inputUsdPerMillion', m.input_usd_per_million,
    'outputUsdPerMillion', m.output_usd_per_million,
    'imageUsdPerUnit', m.image_usd_per_unit,
    'presetKey', p.key,
    'maxOutputTokens', least(p.max_output_tokens, m.max_output_tokens),
    'systemPrompt', coalesce((
      select pv.content from ai.prompt_versions pv where pv.id = r.prompt_version_id
    ), ''),
    'status', r.status
  )
  into v_result
  from ai.runs r
  join ai.models m on m.id = r.model_id
  join ai.presets p on p.id = r.preset_id
  where r.id = p_run and r.account_id = auth.uid();
  if v_result is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_result;
end;
$$;

create or replace function ai.fail_run(p_run uuid, p_status text, p_error_code text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_status not in ('failed', 'refused') then
    raise exception 'fail_run status must be failed or refused.' using errcode = '22023';
  end if;
  perform ai.release_hold(p_run, p_status, p_error_code);
end;
$$;

-- ---------------------------------------------------------------- function grants
revoke all on function ai.save_model(text, text, text, text, int, int, numeric, numeric, numeric, boolean) from public;
revoke all on function ai.set_model_enabled(uuid, boolean) from public;
revoke all on function ai.save_preset(text, text, text, text, text, int, int, text[], int, boolean, int) from public;
revoke all on function ai.create_prompt(text, text) from public;
revoke all on function ai.save_prompt_draft(uuid, text, text, jsonb) from public;
revoke all on function ai.publish_prompt_version(uuid) from public;
revoke all on function ai.archive_prompt_version(uuid) from public;
revoke all on function ai.rollback_prompt(uuid, uuid, jsonb) from public;
revoke all on function ai.set_control(text, jsonb) from public;
revoke all on function ai.save_credit_package(uuid, text, int, bigint, boolean, int) from public;
revoke all on function ai.set_rate_card(uuid, timestamptz, numeric, numeric, numeric, numeric, numeric) from public;
revoke all on function ai.set_fx_rate(numeric, timestamptz) from public;
revoke all on function ai.record_age_details(uuid, date, boolean) from public;
revoke all on function ai.review_report(uuid, text, text) from public;
revoke all on function ai.issue_promotional_credits(uuid, int, text, text) from public;
revoke all on function ai.adjust_credits(uuid, int, text, text) from public;
revoke all on function ai.begin_run(uuid, int, text) from public;
revoke all on function ai.complete_run(uuid, int, int, int, int, bigint, text) from public;
revoke all on function ai.cancel_run(uuid) from public;
revoke all on function ai.run_context(uuid) from public;
revoke all on function ai.fail_run(uuid, text, text) from public;
revoke all on function ai.credit_balance(uuid) from public;
revoke all on function ai.my_credit_balance() from public;
revoke all on function ai.staff_credit_balance(uuid) from public;
revoke all on function ai.place_hold(uuid, uuid, int) from public;
revoke all on function ai.release_hold(uuid, text, text) from public;
revoke all on function ai.grant_credit_lot(uuid, text, int, text, text, uuid, text) from public;
revoke all on function ai.ensure_credit_account(uuid) from public;
revoke all on function ai.expire_due_lots() from public;
revoke all on function ai.refresh_usage_daily(date) from public;
revoke all on function ai.guard_prompt_version_update() from public;
revoke all on function ai.reject_mutation() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.save_model(text, text, text, text, int, int, numeric, numeric, numeric, boolean) to authenticated';
    execute 'grant execute on function ai.set_model_enabled(uuid, boolean) to authenticated';
    execute 'grant execute on function ai.save_preset(text, text, text, text, text, int, int, text[], int, boolean, int) to authenticated';
    execute 'grant execute on function ai.create_prompt(text, text) to authenticated';
    execute 'grant execute on function ai.save_prompt_draft(uuid, text, text, jsonb) to authenticated';
    execute 'grant execute on function ai.publish_prompt_version(uuid) to authenticated';
    execute 'grant execute on function ai.archive_prompt_version(uuid) to authenticated';
    execute 'grant execute on function ai.rollback_prompt(uuid, uuid, jsonb) to authenticated';
    execute 'grant execute on function ai.set_control(text, jsonb) to authenticated';
    execute 'grant execute on function ai.save_credit_package(uuid, text, int, bigint, boolean, int) to authenticated';
    execute 'grant execute on function ai.set_rate_card(uuid, timestamptz, numeric, numeric, numeric, numeric, numeric) to authenticated';
    execute 'grant execute on function ai.set_fx_rate(numeric, timestamptz) to authenticated';
    execute 'grant execute on function ai.record_age_details(uuid, date, boolean) to authenticated';
    execute 'grant execute on function ai.review_report(uuid, text, text) to authenticated';
    execute 'grant execute on function ai.issue_promotional_credits(uuid, int, text, text) to authenticated';
    execute 'grant execute on function ai.adjust_credits(uuid, int, text, text) to authenticated';
    execute 'grant execute on function ai.begin_run(uuid, int, text) to authenticated';
    execute 'grant execute on function ai.complete_run(uuid, int, int, int, int, bigint, text) to authenticated';
    execute 'grant execute on function ai.cancel_run(uuid) to authenticated';
    execute 'grant execute on function ai.run_context(uuid) to authenticated';
    execute 'grant execute on function ai.fail_run(uuid, text, text) to authenticated';
    execute 'grant execute on function ai.my_credit_balance() to authenticated';
    execute 'grant execute on function ai.staff_credit_balance(uuid) to authenticated';
  end if;
end $$;
