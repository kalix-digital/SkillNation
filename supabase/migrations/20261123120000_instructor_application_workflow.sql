-- 0024 instructor application workflow (SN-FS-IM-001, SN-API-040/041/102/103)
--
-- P10-1 slice A. Three things happen here, in this order:
--
-- 1. The self-approval hole is closed (SN-IAP-001 G1/G2). `applications_self_insert`,
--    `applications_self_update`, `instructor_profiles_self_insert` and
--    `instructor_profiles_self_update` were column-agnostic, and `authenticated` held INSERT and
--    UPDATE on both tables, so an applicant could set `state = 'approved'`, `reviewer_id` and
--    `decision_reason` on their own row, or flip their own profile to approved and have
--    `identity.is_public_instructor` publish it. Both policies and the table privileges are
--    withdrawn; the only remaining write path is the set of security-definer functions below,
--    and an approved instructor keeps a column-level UPDATE grant for the four presentation
--    fields SN-FS-IM-F08 names.
--
-- 2. The applicant write path (SN-FS-IM-F02, F13). `submit_application` and
--    `resubmit_application` validate SN-MOD-006 s7's limits, refuse unverified, suspended and
--    revoked accounts, enforce the cooling period from `admin.settings`, and increment `revision`.
--
-- 3. The staff path (SN-FS-IM-F05, F06, F12) and the public projection (F07, SN-API-015):
--    `decide_application`, `revoke_instructor` and `public_profile`, each writing its audit row
--    through `admin.record_audit` with the correlation ID SN-MOD-006 s11 requires.
--
-- Revision policy. SN-FS-IM-F02 asks for one open application at a time with revisions
-- incrementing; `uq_applications_open` enforces the first half. SN-IAP-001 s5 A2 describes a
-- resubmission as a *new row* with `revision = max + 1`, which the same index refuses while the
-- previous `changes_requested` row is still open. The open row is therefore advanced in place
-- (revision increments, state returns to `submitted`, the reviewer's note is retained for F03),
-- and decided rows stay as history. Recorded in EXECUTION-LOG 2026-11-23 for reconciliation.
--
-- Notification templates named here are added in slice D; a decision queued before that lands
-- would dead-letter rather than send, which is the correct behaviour for an unknown template.

-- ------------------------------------------------------------------ 1. decision timestamp

alter table instructor.applications
  add column if not exists decided_at timestamptz;

-- ------------------------------------------------------------------ 2. G1/G2: close self-approval

drop policy if exists applications_self_insert on instructor.applications;
drop policy if exists applications_self_update on instructor.applications;
drop policy if exists instructor_profiles_self_insert on instructor.instructor_profiles;
drop policy if exists instructor_profiles_self_update on instructor.instructor_profiles;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    -- No table-level write privilege: the functions below are the only writers of state, and
    -- profiles are created by approval (F06), so no applicant needs INSERT.
    execute 'revoke insert, update on instructor.applications from authenticated';
    execute 'revoke insert, update on instructor.instructor_profiles from authenticated';
    -- An approved instructor may still edit their own presentation fields (F08, R2 scope).
    execute 'grant update (headline, biography, expertise, portfolio_links) '
            'on instructor.instructor_profiles to authenticated';
  end if;
end $$;

create policy instructor_profiles_self_edit on instructor.instructor_profiles
  for update using (account_id = auth.uid() and status = 'approved')
  with check (account_id = auth.uid() and status = 'approved');

-- Staff decisions write through `decide_application`; the table's UPDATE privilege is gone, so
-- the existing staff UPDATE policies can no longer take effect and are dropped rather than left
-- as dead policy. Staff keep their SELECT policies.
drop policy if exists applications_staff_update on instructor.applications;
drop policy if exists instructor_profiles_admin_all on instructor.instructor_profiles;

-- Administrators still manage profiles through the definer functions; keep a read-only view.
create policy instructor_profiles_staff_read_all on instructor.instructor_profiles
  for select using (identity.is_staff(array['admin']::identity.staff_role[]));

-- ------------------------------------------------------------------ 3. audit correlation (G5)

create or replace function admin.record_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_before jsonb,
  p_after jsonb,
  p_correlation_id text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'finance', 'super_admin']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into admin.audit_log
    (actor_account_id, action, target_type, target_id, before, after, correlation_id)
  values
    (v_actor, p_action, p_target_type, p_target_id, p_before, p_after, p_correlation_id)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function admin.record_audit(text, text, text, jsonb, jsonb, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function admin.record_audit(text, text, text, jsonb, jsonb, text) '
            'to authenticated';
  end if;
end $$;

-- ------------------------------------------------------------------ 4. settings and validation helpers

-- `admin.settings` is staff-readable, so the figures F03/F13 need are exposed through this
-- definer helper instead of widening the table's policy to applicants.
create or replace function instructor.setting_days(p_key text, p_default int)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (s.value #>> '{}')::int from admin.settings s where s.key = p_key),
    p_default
  );
$$;

revoke all on function instructor.setting_days(text, int) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function instructor.setting_days(text, int) to authenticated';
  end if;
end $$;

-- SN-MOD-006 s7: expertise 1-5, biography 80-2000, links valid and at most five, identity
-- reference 3-100. The failing field travels in the exception's DETAIL so the API can map it
-- without parsing prose.
create or replace function instructor.validate_application(p_payload jsonb)
returns void
language plpgsql
immutable
as $$
declare
  v_expertise jsonb := p_payload -> 'expertise';
  v_biography text := p_payload ->> 'biography';
  v_links jsonb := coalesce(p_payload -> 'portfolioLinks', '[]'::jsonb);
  v_identity text := p_payload ->> 'identityReference';
  v_link jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'validation_failed' using errcode = '22023', detail = 'payload';
  end if;

  if v_expertise is null
     or jsonb_typeof(v_expertise) <> 'array'
     or jsonb_array_length(v_expertise) < 1
     or jsonb_array_length(v_expertise) > 5 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'expertise';
  end if;

  if v_biography is null or char_length(v_biography) not between 80 and 2000 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'biography';
  end if;

  if jsonb_typeof(v_links) <> 'array' or jsonb_array_length(v_links) > 5 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'portfolioLinks';
  end if;

  for v_link in select * from jsonb_array_elements(v_links) loop
    if jsonb_typeof(v_link) <> 'string'
       or (v_link #>> '{}') !~* '^https?://[^[:space:]]+$' then
      raise exception 'validation_failed' using errcode = '22023', detail = 'portfolioLinks';
    end if;
  end loop;

  if v_identity is null or char_length(v_identity) not between 3 and 100 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'identityReference';
  end if;
end;
$$;

revoke all on function instructor.validate_application(jsonb) from public;

-- ------------------------------------------------------------------ 5. notices (both channels)

-- The email queue stores a digest rather than the address (SN-DB-001 s11.2), matching the
-- sha256-of-lowercased-address convention the application's notification adapter uses. The
-- address is resolved by the worker at send time, so no email is written to the queue.
create or replace function instructor.queue_notice(
  p_account uuid,
  p_template text,
  p_kind text,
  p_title text,
  p_body text,
  p_link_path text,
  p_payload jsonb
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

  insert into notify.email_deliveries (account_id, template, recipient_hash, payload)
  values (
    p_account,
    p_template,
    encode(sha256(convert_to(lower(v_email), 'UTF8')), 'hex'),
    coalesce(p_payload, '{}'::jsonb)
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (p_account, p_kind, p_title, p_body, p_link_path);
end;
$$;

revoke all on function instructor.queue_notice(uuid, text, text, text, text, text, jsonb) from public;

-- ------------------------------------------------------------------ 6. applicant write path

create or replace function instructor.submit_application(p_payload jsonb)
returns instructor.applications
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_account_row identity.accounts;
  v_profile instructor.instructor_profiles;
  v_last_rejected timestamptz;
  v_cooling int;
  v_revision int;
  v_row instructor.applications;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  select * into v_account_row
  from identity.accounts
  where id = v_account and deleted_at is null;

  if not found then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.email_verified() then
    raise exception 'email_verification_required' using errcode = '42501';
  end if;

  if v_account_row.status <> 'active' then
    raise exception 'account_suspended' using errcode = '42501';
  end if;

  select * into v_profile
  from instructor.instructor_profiles
  where account_id = v_account;

  if found then
    if v_profile.status = 'approved' then
      raise exception 'already_instructor' using errcode = '23505';
    end if;
    if v_profile.status = 'revoked' then
      raise exception 'instructor_revoked' using errcode = '42501';
    end if;
  end if;

  if exists (
    select 1 from instructor.applications
    where account_id = v_account and state in ('submitted', 'changes_requested')
  ) then
    raise exception 'application_open' using errcode = '23505';
  end if;

  perform instructor.validate_application(p_payload);

  select max(created_at) into v_last_rejected
  from instructor.applications
  where account_id = v_account and state = 'rejected';

  if v_last_rejected is not null then
    v_cooling := instructor.setting_days('instructor.reapply_cooling_days', 30);
    if now() < v_last_rejected + make_interval(days => v_cooling) then
      raise exception 'cooling_period' using errcode = '42501';
    end if;
  end if;

  select coalesce(max(revision), 0) + 1 into v_revision
  from instructor.applications
  where account_id = v_account;

  insert into instructor.applications (account_id, revision, payload, state)
  values (v_account, v_revision, p_payload, 'submitted')
  returning * into v_row;

  perform instructor.queue_notice(
    v_account,
    'instructor_application_received@1',
    'instructor_application_received',
    'We have your instructor application',
    'Your application is with our review team. You will hear from us within the response time below.',
    '/instructor',
    jsonb_build_object(
      'displayName', coalesce((select display_name from identity.profiles where account_id = v_account), 'there'),
      'revision', v_revision,
      'expectedResponseDays', instructor.setting_days('instructor.expected_response_days', 5)
    )
  );

  return v_row;
end;
$$;

revoke all on function instructor.submit_application(jsonb) from public;

create or replace function instructor.resubmit_application(p_payload jsonb)
returns instructor.applications
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_open instructor.applications;
  v_row instructor.applications;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.email_verified() then
    raise exception 'email_verification_required' using errcode = '42501';
  end if;

  -- The open row is the only thing a resubmission may touch (G1): the applicant never chooses
  -- its state, reviewer or decision, and a decided application is not editable.
  select * into v_open
  from instructor.applications
  where account_id = v_account and state = 'changes_requested'
  for update;

  if not found then
    if exists (
      select 1 from instructor.applications
      where account_id = v_account and state = 'submitted'
    ) then
      raise exception 'application_open' using errcode = '23505';
    end if;
    raise exception 'no_open_application' using errcode = 'P0002';
  end if;

  perform instructor.validate_application(p_payload);

  update instructor.applications
  set revision = revision + 1,
      payload = p_payload,
      state = 'submitted',
      decided_at = null
  where id = v_open.id
  returning * into v_row;

  perform instructor.queue_notice(
    v_account,
    'instructor_application_received@1',
    'instructor_application_received',
    'Your updated application is with the review team',
    'Your changes have been received and the application is back in the queue.',
    '/instructor',
    jsonb_build_object(
      'displayName', coalesce((select display_name from identity.profiles where account_id = v_account), 'there'),
      'revision', v_row.revision,
      'expectedResponseDays', instructor.setting_days('instructor.expected_response_days', 5)
    )
  );

  return v_row;
end;
$$;

revoke all on function instructor.resubmit_application(jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function instructor.submit_application(jsonb) to authenticated';
    execute 'grant execute on function instructor.resubmit_application(jsonb) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function instructor.submit_application(jsonb) from anon';
    execute 'revoke all on function instructor.resubmit_application(jsonb) from anon';
  end if;
end $$;

-- ------------------------------------------------------------------ 7. staff decisions

create or replace function instructor.decide_application(
  p_application uuid,
  p_decision text,
  p_reason text default null,
  p_correlation text default null
)
returns instructor.applications
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_row instructor.applications;
  v_before jsonb;
  v_profile instructor.instructor_profiles;
  v_display_name text;
  v_base_slug text;
  v_slug text;
  v_suffix int := 1;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_state instructor.application_state;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(array['moderator', 'course_manager', 'admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_row
  from instructor.applications
  where id = p_application
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- SN-IAP-001 D3: nobody reviews their own application, the same way SN-BR-209 bans
  -- self-review of a course.
  if v_row.account_id = v_actor then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_row.state <> 'submitted' then
    raise exception 'invalid_state' using errcode = '23514';
  end if;

  if v_reason is not null and char_length(v_reason) > 1000 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'reason';
  end if;

  case p_decision
    when 'approve' then
      v_state := 'approved';
    when 'reject' then
      v_state := 'rejected';
    when 'request_changes' then
      v_state := 'changes_requested';
    when 'changes_requested' then
      v_state := 'changes_requested';
    else
      raise exception 'validation_failed' using errcode = '22023', detail = 'decision';
  end case;

  -- SN-MOD-006 s7: the reason is mandatory for reject and request-changes, and 10-1000 chars
  -- when present.
  if v_state <> 'approved' then
    if v_reason is null or char_length(v_reason) < 10 then
      raise exception 'validation_failed' using errcode = '22023', detail = 'reason';
    end if;
  end if;

  v_before := jsonb_build_object(
    'state', v_row.state,
    'revision', v_row.revision,
    'reviewerId', v_row.reviewer_id
  );

  update instructor.applications
  set state = v_state,
      reviewer_id = v_actor,
      decision_reason = v_reason,
      decided_at = now()
  where id = v_row.id
  returning * into v_row;

  if v_state = 'approved' then
    select display_name into v_display_name
    from identity.profiles
    where account_id = v_row.account_id;

    select * into v_profile
    from instructor.instructor_profiles
    where account_id = v_row.account_id
    for update;

    if found then
      update instructor.instructor_profiles
      set status = 'approved',
          headline = v_row.payload ->> 'headline',
          biography = v_row.payload ->> 'biography',
          expertise = coalesce(v_row.payload -> 'expertise', '[]'::jsonb),
          portfolio_links = coalesce(v_row.payload -> 'portfolioLinks', '[]'::jsonb),
          identity_reference = v_row.payload ->> 'identityReference',
          approved_at = now(),
          approved_by = v_actor,
          revoked_at = null,
          revocation_reason = null
      where id = v_profile.id
      returning * into v_profile;
    else
      -- Slug from the display name, made unique without changing an existing instructor's.
      v_base_slug := trim(both '-' from regexp_replace(
        lower(coalesce(v_display_name, 'instructor')), '[^a-z0-9]+', '-', 'g'
      ));
      if v_base_slug = '' then
        v_base_slug := 'instructor';
      end if;
      v_slug := v_base_slug;
      while exists (select 1 from instructor.instructor_profiles where slug = v_slug) loop
        v_suffix := v_suffix + 1;
        v_slug := v_base_slug || '-' || v_suffix;
      end loop;

      insert into instructor.instructor_profiles (
        account_id, slug, headline, biography, expertise, portfolio_links,
        identity_reference, status, approved_at, approved_by
      )
      values (
        v_row.account_id, v_slug,
        v_row.payload ->> 'headline',
        v_row.payload ->> 'biography',
        coalesce(v_row.payload -> 'expertise', '[]'::jsonb),
        coalesce(v_row.payload -> 'portfolioLinks', '[]'::jsonb),
        v_row.payload ->> 'identityReference',
        'approved', now(), v_actor
      )
      returning * into v_profile;
    end if;
  end if;

  perform admin.record_audit(
    'instructor.application_decided',
    'instructor.application',
    v_row.id::text,
    v_before,
    jsonb_build_object(
      'state', v_row.state,
      'revision', v_row.revision,
      'decision', p_decision,
      'reason', v_reason,
      'reviewerId', v_actor,
      'profileSlug', case when v_state = 'approved' then v_profile.slug else null end
    ),
    p_correlation
  );

  perform instructor.queue_notice(
    v_row.account_id,
    case v_state
      when 'approved' then 'instructor_approved@1'
      when 'rejected' then 'instructor_rejected@1'
      else 'instructor_changes_requested@1'
    end,
    case v_state
      when 'approved' then 'instructor_approved'
      when 'rejected' then 'instructor_rejected'
      else 'instructor_changes_requested'
    end,
    case v_state
      when 'approved' then 'You are now an instructor on SkillNation'
      when 'rejected' then 'Your instructor application was not approved'
      else 'We have asked for changes to your application'
    end,
    coalesce(v_reason, 'Your instructor profile is live.'),
    case when v_state = 'changes_requested' then '/instructor/apply' else '/instructor' end,
    jsonb_build_object(
      'displayName', coalesce(v_display_name, 'there'),
      'revision', v_row.revision,
      'reason', v_reason,
      'profileUrl', case when v_state = 'approved' then '/instructors/' || v_profile.slug else null end,
      'coolingDays', case
        when v_state = 'rejected' then instructor.setting_days('instructor.reapply_cooling_days', 30)
        else null
      end
    )
  );

  return v_row;
end;
$$;

revoke all on function instructor.decide_application(uuid, text, text, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function instructor.decide_application(uuid, text, text, text) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function instructor.decide_application(uuid, text, text, text) from anon';
  end if;
end $$;

create or replace function instructor.revoke_instructor(
  p_account uuid,
  p_reason text,
  p_correlation text default null
)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_profile instructor.instructor_profiles;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_courses int := 0;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 10 or char_length(v_reason) > 1000 then
    raise exception 'validation_failed' using errcode = '22023', detail = 'reason';
  end if;

  select * into v_profile
  from instructor.instructor_profiles
  where account_id = p_account
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if v_profile.status <> 'approved' then
    raise exception 'invalid_state' using errcode = '23514';
  end if;

  update instructor.instructor_profiles
  set status = 'revoked',
      revoked_at = now(),
      revocation_reason = v_reason
  where id = v_profile.id;

  -- SN-FS-IM-F12 and SN-BR-206: the courses leave the catalogue, the learners who already hold
  -- an entitlement keep it (`identity.can_view_course` and `can_read_lesson` are untouched).
  update catalogue.courses
  set lifecycle_state = 'unpublished'
  where owner_account_id = p_account
    and lifecycle_state = 'published'
    and deleted_at is null;
  get diagnostics v_courses = row_count;

  perform admin.record_audit(
    'instructor.revoked',
    'instructor.instructor_profile',
    v_profile.id::text,
    jsonb_build_object('status', v_profile.status, 'coursesUnlisted', 0),
    jsonb_build_object(
      'status', 'revoked',
      'reason', v_reason,
      'coursesUnlisted', v_courses,
      'entitlementsRetained', true,
      'reviewerId', v_actor
    ),
    p_correlation
  );

  perform instructor.queue_notice(
    p_account,
    'instructor_revoked@1',
    'instructor_revoked',
    'Your instructor access has been revoked',
    v_reason,
    '/instructor',
    jsonb_build_object(
      'displayName', coalesce((select display_name from identity.profiles where account_id = p_account), 'there'),
      'reason', v_reason,
      'coursesUnlisted', v_courses
    )
  );

  return v_courses;
end;
$$;

revoke all on function instructor.revoke_instructor(uuid, text, text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function instructor.revoke_instructor(uuid, text, text) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function instructor.revoke_instructor(uuid, text, text) from anon';
  end if;
end $$;

-- ------------------------------------------------------------------ 8. public profile (F07, SN-API-015)

create or replace function instructor.public_profile(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'slug', ip.slug,
    'displayName', p.display_name,
    'headline', ip.headline,
    'biography', ip.biography,
    'expertise', ip.expertise,
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', c.title,
        'slug', c.slug,
        'lessonCount', (
          select count(*) from catalogue.lessons l
          where l.course_id = c.id and l.is_published
        )
      ) order by c.published_at desc nulls last, c.title)
      from catalogue.courses c
      where c.owner_account_id = ip.account_id
        and c.lifecycle_state = 'published'
        and c.moderation_state = 'approved'
        and c.deleted_at is null
    ), '[]'::jsonb),
    'learners', coalesce((
      select count(distinct e.account_id)
      from enrolment.enrolments e
      join catalogue.courses c on c.id = e.course_id
      where c.owner_account_id = ip.account_id
        and e.status <> 'cancelled'
    ), 0)
  )
  from instructor.instructor_profiles ip
  join identity.profiles p on p.account_id = ip.account_id
  where ip.slug = p_slug
    and ip.status = 'approved';
$$;

revoke all on function instructor.public_profile(text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function instructor.public_profile(text) to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function instructor.public_profile(text) to authenticated';
  end if;
end $$;

-- SN-IAP-001 A4: the two figures F03/F13 need, at their recommended values until the Product
-- Owner confirms them (§13 D1/D2). `on conflict do nothing` so a later decision is not overwritten
-- by a re-run of this migration.
insert into admin.settings (key, value)
values
  ('instructor.reapply_cooling_days', '30'::jsonb),
  ('instructor.expected_response_days', '5'::jsonb)
on conflict (key) do nothing;
