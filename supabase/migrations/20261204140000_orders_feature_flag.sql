-- P11-1 slice D (SN-ORD-001 §4.7, SN-FS-PAY-001 §3, §12).
--
-- The course page is public and reads `feature_payments` before it renders the Buy control, but
-- `admin.settings` is staff-readable only. This helper follows `orders.setting_int` (slice B) for a
-- JSON boolean, so the flag is read without widening the table's policy to visitors or learners.
-- The seeded value is `false` until the R3 gate turns it on (D7), and a flag that is absent
-- answers the caller's fallback rather than failing the page.

create or replace function orders.setting_bool(p_key text, p_default boolean)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::boolean from admin.settings where key = p_key),
    p_default
  );
$$;

revoke all on function orders.setting_bool(text, boolean) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function orders.setting_bool(text, boolean) to authenticated';
  end if;

  -- The control is rendered on a public page, so `anon` reads the flag and nothing else. The
  -- schema usage grant is what the SQL suite found missing: the helper is useless to a visitor
  -- without it, and it opens no table (the `orders` tables carry no `anon` grant).
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema orders to anon';
    execute 'grant execute on function orders.setting_bool(text, boolean) to anon';
  end if;
end;
$$;
