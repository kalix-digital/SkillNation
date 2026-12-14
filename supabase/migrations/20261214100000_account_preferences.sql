-- P8-28 (Product Owner mocks, 14 December 2026; SN-FS-SM-F07, SN-MOD-015, SN-API-009).
--
-- Account preferences: the learning goal, the topics a learner cares about and whether the platform
-- may email them. Until now the `/preferences` screen could only offer the profile fields, because
-- nothing stored a choice; this table gives the choices a home.
--
-- One row per account, and the row is the learner's: the policies below let `auth.uid()` read and
-- write only its own row, and no other role can reach the table. `email_notifications` is read by the
-- email worker before a send, so turning it off has an effect the learner can see (no more email).
-- `promotions` is stored beside it and applies to promotional email; every template the platform
-- sends today is transactional, so the flag is read back on the screen and gates nothing else yet.
--
-- `topic_slugs` holds `catalogue.categories.slug` values. The route checks them against the live
-- categories before it writes, so a renamed category does not leave a dead choice behind; the check
-- here only bounds the array, because a foreign key to a text column would block a category rename.

create table identity.account_preferences (
  account_id uuid primary key references identity.accounts (id) on delete cascade,
  learning_goal text check (
    learning_goal is null or learning_goal in ('career', 'skills', 'business', 'personal', 'other')
  ),
  topic_slugs text[] not null default '{}'::text[] check (
    cardinality(topic_slugs) <= 12
    and array_position(topic_slugs, null) is null
  ),
  email_notifications boolean not null default true,
  promotions boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_account_preferences_updated
  before update on identity.account_preferences
  for each row execute function identity.touch_updated_at();

alter table identity.account_preferences enable row level security;
alter table identity.account_preferences force row level security;

create policy account_preferences_self_read on identity.account_preferences
  for select using (account_id = auth.uid());
create policy account_preferences_self_write on identity.account_preferences
  for insert with check (account_id = auth.uid());
create policy account_preferences_self_update on identity.account_preferences
  for update using (account_id = auth.uid()) with check (account_id = auth.uid());

-- Supabase roles exist in hosted environments; the guard keeps the migration runnable against a
-- bare PostgreSQL instance used for local verification.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select, insert, update on identity.account_preferences to authenticated';
  end if;
end $$;

-- The email worker runs on the owner connection and needs the switch for any account, so it reads
-- the table directly; no browser role can. A lookup by account id is the only access pattern.
comment on table identity.account_preferences is
  'Per-account preferences (P8-28): learning goal, topic slugs, email consent. Owner-read by the email worker.';
