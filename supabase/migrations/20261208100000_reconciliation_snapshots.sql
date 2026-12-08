-- P11-7 slice B (SN-REC-001 §4.1–§4.5, §6 D1–D4/D8–D9, §7 S1–S6, S9–S11;
-- SN-FS-PAY-001 §5 F27, §13, §14, §15 criterion 6; SN-FS-ADM-F44; SN-DBD-001 §7.3–§7.4, §8.1–§8.5).
--
-- §13 asks for a snapshot the platform cannot yet take the way it is worded: there is no provider
-- settlement statement to read (no `payments.payments`, no statement client, Paystack onboarding
-- unfinished), so D2 reconciles the record we do have — the orders the provider itself confirmed paid,
-- and the refunds finance recorded as processed — against the entries the ledger wrote for them. The
-- variance is therefore `(provider paid − provider refunded) − (ledger sale − ledger reversal)`, and it
-- is zero only when every paid order wrote its two credits and every processed refund wrote its two
-- debits. The statement half is recorded as unsettled in SN-REC-001 §9 rather than faked here.
--
-- This slice writes the snapshot, the period summary and the two detail reads. The alert §13 asks for,
-- the job route and the workflow are slice C; the module, SN-API-109 and the screen are slices D–E.

create table ledger.reconciliation_snapshots (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  provider_paid_minor bigint not null,
  provider_refunded_minor bigint not null,
  ledger_sale_minor bigint not null,
  commission_minor bigint not null,
  earning_minor bigint not null,
  ledger_reversal_minor bigint not null,
  payout_minor bigint not null,
  payout_ledger_minor bigint not null,
  adjustment_minor bigint not null,
  variance_minor bigint not null,
  -- How many references the run saw failing when it took the snapshot (S8). Stored rather than
  -- recomputed so the record says what the job found, not what today's data would say.
  reference_count int not null,
  -- §14's correlation id, shared by the snapshot and the audit row the alert writes (slice C).
  correlation_id text not null,
  created_at timestamptz not null default now()
);

-- D1: one snapshot per day and currency. The unique key is the idempotency: a replayed run finds the
-- row and writes nothing, because a snapshot is a record of what the job saw rather than a cache.
create unique index uq_reconciliation_snapshots_day
  on ledger.reconciliation_snapshots (day, currency);

create index idx_reconciliation_snapshots_day
  on ledger.reconciliation_snapshots (day desc, currency);

alter table ledger.reconciliation_snapshots enable row level security;

-- ------------------------------------------------------------------ closed to client roles
--
-- No policy, so no browser role reads the table directly: the guarded reads below are the only way in,
-- exactly as `payments.refunds` and `ledger.withdrawals` are read (S1).
revoke all on ledger.reconciliation_snapshots from anon, authenticated;

