-- P12-1 slice B (SN-RFL-001 §4.1, §4.2, §4.3, §4.8, §6 D2–D4/D7, §7 S1–S4, S15;
-- SN-FS-REF-001 F01–F03, F06, F09; SN-BR-501, SN-BR-503, SN-BR-509; SN-DBD-001 §9.1–§9.5, §12;
-- SN-API-070, 072, 073).
--
-- The referral engine's ground floor: the five tables SN-DBD-001 §9 defines, the code F01 issues on
-- first use, the click F03 records, and the three reads SN-API-070/072/073 serve. Nothing here
-- attributes a registration, qualifies one or grants an unlock — those are slices C and D.
--
-- The tables are closed to every browser role (D2), as `ledger` and `payments` are: a referral count
-- a browser can edit is a free course, so the code is issued only by `referral.my_code()` and every
-- read is a guarded function. The click path is the single writer a client-reachable caller reaches,
-- and it writes only hashed identifiers (SN-BR-509) and never says whether a code was real.
--
-- The engine is flag-gated at the route, not here (D13): `feature_referrals` is read by the routes in
-- slice F, so the database stays usable for the suites while the flag is false.

create schema if not exists referral;

revoke all on schema referral from public;

create type referral.attribution_state as enum ('pending', 'qualified', 'disqualified', 'revoked');

