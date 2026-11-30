-- P10-5 slice E: re-review after a structural edit (SN-FS-CM-001 F18, SN-BR-305; SN-CMS-001 D12).
--
-- The schema holds one curriculum, so an edited published course cannot keep serving the approved
-- version while the edit is reviewed. The Product Owner's answer of 30 November 2026 (Q1, D12) is that
-- a structural edit returns the course to `submitted` + `pending`, and the existing
-- `published and approved` gate removes it from the catalogue until it is approved and published
-- again. This function is that transition: one security-definer entry point, actor from `auth.uid()`,
-- the course's own author as the only caller, the audit row and the reviewers' notices in the same
-- transaction, exactly as `catalogue.submit_course` does for a first submission.
--
-- Metadata edits are not re-reviewed (F18 allows them on a published course) and never call this.

create or replace function catalogue.reopen_course_review(p_course uuid)
returns catalogue.courses
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row catalogue.courses;
  v_before jsonb;
  v_owner text;
  v_staff uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- The same helper `courses_author_update` uses: the owner instructor, or staff on a platform
  -- course. Another instructor, a learner, a pending applicant and `anon` are refused before the row
  -- is read.
  if not identity.can_author_course(p_course) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_row from catalogue.courses where id = p_course for update;

  if not found or v_row.deleted_at is not null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- Only an approved course can go back for review: a published one, or one already submitted and
  -- approved but not yet published. Anything else is a state the caller should not be asking about —
  -- a first submission is `submit_course`'s job, and a pending course is already in the queue.
  if v_row.moderation_state <> 'approved'
     or v_row.lifecycle_state not in ('published', 'submitted') then
    raise exception 'invalid_state' using errcode = '22023';
  end if;

  v_before := jsonb_build_object(
    'lifecycle', v_row.lifecycle_state,
    'moderation', v_row.moderation_state,
    'submittedAt', v_row.submitted_at
  );

  update catalogue.courses
  set lifecycle_state = 'submitted',
      moderation_state = 'pending',
      submitted_at = now()
  where id = v_row.id
  returning * into v_row;

  perform admin.record_course_audit(
    'course.rereview_requested',
    'catalogue.course',
    v_row.id::text,
    v_row.id,
    v_before,
    jsonb_build_object(
      'lifecycle', v_row.lifecycle_state,
      'moderation', v_row.moderation_state,
      'submittedAt', v_row.submitted_at
    )
  );

  select coalesce(p.display_name, 'An instructor') into v_owner
  from identity.profiles p
  where p.account_id = v_row.owner_account_id;

  -- F30's queue notice, in-app only: the daily digest carries the email (Q3, D14).
  for v_staff in
    select distinct ra.account_id
    from identity.role_assignments ra
    join identity.accounts a on a.id = ra.account_id
    where ra.role in ('moderator', 'course_manager', 'admin')
      and a.deleted_at is null
  loop
    perform catalogue.queue_course_notice(
      v_staff,
      'course_submitted@1',
      'course_submitted',
      'A course is back for review',
      v_row.title || ' by ' || coalesce(v_owner, 'an instructor')
        || ' was edited after publication and is in the review queue again.',
      '/admin/courses?lifecycle=submitted',
      jsonb_build_object(
        'courseId', v_row.id,
        'courseTitle', v_row.title,
        'ownerName', v_owner,
        'chapterCount', (select count(*) from catalogue.chapters ch where ch.course_id = v_row.id),
        'lessonCount', (select count(*) from catalogue.lessons l where l.course_id = v_row.id),
        'queueUrl', '/admin/courses?lifecycle=submitted'
      ),
      false
    );
  end loop;

  return v_row;
end;
$$;

revoke all on function catalogue.reopen_course_review(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.reopen_course_review(uuid) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function catalogue.reopen_course_review(uuid) from anon';
  end if;
end $$;
