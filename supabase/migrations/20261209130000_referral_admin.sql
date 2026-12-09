-- P12-1 slice E (SN-RFL-001 §4.9–§4.10, §6 D10–D11, §7 S12–S14; SN-FS-REF-001 F10–F14,
-- SN-BR-507, SN-BR-508; SN-API-114; SN-DBD-001 §9.4–§9.5).
--
-- The administrator's half of the engine, and the fraud scan the daily job runs:
--
--   set_course_threshold   F10 — the per-course override, 1–1000, on a `free_referral` course only
--   set_gating             F11 — converts the course to plain free and entitles the learners the
--                          course's referral loop knows, in the same transaction
--   disqualify             F13/SN-BR-508 — the approach recognises the attribution, the derived count
--                          falls on its own, and the referrer is told why
--   revoke_unlock          F13/SN-API-114 — revokes the entitlement with reason `referral_revoked`
--   grant                  F14 — a manual `admin_grant` entitlement, with no unlock row
--   scan_signals           F12/§9 — the four observations, never a punishment (D11)
--
-- Every writer checks the caller is `admin` or `super_admin` in the database itself (SN-BR-507): the
-- route and the page guard too, but an instructor must be refused by the function that writes, not
-- only by the surface above it.
--
-- Two decisions this file records rather than assumes:
--
-- D14 — "existing previewers" (F11) are the accounts the course's referral loop knows: an attribution
-- on the course, or an unlock for it. Nothing stores a preview view, so a broader set cannot be named
-- without inventing tracking the spec does not describe. Conversion is one-way: a course that became
-- plain free cannot be gated again, because re-gating would lock out the learners who enrolled.
--
-- D15 — the notices are in-app only. §10 asks email and in-app for the unlock events, but the four
-- templates do not exist yet (P12-6 owns the notification templates) and a delivery row naming a
-- template no sender knows is a message that can never leave. The in-app rows are written so the
-- referrer learns the outcome; the email half lands with the templates.