-- ---------------------------------------------------------------- §9.1 codes (F01)
--
-- One code per account, unique, 8 characters of the unambiguous alphabet — Crockford's twenty-two
-- letters and eight digits, without `0`, `1`, `I`, `L`, `O` or `U`, so a code survives being read
-- aloud or typed from a screenshot. Immutable by construction: no browser role holds any privilege on
-- the table and only `my_code()` inserts.
create table referral.codes (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique references identity.accounts (id) on delete cascade,
  code text not null unique check (code ~ '^[2-9A-HJKMNP-TV-Z]{8}$'),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- §9.2 clicks (F03)
--
-- Anonymous by definition, so there is no account column. `code` is the referenced code, not a copy
-- of the account: a click belongs to the link that carried it. The two identifiers are HMAC-SHA256
-- hex digests computed by the route under `REFERRAL_HASH_SECRET` and are never the raw values
-- (SN-BR-509): the cluster signal in §9 needs them comparable, not readable.
create table referral.clicks (
  id uuid primary key default gen_random_uuid(),
  code text not null references referral.codes (code) on delete cascade,
  course_id uuid references catalogue.courses (id) on delete set null,
  context text check (context is null or char_length(context) <= 40),
  ip_hash text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'),
  user_agent_hash text check (user_agent_hash is null or user_agent_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create index idx_referral_clicks_code on referral.clicks (code, created_at desc);
-- §9's same-network cluster reads this index: three clicks sharing a hash inside 24 hours.
create index idx_referral_clicks_ip on referral.clicks (ip_hash, created_at desc);

-- ---------------------------------------------------------------- §9.3 attributions (F04)
--
-- `referred_account_id` is unique, and that index *is* SN-BR-501: an attribution is written once and
-- never reassigned, because a second row for the same learner cannot exist. `course_id` is nullable
-- because the link may be course-less (Q2's answer), and it is `set null` on a course delete so the
-- registration record outlives the course.
create table referral.attributions (
  id uuid primary key default gen_random_uuid(),
  code text not null references referral.codes (code),
  referrer_account_id uuid not null references identity.accounts (id) on delete cascade,
  referred_account_id uuid not null unique references identity.accounts (id) on delete cascade,
  course_id uuid references catalogue.courses (id) on delete set null,
  state referral.attribution_state not null default 'pending',
  qualified_at timestamptz,
  disqualification_reason text,
  created_at timestamptz not null default now(),
  constraint attributions_qualified_has_instant
    check (state <> 'qualified' or qualified_at is not null)
);

create index idx_referral_attributions_referrer
  on referral.attributions (referrer_account_id, course_id, state);

-- ---------------------------------------------------------------- §9.4 unlocks (F07)
--
-- One unlock per (referrer, course), which is SN-BR-503. The threshold is snapshotted, so raising a
-- course's threshold afterwards cannot revoke what was earned (SN-BR-504), and the entitlement it
-- names is the only access it grants. `revoked_at` is written by the admin revocation (slice E) —
-- never by a threshold change, and never by a disqualification (SN-BR-508).
create table referral.unlocks (
  id uuid primary key default gen_random_uuid(),
  referrer_account_id uuid not null references identity.accounts (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  threshold int not null check (threshold between 1 and 1000),
  qualified_count int not null check (qualified_count >= 1),
  entitlement_id uuid not null references enrolment.entitlements (id) on delete cascade,
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now(),
  unique (referrer_account_id, course_id)
);

create index idx_referral_unlocks_course on referral.unlocks (course_id, created_at desc);

-- ---------------------------------------------------------------- §9.5 fraud signals (F12)
--
-- An observation, never a punishment (D11): a row records what the scan saw, and disqualification is
-- an admin act. One row per (attribution, signal) so a re-run of the scan is idempotent.
create table referral.fraud_signals (
  id uuid primary key default gen_random_uuid(),
  attribution_id uuid not null references referral.attributions (id) on delete cascade,
  signal text not null check (signal in (
    'same_network_cluster', 'disposable_domain', 'burst_signups', 'no_activity')),
  detail jsonb not null default '{}'::jsonb,
  reviewed_by uuid references identity.accounts (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (attribution_id, signal)
);

create index idx_referral_signals_unreviewed
  on referral.fraud_signals (created_at desc) where reviewed_at is null;

-- ---------------------------------------------------------------- closed to browser roles (D2)
alter table referral.codes enable row level security;
alter table referral.codes force row level security;
alter table referral.clicks enable row level security;
alter table referral.clicks force row level security;
alter table referral.attributions enable row level security;
alter table referral.attributions force row level security;
alter table referral.unlocks enable row level security;
alter table referral.unlocks force row level security;
alter table referral.fraud_signals enable row level security;
alter table referral.fraud_signals force row level security;

-- No policy anywhere in this file: the functions below are the only way in or out.
revoke all on referral.codes from anon, authenticated;
revoke all on referral.clicks from anon, authenticated;
revoke all on referral.attributions from anon, authenticated;
revoke all on referral.unlocks from anon, authenticated;
revoke all on referral.fraud_signals from anon, authenticated;

-- ---------------------------------------------------------------- the settings (D7)
--
-- The threshold's precedence lives here and nowhere else: a course override, then the platform
-- setting, then five. `admin.settings` has one reader per context — `orders.setting_int` for the
-- marketplace, this for referrals — so the two contexts do not share a reader (G10).
create or replace function referral.setting_int(p_key text, p_default int)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (value #>> '{}')::int from admin.settings where key = p_key),
    p_default
  );
$$;

revoke all on function referral.setting_int(text, int) from public;
revoke all on function referral.setting_int(text, int) from anon, authenticated;

-- The effective threshold for one course. A stored override outside 1–1000 falls back to the
-- platform default rather than making a course unreachable or free (Q5's answer).
create or replace function referral.effective_threshold(p_course uuid)
returns int
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_default int := referral.setting_int('referral_threshold', 5);
  v_override int;
  v_threshold int;
begin
  if v_default is null or v_default < 1 or v_default > 1000 then
    v_default := 5;
  end if;

  select c.referral_threshold into v_override
  from catalogue.courses c
  where c.id = p_course;

  v_threshold := coalesce(v_override, v_default);

  if v_threshold < 1 or v_threshold > 1000 then
    v_threshold := v_default;
  end if;

  return v_threshold;
end;
$$;

revoke all on function referral.effective_threshold(uuid) from public;
revoke all on function referral.effective_threshold(uuid) from anon, authenticated;

-- ---------------------------------------------------------------- F01: the code
--
-- F01 says the code is generated on first use, so there is no code until an account asks for one.
-- The shape check is repeated here as a normaliser, because a query string is user input: lower case
-- and stray spaces are accepted, anything else is refused before a table is touched.
create or replace function referral.normalise_code(p_code text)
returns text
language plpgsql
immutable
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if v_code ~ '^[2-9A-HJKMNP-TV-Z]{8}$' then
    return v_code;
  end if;

  return null;
end;
$$;

revoke all on function referral.normalise_code(text) from public;
revoke all on function referral.normalise_code(text) from anon, authenticated;

-- Eight characters from the alphabet in the table's check: the ten digits without `0` and `1`, and the
-- twenty-two letters without `I`, `L`, `O` and `U` — thirty characters, so the index is drawn against
-- `length()` rather than a remembered 32. Internal: `my_code()` is the only caller, and it is the only
-- place a collision can be retried.
create or replace function referral.new_code()
returns text
language sql
volatile
as $$
  select string_agg(
           substr(a.alphabet, 1 + floor(random() * length(a.alphabet))::int, 1),
           ''
         )
  from (select '23456789ABCDEFGHJKMNPQRSTVWXYZ'::text as alphabet) a,
       generate_series(1, 8) g;
$$;

revoke all on function referral.new_code() from public;
revoke all on function referral.new_code() from anon, authenticated;

create or replace function referral.my_code()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_code text;
  v_attempt int := 0;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  select c.code into v_code from referral.codes c where c.account_id = v_actor;
  if found then
    return v_code;
  end if;

  -- Two races are possible and both are handled: the same account issuing twice (the account unique
  -- index) and two accounts drawing the same eight characters (the code unique index). The second is
  -- retried; the first returns the code the other transaction wrote.
  loop
    v_attempt := v_attempt + 1;
    v_code := referral.new_code();

    begin
      insert into referral.codes (account_id, code) values (v_actor, v_code);
      return v_code;
    exception when unique_violation then
      select c.code into v_code from referral.codes c where c.account_id = v_actor;
      if found then
        return v_code;
      end if;

      if v_attempt >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke all on function referral.my_code() from public;

-- ---------------------------------------------------------------- F03: the click
--
-- A click is anonymous, so the function returns nothing and says nothing: an unknown or malformed
-- code, a paid course and a course that does not exist all end the same way, with no row — the
-- endpoint is not a code oracle (S3–S4). The route answers `204` for every one of them.
--
-- The owner's status is checked (SN-BR-510): a suspended referrer's links record nothing, because
-- nothing they send can later qualify.
create or replace function referral.record_click(
  p_code text,
  p_course uuid default null,
  p_context text default null,
  p_ip_hash text default null,
  p_user_agent_hash text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text := referral.normalise_code(p_code);
  v_owner uuid;
begin
  if v_code is null then
    return;
  end if;

  select c.account_id into v_owner from referral.codes c where c.code = v_code;
  if not found then
    return;
  end if;

  if not exists (
    select 1 from identity.accounts a where a.id = v_owner and a.status = 'active'
  ) then
    return;
  end if;

  -- F03: only a course the referral loop owns can receive a click. Paid courses are out of the loop
  -- entirely (SN-BR-506), so a click on one is not a click this engine can attribute.
  if p_course is not null then
    if not exists (
      select 1 from catalogue.courses c
      where c.id = p_course
        and c.access_type = 'free_referral'
        and c.deleted_at is null
    ) then
      return;
    end if;
  end if;

  insert into referral.clicks (code, course_id, context, ip_hash, user_agent_hash)
  values (
    v_code,
    p_course,
    nullif(btrim(coalesce(p_context, '')), ''),
    nullif(btrim(coalesce(p_ip_hash, '')), ''),
    nullif(btrim(coalesce(p_user_agent_hash, '')), '')
  );
end;
$$;

revoke all on function referral.record_click(text, uuid, text, text, text) from public;

-- ---------------------------------------------------------------- F09: the dashboard reads
--
-- SN-API-070: the code and the four counts. The code is issued here if it does not exist yet, so the
-- first visit to `/referrals` is what creates it (F01). Counts are derived, never stored: a
-- disqualification lowers them by construction (SN-BR-508).
create or replace function referral.my_summary()
returns table (
  code text,
  click_count bigint,
  registration_count bigint,
  qualified_count bigint,
  unlock_count bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_code text;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  v_code := referral.my_code();

  return query
    select v_code,
           (select count(*) from referral.clicks cl where cl.code = v_code),
           (select count(*) from referral.attributions a
             where a.referrer_account_id = v_actor),
           (select count(*) from referral.attributions a
             where a.referrer_account_id = v_actor and a.state = 'qualified'),
           (select count(*) from referral.unlocks u
             where u.referrer_account_id = v_actor and u.revoked_at is null);
end;
$$;

revoke all on function referral.my_summary() from public;

-- SN-API-072: the attributions this account referred, newest first, pageable. `p_before` is the id of
-- the previous page's last row; a cursor that is not one of the caller's rows yields an empty page,
-- so an id is never a probe (the shape `ledger.my_withdrawals` uses).
create or replace function referral.my_referrals(
  p_limit int default 50,
  p_before uuid default null
)
returns table (
  id uuid,
  course_id uuid,
  course_slug text,
  course_title text,
  state referral.attribution_state,
  qualified_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  -- SN-API-072 bounds the page at 1–100; the route refuses the same range before this is asked.
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_limit' using errcode = '22023', detail = p_limit::text;
  end if;

  return query
    select a.id, a.course_id, c.slug, c.title, a.state, a.qualified_at, a.created_at
    from referral.attributions a
    left join catalogue.courses c on c.id = a.course_id
    where a.referrer_account_id = v_actor
      and (
        p_before is null
        or (a.created_at, a.id) < (
          select b.created_at, b.id
          from referral.attributions b
          where b.id = p_before and b.referrer_account_id = v_actor
        )
      )
    order by a.created_at desc, a.id desc
    limit p_limit;
end;
$$;

revoke all on function referral.my_referrals(int, uuid) from public;

-- SN-API-073: one row per published `free_referral` course, with the threshold that applies, how many
-- of the caller's referrals qualified toward it, and what is left. `unlocked` is the unlock row, not a
-- recomputation: an unlock earned at a threshold that later rose stays unlocked (SN-BR-504).
create or replace function referral.my_unlocks()
returns table (
  course_id uuid,
  course_slug text,
  course_title text,
  threshold int,
  qualified_count int,
  remaining int,
  unlocked boolean,
  unlocked_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  return query
    select c.id,
           c.slug,
           c.title,
           referral.effective_threshold(c.id),
           coalesce(q.total, 0)::int,
           greatest(referral.effective_threshold(c.id) - coalesce(q.total, 0), 0)::int,
           (u.id is not null),
           u.created_at
    from catalogue.courses c
    left join lateral (
      select count(*)::int as total
      from referral.attributions a
      where a.referrer_account_id = v_actor
        and a.course_id = c.id
        and a.state = 'qualified'
    ) q on true
    left join referral.unlocks u
      on u.referrer_account_id = v_actor
     and u.course_id = c.id
     and u.revoked_at is null
    where c.access_type = 'free_referral'
      and c.lifecycle_state = 'published'
      and c.moderation_state = 'approved'
      and c.deleted_at is null
    order by c.title;
end;
$$;

revoke all on function referral.my_unlocks() from public;

-- ---------------------------------------------------------------- the grants
--
-- `authenticated` reaches the three reads and its own code. `anon` reaches the click only: that is the
-- one function a visitor with no session may call, and it writes hashed identifiers and nothing else.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema referral to authenticated';
    execute 'grant execute on function referral.my_code() to authenticated';
    execute 'grant execute on function referral.my_summary() to authenticated';
    execute 'grant execute on function referral.my_referrals(int, uuid) to authenticated';
    execute 'grant execute on function referral.my_unlocks() to authenticated';
    execute 'revoke all on function referral.record_click(text, uuid, text, text, text) from authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema referral to anon';
    execute 'grant execute on function referral.record_click(text, uuid, text, text, text) to anon';
    execute 'revoke all on function referral.my_code() from anon';
    execute 'revoke all on function referral.my_summary() from anon';
    execute 'revoke all on function referral.my_referrals(int, uuid) from anon';
    execute 'revoke all on function referral.my_unlocks() from anon';
  end if;
end $$;
