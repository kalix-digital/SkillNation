-- P11-5 slice B (SN-WDR-001 §4.1–§4.2, §7 S1–S5; SN-FS-PAY-001 §4 F30/F31, §7 SN-BR-602/607/608,
-- §11 `min_withdrawal_minor`, §12; SN-DBD-001 §8.4/§12).
--
-- A request is a row, so the money it claims is claimed the instant it is made and a second request
-- cannot reserve the same balance. The row is not a ledger entry: `posted` and `pending` do not move,
-- and an earning's state does not change until the money is actually paid (slice C). The only
-- derivation that changes because of this table is `available`, which slice D teaches
-- `ledger.instructor_balance()` to subtract from.
--
-- §12's shorthand ("withdrawals: select/insert own, finance select/decide") is served by guarded
-- functions, not by policies, for the same reason P11-3's reads are: the table is forced-RLS with no
-- policy, so no browser role reads or writes it directly. An own-insert policy would let a browser
-- choose the amount, which SN-BR-602 forbids.

create type ledger.withdrawal_state as enum
  ('requested', 'approved', 'rejected', 'paid', 'failed');

-- §8.4's columns exactly. The decision and payout columns are slice C's to fill; a request leaves
-- them null. `decision_reason` is the rejection's (F33); a failed payout's reason is slice C's.
create table ledger.withdrawals (
  id uuid primary key default gen_random_uuid(),
  instructor_profile_id uuid not null references instructor.instructor_profiles (id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  bank_account_id uuid not null references instructor.bank_accounts (id) on delete restrict,
  state ledger.withdrawal_state not null default 'requested',
  requested_at timestamptz not null default now(),
  decided_by uuid references identity.accounts (id) on delete set null,
  decided_at timestamptz,
  decision_reason text,
  payout_reference text,
  paid_at timestamptz
);

-- The instructor's own history, newest first (SN-API-062).
create index idx_ledger_withdrawals_instructor
  on ledger.withdrawals (instructor_profile_id, requested_at desc);

-- The reservation sum slice D subtracts, over the two states that still claim the money.
create index idx_ledger_withdrawals_reserved
  on ledger.withdrawals (instructor_profile_id, currency)
  where state in ('requested', 'approved');

-- `ledger.entries.withdrawal_id` has waited for this table since P11-2. The payout's debit is the
-- row that ends a reservation, so the reference becomes a real one now.
alter table ledger.entries
  add constraint entries_withdrawal_fk
  foreign key (withdrawal_id) references ledger.withdrawals (id) on delete restrict;

-- ------------------------------------------------------------------ closed to client roles
alter table ledger.withdrawals enable row level security;
alter table ledger.withdrawals force row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on ledger.withdrawals from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on ledger.withdrawals from anon';
  end if;
end;
$$;

-- ------------------------------------------------------------------ the request (F30/F31)
--
-- One transaction, five checks in the order an instructor needs them: the amount is a positive
-- number, the caller is an approved instructor, it clears the console's minimum, the bank account is
-- the caller's own and verified, and it fits inside the balance re-derived *here*, under a lock on
-- the payable account so two concurrent requests cannot both pass the same ceiling (D3, SN-BR-607).
--
-- The amount is a parameter but never trusted: the ceiling is computed from the append-only entries,
-- the pending earnings and the reservations this table holds, so a client amount can only be too
-- small to matter or refused — never a way to overdraw (SN-BR-602).
--
-- `p_currency` is optional because the balance is only meaningful in one currency. With one payable
-- account the function uses it; with several the caller must name one, so a figure is never summed
-- across currencies (D15).
create or replace function ledger.request_withdrawal(
  p_amount_minor bigint,
  p_bank_account_id uuid,
  p_currency char(3) default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_profile uuid;
  v_account uuid;
  v_currency char(3);
  v_accounts int;
  v_bank instructor.bank_accounts;
  v_minimum int;
  v_posted bigint;
  v_pending bigint;
  v_reserved bigint;
  v_available bigint;
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- S3: an amount that is not a positive number is refused before anything is read.
  if p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'invalid_amount' using errcode = '22023',
      detail = coalesce(p_amount_minor::text, 'null');
  end if;

  select id into v_profile
  from instructor.instructor_profiles
  where account_id = v_actor and status = 'approved';

  if not found then
    raise exception 'instructor_profile_required' using errcode = '42501';
  end if;

  -- D5: the minimum is the console's setting, never a constant here.
  v_minimum := orders.setting_int('min_withdrawal_minor', 500000);

  if p_amount_minor < v_minimum then
    raise exception 'amount_below_minimum' using errcode = '22023',
      detail = jsonb_build_object('minimumMinor', v_minimum)::text;
  end if;

  -- S5: the account must be the caller's own and verified (SN-BR-608's first half). A foreign
  -- account answers the same refusal as an unverified one, so an id is not a probe.
  select * into v_bank
  from instructor.bank_accounts
  where id = p_bank_account_id and instructor_profile_id = v_profile;

  if not found or v_bank.verified_at is null then
    raise exception 'bank_account_unverified' using errcode = '42501',
      detail = coalesce(p_bank_account_id::text, 'null');
  end if;

  if p_currency is not null then
    v_currency := upper(p_currency);

    select id into v_account
    from ledger.accounts
    where kind = 'instructor_payable'
      and owner_account_id = v_actor
      and currency = v_currency;

    if not found then
      raise exception 'invalid_currency' using errcode = '22023', detail = v_currency::text;
    end if;
  else
    select count(*) into v_accounts
    from ledger.accounts
    where kind = 'instructor_payable' and owner_account_id = v_actor;

    if v_accounts = 0 then
      -- Nothing has ever been posted for this instructor: the ceiling is zero, and the shortfall is
      -- the whole request.
      raise exception 'insufficient_balance' using errcode = '23514',
        detail = jsonb_build_object(
          'shortfallMinor', p_amount_minor,
          'availableMinor', 0
        )::text;
    end if;

    if v_accounts > 1 then
      raise exception 'currency_required' using errcode = '22023';
    end if;

    select id into v_account
    from ledger.accounts
    where kind = 'instructor_payable' and owner_account_id = v_actor;
  end if;

  -- D3: the lock serialises two requests for the same account, so the ceiling is re-read under it.
  select id, currency into v_account, v_currency
  from ledger.accounts
  where id = v_account
  for update;

  select coalesce(sum(case when en.direction = 'credit' then en.amount_minor
                           else -en.amount_minor end), 0)::bigint
    into v_posted
  from ledger.entries en
  where en.account_id = v_account;

  select coalesce(sum(e.net_minor), 0)::bigint
    into v_pending
  from ledger.earnings e
  join ledger.entries held on held.earning_id = e.id
  where held.account_id = v_account and e.state = 'pending';

  select coalesce(sum(w.amount_minor), 0)::bigint
    into v_reserved
  from ledger.withdrawals w
  where w.instructor_profile_id = v_profile
    and w.currency = v_currency
    and w.state in ('requested', 'approved');

  v_available := v_posted - v_pending - v_reserved;

  -- S4: the refusal carries the exact shortfall, so the page can say what is missing.
  if p_amount_minor > v_available then
    raise exception 'insufficient_balance' using errcode = '23514',
      detail = jsonb_build_object(
        'shortfallMinor', p_amount_minor - v_available,
        'availableMinor', v_available
      )::text;
  end if;

  insert into ledger.withdrawals (
    instructor_profile_id, amount_minor, currency, bank_account_id
  )
  values (v_profile, p_amount_minor, v_currency, v_bank.id)
  returning id into v_id;

  -- §14: actor, instant, correlation and the state this row was created in. The account's number is
  -- never written; its last four identify it.
  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'withdrawal.requested', 'ledger.withdrawal', v_id::text, null,
    jsonb_build_object(
      'state', 'requested',
      'amountMinor', p_amount_minor,
      'currency', v_currency,
      'instructorProfileId', v_profile,
      'bankAccountId', v_bank.id,
      'bankAccountLast4', v_bank.account_number_last4
    ),
    v_id::text
  );

  return v_id;
end;
$$;

-- S1: granted to `authenticated` only, like P11-3's reads, because the actor is `auth.uid()` — the
-- app reaches it through `readAs('authenticated', …)`, which sets the role and the claim together.
-- The amount, the profile, the account and the ceiling are all re-derived inside, so the grant gives
-- a caller the power to act as themselves and nothing else; `anon` holds no grant at all, and the
-- table itself stays closed to both.
revoke all on function ledger.request_withdrawal(bigint, uuid, char) from public;
grant execute on function ledger.request_withdrawal(bigint, uuid, char) to authenticated;
