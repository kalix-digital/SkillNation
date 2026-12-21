-- P16-4 (SN-FS-STU-001 §4.1, F08; SN-DSS-001 §6, §7; SN-API-001 §3.12 SN-API-175/178/179).
--
-- Mode 1 text-only creation: job result fields, owner read of one job, job completion and
-- cancellation, and the Studio text-model lookup used by the shared AiProvider adapter.
-- `result` holds the structured quality report and clarifying questions, never image bytes.
-- `result_version_id` links a succeeded generation to the immutable version it delivered.

alter table studio.jobs
  add column if not exists result jsonb,
  add column if not exists result_version_id uuid references studio.project_versions (id) on delete set null;

alter table studio.jobs
  add constraint studio_jobs_result_check check (
    result is null or (jsonb_typeof(result) = 'object' and octet_length(result::text) <= 65536)
  );

create or replace function studio.get_job(p_job uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_job studio.jobs%rowtype;
  v_outcome text;
begin
  select * into v_job from studio.jobs
  where id = p_job and account_id = v_uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_job.credit_hold_id is not null then
    select state into v_outcome from ai.credit_holds where id = v_job.credit_hold_id;
  end if;
  return jsonb_build_object(
    'id', v_job.id,
    'projectId', v_job.project_id,
    'kind', v_job.kind,
    'status', v_job.status,
    'idempotencyKey', v_job.idempotency_key,
    'payload', v_job.payload,
    'result', v_job.result,
    'resultVersionId', v_job.result_version_id,
    'errorCode', v_job.error_code,
    'creditHoldId', v_job.credit_hold_id,
    'creditOutcome', v_outcome,
    'attempts', v_job.attempts,
    'maxAttempts', v_job.max_attempts,
    'createdAt', v_job.created_at,
    'updatedAt', v_job.updated_at,
    'expiresAt', v_job.expires_at
  );
end;
$$;

create or replace function studio.finish_job(
  p_job uuid,
  p_status text,
  p_version uuid default null,
  p_result jsonb default null,
  p_error_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_job studio.jobs%rowtype;
  v_code text := nullif(btrim(coalesce(p_error_code, '')), '');
begin
  if p_status is null or p_status not in ('succeeded', 'failed', 'cancelled') then
    raise exception 'Job status must be succeeded, failed or cancelled.' using errcode = '22023';
  end if;
  select * into v_job from studio.jobs
  where id = p_job and account_id = v_uid
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_result is not null then
    if jsonb_typeof(p_result) <> 'object' or octet_length(p_result::text) > 65536 then
      raise exception 'Job result must be a JSON object of at most 64 KB.' using errcode = '22023';
    end if;
  end if;
  if v_job.status in ('succeeded', 'failed', 'cancelled') then
    return studio.get_job(p_job);
  end if;

  if p_status = 'succeeded' then
    if p_version is not null then
      perform 1 from studio.project_versions
      where id = p_version and project_id = v_job.project_id;
      if not found then
        raise exception 'not_found' using errcode = 'P0002';
      end if;
    end if;
    update studio.jobs
    set status = 'succeeded',
        result = coalesce(p_result, result),
        result_version_id = p_version,
        error_code = null
    where id = p_job;
  else
    perform studio.release_job_hold(p_job, p_status, v_code);
    update studio.jobs
    set result = coalesce(p_result, result),
        error_code = coalesce(v_code, error_code)
    where id = p_job;
  end if;
  return studio.get_job(p_job);
end;
$$;

create or replace function studio.cancel_job(p_job uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := studio.require_user();
  v_job studio.jobs%rowtype;
begin
  select * into v_job from studio.jobs
  where id = p_job and account_id = v_uid
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_job.status in ('queued', 'dispatched', 'running') then
    perform studio.release_job_hold(p_job, 'cancelled', 'cancelled');
  end if;
  return studio.get_job(p_job);
end;
$$;

-- The enabled text model used for the Mode 1 brief interpreter, through the shared AiProvider
-- adapter. Only non-secret routing fields are returned; prices and keys stay in ai.* and env.
create or replace function studio.design_model()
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
  where role = 'fast_text' and is_enabled
  order by created_at asc, id asc
  limit 1;
  if v_model.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_model.id,
    'provider', v_model.provider,
    'modelId', v_model.model_id,
    'displayName', v_model.display_name,
    'maxOutputTokens', v_model.max_output_tokens
  );
end;
$$;

revoke all on function studio.get_job(uuid) from public;
revoke all on function studio.finish_job(uuid, text, uuid, jsonb, text) from public;
revoke all on function studio.cancel_job(uuid) from public;
revoke all on function studio.design_model() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function studio.get_job(uuid) to authenticated';
    execute 'grant execute on function studio.finish_job(uuid, text, uuid, jsonb, text) to authenticated';
    execute 'grant execute on function studio.cancel_job(uuid) to authenticated';
    execute 'grant execute on function studio.design_model() to authenticated';
  end if;
end $$;
