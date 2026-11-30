-- P10-5 slice D: the owner's copy of the reviewer's note (SN-FS-CM-001 F13/F14, SN-CMS-001 §5.6).
--
-- `catalogue.course_moderation` was staff-read only, so a course returned for changes could not show
-- its owner the reason in the editor even though the decision wrote it. This policy adds exactly the
-- owner's rows: an account may read the decisions recorded against a course it owns. The staff policy
-- stays as it is, and no write is granted — a decision still comes only from `catalogue.decide_course`,
-- which is security definer and inserts as its owner.

create policy course_moderation_owner_read on catalogue.course_moderation
  for select using (
    exists (
      select 1
      from catalogue.courses c
      where c.id = course_moderation.course_id
        and c.owner_account_id = auth.uid()
    )
  );
