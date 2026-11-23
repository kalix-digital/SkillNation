-- Instructor dashboard read path (P10-2, SN-IAD-001 §4).
--
-- SN-FS-IM-001 F09/F10 scope the instructor's analytics and student list to courses they own
-- (SN-BR-203), but `enrolment.enrolments` and `enrolment.course_progress` are readable only by the
-- learner who owns the row and by admin/course_manager (`enrolments_staff_read`,
-- `course_progress_staff_read`). Widening those policies would expose two busy tables to every
-- reader; the projections below put the ownership filter in one reviewable place instead, the same
-- shape `instructor.public_profile` already uses.
--
-- Every function filters `owner_account_id = auth.uid()` itself. No identifier that selects the
-- owner arrives from the client, so passing another instructor's course id returns no rows rather
-- than their learners.

-- The gate every read below calls first. An applicant, a revoked instructor and a plain learner all
-- fail it; `42501` is what the adapter maps to `instructor_not_approved` (SN-IAD-001 §7).
create or replace function instructor.require_approved()
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from instructor.instructor_profiles ip
    where ip.account_id = auth.uid()
      and ip.status = 'approved'
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

-- GET /api/v1/instructor/courses (SN-API-042, SN-FS-IM-F09). One row per owned, non-deleted course,
-- with the figures the dashboard and the course list show. Enrolment counts exclude cancelled rows
-- and completions are the enrolments that reached `completed_at`.
create or replace function instructor.my_courses()
returns table (
  id uuid,
  slug text,
  title text,
  lifecycle text,
  moderation text,
  published_at timestamptz,
  updated_at timestamptz,
  lessons int,
  learners int,
  completions int,
  average_percent int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform instructor.require_approved();

  return query
  select c.id,
         c.slug,
         c.title,
         c.lifecycle_state::text,
         c.moderation_state::text,
         c.published_at,
         c.updated_at,
         (select count(*)::int
            from catalogue.lessons l
           where l.course_id = c.id and l.is_published),
         (select count(*)::int
            from enrolment.enrolments e
           where e.course_id = c.id and e.status <> 'cancelled'),
         (select count(*)::int
            from enrolment.enrolments e
           where e.course_id = c.id
             and e.status <> 'cancelled'
             and e.completed_at is not null),
         coalesce((select round(avg(cp.percent))::int
                     from enrolment.course_progress cp
                     join enrolment.enrolments e
                       on e.account_id = cp.account_id
                      and e.course_id = cp.course_id
                    where cp.course_id = c.id
                      and e.status <> 'cancelled'), 0)
    from catalogue.courses c
   where c.owner_account_id = auth.uid()
     and c.owner_type = 'instructor'
     and c.deleted_at is null
   order by c.updated_at desc, c.title asc;
end;
$$;

-- GET /api/v1/instructor/analytics (SN-API-051, SN-FR-057). One jsonb object over the owned courses:
-- course totals, the distinct learners (a learner enrolled in two owned courses counts once), the
-- completions and the average progress across those learners. Revenue and ratings are R3/R4 data and
-- are deliberately absent (SN-IAD-001 §6 D2/D6).
create or replace function instructor.my_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_courses int;
  v_published int;
  v_learners int;
  v_completions int;
  v_average int;
begin
  perform instructor.require_approved();

  select count(*)::int,
         count(*) filter (where c.lifecycle_state = 'published')::int
    into v_courses, v_published
    from catalogue.courses c
   where c.owner_account_id = auth.uid()
     and c.owner_type = 'instructor'
     and c.deleted_at is null;

  select count(distinct e.account_id)::int,
         count(*) filter (where e.completed_at is not null)::int,
         coalesce(round(avg(cp.percent))::int, 0)
    into v_learners, v_completions, v_average
    from catalogue.courses c
    join enrolment.enrolments e
      on e.course_id = c.id
     and e.status <> 'cancelled'
    left join enrolment.course_progress cp
      on cp.account_id = e.account_id
     and cp.course_id = c.id
   where c.owner_account_id = auth.uid()
     and c.owner_type = 'instructor'
     and c.deleted_at is null;

  return jsonb_build_object(
    'courses', coalesce(v_courses, 0),
    'published', coalesce(v_published, 0),
    'learners', coalesce(v_learners, 0),
    'completions', coalesce(v_completions, 0),
    'averagePercent', coalesce(v_average, 0)
  );
end;
$$;

-- SN-FS-IM-F10: the learners enrolled in owned courses, with a progress figure and nothing else.
-- The display name is what makes a row identifiable; the address, phone and any lesson-level history
-- are not in the projection (SN-UIS-001 §7, "no personal contact details").
create or replace function instructor.my_students(p_course uuid default null, p_limit int default 200)
returns table (
  course_id uuid,
  course_title text,
  learner text,
  percent int,
  enrolled_at timestamptz,
  completed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform instructor.require_approved();

  if p_limit < 1 or p_limit > 500 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'limit';
  end if;

  return query
  select c.id,
         c.title,
         coalesce(p.display_name, 'Learner'),
         coalesce(cp.percent, 0),
         e.enrolled_at,
         e.completed_at
    from catalogue.courses c
    join enrolment.enrolments e
      on e.course_id = c.id
     and e.status <> 'cancelled'
    left join enrolment.course_progress cp
      on cp.account_id = e.account_id
     and cp.course_id = c.id
    left join identity.profiles p
      on p.account_id = e.account_id
   where c.owner_account_id = auth.uid()
     and c.owner_type = 'instructor'
     and c.deleted_at is null
     and (p_course is null or c.id = p_course)
   order by e.enrolled_at desc, c.title asc, e.account_id asc
   limit p_limit;
end;
$$;

-- Grants: `authenticated` only. The applicant, revoked and learner refusals are the function's own
-- guard, so a caller without an approved profile gets 42501 rather than an empty answer.
revoke all on function instructor.require_approved() from public;
revoke all on function instructor.require_approved() from anon;
revoke all on function instructor.require_approved() from authenticated;

revoke all on function instructor.my_courses() from public;
revoke all on function instructor.my_courses() from anon;
revoke all on function instructor.my_courses() from authenticated;
grant execute on function instructor.my_courses() to authenticated;

revoke all on function instructor.my_analytics() from public;
revoke all on function instructor.my_analytics() from anon;
revoke all on function instructor.my_analytics() from authenticated;
grant execute on function instructor.my_analytics() to authenticated;

revoke all on function instructor.my_students(uuid, int) from public;
revoke all on function instructor.my_students(uuid, int) from anon;
revoke all on function instructor.my_students(uuid, int) from authenticated;
grant execute on function instructor.my_students(uuid, int) to authenticated;
