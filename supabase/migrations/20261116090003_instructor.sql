-- 0003 instructor: profiles, applications, bank accounts

create table instructor.instructor_profiles (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique references identity.accounts (id) on delete cascade,
  slug text not null unique,
  headline text,
  biography text,
  expertise jsonb not null default '[]'::jsonb,
  portfolio_links jsonb not null default '[]'::jsonb,
  identity_reference text,
  status instructor.instructor_status not null default 'pending',
  approved_at timestamptz,
  approved_by uuid references identity.accounts (id),
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_instructor_status on instructor.instructor_profiles (status);

create trigger trg_instructor_profiles_updated
  before update on instructor.instructor_profiles
  for each row execute function identity.touch_updated_at();

create table instructor.applications (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  revision int not null default 1 check (revision > 0),
  payload jsonb not null,
  state instructor.application_state not null default 'submitted',
  reviewer_id uuid references identity.accounts (id),
  decision_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- At most one open application per account.
create unique index uq_applications_open
  on instructor.applications (account_id)
  where state in ('submitted', 'changes_requested');

create trigger trg_applications_updated
  before update on instructor.applications
  for each row execute function identity.touch_updated_at();

create table instructor.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  instructor_profile_id uuid not null references instructor.instructor_profiles (id) on delete cascade,
  bank_code text not null,
  bank_name text not null,
  account_number_enc text not null,
  account_number_last4 char(4) not null,
  account_name text not null,
  verified_at timestamptz,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One default payout account per instructor.
create unique index uq_bank_accounts_default
  on instructor.bank_accounts (instructor_profile_id)
  where is_default;

create trigger trg_bank_accounts_updated
  before update on instructor.bank_accounts
  for each row execute function identity.touch_updated_at();
