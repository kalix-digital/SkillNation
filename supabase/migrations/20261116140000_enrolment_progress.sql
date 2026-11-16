-- 0014 enrolment and progress
--
-- SN-FS-SM-F02 requires enrolment and its entitlement to be created atomically for a free course.
-- The client cannot be trusted with that pair, and `enrolment.entitlements` deliberately has no
-- insert policy for learners (SN-DBD-001 s12), so the write happens inside a SECURITY DEFINER
-- function that reads the caller from auth.uid() and never from an argument.
--
-- Progress rules come from SN-DBD-001 s6.3/s6.4 and SN-FS-SM s11: position writes are cheap and
-- must not recompute the projection, so the trigger only recomputes when completion changed.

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

-- Access decision for a lesson, resolvable before any row-level security hides the row. The caller
-- needs to tell 403 apart from 404 (SN-API-001 s4.3), and RLS alone can only return "no rows".
create or replace function catalogue.lesson_gate(p_course uuid, p_lesson uuid)
returns table (
  is_preview boolean,
  is_published boolean,
  entitled boolean,
  course_published boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select ch.is_preview,
         l.is_published,
         identity.has_entitlement(l.course_id),
         (c.lifecycle_state = 'published'
           and c.moderation_state = 'approved'
           and c.deleted_at is null)
  from catalogue.lessons l
  join catalogue.chapters ch on ch.id = l.chapter_id
  join catalogue.courses c on c.id = l.course_id
  where l.id = p_lesson and l.course_id = p_course;
$$;

revoke all on function catalogue.lesson_gate(uuid, uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.lesson_gate(uuid, uuid) to authenticated';
  end if;
end $$;

-- Progress changes: touch activity always, recompute only when completion actually changed.
create or replace function enrolment.on_lesson_progress_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid;
  v_course uuid;
  v_recompute boolean := false;
  v_percent int;
begin
  -- Only completion changes can alter the projection. A position save creates a lesson_progress
  -- row with completed_at null, and recomputing on that insert would make every playback tick
  -- recompute the whole course (SN-FS-SM s11).
  if tg_op = 'DELETE' then
    v_account := old.account_id;
    v_course := old.course_id;
    v_recompute := old.completed_at is not null;
  else
    v_account := new.account_id;
    v_course := new.course_id;
    if tg_op = 'INSERT' then
      v_recompute := new.completed_at is not null;
    else
      v_recompute := new.completed_at is distinct from old.completed_at;
    end if;
  end if;

  -- Deleting an account or a course cascades into lesson_progress. By the time this fires the parent
  -- row is gone, and recomputing would insert a projection whose foreign key no longer exists.
  if not exists (select 1 from identity.accounts a where a.id = v_account)
     or not exists (select 1 from catalogue.courses c where c.id = v_course) then
    return null;
  end if;

  if v_recompute then
    perform enrolment.refresh_course_progress(v_account, v_course);
  end if;

  -- SN-FS-SM s11: resumption depends on last activity, so every write refreshes it.
  update enrolment.enrolments e
  set last_activity_at = now()
  where e.account_id = v_account
    and e.course_id = v_course
    and e.status <> 'cancelled';

  if v_recompute then
    select cp.percent into v_percent
    from enrolment.course_progress cp
    where cp.account_id = v_account and cp.course_id = v_course;

    -- SN-FS-SM s6.1: the enrolment completes with the course, and reopens if new lessons appear.
    if v_percent = 100 then
      update enrolment.enrolments e
      set status = 'completed', completed_at = coalesce(e.completed_at, now())
      where e.account_id = v_account
        and e.course_id = v_course
        and e.status = 'active';
    elsif v_percent is not null then
      update enrolment.enrolments e
      set status = 'active', completed_at = null
      where e.account_id = v_account
        and e.course_id = v_course
        and e.status = 'completed';
    end if;
  end if;

  return null;
end;
$$;
