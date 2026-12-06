-- P11-5 slice C (SN-WDR-001 §4.3, §7 S6–S10; SN-FS-PAY-001 §4 F33/F34/F35, §7 SN-BR-609,
-- §12; SN-DBD-001 §8.4).
--
-- Three decisions over one row: finance approves or rejects it, a recorded payout ends it with one
-- debit entry and the earnings that paid for it, and a failed payout releases the reservation
-- without writing any. Each is one transaction, each refuses a second decision on a decided row
-- rather than overwriting history, and each writes one audit row and one in-app notice (Q2: in-app
-- only, so nothing is queued for email).
--
-- The payout is **recorded, not initiated** (D10, Q4): Paystack's transfers API needs merchant
-- onboarding that is not complete, so a finance officer enters the reference and method the
-- provider's console shows. The state model does not depend on the API — when it arrives it would
-- fill `payout_reference` itself rather than change any transition.

-- ------------------------------------------------------------------ two recorded additions
-- SN-DBD-001 §8.4 carries neither F34's method nor F35's failure reason. Both are stored rather
-- than folded into `decision_reason`, because a payout's method and a failure's reason are facts
-- about the money leaving, not about the approval — and the notice F35 requires has to repeat one
-- of them to the instructor. Recorded as D17; a later SN-DBD-001 revision should carry both.
alter table ledger.withdrawals add column payout_method text;
alter table ledger.withdrawals add column failure_reason text;

-- The payout's reference is what P11-7 reconciles against the provider's own statement, so one
-- reference maps to at most one withdrawal — the same shape as SN-BR-603's order reference.
create unique index uq_ledger_withdrawals_payout_reference
  on ledger.withdrawals (payout_reference)
  where payout_reference is not null;

-- ------------------------------------------------------------------ 1. approve or reject (F33)
--
-- Finance only, and never the requester: a row's own instructor cannot decide it even when they
-- hold a finance role (D14, the same refusal P10-1 makes on a self-review). A rejection carries a
-- reason; an approval does not need one. The row moves once — a second decision is a conflict, not
-- an overwrite (D8).
create or replace function ledger.decide_withdrawal(
  p_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns ledger.withdrawal_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_withdrawal ledger.withdrawals;
  v_profile instructor.instructor_profiles;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_state ledger.withdrawal_state;
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_withdrawal from ledger.withdrawals where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select * into v_profile from instructor.instructor_profiles
  where id = v_withdrawal.instructor_profile_id;

  -- S6/D14: the requester is the profile's account, and a finance officer who is also the
  -- instructor cannot approve their own money.
  if v_profile.account_id = v_actor then
    raise exception 'self_decision' using errcode = '42501';
  end if;

  if v_withdrawal.state <> 'requested' then
    raise exception 'already_decided' using errcode = '23505',
      detail = v_withdrawal.state::text;
  end if;

  if not p_approve and v_reason is null then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  v_state := case when p_approve then 'approved' else 'rejected' end::ledger.withdrawal_state;

  update ledger.withdrawals
  set state = v_state,
      decided_by = v_actor,
      decided_at = now(),
      decision_reason = v_reason
  where id = v_withdrawal.id;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor,
    case when p_approve then 'withdrawal.approved' else 'withdrawal.rejected' end,
    'ledger.withdrawal', v_withdrawal.id::text,
    jsonb_build_object('state', v_withdrawal.state),
    jsonb_build_object(
      'state', v_state,
      'amountMinor', v_withdrawal.amount_minor,
      'currency', v_withdrawal.currency,
      'decisionReason', v_reason
    ),
    v_withdrawal.id::text
  );

  -- Q2/D13: the instructor hears the decision in-app. The reason is on the notice when there is
  -- one, so a rejection is actionable without opening the console.
  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_profile.account_id,
    'withdrawal_notice',
    case when p_approve then 'Withdrawal approved' else 'Withdrawal rejected' end,
    case
      when p_approve then 'Your withdrawal request has been approved and is queued for payout.'
      else 'Your withdrawal request was rejected: ' || v_reason
    end,
    '/instructor/withdrawals'
  );

  return v_state;
end;
$$;

