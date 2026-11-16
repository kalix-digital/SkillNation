-- 0011 public catalogue helpers
--
-- Sorting by "popular" needs enrolment volume, but enrolment rows are private and RLS correctly
-- hides them from anonymous callers. This function returns only a count, never a row, so ranking
-- works without widening access to who enrolled in what.

create or replace function catalogue.enrolment_count(p_course uuid)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::int
  from enrolment.enrolments e
  where e.course_id = p_course and e.status <> 'cancelled';
$$;

revoke all on function catalogue.enrolment_count(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function catalogue.enrolment_count(uuid) to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.enrolment_count(uuid) to authenticated';
  end if;
end $$;
