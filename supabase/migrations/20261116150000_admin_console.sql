-- 0015 admin console support
--
-- SN-BR-701 requires every privileged action to leave an audit entry, but `admin.audit_log` has no
-- insert grant or policy for the authenticated role: it is append-only by design and written by
-- trusted server code only (SN-ADR-022). This function is that trusted path. The actor is taken
-- from auth.uid() rather than an argument, so an entry cannot be attributed to somebody else.
--
-- Publishing is a course_manager capability in SN-FS-ADM (role table), but the existing policy only
-- lets an admin update a course. This policy closes that gap without granting general edits.

create or replace function admin.record_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_before jsonb default null,
  p_after jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'finance', 'super_admin']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
  values (v_actor, p_action, p_target_type, p_target_id, p_before, p_after)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function admin.record_audit(text, text, text, jsonb, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function admin.record_audit(text, text, text, jsonb, jsonb) to authenticated';
  end if;
end $$;

create policy courses_manager_update on catalogue.courses
  for update
  using (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]))
  with check (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]));
