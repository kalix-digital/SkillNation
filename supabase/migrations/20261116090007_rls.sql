-- 0007 row level security: policy helpers, enable/force RLS, policies, grants
-- Policy helpers are SECURITY DEFINER and owned by the migration role so that the checks they
-- perform do not re-enter RLS and recurse.

create or replace function identity.is_staff(p_roles identity.staff_role[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from identity.role_assignments ra
    where ra.account_id = auth.uid() and ra.role = any (p_roles)
  );
$$;

create or replace function identity.has_entitlement(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from enrolment.entitlements e
    where e.account_id = auth.uid()
      and e.course_id = p_course
      and e.revoked_at is null
      and (e.expires_at is null or e.expires_at > now())
  );
$$;

create or replace function identity.owns_instructor_profile(p_instructor_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from instructor.instructor_profiles ip
    where ip.id = p_instructor_profile and ip.account_id = auth.uid()
  );
$$;

create or replace function identity.is_public_instructor(p_account uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from instructor.instructor_profiles ip
    where ip.account_id = p_account and ip.status = 'approved'
  );
$$;

-- Course metadata visibility: published courses are public so the catalogue can list them.
-- This deliberately says nothing about lesson bodies, which are gated per lesson below.
create or replace function identity.can_view_course(p_course uuid)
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
        identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[])
        or c.owner_account_id = auth.uid()
        or (c.lifecycle_state = 'published' and c.moderation_state = 'approved')
      )
  );
$$;

-- Lesson bodies need their own check: a preview chapter unlocks only its own lessons, never the
-- rest of a paid course.
create or replace function identity.can_read_lesson(p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from catalogue.lessons l
    join catalogue.courses c on c.id = l.course_id
    join catalogue.chapters ch on ch.id = l.chapter_id
    where l.id = p_lesson
      and l.is_published
      and c.deleted_at is null
      and (
        identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[])
        or c.owner_account_id = auth.uid()
        or (
          c.lifecycle_state = 'published'
          and c.moderation_state = 'approved'
          and (identity.has_entitlement(c.id) or ch.is_preview)
        )
      )
  );
$$;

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
        or c.owner_account_id = auth.uid()
      )
  );
$$;

-- Enable and force RLS on every table holding user data (SN-SEC-003 s7).
alter table identity.accounts enable row level security;
alter table identity.accounts force row level security;
alter table identity.profiles enable row level security;
alter table identity.profiles force row level security;
alter table identity.role_assignments enable row level security;
alter table identity.role_assignments force row level security;

alter table instructor.instructor_profiles enable row level security;
alter table instructor.instructor_profiles force row level security;
alter table instructor.applications enable row level security;
alter table instructor.applications force row level security;
alter table instructor.bank_accounts enable row level security;
alter table instructor.bank_accounts force row level security;

alter table catalogue.categories enable row level security;
alter table catalogue.categories force row level security;
alter table catalogue.courses enable row level security;
alter table catalogue.courses force row level security;
alter table catalogue.chapters enable row level security;
alter table catalogue.chapters force row level security;
alter table catalogue.lessons enable row level security;
alter table catalogue.lessons force row level security;
alter table catalogue.course_moderation enable row level security;
alter table catalogue.course_moderation force row level security;

alter table enrolment.enrolments enable row level security;
alter table enrolment.enrolments force row level security;
alter table enrolment.entitlements enable row level security;
alter table enrolment.entitlements force row level security;
alter table enrolment.lesson_progress enable row level security;
alter table enrolment.lesson_progress force row level security;
alter table enrolment.course_progress enable row level security;
alter table enrolment.course_progress force row level security;

alter table admin.settings enable row level security;
alter table admin.settings force row level security;
alter table admin.audit_log enable row level security;
alter table admin.audit_log force row level security;

-- identity.accounts
create policy accounts_self_read on identity.accounts
  for select using (id = auth.uid());
create policy accounts_self_update on identity.accounts
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy accounts_admin_read on identity.accounts
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));
create policy accounts_admin_update on identity.accounts
  for update using (identity.is_staff(array['admin']::identity.staff_role[]))
  with check (identity.is_staff(array['admin']::identity.staff_role[]));

