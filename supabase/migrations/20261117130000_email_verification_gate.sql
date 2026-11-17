-- 0020 email verification gate
--
-- PRD US-02 ("unverified users cannot access protected areas") and SN-MOD-002 s2 ("email verification
-- required before protected actions") were only visible in the UI: the actor carried an
-- `emailVerified` flag, but enrolment and lesson reads never checked it. This migration puts the rule
-- in the database as well, so the API is not the only guard:
--
--   * `identity.email_verified()` is the single definition of the check.
--   * `identity.can_read_lesson()` refuses lesson bodies to an unverified learner even when a stale
--     entitlement exists (SN-RSK-004 defence in depth).
--   * `enrolment.enrol_free()` refuses to create an enrolment or entitlement for an unverified
--     account, which is the "protected action" the onboarding journey gates.
--
-- Staff and course owners keep their authoring reads: authoring is not the learner protected action,
-- and those branches are checked before the learner branch.

create or replace function identity.email_verified()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from identity.accounts a
    where a.id = auth.uid()
      and a.email_verified_at is not null
  );
$$;

revoke all on function identity.email_verified() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function identity.email_verified() to authenticated';
  end if;
end $$;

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
          and identity.email_verified()
          and (identity.has_entitlement(c.id) or ch.is_preview)
        )
      )
  );
$$;

create or replace function enrolment.enrol_free(p_course uuid)
returns table (enrolment_id uuid, entitlement_id uuid, already_enrolled boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_account_status identity.account_status;
  v_course catalogue.courses;
  v_enrolment uuid;
  v_entitlement uuid;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- SN-BR-106: a suspended account cannot enrol.
  select a.status into v_account_status from identity.accounts a where a.id = v_account;
  if v_account_status is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if v_account_status <> 'active' then
    raise exception 'account_inactive' using errcode = '42501';
  end if;

  -- PRD US-02 / SN-MOD-002 s2: enrolment is a protected action, so the address must be verified.
  if not identity.email_verified() then
    raise exception 'email_unverified' using errcode = '42501';
  end if;

  select * into v_course
  from catalogue.courses c
  where c.id = p_course and c.deleted_at is null;

  if not found then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  if v_course.lifecycle_state <> 'published' or v_course.moderation_state <> 'approved' then
    raise exception 'course_not_published' using errcode = 'P0001';
  end if;

  -- Paid courses need a purchase and referral unlocks belong to R4; neither grants here.
  if v_course.access_type <> 'free' then
    raise exception 'entitlement_required' using errcode = '42501';
  end if;

  select e.id into v_enrolment
  from enrolment.enrolments e
  where e.account_id = v_account
    and e.course_id = p_course
    and e.status <> 'cancelled';

  if v_enrolment is null then
    insert into enrolment.enrolments (account_id, course_id, status, source, last_activity_at)
    values (v_account, p_course, 'active', 'free', now())
    returning id into v_enrolment;
    already_enrolled := false;
  else
    already_enrolled := true;
  end if;

  select en.id into v_entitlement
  from enrolment.entitlements en
  where en.account_id = v_account
    and en.course_id = p_course
    and en.revoked_at is null;

  if v_entitlement is null then
    insert into enrolment.entitlements (account_id, course_id, source)
    values (v_account, p_course, 'free')
    returning id into v_entitlement;
  end if;

  -- Seed the projection so the dashboard has a total before the first completion.
  perform enrolment.refresh_course_progress(v_account, p_course);

  enrolment_id := v_enrolment;
  entitlement_id := v_entitlement;
  return next;
end;
$$;

revoke all on function enrolment.enrol_free(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function enrolment.enrol_free(uuid) to authenticated';
  end if;
end $$;
