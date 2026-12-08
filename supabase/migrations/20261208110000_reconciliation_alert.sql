-- P11-7 slice C (SN-REC-001 §4.6, §6 D1/D5–D7, §7 S7–S8; SN-FS-PAY-001 §13, §14;
-- SN-FS-ADM-001 §6 "Reconciliation variance detected → Email + in-app to finance").
--
-- Slice B wrote the snapshot and said nothing about it. §13 does not stop there: any non-zero variance
-- "raises an alert to finance with the affected references", and SN-FS-ADM §6 names both channels. This
-- slice adds that branch to the run — one `admin.audit_log` row for §14, and for every account holding
-- `finance` or `super_admin` one in-app notice and one queued email carrying the variance and up to ten
-- affected references.
--
-- A run that reconciles is silent on purpose: an alert that fires on a clean day is noise, and criterion 6
-- is about the zero rather than about a message. A replay writes nothing at all (slice B's D1), so a
-- retried scheduler run cannot re-alert the same day.

create or replace function ledger.run_reconciliation(
  p_day date default null,
  p_currency char(3) default null
)
returns setof ledger.reconciliation_snapshots
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'UTC')::date;
  v_day date := coalesce(p_day, ((now() at time zone 'UTC')::date - 1));
  v_row record;
  v_references int;
  v_written uuid;
  v_correlation text;
  v_reference_list text;
  v_account record;
begin
  -- A future day has not happened, so its totals are not final and a snapshot of it would be a guess.
  if v_day >= v_today then
    raise exception 'invalid_day' using errcode = '22023', detail = v_day::text;
  end if;

  if p_currency is not null and p_currency !~ '^[A-Z]{3}$' then
    raise exception 'invalid_currency' using errcode = '22023', detail = p_currency::text;
  end if;

  for v_row in
    select * from ledger.reconciliation_totals(v_day, v_day, p_currency)
  loop
    select count(*) into v_references
      from ledger.reconciliation_findings(v_day, v_day, v_row.currency);

    -- §14's correlation: one id shared by the snapshot, the audit row and every notice it raises.
    v_correlation := gen_random_uuid()::text;

    insert into ledger.reconciliation_snapshots (
      day, currency, provider_paid_minor, provider_refunded_minor, ledger_sale_minor,
      commission_minor, earning_minor, ledger_reversal_minor, payout_minor,
      payout_ledger_minor, adjustment_minor, variance_minor, reference_count, correlation_id
    )
    values (
      v_day, v_row.currency, v_row.provider_paid_minor, v_row.provider_refunded_minor,
      v_row.ledger_sale_minor, v_row.commission_minor, v_row.earning_minor,
      v_row.ledger_reversal_minor, v_row.payout_minor, v_row.payout_ledger_minor,
      v_row.adjustment_minor, v_row.variance_minor, v_references, v_correlation
    )
    on conflict (day, currency) do nothing
    returning id into v_written;

    -- D1: a replay found the row and wrote nothing, so there is nothing new to alert about.
    if v_written is null then
      continue;
    end if;

    -- A day that reconciles writes its snapshot and no message.
    if v_row.variance_minor = 0 then
      continue;
    end if;

    select coalesce(string_agg(f.kind || ' ' || f.reference, ', ' order by f.kind, f.reference), '')
      into v_reference_list
      from (
        select d.kind, d.reference
          from ledger.reconciliation_findings(v_day, v_day, v_row.currency) d
         limit 10
      ) f;

    insert into admin.audit_log
      (actor_account_id, action, target_type, target_id, before, after, correlation_id)
    values (
      null,
      'reconciliation.variance',
      'ledger.reconciliation',
      v_day::text || ':' || rtrim(v_row.currency),
      null,
      jsonb_build_object(
        'day', v_day,
        'currency', rtrim(v_row.currency),
        'varianceMinor', v_row.variance_minor::text,
        'providerPaidMinor', v_row.provider_paid_minor::text,
        'providerRefundedMinor', v_row.provider_refunded_minor::text,
        'ledgerSaleMinor', v_row.ledger_sale_minor::text,
        'ledgerReversalMinor', v_row.ledger_reversal_minor::text,
        'payoutMinor', v_row.payout_minor::text,
        'payoutLedgerMinor', v_row.payout_ledger_minor::text,
        'referenceCount', v_references,
        'references', v_reference_list
      ),
      v_correlation
    );

    -- D5: notifications are addressed to one account, so "to finance" is a fan-out — one row per
    -- account holding the role the reads admit. An Administrator without the role is not told, and
    -- nothing is sent to a deleted account.
    for v_account in
      select distinct a.id, a.email
        from identity.role_assignments ra
        join identity.accounts a on a.id = ra.account_id
       where ra.role in ('finance', 'super_admin')
         and a.deleted_at is null
    loop
      insert into notify.notifications (account_id, kind, title, body, link_path)
      values (
        v_account.id,
        'reconciliation_variance',
        'Reconciliation variance on ' || v_day::text,
        'The ' || v_day::text || ' ' || rtrim(v_row.currency) || ' reconciliation differs by '
          || v_row.variance_minor::text || ' minor units across ' || v_references::text
          || ' reference(s).',
        '/admin/ledger'
      );

      insert into notify.email_deliveries (account_id, template, recipient_hash, payload)
      values (
        v_account.id,
        'reconciliation_variance@1',
        encode(sha256(convert_to(lower(v_account.email::text), 'UTF8')), 'hex'),
        jsonb_build_object(
          'day', v_day::text,
          'currency', rtrim(v_row.currency),
          'varianceMinor', v_row.variance_minor::text,
          'referenceCount', v_references::text,
          'references', v_reference_list
        )
      );
    end loop;

    v_written := null;
    v_reference_list := null;
  end loop;

  return query
    select s.* from ledger.reconciliation_snapshots s
     where s.day = v_day
       and (p_currency is null or s.currency = p_currency)
     order by s.currency;
end;
$$;

revoke all on function ledger.run_reconciliation(date, char(3)) from public;
revoke all on function ledger.run_reconciliation(date, char(3)) from anon, authenticated;
