-- P11-5 slice F (SN-UIS-001 §7; SN-WDR-001 D5; SN-FS-PAY-001 §11).
--
-- The instructor's request form has to state the smallest withdrawal, and D5 says that figure is
-- the console's `min_withdrawal_minor` rather than a constant. `admin.settings` is staff-readable
-- only and `orders.setting_int` is not granted to a browser role, so the page cannot read either.
-- This is the one guarded read it needs: platform policy, one number, no row of anybody's.
--
-- It follows `orders.setting_bool` (P11-1 slice D): `SECURITY DEFINER`, granted to `authenticated`
-- and not to `anon`, because the form is behind a session. No new setting, no write.
create or replace function ledger.withdrawal_policy()
returns table (min_withdrawal_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select orders.setting_int('min_withdrawal_minor', 500000)::bigint;
$$;

revoke all on function ledger.withdrawal_policy() from public;
grant execute on function ledger.withdrawal_policy() to authenticated;
