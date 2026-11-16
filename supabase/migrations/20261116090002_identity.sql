-- 0002 identity: accounts, profiles, role assignments
-- Supabase Auth owns credentials and sessions (ADR-013), so accounts.id mirrors auth.users.id
-- and password_hash stays null. SN-DBD-001 s3.4/s3.5 session and token tables are intentionally
-- not created: duplicating Supabase Auth would give two sources of truth.

create table identity.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  email citext not null unique,
  password_hash text,
  status identity.account_status not null default 'active',
  email_verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_accounts_status on identity.accounts (status);

create trigger trg_accounts_updated
  before update on identity.accounts
  for each row execute function identity.touch_updated_at();

create table identity.profiles (
  account_id uuid primary key references identity.accounts (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 80),
  bio text check (bio is null or char_length(bio) <= 1000),
  avatar_path text,
  locale text not null default 'en-NG',
  country_code char(2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated
  before update on identity.profiles
  for each row execute function identity.touch_updated_at();

create table identity.role_assignments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  role identity.staff_role not null,
  granted_by uuid references identity.accounts (id),
  granted_at timestamptz not null default now(),
  unique (account_id, role)
);

create index idx_roles_role on identity.role_assignments (role);
