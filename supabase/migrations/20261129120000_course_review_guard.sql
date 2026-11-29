-- 0031 course review column guard (P10-5, SN-CMS-001 G1)
--
-- The review state of a course was writable by its owner. `authenticated` holds table-level
-- UPDATE on `catalogue.courses`, and `courses_author_update` is a row policy only, so an
-- approved instructor could set `moderation_state = 'approved'` and `lifecycle_state =
-- 'published'` on their own course with one PostgREST update and bypass review entirely. That is
-- the escalation shape P10-1 closed on the instructor tables, and it was live.
--
-- Why a guard rather than column privileges. SN-CMS-001 D5 planned the P10-1 fix — revoke the
-- table-level UPDATE and grant only the editable columns — but that cannot work for this table:
-- Supabase has one `authenticated` role, so a column grant cannot distinguish the instructor who
-- must not write `lifecycle_state` from the administrator whose publish, unpublish and archive
-- path (SN-API-105, `postgres-admin-repository.setCourseLifecycle`) is a live write of exactly
-- that column under the same role. Revoking the columns would break a delivered feature.
-- A row trigger can make the distinction the privilege system cannot: application roles keep the
-- table privilege, every path stays as it is, and a protected-column change is refused unless the
-- caller is the staff the existing write policies already admit.
--
-- The single remaining writer of these columns will be the P10-5 transition functions, which run
-- as their owner (`current_user` is not an application role), so the guard does not obstruct the
-- submit/decide/re-review slices. The trigger is therefore both the immediate closure of G1 and
-- a permanent backstop that a direct client write can never pass.

create or replace function catalogue.guard_course_review_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Only a client request is checked. The migration owner, a service connection and any
  -- security-definer transition function run as another role and are the intended writers.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- `courses_instructor_insert` already pins `lifecycle_state = 'draft'`. Moderate state is not
    -- pinned there, so an instructor could otherwise create a course that is already approved.
    if new.moderation_state <> 'none'
       and not identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
      raise exception 'course_review_columns_are_managed' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.lifecycle_state is distinct from old.lifecycle_state
     or new.moderation_state is distinct from old.moderation_state
     or new.published_at is distinct from old.published_at
     or new.archived_at is distinct from old.archived_at
     or new.owner_account_id is distinct from old.owner_account_id
     or new.owner_type is distinct from old.owner_type
     or new.deleted_at is distinct from old.deleted_at then
    -- The staff admitted here are the ones `courses_author_update` and `courses_staff_all`
    -- already admit: an administrator or a course manager, never a moderator.
    if identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
      return new;
    end if;
    raise exception 'course_review_columns_are_managed' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Triggers invoke the function without an EXECUTE check; no application role needs to call it.
revoke all on function catalogue.guard_course_review_columns() from public;

create trigger trg_courses_review_columns
  before insert or update on catalogue.courses
  for each row execute function catalogue.guard_course_review_columns();
