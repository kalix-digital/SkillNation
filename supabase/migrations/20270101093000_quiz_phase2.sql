-- SN-QZ-001 Phase 2 (web): stand-alone quiz, timed links, access code and payment.
-- 1 January 2027. SN-DEC-086.
--
-- Builds on Phase 1 (20270101090000_quiz_phase1.sql) and keeps the `assessment` schema as the one
-- source of truth:
--
--   * `assessment.quizzes` can now be a stand-alone quiz (scope 'standalone', no course, owned by
--     one approved instructor account); the course and category columns become nullable for it.
--   * `assessment.quiz_links` holds the shareable link: token, timing window, attempt cap, optional
--     access code (stored as an MD5 hash, never plain), optional payment price and currency, and a
--     revocation instant. `assessment.quiz_link_access` remembers that one account entered the code
--     for one link. `assessment.attempts.link_id` ties a stand-alone attempt to its link.
--   * Payment reuses the existing order flow: `orders.orders.quiz_link_id` is the third product
--     shape (course, AI credits, quiz link). `orders.create_quiz_order` snapshots the link price and
--     currency with zero commission; `payments.fulfil_order` records the sale and the platform
--     commission credit and notifies the learner. Replays, failures and amount mismatches grant
--     nothing, as for the other products.
--   * Links are closed to direct table access; security-definer functions own instructor link
--     management and learner link reads, code verification and attempts.
--
-- Link timing rules (SN-QZ-001 s5): before opens_at the link is not open yet; at or after closes_at
-- it is closed; an attempt still in progress when closes_at arrives is graded as timed_out on the
-- next read or answer.

-- ---------------------------------------------------------------- schema changes

alter table assessment.quizzes
  alter column course_id drop not null,
  alter column category_id drop not null;

alter table assessment.quizzes
  drop constraint if exists quizzes_scope_shape;
alter table assessment.quizzes
  add constraint quizzes_scope_shape check (
    (scope = 'course' and course_id is not null and category_id is not null)
    or (scope = 'standalone' and course_id is null and owner_account_id is not null)
  );

create table if not exists assessment.quiz_links (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references assessment.quizzes (id) on delete cascade,
  token text not null unique check (token ~ '^[a-z0-9]{20,64}$'),
  opens_at timestamptz,
  closes_at timestamptz,
  max_attempts int check (max_attempts is null or max_attempts between 1 and 1000),
  access_code_hash text,
  payment_required boolean not null default false,
  price_minor bigint check (price_minor is null or price_minor > 0),
  currency char(3) check (currency ~ '^[A-Z]{3}$'),
  revoked_at timestamptz,
  created_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quiz_links_window_check
    check (opens_at is null or closes_at is null or closes_at > opens_at),
  constraint quiz_links_payment_check
    check (not payment_required or (price_minor is not null and currency is not null))
);

create index if not exists idx_quiz_links_quiz on assessment.quiz_links (quiz_id, created_at);

create trigger trg_quiz_links_updated
  before update on assessment.quiz_links
  for each row execute function identity.touch_updated_at();

