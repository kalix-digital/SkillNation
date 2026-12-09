-- P12-1 slice F (SN-RFL-001 §4.2–§4.4, §4.8, §6 D5/D13; SN-FS-REF-001 F02–F04, F09; SN-BR-501,
-- SN-API-070/071/072/073).
--
-- One function, and the reason it exists: at registration the account exists but has no session
-- yet, because the provider sends the learner to their inbox before it will issue one. `referral.claim`
-- needs `auth.uid()`, so it cannot attribute that moment. `referral.attribute` therefore takes the
-- account explicitly and is callable by the owner connection only (D5): the registration route passes
-- the id the provider has just returned, and no browser role can reach the function at all.
--
-- It is the same write `claim` makes — one `pending` row, the same course rules — but it answers null
-- where claim raises, because attribution never fails a registration. Claim stays as it is: it is the
-- session-based retry path and its refusals are already proven by slice C's cases.

create or replace function referral.attribute(
  p_referred uuid,
  p_code text,
  p_course uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text := referral.normalise_code(p_code);
  v_referrer uuid;
  v_id uuid;
begin
  if p_referred is null or v_code is null then
    return null;
  end if;

  select c.account_id into v_referrer from referral.codes c where c.code = v_code;
  if not found then
    return null;
  end if;

  -- No self-referral, and no second row for the same learner (SN-BR-501).
  if v_referrer = p_referred then
    return null;
  end if;

  select a.id into v_id from referral.attributions a where a.referred_account_id = p_referred;
  if found then
    return v_id;
  end if;

  -- A course that is not `free_referral` is dropped, exactly as `claim` drops it (SN-BR-506, Q2).
  if p_course is not null and not exists (
    select 1 from catalogue.courses c
    where c.id = p_course
      and c.access_type = 'free_referral'
      and c.deleted_at is null
  ) then
    p_course := null;
  end if;

  insert into referral.attributions (code, referrer_account_id, referred_account_id, course_id)
  values (v_code, v_referrer, p_referred, p_course)
  on conflict (referred_account_id) do nothing
  returning id into v_id;

  if v_id is null then
    select a.id into v_id from referral.attributions a where a.referred_account_id = p_referred;
  end if;

  return v_id;
end;
$$;

revoke all on function referral.attribute(uuid, text, uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function referral.attribute(uuid, text, uuid) from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function referral.attribute(uuid, text, uuid) from anon';
  end if;
end $$;
