-- P11-1 slice E (SN-ORD-001 §5 slice E, SN-FS-PAY-001 §7 SN-BR-604).
--
-- Slice B–D build a checkout but leave the paid course unreachable: `enrolment.enrol_free` refuses
-- anything not free, so even a learner whose purchase entitlement P11-2 will write could not open the
-- course. This migration adds the second enrolment path — a learner who holds a live entitlement may
-- enrol in the paid course it unlocks — and widens the self-insert policy by the same rule.
--
-- Nothing here grants an entitlement: the purchase entitlement is written by fulfilment in one
-- transaction with the ledger (SN-BR-604), so this function only reads it.

create or replace function enrolment.enrol_entitled(p_course uuid)
returns table (enrolment_id uuid, entitlement_id uuid, already_enrolled boolean, source text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_account_status identity.account_status;
  v_course catalogue.courses;
  v_entitlement enrolment.entitlements;
  v_enrolment uuid;
begin
  if v_account is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- SN-BR-106: a suspended account cannot enrol.
  select a.status into v_account_status from identity.accounts a where a.id = v_account;
  if v_account_status is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if v_account_status <> 'active' then
    raise exception 'account_inactive' using errcode = '42501';
  end if;

  -- PRD US-02 / SN-MOD-002 s2: enrolment is a protected action, so the address must be verified.
  if not identity.email_verified() then
    raise exception 'email_unverified' using errcode = '42501';
  end if;

  select * into v_course
  from catalogue.courses c
  where c.id = p_course and c.deleted_at is null;

  if not found then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  if v_course.lifecycle_state <> 'published' or v_course.moderation_state <> 'approved' then
    raise exception 'course_not_published' using errcode = 'P0001';
  end if;

  -- The entitlement, not the caller's word for it. `identity.has_entitlement` is the same predicate
  -- the lesson gate and the self-insert policy use, but the row is read here so its source can be
  -- copied onto the enrolment.
  select * into v_entitlement
  from enrolment.entitlements en
  where en.account_id = v_account
    and en.course_id = p_course
    and en.revoked_at is null
    and (en.expires_at is null or en.expires_at > now());

  if not found then
    raise exception 'entitlement_required' using errcode = '42501';
  end if;

  select e.id into v_enrolment
  from enrolment.enrolments e
  where e.account_id = v_account
    and e.course_id = p_course
    and e.status <> 'cancelled';

  if v_enrolment is null then
    insert into enrolment.enrolments (account_id, course_id, status, source, last_activity_at)
    values (
      v_account, p_course, 'active',
      v_entitlement.source::text::enrolment.enrolment_source, now()
    )
    returning id into v_enrolment;
    already_enrolled := false;
  else
    already_enrolled := true;
  end if;

  -- Seed the projection so the dashboard has a total before the first completion.
  perform enrolment.refresh_course_progress(v_account, p_course);

  enrolment_id := v_enrolment;
  entitlement_id := v_entitlement.id;
  source := v_entitlement.source::text;
  return next;
end;
$$;

revoke all on function enrolment.enrol_entitled(uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function enrolment.enrol_entitled(uuid) to authenticated';
  end if;
end $$;

-- The browser's own insert path keeps refusing a paid course unless the caller already holds the
-- entitlement it would belong to. It stays narrower than the function: only a `purchase` source is
-- admitted, so a client cannot invent an `admin_grant` for itself.
drop policy if exists enrolments_self_insert on enrolment.enrolments;
create policy enrolments_self_insert on enrolment.enrolments
  for insert with check (
    account_id = auth.uid()
    and exists (
      select 1 from catalogue.courses c
      where c.id = course_id
        and c.lifecycle_state = 'published'
        and c.moderation_state = 'approved'
        and (
          (c.access_type <> 'paid' and source = 'free')
          or (
            c.access_type = 'paid'
            and source = 'purchase'
            and identity.has_entitlement(c.id)
          )
        )
    )
  );
