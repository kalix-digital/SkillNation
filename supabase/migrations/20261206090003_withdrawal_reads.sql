-- P11-5 slice E (SN-WDR-001 §4.4, §7 S11; SN-API-062; SN-DBD-001 §12).
--
-- Slice B closed `ledger.withdrawals` to every browser role and made a guarded function the only
-- write, so a route cannot read the row it just created with a plain select. This adds the one
-- read the instructor surface needs: their own rows, newest first, pageable, with the bank
-- account's name and last four — never its number, which is not in the return type at all (the
-- same shape D18 gave the finance queue).
--
-- `p_id` reads exactly one row (the request's `201`), `p_before` is the cursor (the last id of the
-- previous page), and `p_limit` bounds the page. A cursor that is not one of the caller's own rows
-- answers an empty page rather than another instructor's rows, so an id is never a probe.
--
-- A revoked instructor still reads, because the money owed is still theirs — P11-3's D8, applied
-- here: the function needs a profile, not an approved one.
create or replace function ledger.my_withdrawals(
  p_limit int default 50,
  p_before uuid default null,
  p_id uuid default null
)
returns table (
  id uuid,
  requested_at timestamptz,
  state ledger.withdrawal_state,
  amount_minor bigint,
  currency char(3),
  bank_name text,
  account_name text,
  account_last4 char(4),
  bank_verified boolean,
  decided_at timestamptz,
  decision_reason text,
  payout_reference text,
  payout_method text,
  paid_at timestamptz,
  failure_reason text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_profile uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  select p.id into v_profile
  from instructor.instructor_profiles p
  where p.account_id = v_actor;

  if not found then
    raise exception 'instructor_profile_required' using errcode = '42501';
  end if;

  -- SN-API-062 bounds the page at 1–100; the route refuses the same range before this is asked.
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select w.id,
           w.requested_at,
           w.state,
           w.amount_minor,
           w.currency,
           b.bank_name,
           b.account_name,
           b.account_number_last4 as account_last4,
           (b.verified_at is not null) as bank_verified,
           w.decided_at,
           w.decision_reason,
           w.payout_reference,
           w.payout_method,
           w.paid_at,
           w.failure_reason
    from ledger.withdrawals w
    join instructor.bank_accounts b on b.id = w.bank_account_id
    where w.instructor_profile_id = v_profile
      and (p_id is null or w.id = p_id)
      -- The cursor names the last row of the previous page; comparing the tuple keeps two requests
      -- written in one transaction in a stable order.
      and (
        p_id is not null
        or p_before is null
        or (w.requested_at, w.id) < (
          select c.requested_at, c.id
          from ledger.withdrawals c
          where c.id = p_before and c.instructor_profile_id = v_profile
        )
      )
    order by w.requested_at desc, w.id desc
    limit case when p_id is null then p_limit else 1 end;
end;
$$;

revoke all on function ledger.my_withdrawals(int, uuid, uuid) from public;
grant execute on function ledger.my_withdrawals(int, uuid, uuid) to authenticated;
