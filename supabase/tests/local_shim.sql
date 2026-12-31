-- Local verification shim: NOT a migration.
-- Provides the pieces Supabase supplies in a hosted project (auth schema, Supabase roles and
-- auth.uid()) so migrations can be applied to a plain PostgreSQL container for testing.

create schema if not exists auth;

-- Supabase hosts pgcrypto in the `extensions` schema. The bundled PostgreSQL used by
-- verify_local.py has no contrib extensions, so provide the one function the migrations call.
create schema if not exists extensions;
create or replace function extensions.gen_random_bytes(n int)
returns bytea
language sql
volatile
as $$
  select substring(uuid_send(gen_random_uuid()) from 1 for n);
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

-- Stand-in for the citext extension, which the bundled PostgreSQL used by verify_local.py lacks.
-- Hosted Supabase uses the real extension; behaviour differs only on case-sensitive comparison.
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'citext' and n.nspname = 'public') then
    create domain citext as text;
  end if;
end $$;

-- Mirrors the columns the application migrations rely on in Supabase's auth schema.
create table if not exists auth.users (
  id uuid primary key,
  email text unique,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Supabase reads the caller from the request JWT; locally the value is set per session.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant select, insert, update, delete on auth.users to authenticated, service_role;
