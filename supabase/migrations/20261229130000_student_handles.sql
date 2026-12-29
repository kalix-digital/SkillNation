-- P21-1 follow-up (29 December 2026 Product Owner direction): student-chosen handles.
--
-- The random SN-XXXX-XXXX code was hard to remember. A student now picks a handle such as
-- `@amaka` (3–20 characters, lowercase letters, digits and underscores, starts with a letter).
-- The handle names the student; it is not a secret and is not a login credential. A student can
-- change it on the profile page. Existing accounts keep their old SN-XXXX-XXXX ID until they
-- choose a handle, and old IDs still work when an instructor adds a student.

-- ------------------------------------------------------------------ handle helpers

create or replace function identity.normalize_student_handle(p_handle text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v text;
begin
  v := lower(btrim(coalesce(p_handle, '')));
  while left(v, 1) = '@' loop
    v := substr(v, 2);
  end loop;
  if v !~ '^[a-z][a-z0-9_]{2,19}$' then
    return null;
  end if;
  return '@' || v;
end;
$$;

revoke all on function identity.normalize_student_handle(text) from public;

-- Only the account owner can set their own handle. A taken handle answers handle_taken.
create or replace function identity.set_student_handle(p_handle text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_status identity.account_status;
  v_handle text;
begin
  if v_actor is null then raise exception 'unauthenticated' using errcode = '42501'; end if;

  select a.status into v_status
  from identity.accounts a
  where a.id = v_actor and a.deleted_at is null;
  if v_status is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if v_status <> 'active' then raise exception 'account_inactive' using errcode = '42501'; end if;

  v_handle := identity.normalize_student_handle(p_handle);
  if v_handle is null then raise exception 'invalid_handle' using errcode = '22023'; end if;

  if exists (
    select 1 from identity.accounts a
    where a.student_id = v_handle and a.id <> v_actor
  ) then
    raise exception 'handle_taken' using errcode = '23505';
  end if;

  begin
    update identity.accounts set student_id = v_handle where id = v_actor;
  exception
    when unique_violation then
      raise exception 'handle_taken' using errcode = '23505';
  end;

  return v_handle;
end;
$$;

revoke all on function identity.set_student_handle(text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function identity.set_student_handle(text) to authenticated';
  end if;
end $$;

-- ------------------------------------------------------------------ format rule

alter table identity.accounts drop constraint if exists accounts_student_id_format;
alter table identity.accounts add constraint accounts_student_id_format check (
  student_id ~ '^@[a-z][a-z0-9_]{2,19}$'
  or student_id ~ '^SN-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$'
);

-- ------------------------------------------------------------------ add by handle or legacy ID

create or replace function catalogue.add_course_student(
  p_course uuid,
  p_email text default null,
  p_student_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_email citext;
  v_account uuid;
  v_student text;
  v_raw text;
  v_row catalogue.course_students;
begin
  if v_actor is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from catalogue.courses where id = p_course and deleted_at is null) then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  v_raw := btrim(coalesce(p_student_id, ''));
  if v_raw <> '' then
    v_student := identity.normalize_student_handle(v_raw);
    if v_student is null then
      v_student := upper(replace(v_raw, ' ', ''));
      if v_student !~ '^SN-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$' then
        raise exception 'student_not_found' using errcode = 'P0002';
      end if;
    end if;
  end if;
  v_email := nullif(lower(btrim(coalesce(p_email, ''))), '')::citext;

  if v_student is not null then
    select a.id, a.email into v_account, v_email
    from identity.accounts a
    where a.student_id = v_student and a.deleted_at is null;
    if v_account is null then raise exception 'student_not_found' using errcode = 'P0002'; end if;
  end if;

  if v_email is null or position('@' in v_email::text) < 2 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;

  if v_account is null then
    select a.id into v_account from identity.accounts a where a.email = v_email and a.deleted_at is null;
  end if;

  insert into catalogue.course_students (course_id, email, account_id, added_by)
  values (p_course, v_email, v_account, v_actor)
  on conflict (course_id, email) do update
    set account_id = coalesce(excluded.account_id, catalogue.course_students.account_id);

  select * into v_row from catalogue.course_students where course_id = p_course and email = v_email;

  perform admin.record_course_audit(
    'course.student_added', 'catalogue.course', p_course::text, p_course, null,
    jsonb_build_object('email', v_email::text, 'studentId', v_student, 'accountId', v_account)
  );

  return jsonb_build_object(
    'id', v_row.id,
    'email', v_row.email::text,
    'studentId', (select a.student_id from identity.accounts a where a.id = v_row.account_id),
    'accountId', v_row.account_id
  );
end;
$$;

revoke all on function catalogue.add_course_student(uuid, text, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.add_course_student(uuid, text, text) to authenticated';
  end if;
end $$;
