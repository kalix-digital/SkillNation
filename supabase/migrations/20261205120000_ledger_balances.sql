-- P11-3 slice B (SN-LED-001 v0.2 §4.1–§4.5, §7 S1–S12; SN-FS-PAY-001 §5 F23/F24/F28,
-- §7 SN-BR-601/607/611/612; SN-DBD-001 §8.2/§8.3/§8.5/§12; SN-API-052/060).
--
-- P11-2 left the core complete and closed to every browser role, but writable by the owner
-- connection (an earning's split and an account's identity could be rewritten), with no agreement
-- between an entry's currency and its account's, and with nothing that derives a balance or a
-- statement from the append-only rows. This migration adds the two frozen-column guards, the three
-- agreement checks and the four guarded reads. It writes no row, creates no account and stores no
-- balance: the figures are computed from `ledger.entries` and `ledger.earnings` every time.

-- ------------------------------------------------------------------ 1. an earning's money is frozen
-- §4.4 / SN-FS-PAY-F28 / SN-BR-612: the split a learner was charged is never edited. Only the
-- settlement columns P11-4 promotes (`state`, `available_at`) stay writable, so the second
-- delivery of one fulfilment cannot rewrite what the first one recorded.
create or replace function ledger.guard_earning_immutable()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.instructor_profile_id is distinct from old.instructor_profile_id
     or new.order_id is distinct from old.order_id
     or new.gross_minor is distinct from old.gross_minor
     or new.commission_minor is distinct from old.commission_minor
     or new.net_minor is distinct from old.net_minor
     or new.commission_rate_bps is distinct from old.commission_rate_bps
     or new.currency is distinct from old.currency then
    raise exception 'ledger_earning_is_immutable' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function ledger.guard_earning_immutable() from public;

create trigger trg_ledger_earnings_immutable
  before update on ledger.earnings
  for each row execute function ledger.guard_earning_immutable();

-- ------------------------------------------------------------------ 2. an account's identity is frozen
-- §4.4 D7: a re-homed account would change what every past entry means, so the kind, the owner
-- and the currency cannot move. Nothing else on the row is touched by the guard.
create or replace function ledger.guard_account_immutable()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.kind is distinct from old.kind
     or new.owner_account_id is distinct from old.owner_account_id
     or new.currency is distinct from old.currency then
    raise exception 'ledger_account_is_immutable' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function ledger.guard_account_immutable() from public;

create trigger trg_ledger_accounts_immutable
  before update on ledger.accounts
  for each row execute function ledger.guard_account_immutable();

-- ------------------------------------------------------------------ 3. the currency agreements
-- §4.4: a statement's arithmetic must fail loudly rather than silently mix currencies. An entry's
-- currency is its account's, and an earning's currency is its order's. Both are checked on insert,
-- because neither table accepts an update of those columns (and an entry accepts none at all).
create or replace function ledger.check_entry_currency()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_account_currency char(3);
begin
  select currency into v_account_currency from ledger.accounts where id = new.account_id;

  if found and v_account_currency is distinct from new.currency then
    raise exception 'ledger_currency_mismatch' using errcode = '23514',
      detail = jsonb_build_object(
        'accountCurrency', v_account_currency,
        'entryCurrency', new.currency,
        'accountId', new.account_id
      )::text;
  end if;

  return new;
end;
$$;

revoke all on function ledger.check_entry_currency() from public;

create trigger trg_ledger_entries_currency
  before insert on ledger.entries
  for each row execute function ledger.check_entry_currency();

create or replace function ledger.check_earning_currency()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_order_currency char(3);
begin
  select currency into v_order_currency from orders.orders where id = new.order_id;

  -- A missing order is the foreign key's to refuse, not this guard's.
  if found and v_order_currency is distinct from new.currency then
    raise exception 'ledger_currency_mismatch' using errcode = '23514',
      detail = jsonb_build_object(
        'orderCurrency', v_order_currency,
        'earningCurrency', new.currency,
        'orderId', new.order_id
      )::text;
  end if;

  return new;
