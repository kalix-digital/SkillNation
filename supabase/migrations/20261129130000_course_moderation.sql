-- 0032 course moderation transitions (P10-5, SN-CMS-001 slice B)
--
-- Slice B is the server-side half of the review loop: an owner submits a complete course, a
-- reviewer records a decision with its reason, and the decision cannot exist without its history
-- row, its audit row and the owner's notice. Nothing here has a TypeScript caller yet (slice C
-- adds the two endpoints and the four templates), and nothing here is applied to the hosted
-- database (SN-CMS-001 §8).
--
-- Three facts shape this migration.
--
-- 1. The F12 checklist already exists once, in `modules/authoring/application/readiness.ts`, for
--    the editor. Submission must not trust a client payload, so `validate_course_readiness`
--    reproduces the same rule against the rows themselves and `submit_course` refuses with
--    `22023` and `detail = 'readiness'`. The TypeScript checklist stays the page's explanation; the
--    database is the authority. The two rules are kept identical on purpose, including the reading
--    that a `mixed` or `quiz` lesson has no content in R1 — neither is authorable (SN-CMS-001 D1,
--    `LessonKind`).
--
-- 2. `submitted_at` (G7) is what the review queue's age must be read from; `updated_at` moves on
--    every autosave. It is also the one new column that must join the G1 guard, or an instructor
--    could backdate or clear their own queue position by writing the table directly.
--
-- 3. Every transition is a security-definer function, following `instructor.submit_application` and
--    `instructor.decide_application` (SN-CMS-001 D1). Running as the owner is also what lets the
--    G1 trigger stand aside for the intended writer.
--
-- Product Owner question Q3 (submission notice: in-app only or also per-submission email) is not
-- answered. Slice B applies the plan's recommendation — in-app per submission, with the existing
-- daily digest carrying the email — through `p_send_email = false` on the submission notice only.
-- If the answer is "email too", that is one argument in `submit_course`.

-- ------------------------------------------------------------------ 1. queue age (G7)

alter table catalogue.courses
  add column if not exists submitted_at timestamptz;

-- The review queue reads submitted courses oldest first.
create index if not exists idx_courses_review_queue
  on catalogue.courses (submitted_at)
  where lifecycle_state = 'submitted' and deleted_at is null;

-- ------------------------------------------------------------------ 2. the guard covers it

-- `submitted_at` is written by `submit_course` and cleared by `decide_course`, never by a client.
create or replace function catalogue.guard_course_review_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.moderation_state <> 'none'
       and not identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
      raise exception 'course_review_columns_are_managed' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.lifecycle_state is distinct from old.lifecycle_state
     or new.moderation_state is distinct from old.moderation_state
     or new.published_at is distinct from old.published_at
     or new.archived_at is distinct from old.archived_at
     or new.submitted_at is distinct from old.submitted_at
     or new.owner_account_id is distinct from old.owner_account_id
     or new.owner_type is distinct from old.owner_type
     or new.deleted_at is distinct from old.deleted_at then
    if identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
      return new;
    end if;
    raise exception 'course_review_columns_are_managed' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function catalogue.guard_course_review_columns() from public;

-- ------------------------------------------------------------------ 3. notices (both channels)

