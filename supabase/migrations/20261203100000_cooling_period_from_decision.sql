-- The cooling period after a rejection (SN-IAP-001 F13) was measured from the rejected row's
-- `created_at` -- the submission -- so an applicant was told to wait 30 days from the day they applied
-- rather than 30 days from the decision they were given. SN-ACC-002 A.10 observed the difference on
-- 3 December 2026: the refusal reported the submission instant plus 30 days, 67 seconds before the
-- decision. `instructor.decide_application` records the decision in `decided_at` (this schema,
-- 20261123120000), so the rule is read from that column; a row decided before the column existed
-- falls back to `updated_at`, which the decision itself touched.
--
-- Only the rule's source changes: the setting, the length, the exception and the revision numbering are
-- as they were. The adapter's `SETTINGS_SQL` carries the same correction, and it is what computes the
-- instant the refusal reports (`modules/instructor/adapters/postgres-instructor-repository.ts`).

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

  -- The cooling period starts when the decision is recorded, not when the rejected application was
  -- submitted (SN-IAP-001 F13, SN-ACC-002 A.10). `decide_application` writes `decided_at`; a row
  -- decided before that column existed falls back to `updated_at`, which the decision itself touched.
  select max(coalesce(decided_at, updated_at)) into v_last_rejected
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