revoke all on function ledger.decide_withdrawal(uuid, boolean, text) from public;
grant execute on function ledger.decide_withdrawal(uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------------ 2. record the payout (F34)
--
-- Approved only (SN-BR-609, S7). One debit entry on the instructor's payable account carries the
-- withdrawal's id — that is what ends the reservation in the ledger — and the `available` earnings
-- that paid for it become `withdrawn` oldest first (D11), so the statement says which sale left the
-- platform. A replay against a paid row is a no-op (S10): no second entry, no second audit row and
-- no rewrite of the reference the first recording made.
create or replace function ledger.record_payout(
  p_id uuid,
  p_reference text,
  p_method text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_withdrawal ledger.withdrawals;
  v_profile instructor.instructor_profiles;
  v_account uuid;
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
  v_method text := nullif(btrim(coalesce(p_method, '')), '');
  v_entry uuid;
  v_remaining bigint;
  v_marked int := 0;
  v_earning record;
  v_net bigint;
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_withdrawal from ledger.withdrawals where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- S10: the row is already paid, so the call is a replay of the recording, not a new payout.
  if v_withdrawal.state = 'paid' then
    return null;
  end if;

  if v_withdrawal.state = 'requested' then
    raise exception 'approval_required' using errcode = '42501';
  end if;

  if v_withdrawal.state <> 'approved' then
    raise exception 'not_payable' using errcode = '23514', detail = v_withdrawal.state::text;
  end if;

  if v_reference is null then
    raise exception 'invalid_reference' using errcode = '22023';
  end if;

  if v_method is null then
    raise exception 'invalid_method' using errcode = '22023';
  end if;

  select * into v_profile from instructor.instructor_profiles
  where id = v_withdrawal.instructor_profile_id;

  select id into v_account from ledger.accounts
  where kind = 'instructor_payable'
    and owner_account_id = v_profile.account_id
    and currency = v_withdrawal.currency;

  if not found then
    raise exception 'not_payable' using errcode = '23514', detail = 'no_payable_account';
  end if;

  insert into ledger.entries (
    account_id, entry_type, direction, amount_minor, currency, withdrawal_id, description
  )
  values (
    v_account, 'payout', 'debit', v_withdrawal.amount_minor, v_withdrawal.currency,
    v_withdrawal.id, 'payout ' || v_reference
  )
  returning id into v_entry;

  update ledger.withdrawals
  set state = 'paid',
      payout_reference = v_reference,
      payout_method = v_method,
      paid_at = now()
  where id = v_withdrawal.id;

  -- D11: oldest available earnings first, until the payout is covered. An earning is marked whole —
  -- the ledger has no partial state — so an amount smaller than one earning marks that earning and
  -- stops; a remainder larger than every earning leaves the rest to the debit alone.
  v_remaining := v_withdrawal.amount_minor;

  for v_earning in
    select e.id, e.net_minor
    from ledger.earnings e
    where e.instructor_profile_id = v_withdrawal.instructor_profile_id
      and e.currency = v_withdrawal.currency
      and e.state = 'available'
    order by e.available_at nulls last, e.created_at, e.id
  loop
    exit when v_remaining <= 0;

    update ledger.earnings set state = 'withdrawn' where id = v_earning.id;

    v_remaining := v_remaining - v_earning.net_minor;
    v_marked := v_marked + 1;
  end loop;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'withdrawal.paid', 'ledger.withdrawal', v_withdrawal.id::text,
    jsonb_build_object('state', v_withdrawal.state),
    jsonb_build_object(
      'state', 'paid',
      'amountMinor', v_withdrawal.amount_minor,
      'currency', v_withdrawal.currency,
      'payoutReference', v_reference,
      'payoutMethod', v_method,
      'debitEntryId', v_entry,
      'earningsWithdrawn', v_marked
    ),
    v_withdrawal.id::text
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_profile.account_id,
    'withdrawal_notice',
    'Withdrawal paid',
    'Your withdrawal was paid. Reference ' || v_reference || '.',
    '/instructor/withdrawals'
  );

  return v_entry;
end;
$$;

revoke all on function ledger.record_payout(uuid, text, text) from public;
grant execute on function ledger.record_payout(uuid, text, text) to authenticated;

-- ------------------------------------------------------------------ 3. a failed payout (F35)
--
-- The money never left, so no entry is written and the reservation is released the moment the row
-- stops being `approved`: `available` returns to its earlier figure by itself. The reason is
-- stored and repeated on the notice, and a replay against a failed row changes nothing (S10).
create or replace function ledger.fail_payout(
  p_id uuid,
  p_reason text
)
returns ledger.withdrawal_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_withdrawal ledger.withdrawals;
  v_profile instructor.instructor_profiles;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_withdrawal from ledger.withdrawals where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- S10: already failed — the second call is a replay, not a second failure.
  if v_withdrawal.state = 'failed' then
    return v_withdrawal.state;
  end if;

  if v_withdrawal.state = 'requested' then
    raise exception 'approval_required' using errcode = '42501';
  end if;

  if v_withdrawal.state <> 'approved' then
    raise exception 'not_payable' using errcode = '23514', detail = v_withdrawal.state::text;
  end if;

  if v_reason is null then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  select * into v_profile from instructor.instructor_profiles
  where id = v_withdrawal.instructor_profile_id;

  update ledger.withdrawals
  set state = 'failed',
      failure_reason = v_reason
  where id = v_withdrawal.id;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'withdrawal.failed', 'ledger.withdrawal', v_withdrawal.id::text,
    jsonb_build_object('state', v_withdrawal.state),
    jsonb_build_object(
      'state', 'failed',
      'amountMinor', v_withdrawal.amount_minor,
      'currency', v_withdrawal.currency,
      'failureReason', v_reason
    ),
    v_withdrawal.id::text
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_profile.account_id,
    'withdrawal_notice',
    'Withdrawal failed',
    'Your withdrawal could not be paid: ' || v_reason || '. The amount is available again.',
    '/instructor/withdrawals'
  );

  return 'failed'::ledger.withdrawal_state;
end;
$$;

revoke all on function ledger.fail_payout(uuid, text) from public;
grant execute on function ledger.fail_payout(uuid, text) to authenticated;
