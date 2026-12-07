-- P11-6 slice D (SN-REF-001 §4.3–§4.4, §4.7, §6 D3/D10/D11, §7 S8–S12; SN-FS-PAY-001 §4 F10/F25,
-- §7 SN-BR-604/611/612, §9.2, §10; SN-DBD-001 §8.2).
--
-- Slice C recorded that the provider had refunded. This slice makes that record the whole
-- fulfilment: inside the same transaction as the `processed` row it appends the reversal, ends the
-- earning, ends the order and revokes the paid entitlement. Nothing is rewritten — every correction
-- is a new row (SN-BR-612's append-only rule still holds).
--
-- Two debits, each with `reverses_entry_id` pointing at the credit it cancels: the commission credit
-- on `platform_revenue` and the instructor's earning credit on `instructor_payable`. §9.2's third
-- line, "learner refund clearing", is not written: fulfilment never wrote the matching credit and
-- §8.1 has no clearing account kind, so a debit against it would leave an account negative with
-- nothing behind it (D3). The reversal therefore reverses exactly the credits the sale wrote, so a
-- platform-owned course (one commission credit, no earning) reverses with one debit.
--
-- The balance needs no special handling: the net debit lowers `posted`, so `available` falls with it,
-- and `ledger.instructor_balance()` never clamps a negative figure (SN-BR-611). The payout row and
-- its debit are untouched: the money did leave, and history says so.

create or replace function payments.process_refund(
  p_id uuid,
  p_provider_reference text
)
returns payments.refund_state
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_refund payments.refunds;
  v_order orders.orders;
  v_reference text := nullif(btrim(coalesce(p_provider_reference, '')), '');
  v_original record;
  v_entry uuid;
  v_entries uuid[] := '{}';
  v_earnings int := 0;
  v_entitlements int := 0;
begin
  if not identity.is_staff(array['admin', 'finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_refund from payments.refunds where id = p_id for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  -- S10: the row is already processed, so the call is a replay of the recording, not a second one.
  -- The reversal below has already been written and is not written again.
  if v_refund.state = 'processed' then
    return v_refund.state;
  end if;

  -- S7: only an approved refund is processed; `requested` and `rejected` both answer for approval.
  if v_refund.state <> 'approved' then
    raise exception 'approval_required' using errcode = '42501';
  end if;

  if v_reference is null then
    raise exception 'invalid_reference' using errcode = '22023';
  end if;

  -- The order is locked before its ledger is read, so two writes for one order cannot interleave.
  select * into v_order from orders.orders where id = v_refund.order_id for update;

  -- D10: a refunded sale is not earned, whatever state it was in — including `withdrawn`, whose
  -- payout is not rewritten.
  update ledger.earnings
  set state = 'reversed'
  where order_id = v_order.id and state <> 'reversed';

  get diagnostics v_earnings = row_count;

  -- §4.3: one debit per credit the sale wrote, each pointing at the row it cancels. The `not exists`
  -- guard is belt and braces — the replay above already returns before this loop — so no entry can
  -- be reversed twice.
  for v_original in
    select en.id, en.account_id, en.amount_minor, en.currency, en.earning_id
    from ledger.entries en
    where en.order_id = v_order.id
      and en.direction = 'credit'
      and en.entry_type in ('commission', 'earning')
      and not exists (
        select 1 from ledger.entries rv where rv.reverses_entry_id = en.id
      )
    order by en.sequence
  loop
    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency,
      order_id, earning_id, reverses_entry_id, description
    )
    values (
      v_original.account_id, 'reversal', 'debit', v_original.amount_minor, v_original.currency,
      v_order.id, v_original.earning_id, v_original.id,
      'refund reversal for ' || v_order.reference
    )
    returning id into v_entry;

    v_entries := array_append(v_entries, v_entry);
  end loop;

  -- §4.7/D11: paid access ends with the payment. The enrolment, the lesson progress and the
  -- completion record stay as the history of what was learned; a later purchase opens a new
  -- entitlement because the active-unique index counts only unrevoked rows.
  update enrolment.entitlements
  set revoked_at = now(),
      revocation_reason = 'refund'
  where order_id = v_order.id
    and revoked_at is null;

  get diagnostics v_entitlements = row_count;

  update orders.orders
  set state = 'refunded'
  where id = v_order.id;

  update payments.refunds
  set state = 'processed',
      processed_at = now(),
      provider_reference = v_reference
  where id = v_refund.id;

  -- §14's four facts: actor, instant, correlation (the refund's own id) and before/after. The
  -- reversal's entry ids, the earning and order states and the revoked entitlement count are the
  -- after-state this act produced, so the audit row names the money, not only the row.
  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    v_actor, 'refund.processed', 'payments.refund', v_refund.id::text,
    jsonb_build_object('state', v_refund.state, 'orderState', v_order.state),
    jsonb_build_object(
      'state', 'processed',
      'amountMinor', v_refund.amount_minor,
      'currency', v_refund.currency,
      'orderReference', v_order.reference,
      'providerReference', v_reference,
      'orderState', 'refunded',
      'earningState', case when v_earnings > 0 then 'reversed' else null end,
      'reversalEntryIds', to_jsonb(v_entries),
      'revokedEntitlements', v_entitlements
    ),
    v_refund.id::text
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_refund.requested_by,
    'refund_notice',
    'Refund processed',
    'Your refund of ' || v_refund.currency || ' ' || v_refund.amount_minor
      || ' has been processed. Reference ' || v_reference || '.',
    '/dashboard/purchases/' || v_order.reference
  );

  return 'processed'::payments.refund_state;
end;
$$;

revoke all on function payments.process_refund(uuid, text) from public;
grant execute on function payments.process_refund(uuid, text) to authenticated;