-- Modelled on `instructor.queue_notice`, because a decision must not be recordable without its
-- notice and the outbox row belongs in the same transaction (SN-CMS-001 D8). Only the transition
-- functions below call it, so no application role holds EXECUTE.
create or replace function catalogue.queue_course_notice(
  p_account uuid,
  p_template text,
  p_kind text,
  p_title text,
  p_body text,
  p_link_path text,
  p_payload jsonb,
  p_send_email boolean default true
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
begin
  select a.email::text into v_email
  from identity.accounts a
  where a.id = p_account and a.deleted_at is null;

  if v_email is null then
    return;
  end if;

  if p_send_email then
    insert into notify.email_deliveries (account_id, template, recipient_hash, payload)
    values (
      p_account,
      p_template,
      encode(sha256(convert_to(lower(v_email), 'UTF8')), 'hex'),
      coalesce(p_payload, '{}'::jsonb)
    );
  end if;

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (p_account, p_kind, p_title, p_body, p_link_path);
end;
$$;

revoke all on function catalogue.queue_course_notice(uuid, text, text, text, text, text, jsonb, boolean)
  from public;

-- ------------------------------------------------------------------ 4. F12, in the database

-- The failing item travels in the exception's HINT under the same id the editor's checklist uses
-- (`readiness.ts`'s `ReadinessId`), so the API can name the field without parsing prose.
-- Title length and the paid-price rule are table constraints (`check (char_length(title) between 5
-- and 120)`, `courses_paid_needs_price`), so an existing row cannot break them and they are not
-- re-tested here.
create or replace function catalogue.validate_course_readiness(p_course uuid)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_course catalogue.courses;
  v_outcomes jsonb;
  v_outcome jsonb;
begin
  select * into v_course from catalogue.courses where id = p_course;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_outcomes := coalesce(v_course.outcomes, '[]'::jsonb);

  if jsonb_typeof(v_outcomes) <> 'array'
     or jsonb_array_length(v_outcomes) < 1
     or jsonb_array_length(v_outcomes) > 12 then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'outcomes';
  end if;

  for v_outcome in select * from jsonb_array_elements(v_outcomes) loop
    if jsonb_typeof(v_outcome) <> 'string'
       or btrim(v_outcome #>> '{}') = ''
       or char_length(v_outcome #>> '{}') > 120 then
      raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
        hint = 'outcomes';
    end if;
  end loop;

  if nullif(btrim(coalesce(v_course.thumbnail_path, '')), '') is null then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'thumbnail';
  end if;

  if not exists (select 1 from catalogue.chapters ch where ch.course_id = p_course) then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'chapters';
  end if;

  if exists (
    select 1
    from catalogue.chapters ch
    where ch.course_id = p_course
      and not exists (select 1 from catalogue.lessons l where l.chapter_id = ch.id)
  ) then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'chapter_lessons';
  end if;

  -- One rule per lesson type, matching `lessonHasContent`. `mixed` and `quiz` have no content model
  -- in R1 and are not authorable, so they are not ready.
  if exists (
    select 1
    from catalogue.lessons l
    where l.course_id = p_course
      and not (case l.lesson_type
        when 'video' then
          nullif(btrim(coalesce(l.media_asset_id, '')), '') is not null
        when 'text' then
          nullif(btrim(coalesce(l.body_markdown, '')), '') is not null
        when 'image' then
          nullif(btrim(coalesce(l.image_path, '')), '') is not null
        when 'resource' then
          nullif(btrim(coalesce(l.resource_path, '')), '') is not null
          and nullif(btrim(coalesce(l.resource_name, '')), '') is not null
        else false
      end)
  ) then
    raise exception 'course_not_ready' using errcode = '22023', detail = 'readiness',
      hint = 'lesson_content';
  end if;
end;
$$;

revoke all on function catalogue.validate_course_readiness(uuid) from public;

-- ------------------------------------------------------------------ 5. submit (F13, SN-API-049)

create or replace function catalogue.submit_course(p_course uuid)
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
  v_chapters int;
  v_lessons int;
  v_staff uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- The same helper `courses_author_update` uses: the owner instructor, or staff on a platform
  -- course. Anything else — another instructor, a learner, a pending applicant, a revoked
  -- instructor — is refused before the row is even read.
  if not identity.can_author_course(p_course) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_row from catalogue.courses where id = p_course for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- F13 starts at draft. A published course's re-review (F18) is slice E and Q1.
  if v_row.lifecycle_state <> 'draft' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;

  perform catalogue.validate_course_readiness(p_course);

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
    'course.submitted',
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

  select count(*) into v_chapters from catalogue.chapters ch where ch.course_id = v_row.id;
  select count(*) into v_lessons from catalogue.lessons l where l.course_id = v_row.id;

  -- F30's queue notice (SN-CMS-001 §5.5, Q3 taken as recommended): every reviewer sees it in-app;
  -- the daily digest carries the email.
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
      'A course is waiting for review',
      v_row.title || ' by ' || coalesce(v_owner, 'an instructor') || ' is in the review queue.',
      '/admin/courses?lifecycle=submitted',
      jsonb_build_object(
        'courseId', v_row.id,
        'courseTitle', v_row.title,
        'ownerName', v_owner,
        'chapterCount', v_chapters,
        'lessonCount', v_lessons,
        'queueUrl', '/admin/courses?lifecycle=submitted'
      ),
      false
    );
  end loop;

  return v_row;
end;
$$;

revoke all on function catalogue.submit_course(uuid) from public;

-- ------------------------------------------------------------------ 6. decide (F14, SN-API-104)

create or replace function catalogue.decide_course(
  p_course uuid,
  p_decision catalogue.moderation_decision,
  p_reason text default null,
  p_correlation text default null
)
returns catalogue.courses
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row catalogue.courses;
  v_before jsonb;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_moderation catalogue.moderation_state;
  v_lifecycle catalogue.course_lifecycle;
  v_action text;
  v_template text;
  v_kind text;
  v_title text;
  v_body text;
  v_reviewer text;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(array['moderator', 'course_manager', 'admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_row from catalogue.courses where id = p_course for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- SN-BR-209: nobody reviews their own course.
  if v_row.owner_account_id = v_actor then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Only a submitted course awaiting a decision can be decided.
  if v_row.lifecycle_state <> 'submitted' or v_row.moderation_state <> 'pending' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;

  -- SN-CMS-001 D3: a rejection or a change request returns the course to draft so its owner can
  -- edit it; approval leaves it submitted for an administrator to publish (D4).
  case p_decision
    when 'approve' then
      v_moderation := 'approved';
      v_lifecycle := 'submitted';
      v_action := 'course.approve';
      v_template := 'course_approved@1';
      v_kind := 'course_approved';
      v_title := 'Your course has been approved';
      v_body := 'Your course passed review and is ready to publish.';
    when 'reject' then
      v_moderation := 'rejected';
      v_lifecycle := 'draft';
      v_action := 'course.reject';
      v_template := 'course_rejected@1';
      v_kind := 'course_rejected';
      v_title := 'Your course was not approved';
      v_body := v_reason;
    else
      v_moderation := 'changes_requested';
      v_lifecycle := 'draft';
      v_action := 'course.request_changes';
      v_template := 'course_changes_requested@1';
      v_kind := 'course_changes_requested';
      v_title := 'We have asked for changes to your course';
      v_body := v_reason;
  end case;

  -- D6: 10-1000 characters are required to reject or request changes, and refused on approval.
  if v_moderation = 'approved' then
    if v_reason is not null then
      raise exception 'validation_failed' using errcode = '22023', detail = 'reason';
    end if;
  elsif v_reason is null or char_length(v_reason) < 10 or char_length(v_reason) > 1000 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'reason';
  end if;

  v_before := jsonb_build_object(
    'lifecycle', v_row.lifecycle_state,
    'moderation', v_row.moderation_state,
    'submittedAt', v_row.submitted_at
  );

  update catalogue.courses
  set lifecycle_state = v_lifecycle,
      moderation_state = v_moderation,
      submitted_at = null
  where id = v_row.id
  returning * into v_row;

  insert into catalogue.course_moderation (course_id, reviewer_id, decision, reason)
  values (v_row.id, v_actor, p_decision, v_reason);

  select coalesce(p.display_name, 'A reviewer') into v_reviewer
  from identity.profiles p
  where p.account_id = v_actor;

  perform admin.record_audit(
    v_action,
    'catalogue.course',
    v_row.id::text,
    v_before,
    jsonb_build_object(
      'lifecycle', v_row.lifecycle_state,
      'moderation', v_row.moderation_state,
      'decision', p_decision,
      'reason', v_reason,
      'reviewerId', v_actor
    ),
    p_correlation
  );

  perform catalogue.queue_course_notice(
    v_row.owner_account_id,
    v_template,
    v_kind,
    v_title,
    v_body,
    '/instructor/courses/' || v_row.id::text,
    jsonb_build_object(
      'courseId', v_row.id,
      'courseTitle', v_row.title,
      'decision', p_decision,
      'reason', v_reason,
      'reviewerName', v_reviewer,
      'moderation', v_row.moderation_state
    ),
    true
  );

  return v_row;
end;
$$;

revoke all on function catalogue.decide_course(uuid, catalogue.moderation_decision, text, text)
  from public;

-- ------------------------------------------------------------------ 7. grants

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.submit_course(uuid) to authenticated';
    execute 'grant execute on function catalogue.decide_course(uuid, catalogue.moderation_decision, text, text) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function catalogue.submit_course(uuid) from anon';
    execute 'revoke all on function catalogue.decide_course(uuid, catalogue.moderation_decision, text, text) from anon';
  end if;
end $$;
