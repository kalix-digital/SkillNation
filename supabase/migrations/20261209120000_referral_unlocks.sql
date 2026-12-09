-- P12-1 slice D (SN-RFL-001 §4.6–§4.7, §6 D8, §7 S9–S11; SN-FS-REF-001 F06–F08, SN-BR-503,
-- SN-BR-504, SN-BR-508, SN-BR-505/506; SN-DBD-001 §9.4).
--
-- The unlock. `referral.grant_unlocks` runs after every qualification, in the same transaction:
-- the qualified count for a (referrer, course) pair is compared with the effective threshold, and at
-- or above it one entitlement (`source = 'referral'`, `granted_by` null, no expiry) and one
-- `referral.unlocks` row are written. The unlock row snapshots the threshold it was earned at, so a
-- threshold that rises afterwards cannot revoke it (SN-BR-504), and the table's unique key makes a
-- second crossing a no-op (SN-BR-503). A disqualification lowers the derived count and nothing else
-- (SN-BR-508): only an admin act revokes an unlock, and that is slice E.
--
-- The gate itself is already correct and is not rebuilt here (D8): `enrolment.enrol_free` refuses
-- any course that is not `free`, and the lesson policies admit `has_entitlement(course) or
-- chapter.is_preview`. What the step adds is the authoring writer for that flag — restricted to
-- `free_referral` courses, because `is_preview` in the policy is honoured for every access type and
-- a preview chapter on a paid course would publish its content — and the public requirement read the
-- course page renders.
--
-- Notices (§4.11) are not written here: the four templates are queued through `notify` in a later
-- slice, and a notice against a template that does not exist yet would be a row nobody can send.

