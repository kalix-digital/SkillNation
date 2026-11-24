-- 0027 instructor authoring
--
-- P10-3 gives an approved instructor the course-authoring surface SN-FS-CM-001 already defines for
-- them. Two database facts have to change before the TypeScript layer can use the existing authoring
-- use cases.
--
-- 1. Revocation has to remove the authoring capability, not only the listing. `can_author_course`
--    tested ownership alone, so a revoked instructor whose course still carried their account id
--    could keep editing it. SN-FS-IM-F12 revokes instructor status and blocks new submissions; the
--    course policies should not outlive the capability they stand for. Staff are unchanged.
--
-- 2. Every write records an audit entry (SN-BR-701), and the adapter writes it in the same
--    transaction as the change. `admin.record_audit` refuses every non-staff actor with 42501, which
--    would abort an instructor's write after the row had already been changed. The scoped function
--    below takes the actor from auth.uid() — never an argument — and requires the same helper the
--    write policies use, so an entry cannot be attributed to another account or another course.

create or replace function identity.can_author_course(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from catalogue.courses c
    where c.id = p_course
      and c.deleted_at is null
      and (
        identity.is_staff(array['admin', 'course_manager']::identity.staff_role[])
        or (
          c.owner_account_id = auth.uid()
          and exists (
            select 1 from instructor.instructor_profiles ip
            where ip.account_id = auth.uid() and ip.status = 'approved'
          )
        )
      )
  );
$$;

-- Course-scoped audit for owner writes (SN-BR-701, SN-FS-CM-001 §4). The course id is explicit
-- because a chapter or lesson row identifies its course, and the actor is always the caller.
create or replace function admin.record_course_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_course uuid,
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

  if not identity.can_author_course(p_course) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into admin.audit_log (actor_account_id, action, target_type, target_id, before, after)
  values (v_actor, p_action, p_target_type, p_target_id, p_before, p_after)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function admin.record_course_audit(text, text, text, uuid, jsonb, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function admin.record_course_audit(text, text, text, uuid, jsonb, jsonb) '
            'to authenticated';
  end if;
end $$;
