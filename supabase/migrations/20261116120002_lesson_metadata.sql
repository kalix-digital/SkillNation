-- 0012 lesson metadata for the public curriculum
--
-- SN-UIS-001 s3.3 requires the course page to list every lesson title with a lock icon. Row-level
-- security alone cannot express "you may see this row's title but not its body", so anonymous
-- callers get column-level grants for metadata only. Content columns stay ungranted, which means a
-- locked lesson cannot be read even with a direct query.
--
-- Entitled readers keep the row-level policy and are granted every column as `authenticated`.

drop policy if exists lessons_read on catalogue.lessons;

create policy lessons_read_entitled on catalogue.lessons
  for select to authenticated
  using (identity.can_read_lesson(id));

create policy lessons_public_metadata on catalogue.lessons
  for select to anon
  using (
    exists (
      select 1
      from catalogue.courses c
      where c.id = lessons.course_id
        and c.lifecycle_state = 'published'
        and c.moderation_state = 'approved'
        and c.deleted_at is null
    )
  );

revoke select on catalogue.lessons from anon;

grant select (id, chapter_id, course_id, title, lesson_type, position, duration_seconds, is_published)
  on catalogue.lessons to anon;