-- ---------------------------------------------------------------- F07: the writer
--
-- Internal: `referral.qualify` is the only caller. A suspended referrer cannot add qualified
-- referrals (SN-BR-510), so there is no separate status check — the count cannot cross the threshold
-- while suspended, and Q6 keeps what was already earned.
--
-- The entitlement is the only access an unlock grants. Where a live entitlement already exists (an
-- admin grant, or a retried call) it is reused rather than duplicated, because the active-entitlement
-- unique index allows exactly one.
create or replace function referral.grant_unlocks(p_referrer uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_course record;
  v_count int;
  v_entitlement uuid;
  v_granted int := 0;
begin
  if p_referrer is null then
    return 0;
  end if;

  for v_course in
    select c.id, referral.effective_threshold(c.id) as threshold
    from catalogue.courses c
    where c.access_type = 'free_referral'
      and c.lifecycle_state = 'published'
      and c.moderation_state = 'approved'
      and c.deleted_at is null
    order by c.id
  loop
    -- One unlock per (referrer, course), revoked or not: an unlock an admin revoked stays revoked
    -- (SN-BR-504), so a later crossing does not quietly restore it.
    if exists (
      select 1 from referral.unlocks u
      where u.referrer_account_id = p_referrer and u.course_id = v_course.id
    ) then
      continue;
    end if;

    select count(*) into v_count
    from referral.attributions a
    where a.referrer_account_id = p_referrer
      and a.course_id = v_course.id
      and a.state = 'qualified';

    if v_count < v_course.threshold then
      continue;
    end if;

    select en.id into v_entitlement
    from enrolment.entitlements en
    where en.account_id = p_referrer
      and en.course_id = v_course.id
      and en.revoked_at is null;

    if v_entitlement is null then
      begin
        insert into enrolment.entitlements (account_id, course_id, source, granted_by, expires_at)
        values (p_referrer, v_course.id, 'referral', null, null)
        returning id into v_entitlement;
      exception when unique_violation then
        -- Two qualifications of the same referrer raced: the other transaction wrote the
        -- entitlement, so this one adopts it and lets the unique key below decide who keeps the
        -- unlock row.
        select en.id into v_entitlement
        from enrolment.entitlements en
        where en.account_id = p_referrer
          and en.course_id = v_course.id
          and en.revoked_at is null;
      end;
    end if;

    if v_entitlement is null then
      continue;
    end if;

    insert into referral.unlocks
      (referrer_account_id, course_id, threshold, qualified_count, entitlement_id)
    values
      (p_referrer, v_course.id, v_course.threshold, v_count, v_entitlement)
    on conflict (referrer_account_id, course_id) do nothing;

    if found then
      v_granted := v_granted + 1;
    end if;
  end loop;

  return v_granted;
end;
$$;

revoke all on function referral.grant_unlocks(uuid) from public;
revoke all on function referral.grant_unlocks(uuid) from anon, authenticated;

-- ---------------------------------------------------------------- F05/F07: qualification grants
--
-- Slice C's `referral.qualify`, unchanged except for the grant call after the transition: the unlock
-- is written in the same transaction as the qualification that earned it, so a crash cannot leave a
-- `qualified` row with no unlock and no retry path.
create or replace function referral.qualify(p_attribution uuid)
returns referral.attribution_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row referral.attributions;
  v_code referral.codes;
  v_referrer identity.accounts;
  v_referred identity.accounts;
begin
  select * into v_row from referral.attributions a where a.id = p_attribution;
  if not found then
    raise exception 'unknown_attribution' using errcode = 'P0002';
  end if;

  if v_row.state <> 'pending' then
    return v_row.state;
  end if;

  select * into v_code from referral.codes c where c.code = v_row.code;
  select * into v_referrer from identity.accounts a where a.id = v_row.referrer_account_id;
  select * into v_referred from identity.accounts a where a.id = v_row.referred_account_id;

  -- Condition 1: the attribution was made with the referrer's own code.
  -- Condition 3: the two accounts differ.
  if v_code.account_id <> v_row.referrer_account_id or v_row.referrer_account_id = v_row.referred_account_id then
    return v_row.state;
  end if;

  -- Condition 2: the referred account is verified.
  if v_referred.email_verified_at is null then
    return v_row.state;
  end if;

  -- Condition 5: the referrer is active at qualification time (SN-BR-510).
  if v_referrer.status <> 'active' then
    return v_row.state;
  end if;

  -- Condition 6: the referred account existed after the code did, so a code cannot qualify an account
  -- that predates it.
  if v_referred.created_at < v_code.created_at then
    return v_row.state;
  end if;

  -- Condition 7 (optional, off at launch): the referred account has completed at least one lesson.
  if referral.setting_bool('referral_require_lesson', false) and not exists (
    select 1 from enrolment.lesson_progress lp
    where lp.account_id = v_row.referred_account_id
      and lp.completed_at is not null
  ) then
    return v_row.state;
  end if;

  -- Condition 8 (optional, off at launch): the attribution carries no same-network cluster signal.
  if referral.setting_bool('referral_block_same_network', false) and exists (
    select 1 from referral.fraud_signals s
    where s.attribution_id = v_row.id
      and s.signal = 'same_network_cluster'
  ) then
    return v_row.state;
  end if;

  update referral.attributions
  set state = 'qualified',
      qualified_at = now()
  where id = v_row.id
    and state = 'pending';

  if found then
    perform referral.grant_unlocks(v_row.referrer_account_id);
  end if;

  return 'qualified'::referral.attribution_state;
end;
$$;

revoke all on function referral.qualify(uuid) from public;
revoke all on function referral.qualify(uuid) from anon, authenticated;

-- ---------------------------------------------------------------- F08: the authoring writer
--
-- A `free_referral` course opens its preview chapters to everyone; every other chapter needs the
-- entitlement. `is_preview` is honoured by the lesson policies for every access type, so the writer
-- accepts only a `free_referral` course (D8): a preview chapter on a paid course would publish paid
-- content, and that is not a capability an instructor may hold by accident.
--
-- The caller must be able to author the course (`identity.can_author_course`: admins and course
-- managers, or the owning approved instructor), and the change is audited through the course-scoped
-- writer so the entry cannot be attributed to another account (SN-BR-701).
create or replace function instructor.set_chapter_preview(p_chapter uuid, p_preview boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_chapter catalogue.chapters;
  v_course catalogue.courses;
  v_before boolean;
  v_after boolean := coalesce(p_preview, false);
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  select * into v_chapter from catalogue.chapters ch where ch.id = p_chapter;
  if not found then
    raise exception 'unknown_chapter' using errcode = 'P0002';
  end if;

  select * into v_course
  from catalogue.courses c
  where c.id = v_chapter.course_id and c.deleted_at is null;
  if not found then
    raise exception 'unknown_chapter' using errcode = 'P0002';
  end if;

  if v_course.access_type <> 'free_referral' then
    raise exception 'preview_requires_referral_course'
      using errcode = '42501', detail = v_course.access_type::text;
  end if;

  if not identity.can_author_course(v_course.id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_before := v_chapter.is_preview;

  if v_before is distinct from v_after then
    update catalogue.chapters set is_preview = v_after where id = p_chapter;
  end if;

  perform admin.record_course_audit(
    'chapter.preview_set',
    'catalogue.chapters',
    p_chapter::text,
    v_course.id,
    jsonb_build_object('is_preview', v_before),
    jsonb_build_object('is_preview', v_after)
  );

  return v_after;
end;
$$;

revoke all on function instructor.set_chapter_preview(uuid, boolean) from public;

-- ---------------------------------------------------------------- the course page's read
--
-- The requirement card needs three figures for a `free_referral` course: the threshold that applies,
-- how far the caller has got, and whether it is already unlocked. The first is public; the other two
-- are the caller's own and are zero for a visitor with no session, so the function is safe for `anon`
-- and never exposes anybody else's count.
create or replace function referral.course_requirement(p_course uuid)
returns table (
  threshold int,
  qualified_count int,
  remaining int,
  unlocked boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not exists (
    select 1 from catalogue.courses c
    where c.id = p_course
      and c.access_type = 'free_referral'
      and c.lifecycle_state = 'published'
      and c.moderation_state = 'approved'
      and c.deleted_at is null
  ) then
    return;
  end if;

  threshold := referral.effective_threshold(p_course);
  qualified_count := 0;
  unlocked := false;

  if v_actor is not null then
    select count(*)::int into qualified_count
    from referral.attributions a
    where a.referrer_account_id = v_actor
      and a.course_id = p_course
      and a.state = 'qualified';

    unlocked := exists (
      select 1 from referral.unlocks u
      where u.referrer_account_id = v_actor
        and u.course_id = p_course
        and u.revoked_at is null
    );
  end if;

  remaining := greatest(threshold - qualified_count, 0);
  return next;
end;
$$;

revoke all on function referral.course_requirement(uuid) from public;

-- ---------------------------------------------------------------- the grants
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function instructor.set_chapter_preview(uuid, boolean) to authenticated';
    execute 'grant execute on function referral.course_requirement(uuid) to authenticated';
    execute 'revoke all on function referral.grant_unlocks(uuid) from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function referral.course_requirement(uuid) to anon';
    execute 'revoke all on function instructor.set_chapter_preview(uuid, boolean) from anon';
    execute 'revoke all on function referral.grant_unlocks(uuid) from anon';
  end if;
end $$;