-- identity.profiles
create policy profiles_self_read on identity.profiles
  for select using (account_id = auth.uid());
create policy profiles_self_write on identity.profiles
  for insert with check (account_id = auth.uid());
create policy profiles_self_update on identity.profiles
  for update using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy profiles_public_instructor_read on identity.profiles
  for select using (identity.is_public_instructor(account_id));
create policy profiles_staff_read on identity.profiles
  for select using (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));

-- identity.role_assignments (assignment is super_admin only, SN-SEC-003 s8)
create policy role_assignments_self_read on identity.role_assignments
  for select using (account_id = auth.uid());
create policy role_assignments_super_admin_all on identity.role_assignments
  for all using (identity.is_staff(array['super_admin']::identity.staff_role[]))
  with check (identity.is_staff(array['super_admin']::identity.staff_role[]));

-- instructor.instructor_profiles
create policy instructor_profiles_self_read on instructor.instructor_profiles
  for select using (account_id = auth.uid());
create policy instructor_profiles_public_read on instructor.instructor_profiles
  for select using (status = 'approved');
create policy instructor_profiles_staff_read on instructor.instructor_profiles
  for select using (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));
create policy instructor_profiles_self_insert on instructor.instructor_profiles
  for insert with check (account_id = auth.uid() and status = 'pending');
create policy instructor_profiles_self_update on instructor.instructor_profiles
  for update using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy instructor_profiles_admin_all on instructor.instructor_profiles
  for all using (identity.is_staff(array['admin']::identity.staff_role[]))
  with check (identity.is_staff(array['admin']::identity.staff_role[]));

-- instructor.applications
create policy applications_self_read on instructor.applications
  for select using (account_id = auth.uid());
create policy applications_self_insert on instructor.applications
  for insert with check (account_id = auth.uid() and state = 'submitted');
create policy applications_self_update on instructor.applications
  for update using (account_id = auth.uid() and state = 'changes_requested')
  with check (account_id = auth.uid());
create policy applications_staff_read on instructor.applications
  for select using (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));
create policy applications_staff_update on instructor.applications
  for update using (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]))
  with check (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));

-- instructor.bank_accounts (financial data: owner and finance only)
create policy bank_accounts_owner_read on instructor.bank_accounts
  for select using (identity.owns_instructor_profile(instructor_profile_id));
create policy bank_accounts_owner_insert on instructor.bank_accounts
  for insert with check (identity.owns_instructor_profile(instructor_profile_id));
create policy bank_accounts_owner_update on instructor.bank_accounts
  for update using (identity.owns_instructor_profile(instructor_profile_id))
  with check (identity.owns_instructor_profile(instructor_profile_id));
create policy bank_accounts_owner_delete on instructor.bank_accounts
  for delete using (identity.owns_instructor_profile(instructor_profile_id));
create policy bank_accounts_finance_read on instructor.bank_accounts
  for select using (identity.is_staff(array['admin', 'finance']::identity.staff_role[]));

-- catalogue.categories
create policy categories_public_read on catalogue.categories
  for select using (is_active);
create policy categories_staff_read on catalogue.categories
  for select using (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));
create policy categories_manager_write on catalogue.categories
  for all using (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]))
  with check (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]));

-- catalogue.courses
create policy courses_read on catalogue.courses
  for select using (identity.can_view_course(id));
create policy courses_instructor_insert on catalogue.courses
  for insert with check (
    owner_type = 'instructor'
    and owner_account_id = auth.uid()
    and lifecycle_state = 'draft'
    and exists (
      select 1 from instructor.instructor_profiles ip
      where ip.account_id = auth.uid() and ip.status = 'approved'
    )
  );
create policy courses_staff_insert on catalogue.courses
  for insert with check (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]));
create policy courses_author_update on catalogue.courses
  for update using (identity.can_author_course(id)) with check (identity.can_author_course(id));
create policy courses_staff_all on catalogue.courses
  for all using (identity.is_staff(array['admin']::identity.staff_role[]))
  with check (identity.is_staff(array['admin']::identity.staff_role[]));

-- catalogue.chapters and catalogue.lessons share the course policy functions.
create policy chapters_read on catalogue.chapters
  for select using (identity.can_view_course(course_id));