end;
$$;

revoke all on function ledger.check_earning_currency() from public;

create trigger trg_ledger_earnings_currency
  before insert on ledger.earnings
  for each row execute function ledger.check_earning_currency();

-- ------------------------------------------------------------------ 4. the balance (F23, §4.1)
--
-- One row per payable account the caller owns: the balance is only meaningful in one currency, so
-- two currencies are never summed and no figure is invented for an account that does not exist yet.
-- `posted` is the sum of the append-only rows, so it cannot drift from them; `pending` is the net of
-- the earnings that are still `pending`, which fulfilment's credit has already posted but the
-- platform has not settled (SN-BR-601/607); `available` subtracts it so an unsettled sale is not
-- spendable. `reserved` is zero until P11-5's withdrawals table exists (Q1, D3), and no clamp is
-- applied, because a refund may leave the figure negative (SN-BR-611, D4).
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
           0::bigint as reserved_minor,
           d.posted_minor - d.pending_minor as available_minor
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
             ), 0)::bigint as pending_minor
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

-- ------------------------------------------------------------------ 5. the statement (F24, §4.3)
--
-- One row per earning, in `sequence` order, newest first. `sequence` is the page key rather than
-- `created_at`, because two entries written in one transaction share an instant and a page boundary
-- on the instant would drop or repeat a row. The course title is the order's course, the figures and
-- the state are the earning's, and `available_at` is the settlement date a pending row has not got.
create or replace function ledger.instructor_earnings(
  p_limit int default 20,
  p_before_sequence bigint default null
)
returns table (
  sequence bigint,
  earned_at timestamptz,
  course_title text,
  gross_minor bigint,
  commission_minor bigint,
  net_minor bigint,
  commission_rate_bps int,
  state ledger.earning_state,
  available_at timestamptz,
  currency char(3)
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

  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select en.sequence,
           en.created_at,
           c.title,
           e.gross_minor,
           e.commission_minor,
           e.net_minor,
           e.commission_rate_bps,
           e.state,
           e.available_at,
           e.currency
    from ledger.entries en
    join ledger.earnings e on e.id = en.earning_id
    join ledger.accounts a on a.id = en.account_id
    join orders.orders o on o.id = e.order_id
    join catalogue.courses c on c.id = o.course_id
    where a.kind = 'instructor_payable'
      and a.owner_account_id = v_actor
      and (p_before_sequence is null or en.sequence < p_before_sequence)
    order by en.sequence desc
    limit p_limit;
end;
$$;

revoke all on function ledger.instructor_earnings(int, bigint) from public;
grant execute on function ledger.instructor_earnings(int, bigint) to authenticated;

-- ------------------------------------------------------------------ 6. the finance total (§4.5)
--
-- SN-DBD-001 §12's Finance Controller row, which P11-7 reconciles: every account, with the total
-- that account's entries produce. It is a guarded read for the same reason as the other three — the
-- tables are forced-RLS and closed, so a policy is not a way to show a finance role the ledger.
create or replace function ledger.finance_balances(p_currency char(3) default null)
returns table (
  account_id uuid,
  account_kind ledger.account_kind,
  owner_account_id uuid,
  currency char(3),
  posted_minor bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not identity.is_staff(array['finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
    select m.id, m.kind, m.owner_account_id, m.currency, m.posted_minor
    from (
      select a.id,
             a.kind,
             a.owner_account_id,
             a.currency,
             coalesce(sum(case when en.direction = 'credit' then en.amount_minor
                               else -en.amount_minor end), 0)::bigint as posted_minor
      from ledger.accounts a
      left join ledger.entries en on en.account_id = a.id
      where p_currency is null or a.currency = p_currency
      group by a.id, a.kind, a.owner_account_id, a.currency
    ) as m
    order by m.currency, m.kind, m.id;
end;
$$;

revoke all on function ledger.finance_balances(char(3)) from public;
grant execute on function ledger.finance_balances(char(3)) to authenticated;
