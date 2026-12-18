-- P15-3 (SN-FS-AI-001 §4.2, §6, §7; SN-API-001 §3.11 SN-API-150…159; SN-DBD-001 §13.2).
--
-- Conversation workspace for the AI Assistant: guarded owner functions for creating, renaming and
-- deleting a conversation, saving user and assistant messages, recording feedback and reports,
-- recording a minimal safety event, and reading a run estimate and the caller's own conversations.
-- Owner reads keep the RLS policies created in P15-2; every write goes through a function that
-- checks auth.uid() and the owning row. No prompt text is returned to a learner.

-- ---------------------------------------------------------------- conversation ownership functions
create or replace function ai.create_conversation(
  p_preset_key text,
  p_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_preset ai.presets%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not ai.setting_bool('feature_ai', false) then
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
  select * into v_preset from ai.presets where key = p_preset_key and is_enabled;
  if not found then
    raise exception 'preset_disabled' using errcode = 'P0001';
  end if;
  if v_title = '' then
    v_title := v_preset.name;
  end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then
    raise exception 'Conversation title must be 2 to 120 characters.' using errcode = '22023';
  end if;
  insert into ai.conversations (account_id, preset_id, title)
  values (v_uid, v_preset.id, v_title)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function ai.rename_conversation(p_id uuid, p_title text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  perform 1 from ai.conversations
  where id = p_id and account_id = v_uid and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then
    raise exception 'Conversation title must be 2 to 120 characters.' using errcode = '22023';
  end if;
  update ai.conversations set title = v_title where id = p_id;
end;
$$;

create or replace function ai.delete_conversation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_run record;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  perform 1 from ai.conversations
  where id = p_id and account_id = v_uid and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- Stop any run still holding credits on this conversation and return the hold in full.
  for v_run in
    select r.id from ai.runs r
    join ai.credit_holds h on h.run_id = r.id and h.state = 'held'
    where r.conversation_id = p_id and r.account_id = v_uid
  loop
    perform ai.release_hold(v_run.id, 'cancelled', 'conversation_deleted');
  end loop;

  -- Delete the message bodies (SN-FS-AI-001 F17); the conversation row stays as a tombstone so
  -- usage and credit records keep their references.
  delete from ai.messages where conversation_id = p_id;
  update ai.conversations set deleted_at = now() where id = p_id;
end;
$$;

create or replace function ai.save_message(
  p_conversation uuid,
  p_run uuid,
  p_role text,
  p_content text,
  p_token_count int default null,
  p_is_flagged boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_content text := coalesce(p_content, '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  perform 1 from ai.conversations
  where id = p_conversation and account_id = v_uid and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_role is null or p_role not in ('user', 'assistant') then
    raise exception 'Message role must be user or assistant.' using errcode = '22023';
  end if;
  if char_length(v_content) < 1 or char_length(v_content) > 100000 then
    raise exception 'Message content is required.' using errcode = '22023';
  end if;
  if p_token_count is not null and p_token_count < 0 then
    raise exception 'Token count must be zero or more.' using errcode = '22023';
  end if;
  if p_run is not null then
    perform 1 from ai.runs
    where id = p_run and account_id = v_uid and conversation_id = p_conversation;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  insert into ai.messages (conversation_id, role, content, run_id, token_count, is_flagged)
  values (p_conversation, p_role, v_content, p_run, p_token_count, coalesce(p_is_flagged, false))
  returning id into v_id;
  update ai.conversations set last_message_at = now() where id = p_conversation;
  return v_id;
end;
$$;

create or replace function ai.record_safety_event(
  p_run uuid,
  p_stage text,
  p_category text,
  p_action text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_category text := btrim(coalesce(p_category, ''));
  v_run_account uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_stage is null or p_stage not in ('input', 'output') then
    raise exception 'Safety stage must be input or output.' using errcode = '22023';
  end if;
  if p_action is null or p_action not in ('blocked', 'limited', 'flagged') then
    raise exception 'Safety action must be blocked, limited or flagged.' using errcode = '22023';
  end if;
  if char_length(v_category) < 2 or char_length(v_category) > 60 then
    raise exception 'A safety category is required.' using errcode = '22023';
  end if;
  if p_run is not null then
    select account_id into v_run_account from ai.runs where id = p_run;
    if not found or v_run_account <> v_uid then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  insert into ai.safety_events (run_id, account_id, stage, category, action)
  values (p_run, v_uid, p_stage, v_category, p_action)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function ai.save_feedback(
  p_run uuid,
  p_rating text,
  p_comment text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_rating is null or p_rating not in ('up', 'down') then
    raise exception 'Rating must be up or down.' using errcode = '22023';
  end if;
  if v_comment is not null and char_length(v_comment) > 1000 then
    raise exception 'Feedback comment must be 1000 characters or fewer.' using errcode = '22023';
  end if;
  perform 1 from ai.runs where id = p_run and account_id = v_uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into ai.feedback (run_id, account_id, rating, comment)
  values (p_run, v_uid, p_rating, v_comment)
  on conflict (run_id, account_id) do update
    set rating = excluded.rating, comment = excluded.comment, created_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function ai.create_report(
  p_run uuid,
  p_category text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_category text := btrim(coalesce(p_category, ''));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if char_length(v_category) < 2 or char_length(v_category) > 60 then
    raise exception 'A report category is required.' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'Report note must be 2000 characters or fewer.' using errcode = '22023';
  end if;
  perform 1 from ai.runs where id = p_run and account_id = v_uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into ai.reports (run_id, account_id, category, note)
  values (p_run, v_uid, v_category, v_note)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- owner reads
create or replace function ai.list_my_conversations(
  p_limit int default 20,
  p_before_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  title text,
  preset_key text,
  preset_name text,
  last_message_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id, c.title, p.key, p.name, c.last_message_at, c.created_at, c.updated_at
  from ai.conversations c
  join ai.presets p on p.id = c.preset_id
  where c.account_id = auth.uid()
    and c.deleted_at is null
    and (
      p_before_at is null
      or coalesce(c.last_message_at, c.created_at) < p_before_at
      or (coalesce(c.last_message_at, c.created_at) = p_before_at and c.id < p_before_id)
    )
  order by coalesce(c.last_message_at, c.created_at) desc, c.id desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

create or replace function ai.my_conversation(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', c.id,
    'title', c.title,
    'presetKey', p.key,
    'presetName', p.name,
    'lastMessageAt', c.last_message_at,
    'createdAt', c.created_at,
    'updatedAt', c.updated_at,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'role', m.role,
        'content', m.content,
        'runId', m.run_id,
        'tokenCount', m.token_count,
        'isFlagged', m.is_flagged,
        'createdAt', m.created_at
      ) order by m.created_at asc, m.id asc)
      from ai.messages m where m.conversation_id = c.id
    ), '[]'::jsonb),
    'runs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'status', r.status,
        'errorCode', r.error_code,
        'creditHold', r.credit_hold,
        'creditsCharged', r.credit_charged,
        'startedAt', r.started_at,
        'completedAt', r.completed_at,
        'feedback', (
          select jsonb_build_object('rating', f.rating, 'comment', f.comment)
          from ai.feedback f
          where f.run_id = r.id and f.account_id = c.account_id
          limit 1
        )
      ) order by r.started_at desc)
      from ai.runs r where r.conversation_id = c.id
    ), '[]'::jsonb)
  )
  from ai.conversations c
  join ai.presets p on p.id = c.preset_id
  where c.id = p_id and c.account_id = auth.uid() and c.deleted_at is null;
