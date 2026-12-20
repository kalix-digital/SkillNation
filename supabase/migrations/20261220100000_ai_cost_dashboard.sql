-- P15-6: AI cost dashboard reads (SN-FS-AI-001 F19, SN-FS-AIC-001 F12, §6.4).
--
-- Two guarded staff reads for Administrator and Finance, on top of the run rows:
--   * ai.staff_cost_daily(limit) — per UTC day: completed runs, provider cost in USD micros and
--     in naira kobo at each run's recorded FX rate, credits charged, credit revenue (1 credit =
--     ₦1.00 = 100 kobo) and the margin between revenue and provider cost.
--   * ai.staff_negative_margin_runs(limit) — completed runs whose credit charge is below their
--     provider cost in naira (flagged for review, SN-FS-AIC-001 §6.4).
-- Neither function returns message text, prompt text or account contact details. Both take the
-- caller from auth.uid() and require the Admin/Finance/Super Admin reader role.

create or replace function ai.staff_cost_daily(p_limit int default 90)
returns table (
  day text,
  runs int,
  provider_cost_usd_micros bigint,
  provider_cost_minor bigint,
  credits_charged bigint,
  credit_revenue_minor bigint,
  margin_minor bigint,
  negative_margin_runs int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.require_reader();
  if p_limit is null or p_limit < 1 or p_limit > 366 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  return query
    select to_char(d.day, 'YYYY-MM-DD'),
           d.runs::int,
           d.cost_micros::bigint,
           d.cost_minor::bigint,
           d.credits::bigint,
           d.revenue_minor::bigint,
           (d.revenue_minor - d.cost_minor)::bigint,
           d.negative_runs::int
    from (
      select (r.started_at at time zone 'UTC')::date as day,
             count(*) as runs,
             coalesce(sum(r.provider_cost_usd_micros), 0) as cost_micros,
             coalesce(sum(round(r.provider_cost_usd_micros * fx.rate / 10000)), 0) as cost_minor,
             coalesce(sum(r.credit_charged), 0) as credits,
             coalesce(sum(r.credit_charged * 100), 0) as revenue_minor,
             count(*) filter (
               where r.credit_charged * 1000000 < r.provider_cost_usd_micros * fx.rate
             ) as negative_runs
      from ai.runs r
      join ai.models m on m.id = r.model_id
      join ai.presets p on p.id = r.preset_id
      cross join lateral (
        select coalesce(nullif(r.fx_ngn_per_usd, 0), ai.setting_numeric('ai.fx_ngn_per_usd', 1600)) as rate
      ) fx
      where r.status = 'completed'
        and r.credit_charged is not null
        and r.provider_cost_usd_micros is not null
      group by (r.started_at at time zone 'UTC')::date
      order by 1 desc
      limit p_limit
    ) d
    order by d.day desc;
end;
$$;

create or replace function ai.staff_negative_margin_runs(p_limit int default 50)
returns table (
  run_id uuid,
  started_at timestamptz,
  model_name text,
  preset_key text,
  credits_charged int,
  provider_cost_usd_micros bigint,
  fx_ngn_per_usd numeric,
  margin_minor bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform ai.require_reader();
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid_limit' using errcode = '22023';
  end if;
  return query
    select r.id,
           r.started_at,
           m.display_name,
           p.key,
           r.credit_charged,
           r.provider_cost_usd_micros,
           fx.rate,
           (r.credit_charged * 100 - round(r.provider_cost_usd_micros * fx.rate / 10000))::bigint
    from ai.runs r
    join ai.models m on m.id = r.model_id
    join ai.presets p on p.id = r.preset_id
    cross join lateral (
      select coalesce(nullif(r.fx_ngn_per_usd, 0), ai.setting_numeric('ai.fx_ngn_per_usd', 1600)) as rate
    ) fx
    where r.status = 'completed'
      and r.credit_charged is not null
      and r.provider_cost_usd_micros is not null
      and r.credit_charged * 1000000 < r.provider_cost_usd_micros * fx.rate
    order by r.started_at desc, r.id
    limit p_limit;
end;
$$;

revoke all on function ai.staff_cost_daily(int) from public;
revoke all on function ai.staff_negative_margin_runs(int) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function ai.staff_cost_daily(int) to authenticated';
    execute 'grant execute on function ai.staff_negative_margin_runs(int) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function ai.staff_cost_daily(int) from anon';
    execute 'revoke all on function ai.staff_negative_margin_runs(int) from anon';
  end if;
end
$$;