create table if not exists assessment.quiz_link_access (
  link_id uuid not null references assessment.quiz_links (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  code_verified_at timestamptz not null default now(),
  primary key (link_id, account_id)
);

alter table assessment.attempts
  add column if not exists link_id uuid references assessment.quiz_links (id) on delete set null;

create index if not exists idx_attempts_link on assessment.attempts (link_id, account_id);

alter table assessment.quiz_links enable row level security;
alter table assessment.quiz_links force row level security;
alter table assessment.quiz_link_access enable row level security;
alter table assessment.quiz_link_access force row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on assessment.quiz_links from authenticated';
    execute 'revoke all on assessment.quiz_link_access from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on assessment.quiz_links from anon';
    execute 'revoke all on assessment.quiz_link_access from anon';
  end if;
end $$;

-- ---------------------------------------------------------------- helpers

-- Whether the caller may author the quiz: the course author for a course quiz, or the approved
-- instructor (or staff) owner of a stand-alone quiz.
create or replace function assessment.can_author_quiz(p_quiz uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from assessment.quizzes q
    where q.id = p_quiz
      and (
        (q.scope = 'course' and q.course_id is not null and identity.can_author_course(q.course_id))
        or (
          q.scope = 'standalone'
          and q.owner_account_id = auth.uid()
          and (
            identity.is_staff(array['admin', 'course_manager']::identity.staff_role[])
            or exists (
              select 1 from instructor.instructor_profiles ip
              where ip.account_id = auth.uid() and ip.status = 'approved'
            )
          )
        )
      )
  );
$$;

-- An in-progress attempt is past its limit when the quiz's own time limit or its link's closing
-- time has passed. Phase 2 replaces the Phase 1 time-limit-only checks with this helper.
create or replace function assessment.attempt_past_limit(p_attempt uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from assessment.attempts a
    join assessment.quizzes q on q.id = a.quiz_id
    left join assessment.quiz_links l on l.id = a.link_id
    where a.id = p_attempt
      and (
        (q.time_limit_minutes is not null
          and now() > a.started_at + make_interval(mins => q.time_limit_minutes))
        or (l.closes_at is not null and now() >= l.closes_at)
      )
  );
$$;

-- The price bounds the checkout uses, so a link price is always one the order flow accepts.
create or replace function assessment.link_price_bounds()
returns table (min_minor bigint, max_minor bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    coalesce((select (value #>> '{}')::bigint from admin.settings where key = 'min_price_minor'), 100000),
    coalesce((select (value #>> '{}')::bigint from admin.settings where key = 'max_price_minor'), 50000000);
$$;

-- ---------------------------------------------------------------- instructor authoring

create or replace function assessment.save_standalone_quiz(
  p_quiz uuid,
  p_title text,
  p_pass_percent int,
  p_attempt_limit int,
  p_time_limit_minutes int,
  p_randomize_questions boolean,
  p_randomize_options boolean,
  p_proctoring_enabled boolean,
  p_status text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_id uuid;
  v_existing assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not (
    identity.is_staff(array['admin', 'course_manager']::identity.staff_role[])
    or exists (
      select 1 from instructor.instructor_profiles ip
      where ip.account_id = v_uid and ip.status = 'approved'
    )
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('draft', 'published', 'archived') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then
    raise exception 'invalid_title' using errcode = '22023';
  end if;
  if p_pass_percent is null or p_pass_percent < 1 or p_pass_percent > 100 then
    raise exception 'invalid_pass_percent' using errcode = '22023';
  end if;
  if p_attempt_limit is not null and p_attempt_limit < 1 then
    raise exception 'invalid_attempt_limit' using errcode = '22023';
  end if;
  if p_time_limit_minutes is not null and (p_time_limit_minutes < 1 or p_time_limit_minutes > 600) then
    raise exception 'invalid_time_limit' using errcode = '22023';
  end if;

  if p_quiz is null then
    insert into assessment.quizzes
      (course_id, category_id, title, pass_percent, attempt_limit, time_limit_minutes,
       randomize_questions, randomize_options, proctoring_enabled, status, scope, owner_account_id)
    values
      (null, null, v_title, p_pass_percent, p_attempt_limit, p_time_limit_minutes,
       coalesce(p_randomize_questions, false), coalesce(p_randomize_options, false),
       coalesce(p_proctoring_enabled, false), p_status, 'standalone', v_uid)
    returning id into v_id;
  else
    select * into v_existing from assessment.quizzes q where q.id = p_quiz;
    if not found or v_existing.scope <> 'standalone' then
      raise exception 'quiz_not_found' using errcode = 'P0002';
    end if;
    if not assessment.can_author_quiz(p_quiz) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    update assessment.quizzes
    set title = v_title,
        pass_percent = p_pass_percent,
        attempt_limit = p_attempt_limit,
        time_limit_minutes = p_time_limit_minutes,
        randomize_questions = coalesce(p_randomize_questions, false),
        randomize_options = coalesce(p_randomize_options, false),
        proctoring_enabled = coalesce(p_proctoring_enabled, false),
        status = p_status
    where id = p_quiz;
    v_id := p_quiz;
  end if;

  return v_id;
end;
$$;

-- The caller's quizzes (course and stand-alone) for the instructor quiz list.
create or replace function assessment.instructor_list_quizzes()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'quizId', q.id,
      'title', q.title,
      'scope', q.scope::text,
      'status', q.status,
      'courseId', q.course_id,
      'courseTitle', c.title,
      'questionCount', (select count(*) from assessment.questions qu where qu.quiz_id = q.id),
      'attemptCount', (
        select count(*) from assessment.attempts a
        where a.quiz_id = q.id and a.status <> 'in_progress'
      ),
      'linkCount', (
        select count(*) from assessment.quiz_links l
        where l.quiz_id = q.id and l.revoked_at is null
      ),
      'updatedAt', q.updated_at
    ) order by q.updated_at desc), '[]'::jsonb)
  into v_rows
  from assessment.quizzes q
  left join catalogue.courses c on c.id = q.course_id
  where q.chapter_id is null
    and (
      (q.scope = 'course' and q.course_id is not null and identity.can_author_course(q.course_id))
      or (q.scope = 'standalone' and assessment.can_author_quiz(q.id))
    );
  return v_rows;
end;
$$;

-- ------------------------------------------------------------------ links

-- Creates or updates one link for a stand-alone quiz. `p_access_code`: null keeps the existing
-- code (or none on create), an empty string removes the code, any other value replaces it. The
-- stored value is only ever the MD5 hash. Price and currency are required when payment is on.
create or replace function assessment.save_quiz_link(
  p_link uuid,
  p_quiz uuid,
  p_opens_at timestamptz,
  p_closes_at timestamptz,
  p_max_attempts int,
  p_access_code text,
  p_payment_required boolean,
  p_price_minor bigint,
  p_currency text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_quiz assessment.quizzes;
  v_id uuid;
  v_code text;
  v_hash text;
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_min bigint;
  v_max bigint;
  v_existing assessment.quiz_links;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_quiz is null or not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = p_quiz;
  if not found or v_quiz.scope <> 'standalone' then
    raise exception 'quiz_not_found' using errcode = 'P0002';
  end if;

  if p_opens_at is not null and p_closes_at is not null and p_closes_at <= p_opens_at then
    raise exception 'invalid_window' using errcode = '22023';
  end if;
  if p_max_attempts is not null and (p_max_attempts < 1 or p_max_attempts > 1000) then
    raise exception 'invalid_attempt_limit' using errcode = '22023';
  end if;

  if coalesce(p_payment_required, false) then
    select min_minor, max_minor into v_min, v_max from assessment.link_price_bounds();
    if p_price_minor is null or p_price_minor < v_min or p_price_minor > v_max then
      raise exception 'invalid_price' using errcode = '22023';
    end if;
    if v_currency !~ '^[A-Z]{3}$' then
      raise exception 'invalid_currency' using errcode = '22023';
    end if;
  else
    if v_currency <> '' and v_currency !~ '^[A-Z]{3}$' then
      raise exception 'invalid_currency' using errcode = '22023';
    end if;
    v_currency := null;
  end if;

  if p_access_code is not null then
    v_code := btrim(p_access_code);
    if v_code = '' then
      v_hash := null;
    else
      if char_length(v_code) < 4 or char_length(v_code) > 32 then
        raise exception 'invalid_access_code' using errcode = '22023';
      end if;
      v_hash := md5(v_code);
    end if;
  else
    v_hash := null;
  end if;

  if p_link is null then
    insert into assessment.quiz_links
      (quiz_id, token, opens_at, closes_at, max_attempts, access_code_hash,
       payment_required, price_minor, currency, created_by)
    values
      (p_quiz,
       replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
       p_opens_at, p_closes_at, p_max_attempts, v_hash,
       coalesce(p_payment_required, false),
       case when coalesce(p_payment_required, false) then p_price_minor else null end,
       case when coalesce(p_payment_required, false) then v_currency else null end,
       v_uid)
    returning id into v_id;
  else
    select * into v_existing
    from assessment.quiz_links l
    where l.id = p_link and l.quiz_id = p_quiz;
    if not found then
      raise exception 'link_not_found' using errcode = 'P0002';
    end if;
    update assessment.quiz_links
    set opens_at = p_opens_at,
        closes_at = p_closes_at,
        max_attempts = p_max_attempts,
        access_code_hash = case when p_access_code is null then v_existing.access_code_hash else v_hash end,
        payment_required = coalesce(p_payment_required, false),
        price_minor = case when coalesce(p_payment_required, false) then p_price_minor else null end,
        currency = case when coalesce(p_payment_required, false) then v_currency else null end
    where id = p_link;
    v_id := p_link;
  end if;

  return v_id;
end;
$$;

create or replace function assessment.revoke_quiz_link(p_link uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_quiz uuid;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select l.quiz_id into v_quiz from assessment.quiz_links l where l.id = p_link;
  if v_quiz is null then
    raise exception 'link_not_found' using errcode = 'P0002';
  end if;
  if not assessment.can_author_quiz(v_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update assessment.quiz_links set revoked_at = coalesce(revoked_at, now()) where id = p_link;
  return true;
end;
$$;

create or replace function assessment.instructor_list_quiz_links(p_quiz uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows jsonb;
begin
  if auth.uid() is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not assessment.can_author_quiz(p_quiz) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id,
      'token', l.token,
      'opensAt', l.opens_at,
      'closesAt', l.closes_at,
      'maxAttempts', l.max_attempts,
      'hasAccessCode', l.access_code_hash is not null,
      'paymentRequired', l.payment_required,
      'priceMinor', l.price_minor,
      'currency', l.currency,
      'revokedAt', l.revoked_at,
      'attemptCount', (
        select count(*) from assessment.attempts a
        where a.link_id = l.id and a.status <> 'in_progress'
      ),
      'createdAt', l.created_at
    ) order by l.created_at desc), '[]'::jsonb)
  into v_rows
  from assessment.quiz_links l
  where l.quiz_id = p_quiz;
  return v_rows;
end;
$$;

-- ------------------------------------------------------------------ learner link access

-- The public face of a link for a signed-in account: quiz summary, window state, access gates and
-- the caller's own attempt summary. Null when the token is unknown, revoked or not published.
create or replace function assessment.quiz_link_for_student(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_link assessment.quiz_links;
  v_quiz assessment.quizzes;
  v_state text;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_link
  from assessment.quiz_links l
  where l.token = p_token and l.revoked_at is null;
  if not found then
    return null;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_link.quiz_id;
  if not found or v_quiz.scope <> 'standalone' or v_quiz.status <> 'published' then
    return null;
  end if;

  if v_link.opens_at is not null and now() < v_link.opens_at then
    v_state := 'not_open_yet';
  elsif v_link.closes_at is not null and now() >= v_link.closes_at then
    v_state := 'closed';
  else
    v_state := 'open';
  end if;

  return jsonb_build_object(
    'linkId', v_link.id,
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'passPercent', v_quiz.pass_percent,
    'questionCount', (select count(*) from assessment.questions qu where qu.quiz_id = v_quiz.id),
    'timeLimitMinutes', v_quiz.time_limit_minutes,
    'attemptLimit', v_quiz.attempt_limit,
    'maxAttempts', v_link.max_attempts,
    'opensAt', v_link.opens_at,
    'closesAt', v_link.closes_at,
    'windowState', v_state,
    'requiresCode', v_link.access_code_hash is not null,
    'codeVerified', exists (
      select 1 from assessment.quiz_link_access x
      where x.link_id = v_link.id and x.account_id = v_uid
    ),
    'paymentRequired', v_link.payment_required,
    'priceMinor', v_link.price_minor,
    'currency', v_link.currency,
    'paid', not v_link.payment_required or exists (
      select 1 from orders.orders o
      where o.account_id = v_uid and o.quiz_link_id = v_link.id and o.state = 'fulfilled'
    ),
    'attemptsUsed', (
      select count(*) from assessment.attempts a
      where a.link_id = v_link.id and a.account_id = v_uid and a.status <> 'in_progress'
    ),
    'inProgressAttemptId', (
      select a.id from assessment.attempts a
      where a.link_id = v_link.id and a.account_id = v_uid and a.status = 'in_progress'
      order by a.started_at desc limit 1
    ),
    'bestPercent', (
      select max(a.score_percent) from assessment.attempts a
      where a.link_id = v_link.id and a.account_id = v_uid and a.status <> 'in_progress'
    ),
    'passed', exists (
      select 1 from assessment.attempts a
      where a.link_id = v_link.id and a.account_id = v_uid and a.passed
    )
  );
end;
$$;

create or replace function assessment.student_verify_quiz_code(p_token text, p_code text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_link assessment.quiz_links;
  v_quiz assessment.quizzes;
  v_code text := btrim(coalesce(p_code, ''));
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_link
  from assessment.quiz_links l
  where l.token = p_token and l.revoked_at is null;
  if not found then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_link.quiz_id;
  if not found or v_quiz.scope <> 'standalone' or v_quiz.status <> 'published' then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  if v_link.opens_at is not null and now() < v_link.opens_at then
    raise exception 'quiz_not_open' using errcode = 'P0001';
  end if;
  if v_link.closes_at is not null and now() >= v_link.closes_at then
    raise exception 'quiz_closed' using errcode = 'P0001';
  end if;
  if v_link.access_code_hash is null then
    return true;
  end if;
  if v_code = '' or md5(v_code) <> v_link.access_code_hash then
    raise exception 'invalid_access_code' using errcode = '22023';
  end if;
  insert into assessment.quiz_link_access (link_id, account_id)
  values (v_link.id, v_uid)
  on conflict (link_id, account_id) do update set code_verified_at = now();
  return true;
end;
$$;

create or replace function assessment.student_start_link_attempt(
  p_token text,
  p_code text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_link assessment.quiz_links;
  v_quiz assessment.quizzes;
  v_existing uuid;
  v_used int;
  v_code text := btrim(coalesce(p_code, ''));
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_link
  from assessment.quiz_links l
  where l.token = p_token and l.revoked_at is null;
  if not found then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_link.quiz_id;
  if not found or v_quiz.scope <> 'standalone' or v_quiz.status <> 'published' then
    raise exception 'quiz_not_available' using errcode = 'P0002';
  end if;
  if v_link.opens_at is not null and now() < v_link.opens_at then
    raise exception 'quiz_not_open' using errcode = 'P0001';
  end if;
  if v_link.closes_at is not null and now() >= v_link.closes_at then
    raise exception 'quiz_closed' using errcode = 'P0001';
  end if;

  if v_link.access_code_hash is not null then
    if not exists (
      select 1 from assessment.quiz_link_access x
      where x.link_id = v_link.id and x.account_id = v_uid
    ) then
      if v_code = '' then
        raise exception 'access_code_required' using errcode = '42501';
      end if;
      if md5(v_code) <> v_link.access_code_hash then
        raise exception 'invalid_access_code' using errcode = '22023';
      end if;
      insert into assessment.quiz_link_access (link_id, account_id)
      values (v_link.id, v_uid)
      on conflict (link_id, account_id) do update set code_verified_at = now();
    end if;
  end if;

  if v_link.payment_required then
    if not exists (
      select 1 from orders.orders o
      where o.account_id = v_uid and o.quiz_link_id = v_link.id and o.state = 'fulfilled'
    ) then
      raise exception 'payment_required' using errcode = '42501';
    end if;
  end if;

  if not exists (select 1 from assessment.questions qu where qu.quiz_id = v_quiz.id) then
    raise exception 'quiz_empty' using errcode = 'P0001';
  end if;

  select a.id into v_existing
  from assessment.attempts a
  where a.link_id = v_link.id and a.account_id = v_uid and a.status = 'in_progress'
  order by a.started_at desc
  limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  if v_link.max_attempts is not null then
    select count(*) into v_used
    from assessment.attempts a
    where a.link_id = v_link.id and a.account_id = v_uid and a.status <> 'in_progress';
    if v_used >= v_link.max_attempts then
      raise exception 'attempt_limit_reached' using errcode = 'P0001';
    end if;
  end if;
  if v_quiz.attempt_limit is not null then
    select count(*) into v_used
    from assessment.attempts a
    where a.quiz_id = v_quiz.id and a.account_id = v_uid and a.status <> 'in_progress';
    if v_used >= v_quiz.attempt_limit then
      raise exception 'attempt_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  insert into assessment.attempts
    (quiz_id, link_id, account_id, score_percent, passed, answers, started_at, submitted_at, status)
  values
    (v_quiz.id, v_link.id, v_uid, 0, false, '{}'::jsonb, now(), null, 'in_progress')
  returning id into v_existing;
  return v_existing;
end;
$$;

-- ---------------------------------------------------------------- timing-aware attempt functions

-- Phase 1's grade_attempt, now using attempt_past_limit (quiz time limit or link closes_at).
create or replace function assessment.grade_attempt(p_attempt uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_attempt assessment.attempts;
  v_quiz assessment.quizzes;
  v_q record;
  v_answer jsonb;
  v_total int := 0;
  v_score int := 0;
  v_answered int := 0;
  v_count int := 0;
  v_percent int := 0;
  v_status text;
begin
  select * into v_attempt from assessment.attempts a where a.id = p_attempt;
  if not found or v_attempt.status <> 'in_progress' then
    return;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_attempt.quiz_id;

  for v_q in
    select qu.id, qu.question_type::text as qtype, qu.correct_option_ids, qu.points
    from assessment.questions qu
    where qu.quiz_id = v_attempt.quiz_id
    order by qu.position
  loop
    v_count := v_count + 1;
    v_total := v_total + coalesce(v_q.points, 1);
    v_answer := v_attempt.answers -> v_q.id::text;
    if v_answer is not null and v_answer <> 'null'::jsonb and v_answer <> '""'::jsonb then
      v_answered := v_answered + 1;
    end if;
    if assessment.answer_is_correct(v_q.qtype, v_q.correct_option_ids, v_answer) then
      v_score := v_score + coalesce(v_q.points, 1);
    end if;
  end loop;

  if v_total > 0 then
    v_percent := round(100.0 * v_score / v_total)::int;
  end if;
  v_percent := greatest(0, least(100, v_percent));

  if assessment.attempt_past_limit(p_attempt) then
    v_status := 'timed_out';
  else
    v_status := 'submitted';
  end if;

  update assessment.attempts
  set status = v_status,
      submitted_at = now(),
      score_percent = v_percent,
      passed = (v_percent >= v_quiz.pass_percent),
      score_points = v_score,
      total_points = v_total,
      answered_count = v_answered,
      unanswered_count = greatest(0, v_count - v_answered),
      duration_seconds = greatest(0, extract(epoch from (now() - v_attempt.started_at))::int)
  where id = p_attempt;
end;
$$;

create or replace function assessment.student_get_attempt(p_attempt uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
  v_quiz assessment.quizzes;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    return null;
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_a.quiz_id;

  if v_a.status = 'in_progress' and assessment.attempt_past_limit(p_attempt) then
    perform assessment.grade_attempt(p_attempt);
    select * into v_a from assessment.attempts a where a.id = p_attempt;
  end if;

  if v_a.status <> 'in_progress' then
    return assessment.attempt_result(p_attempt);
  end if;

  return jsonb_build_object(
    'attemptId', v_a.id,
    'quizId', v_quiz.id,
    'title', v_quiz.title,
    'status', v_a.status,
    'passPercent', v_quiz.pass_percent,
    'timeLimitMinutes', v_quiz.time_limit_minutes,
    'randomizeOptions', v_quiz.randomize_options,
    'startedAt', v_a.started_at,
    'submittedAt', null,
    'scorePercent', null,
    'passed', null,
    'scorePoints', null,
    'totalPoints', null,
    'answeredCount', 0,
    'unansweredCount', 0,
    'durationSeconds', null,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', qu.id,
        'prompt', qu.prompt,
        'type', qu.question_type::text,
        'options', qu.options,
        'points', qu.points,
        'position', qu.position,
        'answer', v_a.answers -> qu.id::text
      ) order by
        case when v_quiz.randomize_questions then md5(p_attempt::text || qu.id::text)
             else lpad(qu.position::text, 8, '0') end)
      from assessment.questions qu
      where qu.quiz_id = v_quiz.id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function assessment.student_save_answer(
  p_attempt uuid,
  p_question uuid,
  p_answer jsonb
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_a assessment.attempts;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  select * into v_a from assessment.attempts a where a.id = p_attempt and a.account_id = v_uid;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'in_progress' then
    raise exception 'attempt_closed' using errcode = 'P0001';
  end if;
  if assessment.attempt_past_limit(p_attempt) then
    perform assessment.grade_attempt(p_attempt);
    return false;
  end if;
  if not exists (
    select 1 from assessment.questions qu where qu.id = p_question and qu.quiz_id = v_a.quiz_id
  ) then
    raise exception 'question_not_found' using errcode = 'P0002';
  end if;

  update assessment.attempts
  set answers = jsonb_set(
        case when jsonb_typeof(answers) = 'object' then answers else '{}'::jsonb end,
        array[p_question::text],
        coalesce(p_answer, 'null'::jsonb),
        true)
  where id = p_attempt;
  return true;
end;
$$;

-- ---------------------------------------------------------------- quiz payment (orders)

alter table orders.orders
  add column if not exists quiz_link_id uuid references assessment.quiz_links (id) on delete restrict;

create index if not exists idx_orders_quiz_link on orders.orders (quiz_link_id)
  where quiz_link_id is not null;

alter table orders.orders drop constraint if exists orders_product_shape;
alter table orders.orders
  add constraint orders_product_shape check (
    (course_id is not null
      and credit_package_id is null and credit_credits is null and credit_package_name is null
      and quiz_link_id is null)
    or (course_id is null
      and credit_package_id is not null and credit_credits is not null
      and credit_package_name is not null and quiz_link_id is null)
    or (course_id is null
      and credit_package_id is null and credit_credits is null and credit_package_name is null
      and quiz_link_id is not null)
  );

alter table orders.orders drop constraint if exists orders_credit_no_commission;
alter table orders.orders
  add constraint orders_credit_no_commission check (
    (credit_package_id is null and quiz_link_id is null) or commission_bps = 0
  );

-- Creates or returns the live order for one paid quiz link. The price and currency are copied from
-- the link row, never sent by the client; commission is zero (a link sale is platform revenue, no
-- instructor payout is recorded in Phase 2).
create or replace function orders.create_quiz_order(
  p_link uuid,
  p_idempotency_key text,
  p_correlation text default null
)
returns orders.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing orders.orders;
  v_link assessment.quiz_links;
  v_quiz assessment.quizzes;
  v_row orders.orders;
  v_reference text;
  v_min bigint;
  v_max bigint;
  v_expiry_minutes int;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if v_key is null or char_length(v_key) not between 8 and 200 then
    raise exception 'invalid_idempotency_key' using errcode = '22023';
  end if;

  select * into v_existing
  from orders.orders
  where account_id = v_actor
    and idempotency_key = v_key
    and state in ('created', 'pending')
    and expires_at > now()
  for update;
  if found then
    return v_existing;
  end if;

  select * into v_link
  from assessment.quiz_links l
  where l.id = p_link and l.revoked_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_quiz from assessment.quizzes q where q.id = v_link.quiz_id;
  if not found or v_quiz.scope <> 'standalone' or v_quiz.status <> 'published' then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not v_link.payment_required or v_link.price_minor is null or v_link.currency is null then
    raise exception 'not_purchasable' using errcode = '22023';
  end if;
  if v_quiz.owner_account_id = v_actor then
    raise exception 'self_purchase' using errcode = '42501';
  end if;

  select min_minor, max_minor into v_min, v_max from assessment.link_price_bounds();
  if v_link.price_minor < v_min or v_link.price_minor > v_max then
    raise exception 'not_purchasable' using errcode = '22023';
  end if;

  v_expiry_minutes := coalesce(
    (select (value #>> '{}')::int from admin.settings where key = 'order_expiry_minutes'), 30);
  v_reference := 'ord_' || lower(replace(gen_random_uuid()::text, '-', ''));

  insert into orders.orders (
    reference, account_id, course_id, quiz_link_id, amount_minor, currency, commission_bps,
    idempotency_key, expires_at
  )
  values (
    v_reference, v_actor, null, p_link, v_link.price_minor, v_link.currency, 0,
    v_key, now() + make_interval(mins => v_expiry_minutes)
  )
  returning * into v_row;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, after, correlation_id
  )
  values (
    v_actor, 'order.created', 'orders.order', v_row.reference,
    jsonb_build_object(
      'state', v_row.state,
      'amountMinor', v_row.amount_minor,
      'currency', v_row.currency,
      'commissionBps', v_row.commission_bps,
      'quizLinkId', v_row.quiz_link_id,
      'expiresAt', v_row.expires_at
    ),
    p_correlation
  );

  return v_row;
end;
$$;

revoke all on function orders.create_quiz_order(uuid, text, text) from public;

-- payments.fulfil_order, Phase 2: the course and credit branches are unchanged; a quiz-link order
-- writes the platform commission credit for the full amount, settles the order and notifies the
-- learner. Replays return `settled` before this runs; failed and mismatched payments grant nothing.
create or replace function payments.fulfil_order(
  p_event_id uuid,
  p_status text,
  p_amount_minor bigint,
  p_currency text,
  p_method text,
  p_paid_at timestamptz
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event payments.provider_events;
  v_order orders.orders;
  v_course catalogue.courses;
  v_currency char(3) := upper(coalesce(p_currency, ''));
  v_commission bigint;
  v_net bigint;
  v_platform uuid;
  v_payable uuid;
  v_instructor uuid;
  v_earning uuid;
  v_lot uuid;
  v_now timestamptz := now();
  v_expires timestamptz;
  v_token text;
begin
  select * into v_event from payments.provider_events where id = p_event_id for update;
  if not found then
    return 'unknown_event';
  end if;

  select * into v_order
  from orders.orders
  where reference = v_event.provider_reference
  for update;

  if not found then
    update payments.provider_events
    set outcome = 'unknown_reference', processed_at = now()
    where id = p_event_id;
    return 'unknown_reference';
  end if;

  if v_order.state in ('paid', 'fulfilled', 'refunded') then
    update payments.provider_events
    set outcome = 'fulfilled', processed_at = now()
    where id = p_event_id;
    return 'settled';
  end if;

  if p_status is distinct from 'success' then
    update orders.orders
    set provider_status = p_status,
        method = coalesce(p_method, method),
        paid_at = coalesce(p_paid_at, paid_at)
    where id = v_order.id;

    update payments.provider_events
    set outcome = 'received', processed_at = now()
    where id = p_event_id;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null, 'order.provider_answer', 'orders.order', v_order.reference,
      jsonb_build_object('state', v_order.state),
      jsonb_build_object('state', v_order.state, 'providerStatus', p_status),
      v_event.id::text
    );

    return 'not_success';
  end if;

  if p_amount_minor is distinct from v_order.amount_minor
     or v_currency is distinct from v_order.currency then
    update payments.provider_events
    set outcome = 'amount_mismatch', processed_at = now()
    where id = p_event_id;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null, 'order.amount_mismatch', 'orders.order', v_order.reference,
      jsonb_build_object('amountMinor', v_order.amount_minor, 'currency', v_order.currency),
      jsonb_build_object(
        'receivedAmountMinor', p_amount_minor,
        'receivedCurrency', p_currency,
        'eventId', v_event.id
      ),
      v_event.id::text
    );

    return 'amount_mismatch';
  end if;

  v_platform := ledger.account('platform_revenue', null, v_order.currency::text);

  -- ------------------------------------------------------------ quiz link order
  if v_order.quiz_link_id is not null then
    update orders.orders set state = 'paid' where id = v_order.id;

    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, description
    )
    values (
      v_platform, 'commission', 'credit', v_order.amount_minor, v_order.currency, v_order.id,
      'platform commission for ' || v_order.reference
    );

    update orders.orders
    set state = 'fulfilled',
        provider_status = 'success',
        method = coalesce(p_method, method),
        paid_at = coalesce(p_paid_at, v_now)
    where id = v_order.id;

    update payments.provider_events
    set outcome = 'fulfilled', processed_at = now()
    where id = p_event_id;

    select l.token into v_token from assessment.quiz_links l where l.id = v_order.quiz_link_id;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null, 'order.fulfilled', 'orders.order', v_order.reference,
      jsonb_build_object('state', 'paid'),
      jsonb_build_object(
        'state', 'fulfilled',
        'commissionMinor', v_order.amount_minor,
        'netMinor', 0,
        'quizLinkId', v_order.quiz_link_id,
        'eventId', v_event.id
      ),
      v_event.id::text
    );

    insert into notify.notifications (account_id, kind, title, body, link_path)
    values (
      v_order.account_id, 'purchase_receipt', 'Quiz payment received',
      'Your payment for the quiz was received. Return to the quiz link to start.',
      '/quiz/' || coalesce(v_token, '')
    );

    return 'fulfilled';
  end if;

  -- ------------------------------------------------------------ credit package order
  if v_order.credit_package_id is not null then
    perform ai.ensure_credit_account(v_order.account_id);

    v_expires := v_now + interval '12 months';
    insert into ai.credit_lots (
      account_id, source, source_reference, granted_at, expires_at,
      granted_credits, remaining_credits, status
    )
    values (
      v_order.account_id, 'purchase', v_order.reference, v_now, v_expires,
      v_order.credit_credits, v_order.credit_credits, 'active'
    )
    returning id into v_lot;

    insert into ai.credit_entries (
      account_id, lot_id, kind, amount_credits, idempotency_key, order_id, reason
    )
    values (
      v_order.account_id, v_lot, 'purchase', v_order.credit_credits,
      'order:' || v_order.id::text, v_order.id,
      'AI credit package purchase ' || v_order.reference
    );

    update orders.orders set state = 'paid' where id = v_order.id;

    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, description
    )
    values (
      v_platform, 'commission', 'credit', v_order.amount_minor, v_order.currency, v_order.id,
      'platform commission for ' || v_order.reference
    );

    update orders.orders
    set state = 'fulfilled',
        provider_status = 'success',
        method = coalesce(p_method, method),
        paid_at = coalesce(p_paid_at, v_now)
    where id = v_order.id;

    update payments.provider_events
    set outcome = 'fulfilled', processed_at = now()
    where id = p_event_id;

    insert into admin.audit_log (
      actor_account_id, action, target_type, target_id, before, after, correlation_id
    )
    values (
      null, 'order.fulfilled', 'orders.order', v_order.reference,
      jsonb_build_object('state', 'paid'),
      jsonb_build_object(
        'state', 'fulfilled',
        'commissionMinor', v_order.amount_minor,
        'netMinor', 0,
        'creditLotId', v_lot,
        'creditCredits', v_order.credit_credits,
        'creditExpiresAt', v_expires,
        'eventId', v_event.id
      ),
      v_event.id::text
    );

    insert into notify.notifications (account_id, kind, title, body, link_path)
    values (
      v_order.account_id, 'purchase_receipt', 'AI credits added',
      v_order.credit_credits || ' AI credits from "' || v_order.credit_package_name
        || '" are in your wallet. They expire on ' || to_char(v_expires, 'DD Mon YYYY') || '.',
      '/ai/credits'
    );

    return 'fulfilled';
  end if;

  -- ------------------------------------------------------------ course order (unchanged)
  select * into v_course from catalogue.courses where id = v_order.course_id;

  if v_course.owner_type = 'platform' then
    v_commission := v_order.amount_minor;
    v_net := 0;
  else
    v_commission := round(v_order.amount_minor::numeric * v_order.commission_bps / 10000)::bigint;
    v_net := v_order.amount_minor - v_commission;
  end if;

  if v_net > 0 then
    select account_id into v_instructor
    from instructor.instructor_profiles
    where id = v_course.instructor_profile_id;

    v_payable := ledger.account('instructor_payable', v_instructor, v_order.currency::text);
  end if;

  update orders.orders set state = 'paid' where id = v_order.id;

  insert into enrolment.entitlements (account_id, course_id, source, order_id)
  values (v_order.account_id, v_order.course_id, 'purchase', v_order.id)
  on conflict (account_id, course_id) where revoked_at is null do nothing;

  if v_net > 0 then
    insert into ledger.earnings (
      instructor_profile_id, order_id, gross_minor, commission_minor, net_minor,
      commission_rate_bps, currency
    )
    values (
      v_course.instructor_profile_id, v_order.id, v_order.amount_minor, v_commission, v_net,
      v_order.commission_bps, v_order.currency
    )
    on conflict (order_id, instructor_profile_id) do nothing
    returning id into v_earning;
  end if;

  if v_commission > 0 then
    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description
    )
    values (
      v_platform, 'commission', 'credit', v_commission, v_order.currency, v_order.id, null,
      'platform commission for ' || v_order.reference
    );
  end if;

  if v_net > 0 then
    insert into ledger.entries (
      account_id, entry_type, direction, amount_minor, currency, order_id, earning_id, description
    )
    values (
      v_payable, 'earning', 'credit', v_net, v_order.currency, v_order.id, v_earning,
      'instructor share for ' || v_order.reference
    );
  end if;

  update orders.orders
  set state = 'fulfilled',
      provider_status = 'success',
      method = coalesce(p_method, method),
      paid_at = coalesce(p_paid_at, now())
  where id = v_order.id;

  update payments.provider_events
  set outcome = 'fulfilled', processed_at = now()
  where id = p_event_id;

  insert into admin.audit_log (
    actor_account_id, action, target_type, target_id, before, after, correlation_id
  )
  values (
    null, 'order.fulfilled', 'orders.order', v_order.reference,
    jsonb_build_object('state', 'paid'),
    jsonb_build_object(
      'state', 'fulfilled',
      'commissionMinor', v_commission,
      'netMinor', v_net,
      'earningId', v_earning,
      'eventId', v_event.id
    ),
    v_event.id::text
  );

  insert into notify.notifications (account_id, kind, title, body, link_path)
  values (
    v_order.account_id, 'purchase_receipt', 'Purchase complete',
    'Your payment for "' || v_course.title || '" was received. The course is ready to start.',
    '/dashboard/purchases/' || v_order.reference
  );

  if v_net > 0 and v_instructor is not null then
    insert into notify.notifications (account_id, kind, title, body, link_path)
    values (
      v_instructor, 'sale_notice', 'You made a sale',
      'A learner bought "' || v_course.title || '". Your share is recorded in your earnings.',
      '/instructor'
    );
  end if;

  return 'fulfilled';
end;
$$;

revoke all on function payments.fulfil_order(uuid, text, bigint, text, text, timestamptz) from public;

-- ---------------------------------------------------------------- grants

revoke all on function assessment.can_author_quiz(uuid) from public;
revoke all on function assessment.attempt_past_limit(uuid) from public;
revoke all on function assessment.link_price_bounds() from public;
revoke all on function assessment.save_standalone_quiz(uuid, text, int, int, int, boolean, boolean, boolean, text) from public;
revoke all on function assessment.instructor_list_quizzes() from public;
revoke all on function assessment.save_quiz_link(uuid, uuid, timestamptz, timestamptz, int, text, boolean, bigint, text) from public;
revoke all on function assessment.revoke_quiz_link(uuid) from public;
revoke all on function assessment.instructor_list_quiz_links(uuid) from public;
revoke all on function assessment.quiz_link_for_student(text) from public;
revoke all on function assessment.student_verify_quiz_code(text, text) from public;
revoke all on function assessment.student_start_link_attempt(text, text) from public;
revoke all on function assessment.grade_attempt(uuid) from public;
revoke all on function assessment.student_get_attempt(uuid) from public;
revoke all on function assessment.student_save_answer(uuid, uuid, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function assessment.save_standalone_quiz(uuid, text, int, int, int, boolean, boolean, boolean, text) to authenticated';
    execute 'grant execute on function assessment.instructor_list_quizzes() to authenticated';
    execute 'grant execute on function assessment.save_quiz_link(uuid, uuid, timestamptz, timestamptz, int, text, boolean, bigint, text) to authenticated';
    execute 'grant execute on function assessment.revoke_quiz_link(uuid) to authenticated';
    execute 'grant execute on function assessment.instructor_list_quiz_links(uuid) to authenticated';
    execute 'grant execute on function assessment.quiz_link_for_student(text) to authenticated';
    execute 'grant execute on function assessment.student_verify_quiz_code(text, text) to authenticated';
    execute 'grant execute on function assessment.student_start_link_attempt(text, text) to authenticated';
    execute 'grant execute on function assessment.student_get_attempt(uuid) to authenticated';
    execute 'grant execute on function assessment.student_save_answer(uuid, uuid, jsonb) to authenticated';
    execute 'grant execute on function orders.create_quiz_order(uuid, text, text) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function assessment.save_standalone_quiz(uuid, text, int, int, int, boolean, boolean, boolean, text) from anon';
    execute 'revoke all on function assessment.instructor_list_quizzes() from anon';
    execute 'revoke all on function assessment.save_quiz_link(uuid, uuid, timestamptz, timestamptz, int, text, boolean, bigint, text) from anon';
    execute 'revoke all on function assessment.revoke_quiz_link(uuid) from anon';
    execute 'revoke all on function assessment.instructor_list_quiz_links(uuid) from anon';
    execute 'revoke all on function assessment.quiz_link_for_student(text) from anon';
    execute 'revoke all on function assessment.student_verify_quiz_code(text, text) from anon';
    execute 'revoke all on function assessment.student_start_link_attempt(text, text) from anon';
    execute 'revoke all on function orders.create_quiz_order(uuid, text, text) from anon';
  end if;
end $$;