-- ------------------------------------------------------------------ the arithmetic, in one place
--
-- Internal: not granted to any browser role. The guarded reads and the job call it from a definer
-- context, so every caller sees the same figures and the variance is defined exactly once.
create or replace function ledger.reconciliation_totals(
  p_from date,
  p_to date,
  p_currency char(3) default null
)
returns table (
  currency char(3),
  provider_paid_minor bigint,
  provider_refunded_minor bigint,
  ledger_sale_minor bigint,
  commission_minor bigint,
  earning_minor bigint,
  ledger_reversal_minor bigint,
  payout_minor bigint,
  payout_ledger_minor bigint,
  adjustment_minor bigint,
  variance_minor bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  -- A day is UTC's: `paid_at`, `processed_at`, `created_at` and `paid_at` are timestamptz, and a
  -- server in another zone must not move a sale into a neighbouring day's reconciliation.
  v_from timestamptz := (p_from::timestamp at time zone 'UTC');
  v_to timestamptz := ((p_to + 1)::timestamp at time zone 'UTC');
begin
  if p_from is null or p_to is null then
    raise exception 'invalid_period' using errcode = '22023', detail = 'null period';
  end if;

  if p_to < p_from then
    raise exception 'invalid_period' using errcode = '22023', detail = p_from::text || '..' || p_to::text;
  end if;

  -- D4: a screen's read, bounded so a mistyped decade cannot make the database sum a century.
  if (p_to - p_from) > 365 then
    raise exception 'invalid_period' using errcode = '22023', detail = (p_to - p_from)::text || ' days';
  end if;

  if p_currency is not null and p_currency !~ '^[A-Z]{3}$' then
    raise exception 'invalid_currency' using errcode = '22023', detail = p_currency::text;
  end if;

  return query
    with currencies as (
      select o.currency from orders.orders o
       where o.provider_status = 'success'
         and o.paid_at >= v_from and o.paid_at < v_to
      union
      select r.currency from payments.refunds r
       where r.state = 'processed'
         and r.processed_at >= v_from and r.processed_at < v_to
      union
      select e.currency from ledger.entries e
       where e.created_at >= v_from and e.created_at < v_to
      union
      select w.currency from ledger.withdrawals w
       where w.state = 'paid'
         and w.paid_at >= v_from and w.paid_at < v_to
    ),
    scoped as (
      select c.currency from currencies c
      where p_currency is null or c.currency = p_currency
    ),
    figures as (
      select
        s.currency,
        coalesce((
          select sum(o.amount_minor) from orders.orders o
           where o.currency = s.currency
             and o.provider_status = 'success'
             and o.paid_at >= v_from and o.paid_at < v_to
        ), 0)::bigint as provider_paid_minor,
        coalesce((
          select sum(r.amount_minor) from payments.refunds r
           where r.currency = s.currency
             and r.state = 'processed'
             and r.processed_at >= v_from and r.processed_at < v_to
        ), 0)::bigint as provider_refunded_minor,
        coalesce((
          select sum(e.amount_minor) from ledger.entries e
           where e.currency = s.currency
             and e.direction = 'credit'
             and e.entry_type in ('commission', 'earning')
             and e.created_at >= v_from and e.created_at < v_to
        ), 0)::bigint as commission_and_earning_minor,
        coalesce((
          select sum(e.amount_minor) from ledger.entries e
           where e.currency = s.currency
             and e.direction = 'credit'
             and e.entry_type = 'commission'
             and e.created_at >= v_from and e.created_at < v_to
        ), 0)::bigint as commission_minor,
        coalesce((
          select sum(e.amount_minor) from ledger.entries e
           where e.currency = s.currency
             and e.direction = 'credit'
             and e.entry_type = 'earning'
             and e.created_at >= v_from and e.created_at < v_to
        ), 0)::bigint as earning_minor,
        coalesce((
          select sum(e.amount_minor) from ledger.entries e
           where e.currency = s.currency
             and e.direction = 'debit'
             and e.entry_type = 'reversal'
             and e.created_at >= v_from and e.created_at < v_to
        ), 0)::bigint as ledger_reversal_minor,
        coalesce((
          select sum(w.amount_minor) from ledger.withdrawals w
           where w.currency = s.currency
             and w.state = 'paid'
             and w.paid_at >= v_from and w.paid_at < v_to
        ), 0)::bigint as payout_minor,
        coalesce((
          select sum(e.amount_minor) from ledger.entries e
           where e.currency = s.currency
             and e.direction = 'debit'
             and e.entry_type = 'payout'
             and e.created_at >= v_from and e.created_at < v_to
        ), 0)::bigint as payout_ledger_minor,
        -- D9: nothing writes an adjustment yet, so the figure is reported and kept out of the
        -- variance. When one is written, its line joins this report rather than appearing silently.
        coalesce((
          select sum(case when e.direction = 'credit' then e.amount_minor else -e.amount_minor end)
            from ledger.entries e
           where e.currency = s.currency
             and e.entry_type = 'adjustment'
             and e.created_at >= v_from and e.created_at < v_to
        ), 0)::bigint as adjustment_minor
      from scoped s
    )
    select
      f.currency,
      f.provider_paid_minor,
      f.provider_refunded_minor,
      f.commission_and_earning_minor,
      f.commission_minor,
      f.earning_minor,
      f.ledger_reversal_minor,
      f.payout_minor,
      f.payout_ledger_minor,
      f.adjustment_minor,
      (f.provider_paid_minor - f.provider_refunded_minor)
        - (f.commission_and_earning_minor - f.ledger_reversal_minor) as variance_minor
    from figures f
    order by f.currency;
end;
$$;

revoke all on function ledger.reconciliation_totals(date, date, char(3)) from public;
revoke all on function ledger.reconciliation_totals(date, date, char(3)) from anon, authenticated;

-- ------------------------------------------------------------------ the failing references
--
-- §13's "affected references" and SN-FS-ADM-F44's variance detail are the same read. Each row is one
-- reference that disagrees with what the money says it should be, with both figures so finance can see
-- the size of the difference without opening the ledger (S4–S6). Internal, for the reason above.
create or replace function ledger.reconciliation_findings(
  p_from date,
  p_to date,
  p_currency char(3) default null
)
returns table (
  kind text,
  reference text,
  detail text,
  expected_minor bigint,
  actual_minor bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_from timestamptz := (p_from::timestamp at time zone 'UTC');
  v_to timestamptz := ((p_to + 1)::timestamp at time zone 'UTC');
begin
  if p_from is null or p_to is null or p_to < p_from or (p_to - p_from) > 365 then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  if p_currency is not null and p_currency !~ '^[A-Z]{3}$' then
    raise exception 'invalid_currency' using errcode = '22023', detail = p_currency::text;
  end if;

  return query
    -- Every order the provider confirmed paid in the period carries exactly the two credits
    -- fulfilment writes, summing to its own amount (SN-BR-602, SN-BR-606).
    select 'order'::text,
           p.reference,
           'the sale''s credits do not sum to the amount the provider confirmed'::text,
           p.amount_minor,
           coalesce(c.total, 0)::bigint
      from (
        select o.id, o.reference, o.currency, o.amount_minor
          from orders.orders o
         where o.provider_status = 'success'
           and o.paid_at >= v_from and o.paid_at < v_to
           and (p_currency is null or o.currency = p_currency)
      ) p
      left join (
        select e.order_id, sum(e.amount_minor) as total
          from ledger.entries e
         where e.direction = 'credit'
           and e.entry_type in ('commission', 'earning')
           and e.order_id is not null
         group by e.order_id
      ) c on c.order_id = p.id
     where coalesce(c.total, 0) <> p.amount_minor

    union all

    -- Every refund finance recorded as processed in the period carries its reversal debits
    -- (SN-FS-PAY-F25, SN-BR-610).
    select 'refund'::text,
           coalesce(r.provider_reference, o.reference),
           'the processed refund has no reversal debits behind it'::text,
           r.amount_minor,
           coalesce(v.total, 0)::bigint
      from (
        select rf.id, rf.order_id, rf.amount_minor, rf.currency, rf.provider_reference
          from payments.refunds rf
         where rf.state = 'processed'
           and rf.processed_at >= v_from and rf.processed_at < v_to
           and (p_currency is null or rf.currency = p_currency)
      ) r
      join orders.orders o on o.id = r.order_id
      left join (
        select e.order_id, sum(e.amount_minor) as total
          from ledger.entries e
         where e.direction = 'debit'
           and e.entry_type = 'reversal'
           and e.order_id is not null
         group by e.order_id
      ) v on v.order_id = r.order_id
     where coalesce(v.total, 0) <> r.amount_minor

    union all

    -- Every withdrawal that reached paid in the period has its payout debit (SN-FS-PAY-F34).
    select 'payout'::text,
           coalesce(w.payout_reference, 'withdrawal ' || w.id::text),
           'the paid withdrawal has no payout debit behind it'::text,
           w.amount_minor,
           coalesce(d.total, 0)::bigint
      from (
        select wd.id, wd.amount_minor, wd.currency, wd.payout_reference
          from ledger.withdrawals wd
         where wd.state = 'paid'
           and wd.paid_at >= v_from and wd.paid_at < v_to
           and (p_currency is null or wd.currency = p_currency)
      ) w
      left join (
        select e.withdrawal_id, sum(e.amount_minor) as total
          from ledger.entries e
         where e.direction = 'debit'
           and e.entry_type = 'payout'
           and e.withdrawal_id is not null
         group by e.withdrawal_id
      ) d on d.withdrawal_id = w.id
     where coalesce(d.total, 0) <> w.amount_minor

    union all

    -- A payout debit with no paid withdrawal behind it: money the ledger says left without a payout
    -- that says it did (D8).
    select 'payout'::text,
           coalesce(w.payout_reference, 'entry ' || e.sequence::text),
           'a payout debit has no paid withdrawal behind it'::text,
           0::bigint,
           e.amount_minor
      from ledger.entries e
      left join ledger.withdrawals w on w.id = e.withdrawal_id
     where e.entry_type = 'payout'
       and e.direction = 'debit'
       and e.created_at >= v_from and e.created_at < v_to
       and (p_currency is null or e.currency = p_currency)
       and (e.withdrawal_id is null or w.state <> 'paid')

    union all

    -- An order entry that names no order: it moved a figure the report cannot attribute, which is
    -- exactly what finance needs to see (S6).
    select 'entry'::text,
           'entry ' || e.sequence::text,
           'an order entry names no order'::text,
           0::bigint,
           e.amount_minor
      from ledger.entries e
     where e.order_id is null
       and e.entry_type in ('sale', 'commission', 'earning', 'reversal', 'refund', 'chargeback')
       and e.created_at >= v_from and e.created_at < v_to
       and (p_currency is null or e.currency = p_currency)

    order by 1, 2;
end;
$$;

revoke all on function ledger.reconciliation_findings(date, date, char(3)) from public;
revoke all on function ledger.reconciliation_findings(date, date, char(3)) from anon, authenticated;

-- ------------------------------------------------------------------ the finance reads (S2)
--
-- Guarded to `finance` and `super_admin`, the pair `ledger.finance_balances` uses (D3): a course
-- manager reads orders and never a financial summary, and an Administrator without the finance role
-- reads the console without the money.
create or replace function ledger.finance_summary(
  p_from date,
  p_to date,
  p_currency char(3) default null
)
returns table (
  currency char(3),
  provider_paid_minor bigint,
  provider_refunded_minor bigint,
  ledger_sale_minor bigint,
  commission_minor bigint,
  earning_minor bigint,
  ledger_reversal_minor bigint,
  payout_minor bigint,
  payout_ledger_minor bigint,
  adjustment_minor bigint,
  variance_minor bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not identity.is_staff(array['finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query select * from ledger.reconciliation_totals(p_from, p_to, p_currency);
end;
$$;

revoke all on function ledger.finance_summary(date, date, char(3)) from public;
grant execute on function ledger.finance_summary(date, date, char(3)) to authenticated;

create or replace function ledger.reconciliation_detail(
  p_from date,
  p_to date,
  p_currency char(3) default null
)
returns table (
  kind text,
  reference text,
  detail text,
  expected_minor bigint,
  actual_minor bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not identity.is_staff(array['finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query select * from ledger.reconciliation_findings(p_from, p_to, p_currency);
end;
$$;

revoke all on function ledger.reconciliation_detail(date, date, char(3)) from public;
grant execute on function ledger.reconciliation_detail(date, date, char(3)) to authenticated;

-- D10: what the job recorded then, beside what the ledger says now. A late correction shows as drift
-- rather than as an unexplained screen change.
create or replace function ledger.reconciliation_history(
  p_from date,
  p_to date,
  p_currency char(3) default null
)
returns table (
  day date,
  currency char(3),
  provider_paid_minor bigint,
  provider_refunded_minor bigint,
  ledger_sale_minor bigint,
  commission_minor bigint,
  earning_minor bigint,
  ledger_reversal_minor bigint,
  payout_minor bigint,
  payout_ledger_minor bigint,
  adjustment_minor bigint,
  variance_minor bigint,
  reference_count int,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not identity.is_staff(array['finance', 'super_admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_from is null or p_to is null or p_to < p_from or (p_to - p_from) > 365 then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  if p_currency is not null and p_currency !~ '^[A-Z]{3}$' then
    raise exception 'invalid_currency' using errcode = '22023', detail = p_currency::text;
  end if;

  return query
    select s.day, s.currency, s.provider_paid_minor, s.provider_refunded_minor,
           s.ledger_sale_minor, s.commission_minor, s.earning_minor,
           s.ledger_reversal_minor, s.payout_minor, s.payout_ledger_minor,
           s.adjustment_minor, s.variance_minor, s.reference_count, s.created_at
      from ledger.reconciliation_snapshots s
     where s.day >= p_from and s.day <= p_to
       and (p_currency is null or s.currency = p_currency)
     order by s.day desc, s.currency;
end;
$$;

revoke all on function ledger.reconciliation_history(date, date, char(3)) from public;
grant execute on function ledger.reconciliation_history(date, date, char(3)) to authenticated;

-- ------------------------------------------------------------------ the job (D1, D6)
--
-- SN-FS-PAY-001 §2 puts reconciliation snapshots on the system job list and §13 says daily. The job is
-- the system: this function has no browser grant at all, exactly as `ledger.promote_earnings` is closed
-- (P11-4 D1). It defaults to yesterday in UTC, because a day's totals are only final after it ends.
--
-- A replay returns the row the first run wrote and writes nothing (D1): the snapshot is a record, and a
-- retried scheduler run must not rewrite a day finance may already have read.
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

    insert into ledger.reconciliation_snapshots (
      day, currency, provider_paid_minor, provider_refunded_minor, ledger_sale_minor,
      commission_minor, earning_minor, ledger_reversal_minor, payout_minor,
      payout_ledger_minor, adjustment_minor, variance_minor, reference_count, correlation_id
    )
    values (
      v_day, v_row.currency, v_row.provider_paid_minor, v_row.provider_refunded_minor,
      v_row.ledger_sale_minor, v_row.commission_minor, v_row.earning_minor,
      v_row.ledger_reversal_minor, v_row.payout_minor, v_row.payout_ledger_minor,
      v_row.adjustment_minor, v_row.variance_minor, v_references, gen_random_uuid()::text
    )
    on conflict (day, currency) do nothing;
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
