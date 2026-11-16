-- 0010 anonymous read of public instructor identity
--
-- The catalogue lists the instructor's display name and profile slug. Anonymous callers need SELECT
-- on those two tables to perform the join; row visibility stays governed by the existing policies
-- (approved instructor profiles only, and profiles belonging to those instructors).

grant usage on schema instructor to anon;
grant usage on schema identity to anon;

grant select on instructor.instructor_profiles to anon;
grant select on identity.profiles to anon;
