-- P11-5 slice D (SN-WDR-001 §4.1, §4.4, §7 S11–S12; SN-FS-PAY-001 §5 F23/F32, §7 SN-BR-607;
-- SN-DBD-001 §8.5/§12; SN-API-107).
--
-- P11-3 left the third term of F23 at zero and said so. Now that a request exists, the term is the
-- sum of the rows that still claim money — `requested` and `approved` — so `available` falls the
-- instant a request is made and returns when the row is rejected, fails or is paid. The signature
-- does not change: two routes already read it (D2).
--
-- `ledger.finance_withdrawals()` is the queue SN-FS-PAY-F32 asks for: one row per request with the
-- instructor, the amount, the bank account's state (its name and last four, never its number) and
-- that instructor's current available balance in the row's currency. It is a guarded read like the
-- other finance one, because the tables are forced-RLS and closed to every browser role.

-- ------------------------------------------------------------------ 1. the reserved term (F23)
create or replace function ledger.instructor_balance()
returns table (
  currency char(3),
  posted_minor bigint,
  pending_minor bigint,
  reserved_minor bigint,
  available_minor bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  return query
    select d.currency,
           d.posted_minor,
           d.pending_minor,
           d.reserved_minor,
           d.posted_minor - d.pending_minor - d.reserved_minor as available_minor
    from (
      select a.id,
             a.currency,
             coalesce(sum(case when en.direction = 'credit' then en.amount_minor
                               else -en.amount_minor end), 0)::bigint as posted_minor,
             coalesce((
               select sum(e.net_minor)::bigint
               from ledger.earnings e
               join ledger.entries held on held.earning_id = e.id
               where held.account_id = a.id and e.state = 'pending'
             ), 0)::bigint as pending_minor,
             -- SN-BR-607: money claimed by a request is not spendable, so it is subtracted like
             -- the unsettled sales are. The profile is the account's, so no request of another
             -- instructor can reserve this balance.
             coalesce((
               select sum(w.amount_minor)::bigint
               from ledger.withdrawals w
               join instructor.instructor_profiles p on p.id = w.instructor_profile_id
               where p.account_id = a.owner_account_id
                 and w.currency = a.currency
                 and w.state in ('requested', 'approved')
             ), 0)::bigint as reserved_minor
      from ledger.accounts a
      left join ledger.entries en on en.account_id = a.id
      where a.kind = 'instructor_payable' and a.owner_account_id = v_actor
      group by a.id, a.currency
    ) as d
    order by d.currency;
end;
$$;

revoke all on function ledger.instructor_balance() from public;
grant execute on function ledger.instructor_balance() to authenticated;

-- ------------------------------------------------------------------ 2. the finance queue (F32)
--
-- Newest first, optionally one state, bounded so a page cannot ask for the whole table. The bank
-- number is not in the return type at all: only the account's name, its last four and whether it
-- has been verified, which is what F32 asks finance to look at.
create or replace function ledger.finance_withdrawals(
  p_state ledger.withdrawal_state default null,
  p_limit int default 50
)
returns table (
  id uuid,
  requested_at timestamptz,
  state ledger.withdrawal_state,
  amount_minor bigint,
  currency char(3),
  instructor_profile_id uuid,
  instructor_slug text,
  instructor_display_name text,
  bank_name text,
  account_name text,
  account_last4 char(4),
  bank_verified boolean,
  decided_at timestamptz,
  decision_reason text,
  payout_reference text,
  payout_method text,
  paid_at timestamptz,
  failure_reason text,
  available_minor bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select w.id,
           w.requested_at,
           w.state,
           w.amount_minor,
           w.currency,
           w.instructor_profile_id,
           p.slug,
           pr.display_name,
           b.bank_name,
           b.account_name,
           b.account_number_last4,
           b.verified_at is not null,
           w.decided_at,
           w.decision_reason,
           w.payout_reference,
           w.payout_method,
           w.paid_at,
           w.failure_reason,
           -- The same derivation the instructor reads, so finance and the instructor cannot
           -- disagree about what is available: posted − pending − reserved for that account.
           coalesce((
             select sum(case when en.direction = 'credit' then en.amount_minor
                             else -en.amount_minor end)::bigint
             from ledger.accounts a
             left join ledger.entries en on en.account_id = a.id
             where a.kind = 'instructor_payable'
               and a.owner_account_id = p.account_id
               and a.currency = w.currency
             group by a.id
           ), 0)::bigint
           - coalesce((
             select sum(e.net_minor)::bigint
             from ledger.earnings e
             join ledger.entries held on held.earning_id = e.id
             join ledger.accounts a on a.id = held.account_id
             where a.kind = 'instructor_payable'
               and a.owner_account_id = p.account_id
               and a.currency = w.currency
               and e.state = 'pending'
           ), 0)::bigint
           - coalesce((
             select sum(o.amount_minor)::bigint
             from ledger.withdrawals o
             where o.instructor_profile_id = w.instructor_profile_id
               and o.currency = w.currency
               and o.state in ('requested', 'approved')
           ), 0)::bigint as available_minor
    from ledger.withdrawals w
    join instructor.instructor_profiles p on p.id = w.instructor_profile_id
    join identity.accounts ac on ac.id = p.account_id
    left join identity.profiles pr on pr.account_id = p.account_id
    join instructor.bank_accounts b on b.id = w.bank_account_id
    where p_state is null or w.state = p_state
    order by w.requested_at desc, w.id desc
    limit p_limit;
end;
$$;

revoke all on function ledger.finance_withdrawals(ledger.withdrawal_state, int) from public;
grant execute on function ledger.finance_withdrawals(ledger.withdrawal_state, int) to authenticated;