$$;

create or replace function ai.conversation_history(p_id uuid, p_limit int default 20)
returns table (role text, content text, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.role, s.content, s.created_at
  from (
    select m.role, m.content, m.created_at
    from ai.messages m
    join ai.conversations c on c.id = m.conversation_id
    where m.conversation_id = p_id
      and c.account_id = auth.uid()
      and c.deleted_at is null
      and m.role in ('user', 'assistant')
    order by m.created_at desc, m.id desc
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  ) s
  order by s.created_at asc;
$$;

-- Server-side estimate inputs for the credit hold. Returns model prices, preset limits, FX, margin
-- and the published rate card; never returns prompt text or model/provider secrets.
create or replace function ai.run_estimate(p_conversation uuid, p_estimated_input_tokens int)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_conv ai.conversations%rowtype;
  v_preset ai.presets%rowtype;
  v_model ai.models%rowtype;
  v_rate ai.credit_rate_card%rowtype;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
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
  select * into v_model from ai.models m
  where m.role = v_preset.default_model_role and m.is_enabled
  order by m.created_at asc, m.id asc limit 1;
  if not found then
    raise exception 'model_unavailable' using errcode = 'P0001';
  end if;
  select * into v_rate from ai.credit_rate_card rc
  where rc.model_id = v_model.id and rc.effective_from <= now()
  order by rc.effective_from desc limit 1;

  return jsonb_build_object(
    'presetKey', v_preset.key,
    'presetName', v_preset.name,
    'modelRole', v_model.role,
    'modelRowId', v_model.id,
    'modelId', v_model.model_id,
    'provider', v_model.provider,
    'maxInputTokens', v_preset.max_input_tokens,
    'maxOutputTokens', least(v_preset.max_output_tokens, v_model.max_output_tokens),
    'estimatedInputTokens', greatest(coalesce(p_estimated_input_tokens, 0), 0),
    'inputUsdPerMillion', v_model.input_usd_per_million,
    'outputUsdPerMillion', v_model.output_usd_per_million,
    'imageUsdPerUnit', v_model.image_usd_per_unit,
    'fxNgnPerUsd', ai.setting_numeric('ai.fx_ngn_per_usd', 1600),
    'marginPct', ai.setting_numeric('ai.margin_pct', 50),
    'rateCard', case when v_rate.id is null then null else jsonb_build_object(
      'inputCreditsPer1k', v_rate.input_credits_per_1k,
      'outputCreditsPer1k', v_rate.output_credits_per_1k,
      'imageCreditsPerUnit', v_rate.image_credits_per_unit
    ) end
  );
end;
$$;

-- ---------------------------------------------------------------- function grants
revoke all on function ai.create_conversation(text, text) from public;
revoke all on function ai.rename_conversation(uuid, text) from public;
revoke all on function ai.delete_conversation(uuid) from public;
revoke all on function ai.save_message(uuid, uuid, text, text, int, boolean) from public;
revoke all on function ai.record_safety_event(uuid, text, text, text) from public;
revoke all on function ai.save_feedback(uuid, text, text) from public;
revoke all on function ai.create_report(uuid, text, text) from public;
revoke all on function ai.list_my_conversations(int, timestamptz, uuid) from public;
revoke all on function ai.my_conversation(uuid) from public;
revoke all on function ai.conversation_history(uuid, int) from public;
revoke all on function ai.run_estimate(uuid, int) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.create_conversation(text, text) to authenticated';
    execute 'grant execute on function ai.rename_conversation(uuid, text) to authenticated';
    execute 'grant execute on function ai.delete_conversation(uuid) to authenticated';
    execute 'grant execute on function ai.save_message(uuid, uuid, text, text, int, boolean) to authenticated';
    execute 'grant execute on function ai.record_safety_event(uuid, text, text, text) to authenticated';
    execute 'grant execute on function ai.save_feedback(uuid, text, text) to authenticated';
    execute 'grant execute on function ai.create_report(uuid, text, text) to authenticated';
    execute 'grant execute on function ai.list_my_conversations(int, timestamptz, uuid) to authenticated';
    execute 'grant execute on function ai.my_conversation(uuid) to authenticated';
    execute 'grant execute on function ai.conversation_history(uuid, int) to authenticated';
    execute 'grant execute on function ai.run_estimate(uuid, int) to authenticated';
  end if;
end $$;
