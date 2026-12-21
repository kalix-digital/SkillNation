-- P16-5 (SN-FS-STU-001 §4.2, §4.5, F09/F14; SN-DSS-001 §6; SN-API-001 §3.12 SN-API-176).
--
-- Mode 2 analysis and Mode 5 consultation use the shared AiProvider vision/text model. This
-- function returns the enabled vision model when one exists, otherwise the enabled fast_text
-- model (used for text-only consultation about the current project design). Only non-secret
-- routing fields are returned; prices and keys stay in ai.* and env.

create or replace function studio.analysis_model()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_model ai.models%rowtype;
begin
  perform studio.require_user();
  select * into v_model from ai.models
  where role = 'vision' and is_enabled
  order by created_at asc, id asc
  limit 1;
  if v_model.id is null then
    select * into v_model from ai.models
    where role = 'fast_text' and is_enabled
    order by created_at asc, id asc
    limit 1;
  end if;
  if v_model.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_model.id,
    'provider', v_model.provider,
    'modelId', v_model.model_id,
    'displayName', v_model.display_name,
    'maxOutputTokens', v_model.max_output_tokens,
    'role', v_model.role
  );
end;
$$;

revoke all on function studio.analysis_model() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function studio.analysis_model() to authenticated';
  end if;
end $$;