-- ---------------------------------------------------------------- the guard (SN-BR-507)
--
-- One reader for "may configure referrals": `admin` or `super_admin`, never an instructor and never
-- `finance` or `course_manager`, which the capability matrix does not give `referral.configure`.
create or replace function referral.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(array['admin', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

revoke all on function referral.require_admin() from public;
revoke all on function referral.require_admin() from anon, authenticated;

-- ---------------------------------------------------------------- F10: the threshold
--
-- The override is bounded so a typo cannot make a course unreachable (Q5's answer), and the course
-- must be one the referral loop owns: a paid or plain free course has no threshold to set
-- (SN-BR-506). The change is audited in the course's own trail, which is where an author's changes
-- to the course already land.
create or replace function referral.set_course_threshold(p_course uuid, p_threshold int)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
  v_course catalogue.courses;
  v_before int;
begin
  if p_threshold is null or p_threshold < 1 or p_threshold > 1000 then
    raise exception 'invalid_threshold' using errcode = '22023', detail = p_threshold::text;
  end if;

  select * into v_course
  from catalogue.courses c
  where c.id = p_course and c.deleted_at is null;
  if not found then
    raise exception 'unknown_course' using errcode = 'P0002';
  end if;

  if v_course.access_type <> 'free_referral' then
    raise exception 'threshold_requires_referral_course'
      using errcode = '22023', detail = v_course.access_type::text;
  end if;

  v_before := v_course.referral_threshold;

  update catalogue.courses
  set referral_threshold = p_threshold
  where id = p_course;

  perform admin.record_course_audit(
    'course.referral_threshold_set',
    'catalogue.courses',
    p_course::text,
    p_course,
    jsonb_build_object('referral_threshold', v_before),
    jsonb_build_object('referral_threshold', p_threshold)
  );

  return p_threshold;
end;
$$;

revoke all on function referral.set_course_threshold(uuid, int) from public;

-- ---------------------------------------------------------------- F11: disabling gating
--
-- Conversion to plain free is one transaction: the entitlements are written first, then the access
-- type changes, so no moment exists in which the course is free and a learner who could read it
-- yesterday has lost a chapter. Nothing unlocks: an unlock is a referral crossing, and this is not
-- one (S12).
create or replace function referral.set_gating(p_course uuid, p_enabled boolean)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
  v_course catalogue.courses;
  v_account uuid;
  v_granted int := 0;
begin
  select * into v_course
  from catalogue.courses c
  where c.id = p_course and c.deleted_at is null;
  if not found then
    raise exception 'unknown_course' using errcode = 'P0002';
  end if;

  if p_enabled then
    raise exception 'gating_cannot_be_reenabled' using errcode = '22023', detail = 'one_way';
  end if;

  if v_course.access_type <> 'free_referral' then
    raise exception 'not_a_referral_course'
      using errcode = '22023', detail = v_course.access_type::text;
  end if;

  -- D14: the accounts this course's referral loop knows. A referred learner whose attribution names
  -- the course, and a referrer who unlocked it, are the two the engine can name.
  for v_account in
    select a.referred_account_id
    from referral.attributions a
    where a.course_id = p_course
      and a.state in ('pending', 'qualified')
    union
    select u.referrer_account_id
    from referral.unlocks u
    where u.course_id = p_course
  loop
    if not exists (
      select 1 from enrolment.entitlements e
      where e.account_id = v_account
        and e.course_id = p_course
        and e.revoked_at is null
    ) then
      insert into enrolment.entitlements (account_id, course_id, source, granted_by, expires_at)
      values (v_account, p_course, 'referral', v_actor, null);

      insert into notify.notifications (account_id, kind, title, body, link_path)
      values (
        v_account,
        'referral_notice',
        'Course now free',
        v_course.title || ' is free for everyone now. You keep full access to every lesson.',
        '/courses/' || v_course.slug
      );

      v_granted := v_granted + 1;
    end if;
  end loop;

  update catalogue.courses
  set access_type = 'free',
      referral_threshold = null
  where id = p_course;

  perform admin.record_course_audit(
    'course.gating_disabled',
    'catalogue.courses',
    p_course::text,
    p_course,
    jsonb_build_object('access_type', v_course.access_type::text),
    jsonb_build_object('access_type', 'free', 'entitlements_granted', v_granted)
  );

  return v_granted;
end;
$$;

revoke all on function referral.set_gating(uuid, boolean) from public;

-- ---------------------------------------------------------------- F13/SN-BR-508: disqualify
--
-- The count is derived, so disqualifying lowers it with no second write (SN-BR-508). An unlock that
-- was already granted stays until an admin revokes it explicitly; this function never touches one.
-- The signal that led to the decision is marked reviewed in the same transaction, so the review list
-- does not keep asking about a decision that has been made.
create or replace function referral.disqualify(p_attribution uuid, p_reason text)
returns referral.attribution_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
  v_row referral.attributions;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_course_slug text;
begin
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  select * into v_row from referral.attributions a where a.id = p_attribution;
  if not found then
    raise exception 'unknown_attribution' using errcode = 'P0002';
  end if;

  if v_row.state not in ('pending', 'qualified') then
    raise exception 'already_decided'
      using errcode = '22023', detail = v_row.state::text;
  end if;

  update referral.attributions
  set state = 'disqualified',
      disqualification_reason = v_reason
  where id = p_attribution;

  update referral.fraud_signals
  set reviewed_by = v_actor,
      reviewed_at = now()
  where attribution_id = p_attribution
    and reviewed_at is null;

  perform admin.record_audit(
    'referral.attribution_disqualified',
    'referral.attributions',
    p_attribution::text,
    jsonb_build_object('state', v_row.state::text),
    jsonb_build_object('state', 'disqualified', 'reason', v_reason),
    null
  );

  select c.slug into v_course_slug from catalogue.courses c where c.id = v_row.course_id;

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_row.referrer_account_id,
    'referral_notice',
    'Referral not counted',
    'One of your referrals was disqualified: ' || v_reason,
    case when v_course_slug is null then '/referrals' else '/referrals?course=' || v_course_slug end
  );

  return 'disqualified'::referral.attribution_state;
end;
$$;

revoke all on function referral.disqualify(uuid, text) from public;

-- ---------------------------------------------------------------- F13/SN-API-114: revoke an unlock
--
-- The entitlement is revoked with the fixed reason `referral_revoked`, so a learner reading their
-- access sees why; the admin's own reason is kept on the unlock row and in the audit entry. A repeat
-- call is refused rather than silently doing nothing, because the console shows the row's state.
create or replace function referral.revoke_unlock(p_unlock uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
  v_row referral.unlocks;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_slug text;
begin
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  select * into v_row from referral.unlocks u where u.id = p_unlock;
  if not found then
    raise exception 'unknown_unlock' using errcode = 'P0002';
  end if;

  if v_row.revoked_at is not null then
    raise exception 'already_revoked' using errcode = '22023';
  end if;

  update enrolment.entitlements
  set revoked_at = now(),
      revocation_reason = 'referral_revoked'
  where id = v_row.entitlement_id
    and revoked_at is null;

  update referral.unlocks
  set revoked_at = now(),
      revocation_reason = v_reason
  where id = p_unlock;

  perform admin.record_audit(
    'referral.unlock_revoked',
    'referral.unlocks',
    p_unlock::text,
    jsonb_build_object('revoked_at', null),
    jsonb_build_object('revoked_at', now(), 'reason', v_reason,
                       'entitlement_id', v_row.entitlement_id),
    null
  );

  select c.slug into v_slug from catalogue.courses c where c.id = v_row.course_id;

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_row.referrer_account_id,
    'referral_notice',
    'Course access removed',
    'Your access to ' || coalesce(v_slug, 'a course') || ' was removed: ' || v_reason
      || '. Reply to support if you think this is a mistake.',
    '/referrals'
  );

  return p_unlock;
end;
$$;

revoke all on function referral.revoke_unlock(uuid, text) from public;

-- ---------------------------------------------------------------- F14: a manual grant
--
-- Support and promotion, not a referral crossing: the entitlement is `admin_grant`, the admin is its
-- grantor, and no unlock row is written (S14). A learner who already holds live access keeps the one
-- they have; the function answers the existing entitlement and writes nothing.
create or replace function referral.grant(p_referrer uuid, p_course uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_course catalogue.courses;
  v_entitlement uuid;
begin
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  if not exists (select 1 from identity.accounts a where a.id = p_referrer) then
    raise exception 'unknown_account' using errcode = 'P0002';
  end if;

  select * into v_course
  from catalogue.courses c
  where c.id = p_course
    and c.deleted_at is null
    and c.lifecycle_state = 'published'
    and c.moderation_state = 'approved';
  if not found then
    raise exception 'unknown_course' using errcode = 'P0002';
  end if;

  select en.id into v_entitlement
  from enrolment.entitlements en
  where en.account_id = p_referrer
    and en.course_id = p_course
    and en.revoked_at is null;

  if found then
    return v_entitlement;
  end if;

  insert into enrolment.entitlements (account_id, course_id, source, granted_by, expires_at)
  values (p_referrer, p_course, 'admin_grant', v_actor, null)
  returning id into v_entitlement;

  perform admin.record_audit(
    'entitlement.admin_grant',
    'enrolment.entitlements',
    v_entitlement::text,
    null,
    jsonb_build_object('account_id', p_referrer, 'course_id', p_course,
                       'source', 'admin_grant', 'reason', v_reason),
    null
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    p_referrer,
    'referral_notice',
    'Course access granted',
    v_course.title || ' was added to your account: ' || v_reason,
    '/courses/' || v_course.slug
  );

  return v_entitlement;
end;
$$;

revoke all on function referral.grant(uuid, uuid, text) from public;

-- ---------------------------------------------------------------- F12/§9: the scan (D11)
--
-- Four observations and nothing speculative. Each insert is idempotent through the
-- (attribution, signal) unique key, so the daily run may repeat. Nothing here punishes anybody:
-- disqualification is an administrator's act over the review list.
--
-- The same-network window is the calendar day of the first click in the group, because the clicks
-- are retained in aggregate and a sliding window would need the raw addresses SN-BR-509 forbids.
create or replace function referral.scan_signals()
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_written int := 0;
  v_count int;
  v_domains text[];
  v_require_lesson boolean := referral.setting_bool('referral_require_lesson', false);
begin
  -- 1. Same-network cluster: three or more clicks of one code from one hashed address in a day, which
  --    flags every attribution of that code created on the same day. The day is the window because the
  --    clicks are retained in aggregate and a sliding window would need the raw addresses SN-BR-509
  --    forbids; a same-day cluster and a same-day signup are the observation §9 asks for.
  with clusters as (
    select cl.code,
           cl.ip_hash,
           min(cl.created_at) as first_click,
           count(*) as hits
    from referral.clicks cl
    where cl.ip_hash is not null
      and cl.created_at > now() - interval '30 days'
    group by cl.code, cl.ip_hash, date_trunc('day', cl.created_at)
    having count(*) >= 3
  )
  insert into referral.fraud_signals (attribution_id, signal, detail)
  select a.id,
         'same_network_cluster',
         jsonb_build_object('ip_hash', c.ip_hash, 'clicks', c.hits, 'first_click', c.first_click)
  from clusters c
  join referral.attributions a
    on a.code = c.code
   and date_trunc('day', a.created_at) = date_trunc('day', c.first_click)
  on conflict (attribution_id, signal) do nothing;
  get diagnostics v_count = row_count;
  v_written := v_written + v_count;

  -- 2. Burst signups: five or more attributions for one code inside an hour.
  with bursts as (
    select a.code, date_trunc('hour', a.created_at) as hour, count(*) as hits
    from referral.attributions a
    where a.created_at > now() - interval '30 days'
    group by a.code, date_trunc('hour', a.created_at)
    having count(*) >= 5
  )
  insert into referral.fraud_signals (attribution_id, signal, detail)
  select a.id,
         'burst_signups',
         jsonb_build_object('hour', b.hour, 'signups', b.hits)
  from bursts b
  join referral.attributions a
    on a.code = b.code
   and date_trunc('hour', a.created_at) = b.hour
  on conflict (attribution_id, signal) do nothing;
  get diagnostics v_count = row_count;
  v_written := v_written + v_count;

  -- 3. Disposable domain: a configurable blocklist, empty at launch.
  v_domains := coalesce(
    (select array(select jsonb_array_elements_text(s.value))
       from admin.settings s
      where s.key = 'referral_disposable_domains'
        and jsonb_typeof(s.value) = 'array'),
    '{}'::text[]
  );

  if array_length(v_domains, 1) is not null then
    insert into referral.fraud_signals (attribution_id, signal, detail)
    select a.id,
           'disposable_domain',
           jsonb_build_object('domain', lower(split_part(r.email, '@', 2)))
    from referral.attributions a
    join identity.accounts r on r.id = a.referred_account_id
    where lower(split_part(r.email, '@', 2)) = any (v_domains)
    on conflict (attribution_id, signal) do nothing;
    get diagnostics v_count = row_count;
    v_written := v_written + v_count;
  end if;

  -- 4. No lesson activity: only meaningful when §6's condition 7 is switched on (off at launch).
  if v_require_lesson then
    insert into referral.fraud_signals (attribution_id, signal, detail)
    select a.id,
           'no_activity',
           jsonb_build_object('qualified_at', a.qualified_at)
    from referral.attributions a
    where a.state = 'qualified'
      and a.qualified_at < now() - interval '7 days'
      and not exists (
        select 1 from enrolment.lesson_progress lp
        where lp.account_id = a.referred_account_id
          and lp.completed_at is not null
      )
    on conflict (attribution_id, signal) do nothing;
    get diagnostics v_count = row_count;
    v_written := v_written + v_count;
  end if;

  return v_written;
end;
$$;

revoke all on function referral.scan_signals() from public;
revoke all on function referral.scan_signals() from anon, authenticated;

-- ---------------------------------------------------------------- the console's reads
--
-- `/admin/referrals` needs three lists and no write other than the five above. All three are guarded
-- to the same roles the writers use, because a fraud list is not a public read.

create or replace function referral.admin_signals(p_limit int default 100)
returns table (
  id uuid,
  attribution_id uuid,
  signal text,
  detail jsonb,
  created_at timestamptz,
  reviewed_at timestamptz,
  attribution_state referral.attribution_state,
  referrer_display_name text,
  referrer_email text,
  referred_display_name text,
  referred_email text,
  course_id uuid,
  course_slug text,
  course_title text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select s.id,
           s.attribution_id,
           s.signal,
           s.detail,
           s.created_at,
           s.reviewed_at,
           a.state,
           rp.display_name,
           r.email::text,
           dp.display_name,
           d.email::text,
           a.course_id,
           c.slug,
           c.title
    from referral.fraud_signals s
    join referral.attributions a on a.id = s.attribution_id
    join identity.accounts r on r.id = a.referrer_account_id
    join identity.accounts d on d.id = a.referred_account_id
    left join identity.profiles rp on rp.account_id = r.id
    left join identity.profiles dp on dp.account_id = d.id
    left join catalogue.courses c on c.id = a.course_id
    order by s.reviewed_at nulls first, s.created_at desc
    limit p_limit;
end;
$$;

revoke all on function referral.admin_signals(int) from public;

create or replace function referral.admin_courses()
returns table (
  course_id uuid,
  slug text,
  title text,
  access_type text,
  threshold int,
  qualified_total bigint,
  unlock_total bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
begin
  return query
    select c.id,
           c.slug,
           c.title,
           c.access_type::text,
           referral.effective_threshold(c.id),
           (select count(*) from referral.attributions a
             where a.course_id = c.id and a.state = 'qualified'),
           (select count(*) from referral.unlocks u
             where u.course_id = c.id and u.revoked_at is null)
    from catalogue.courses c
    where c.access_type = 'free_referral'
      and c.lifecycle_state = 'published'
      and c.moderation_state = 'approved'
      and c.deleted_at is null
    order by c.title;
end;
$$;

revoke all on function referral.admin_courses() from public;

create or replace function referral.admin_unlocks(p_limit int default 100)
returns table (
  unlock_id uuid,
  referrer_account_id uuid,
  referrer_display_name text,
  referrer_email text,
  course_id uuid,
  course_slug text,
  course_title text,
  threshold int,
  qualified_count int,
  created_at timestamptz,
  revoked_at timestamptz,
  revocation_reason text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := referral.require_admin();
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select u.id,
           u.referrer_account_id,
           p.display_name,
           r.email::text,
           u.course_id,
           c.slug,
           c.title,
           u.threshold,
           u.qualified_count,
           u.created_at,
           u.revoked_at,
           u.revocation_reason
    from referral.unlocks u
    join identity.accounts r on r.id = u.referrer_account_id
    left join identity.profiles p on p.account_id = u.referrer_account_id
    join catalogue.courses c on c.id = u.course_id
    order by u.revoked_at nulls first, u.created_at desc
    limit p_limit;
end;
$$;

revoke all on function referral.admin_unlocks(int) from public;

-- ---------------------------------------------------------------- the grants
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function referral.set_course_threshold(uuid, int) to authenticated';
    execute 'grant execute on function referral.set_gating(uuid, boolean) to authenticated';
    execute 'grant execute on function referral.disqualify(uuid, text) to authenticated';
    execute 'grant execute on function referral.revoke_unlock(uuid, text) to authenticated';
    execute 'grant execute on function referral.grant(uuid, uuid, text) to authenticated';
    execute 'grant execute on function referral.admin_signals(int) to authenticated';
    execute 'grant execute on function referral.admin_courses() to authenticated';
    execute 'grant execute on function referral.admin_unlocks(int) to authenticated';
    execute 'revoke all on function referral.scan_signals() from authenticated';
    execute 'revoke all on function referral.require_admin() from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function referral.set_course_threshold(uuid, int) from anon';
    execute 'revoke all on function referral.set_gating(uuid, boolean) from anon';
    execute 'revoke all on function referral.disqualify(uuid, text) from anon';
    execute 'revoke all on function referral.revoke_unlock(uuid, text) from anon';
    execute 'revoke all on function referral.grant(uuid, uuid, text) from anon';
    execute 'revoke all on function referral.admin_signals(int) from anon';
    execute 'revoke all on function referral.admin_courses() from anon';
    execute 'revoke all on function referral.admin_unlocks(int) from anon';
  end if;
end $$;