create policy chapters_author_write on catalogue.chapters
  for all using (identity.can_author_course(course_id))
  with check (identity.can_author_course(course_id));

create policy lessons_read on catalogue.lessons
  for select using (identity.can_read_lesson(id));
create policy lessons_author_write on catalogue.lessons
  for all using (identity.can_author_course(course_id))
  with check (identity.can_author_course(course_id));

-- catalogue.course_moderation (audit of decisions; staff only, immutable in practice)
create policy course_moderation_staff_read on catalogue.course_moderation
  for select using (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));
create policy course_moderation_staff_insert on catalogue.course_moderation
  for insert with check (identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[]));

-- enrolment.enrolments
create policy enrolments_self_read on enrolment.enrolments
  for select using (account_id = auth.uid());
create policy enrolments_self_insert on enrolment.enrolments
  for insert with check (
    account_id = auth.uid()
    and source = 'free'
    and exists (
      select 1 from catalogue.courses c
      where c.id = course_id
        and c.access_type <> 'paid'
        and c.lifecycle_state = 'published'
        and c.moderation_state = 'approved'
    )
  );
create policy enrolments_self_update on enrolment.enrolments
  for update using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy enrolments_staff_read on enrolment.enrolments
  for select using (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]));

-- enrolment.entitlements (created by trusted server paths, never by the client)
create policy entitlements_self_read on enrolment.entitlements
  for select using (account_id = auth.uid());
create policy entitlements_admin_all on enrolment.entitlements
  for all using (identity.is_staff(array['admin']::identity.staff_role[]))
  with check (identity.is_staff(array['admin']::identity.staff_role[]));

-- enrolment.lesson_progress
create policy lesson_progress_self_read on enrolment.lesson_progress
  for select using (account_id = auth.uid());
create policy lesson_progress_self_insert on enrolment.lesson_progress
  for insert with check (account_id = auth.uid() and identity.has_entitlement(course_id));
create policy lesson_progress_self_update on enrolment.lesson_progress
  for update using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy lesson_progress_staff_read on enrolment.lesson_progress
  for select using (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]));

-- enrolment.course_progress
create policy course_progress_self_read on enrolment.course_progress
  for select using (account_id = auth.uid());
create policy course_progress_self_write on enrolment.course_progress
  for insert with check (account_id = auth.uid());
create policy course_progress_self_update on enrolment.course_progress
  for update using (account_id = auth.uid()) with check (account_id = auth.uid());
create policy course_progress_staff_read on enrolment.course_progress
  for select using (identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]));

-- admin.settings
create policy settings_staff_read on admin.settings
  for select using (identity.is_staff(array['admin', 'course_manager', 'finance']::identity.staff_role[]));
create policy settings_admin_write on admin.settings
  for all using (identity.is_staff(array['admin']::identity.staff_role[]))
  with check (identity.is_staff(array['admin']::identity.staff_role[]));

-- admin.audit_log (read by staff; written only by trusted server code)
create policy audit_log_staff_read on admin.audit_log
  for select using (identity.is_staff(array['admin', 'finance']::identity.staff_role[]));

-- Schema grants. Supabase roles exist in hosted environments; the guards keep the migration
-- runnable against a bare PostgreSQL instance used for local verification.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema identity, instructor, catalogue, enrolment, admin to authenticated';
    execute 'grant select, insert, update, delete on all tables in schema identity to authenticated';
    execute 'grant select, insert, update, delete on all tables in schema instructor to authenticated';
    execute 'grant select, insert, update, delete on all tables in schema catalogue to authenticated';
    execute 'grant select, insert, update, delete on all tables in schema enrolment to authenticated';
    execute 'grant select, insert, update on all tables in schema admin to authenticated';
    -- Audit history is not writable by application users.
    execute 'revoke update, delete on admin.audit_log from authenticated';
    execute 'revoke insert on admin.audit_log from authenticated';
    execute 'revoke update, delete on catalogue.course_moderation from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema catalogue to anon';
    execute 'grant select on catalogue.categories, catalogue.courses, catalogue.chapters, catalogue.lessons to anon';
  end if;
end $$;
