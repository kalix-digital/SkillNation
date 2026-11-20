-- 0022 unpublish keeps entitlement (SN-FS-CM-F16, SN-FS-CM-F17)
--
-- Unpublishing or archiving a course removes it from the catalogue; it does not take the course away
-- from the learners already entitled to it. The policy helper used to require
-- `lifecycle_state = 'published'` for every learner, so the app's own gate could allow an entitled
-- reader while RLS still hid the row — the lesson page then answered "not found" instead of the
-- lesson. The entitled branch below is therefore independent of the lifecycle, and the published
-- branch keeps governing previews and first-time readers.
--
-- The verification gate is unchanged: an unverified account cannot read a lesson body even when it
-- holds an entitlement (SN-MOD-002 s2, rls_smoke.sql).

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
        -- Retained entitlement: the course row and its chapters stay readable to the learners who
        -- already hold it. The catalogue itself filters on `lifecycle_state = 'published'`, so an
        -- unpublished course does not reappear in any listing.
        or (identity.email_verified() and identity.has_entitlement(c.id))
        or (c.lifecycle_state = 'published' and c.moderation_state = 'approved')
      )
  );
$$;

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
        -- Retained entitlement: unpublish and archive do not revoke what a learner already holds.
        or (identity.email_verified() and identity.has_entitlement(c.id))
        -- Previews still need a live course; the catalogue decision stays with the lifecycle.
        or (
          c.lifecycle_state = 'published'
          and c.moderation_state = 'approved'
          and identity.email_verified()
          and ch.is_preview
        )
      )
  );
$$;
