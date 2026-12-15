-- P8-47 (Product Owner request, 17 December 2026; SN-MOD-013, SN-MOD-014, SN-FR-006,
-- SN-FR-038, SN-FR-120…124, SN-DBD-001 §10).
--
-- Quiz and certificate data, linked to the course and its subject (category), and the optional
-- switches a course carries:
--
--   * `catalogue.courses` gains `quiz_enabled`, `certificate_enabled` and
--     `certificate_requires_quiz`. All three default to false, so a course issues nothing unless
--     its author turns the feature on in the course editor (or the create form).
--   * `assessment.quizzes` hangs one optional final quiz on a course; the quiz copies the
--     course's subject (`category_id`) and the trigger below keeps the two in step, so a quiz is
--     linked to both its course and its subject. Questions and attempts follow SN-DBD-001 §10.
--   * `certificates.certificates` stores one issued certificate per (learner, course), with the
--     learner name, course title, instructor name, subject name and level frozen at issue time
--     (SN-MOD-014 snapshot rule).
--
-- Issuance is automatic: a certificate is issued when the learner's enrolment becomes
-- `completed` and the course has `certificate_enabled`; when `certificate_requires_quiz` is also
-- on, the learner must first hold a passed attempt for the course's required quiz. Turning the
-- switches on later backfills learners who already completed the course.
--
-- The tables are closed to browser roles except a learner's read of their own certificate rows;
-- every read the app makes goes through the security-definer functions at the foot of this file,
-- and a public verification returns only the facts SN-MOD-014 allows (name, course, date, issuer,
-- revoked state).

create schema if not exists assessment;
create schema if not exists certificates;

revoke all on schema assessment from public;
revoke all on schema certificates from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema certificates to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema certificates to anon';
  end if;
end $$;

-- ---------------------------------------------------------------- course switches

alter table catalogue.courses
  add column if not exists quiz_enabled boolean not null default false,
  add column if not exists certificate_enabled boolean not null default false,
  add column if not exists certificate_requires_quiz boolean not null default false;

alter table catalogue.courses
  drop constraint if exists courses_certificate_requires_quiz;

alter table catalogue.courses
  add constraint courses_certificate_requires_quiz
  check (not certificate_requires_quiz or (quiz_enabled and certificate_enabled));

-- ---------------------------------------------------------------- assessment schema (SN-DBD-001 §10.1–§10.3)

create type assessment.question_type as enum ('single_choice', 'multiple_choice', 'true_false');

create table assessment.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  -- A chapter quiz belongs to a chapter; the course's final quiz leaves this null.
  chapter_id uuid references catalogue.chapters (id) on delete cascade,
  -- The subject the quiz belongs to: copied from the course and kept in step by the trigger below.
  category_id uuid not null references catalogue.categories (id),
  title text not null check (char_length(title) between 2 and 120),
  pass_percent int not null default 70 check (pass_percent between 1 and 100),
  attempt_limit int check (attempt_limit is null or attempt_limit > 0),
  is_required boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One final quiz per course (the editor's optional quiz). Chapter quizzes are not built yet, so
-- every quiz today is a final quiz.
create unique index quizzes_course_final_key on assessment.quizzes (course_id) where chapter_id is null;
create index idx_quizzes_category on assessment.quizzes (category_id);

create trigger trg_quizzes_updated
  before update on assessment.quizzes
  for each row execute function identity.touch_updated_at();

create table assessment.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references assessment.quizzes (id) on delete cascade,
  prompt text not null check (char_length(prompt) between 2 and 1000),
  question_type assessment.question_type not null default 'single_choice',
  options jsonb not null default '[]'::jsonb,
  -- Never sent to the client before submission (SN-MOD-013).
  correct_option_ids jsonb not null default '[]'::jsonb,
  explanation text,
  position int not null check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_position_unique unique (quiz_id, position) deferrable initially deferred
);

create index idx_questions_quiz on assessment.questions (quiz_id, position);

create trigger trg_questions_updated
  before update on assessment.questions
  for each row execute function identity.touch_updated_at();

create table assessment.attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references assessment.quizzes (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  score_percent int not null check (score_percent between 0 and 100),
  passed boolean not null,
  answers jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  submitted_at timestamptz not null default now()
);

create index idx_attempts_account on assessment.attempts (account_id, submitted_at desc);
create index idx_attempts_quiz on assessment.attempts (quiz_id, account_id);

-- ---------------------------------------------------------------- certificates schema (SN-DBD-001 §10.4)

create table certificates.certificates (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^SN-CERT-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  -- The subject the certificate is awarded for, and the quiz that qualified it when one was
  -- required. Both are links, and the name is also frozen below.
  category_id uuid references catalogue.categories (id) on delete set null,
  quiz_id uuid references assessment.quizzes (id) on delete set null,
  course_title_snapshot text not null,
  category_name_snapshot text,
  instructor_name_snapshot text,
  learner_name_snapshot text not null,
  level_snapshot text,
  issued_at timestamptz not null default now(),
  document_path text,
  revoked_at timestamptz,
  revocation_reason text,
  constraint certificates_one_per_course unique (account_id, course_id),
  constraint certificates_revocation_paired
    check ((revoked_at is null) = (revocation_reason is null))
);

create index idx_certificates_account on certificates.certificates (account_id, issued_at desc);

-- ---------------------------------------------------------------- row level security

alter table assessment.quizzes enable row level security;
alter table assessment.quizzes force row level security;
alter table assessment.questions enable row level security;
alter table assessment.questions force row level security;
alter table assessment.attempts enable row level security;
alter table assessment.attempts force row level security;
alter table certificates.certificates enable row level security;
alter table certificates.certificates force row level security;

-- A learner reads only their own certificate rows. Every other read goes through a function.
create policy certificates_self_read on certificates.certificates
  for select using (account_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on certificates.certificates to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- keep the quiz linked to the course and its subject

create or replace function assessment.sync_course_quiz()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.quiz_enabled then
    insert into assessment.quizzes (course_id, category_id, title, is_required)
    values (new.id, new.category_id, left(new.title || ' Quiz', 120), new.certificate_requires_quiz)
    on conflict (course_id) where chapter_id is null
    do update set
      category_id = excluded.category_id,
      is_required = excluded.is_required;
  else
    update assessment.quizzes
    set is_required = false
    where course_id = new.id and chapter_id is null;
  end if;
  return null;
end;
$$;

create trigger trg_course_quiz_sync
  after insert or update of quiz_enabled, certificate_requires_quiz, category_id, title on catalogue.courses
  for each row execute function assessment.sync_course_quiz();

-- ---------------------------------------------------------------- issuance

create or replace function certificates.issue_for(p_account uuid, p_course uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_course record;
  v_existing uuid;
  v_name text;
  v_instructor text;
  v_quiz uuid;
  v_ref text;
  v_id uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  select c.id, c.title, c.category_id, c.level::text as level,
         c.certificate_enabled, c.certificate_requires_quiz,
         cat.name as category_name,
         ip.account_id as instructor_account_id
    into v_course
  from catalogue.courses c
  left join catalogue.categories cat on cat.id = c.category_id
  left join instructor.instructor_profiles ip on ip.id = c.instructor_profile_id
  where c.id = p_course and c.deleted_at is null;

  if not found or not v_course.certificate_enabled then
    return null;
  end if;

  select id into v_existing
  from certificates.certificates
  where account_id = p_account and course_id = p_course;
  if v_existing is not null then
    return v_existing;
  end if;

  -- The completion policy: the learner finished the course (SN-MOD-014).
  if not exists (
    select 1 from enrolment.enrolments e
    where e.account_id = p_account and e.course_id = p_course and e.status = 'completed'
  ) then
    return null;
  end if;

  -- The course may also require its quiz. The qualifying quiz is the course's required quiz on
  -- which the learner holds a passed attempt (SN-MOD-013).
  if v_course.certificate_requires_quiz then
    select q.id into v_quiz
    from assessment.quizzes q
    where q.course_id = p_course
      and q.is_required
      and exists (
        select 1 from assessment.attempts a
        where a.quiz_id = q.id and a.account_id = p_account and a.passed
      )
    order by q.created_at
    limit 1;
    if v_quiz is null then
      return null;
    end if;
  end if;

  select p.display_name into v_name from identity.profiles p where p.account_id = p_account;
  v_name := coalesce(nullif(btrim(v_name), ''), 'Learner');

  if v_course.instructor_account_id is not null then
    select p.display_name into v_instructor
    from identity.profiles p
    where p.account_id = v_course.instructor_account_id;
  end if;

  loop
    v_ref := 'SN-CERT-';
    for i in 1..4 loop
      v_ref := v_ref || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    v_ref := v_ref || '-';
    for i in 1..4 loop
      v_ref := v_ref || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from certificates.certificates where reference = v_ref);
  end loop;

  insert into certificates.certificates
    (id, reference, account_id, course_id, category_id, quiz_id,
     course_title_snapshot, category_name_snapshot, instructor_name_snapshot,
     learner_name_snapshot, level_snapshot, issued_at)
  values
    (gen_random_uuid(), v_ref, p_account, p_course, v_course.category_id, v_quiz,
     v_course.title, v_course.category_name, v_instructor, v_name, v_course.level, now())
  on conflict (account_id, course_id) do update set account_id = excluded.account_id
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function certificates.issue_for(uuid, uuid) from public;

-- Completion: the enrolment trigger that moves an enrolment to completed fires this one after it.
create or replace function certificates.on_enrolment_completed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform certificates.issue_for(new.account_id, new.course_id);
  return null;
end;
$$;

create trigger trg_course_z_enrolment_certificate
  after update of status on enrolment.enrolments
  for each row
  when (new.status = 'completed' and old.status is distinct from 'completed')
  execute function certificates.on_enrolment_completed();

-- Quiz pass: a passed attempt issues the certificate for a learner whose course is already done.
create or replace function certificates.on_attempt_passed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_course uuid;
begin
  if new.passed then
    select q.course_id into v_course from assessment.quizzes q where q.id = new.quiz_id;
    if v_course is not null then
      perform certificates.issue_for(new.account_id, v_course);
    end if;
  end if;
  return null;
end;
$$;

create trigger trg_attempt_passed_certificate
  after insert or update of passed on assessment.attempts
  for each row
  when (new.passed)
  execute function certificates.on_attempt_passed();

-- Turning a certificate on (or dropping the quiz requirement) backfills learners who already
-- finished the course. The trigger name sorts after the quiz sync above, so a quiz turned on in
-- the same statement already exists.
create or replace function certificates.on_course_certificate_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
begin
  if new.certificate_enabled then
    for r in
      select e.account_id from enrolment.enrolments e
      where e.course_id = new.id and e.status = 'completed'
    loop
      perform certificates.issue_for(r.account_id, new.id);
    end loop;
  end if;
  return null;
end;
$$;

create trigger trg_course_zz_certificate_backlog
  after update of certificate_enabled, certificate_requires_quiz, quiz_enabled on catalogue.courses
  for each row
  when (new.certificate_enabled)
  execute function certificates.on_course_certificate_change();

-- ---------------------------------------------------------------- learner reads

create or replace function certificates.list_mine()
returns table (
  id uuid,
  reference text,
  course_id uuid,
  course_slug text,
  course_title text,
  thumbnail_path text,
  category_slug text,
  category_name text,
  course_level text,
  instructor_name text,
  learner_name text,
  issued_at timestamptz,
  revoked_at timestamptz,
  duration_seconds bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id,
         c.reference,
         c.course_id,
         co.slug,
         c.course_title_snapshot,
         co.thumbnail_path,
         cat.slug,
         coalesce(c.category_name_snapshot, cat.name),
         coalesce(c.level_snapshot, co.level::text),
         c.instructor_name_snapshot,
         c.learner_name_snapshot,
         c.issued_at,
         c.revoked_at,
         coalesce((
           select sum(l.duration_seconds)::bigint
           from catalogue.lessons l
           where l.course_id = c.course_id and l.duration_seconds is not null
         ), 0)
  from certificates.certificates c
  join catalogue.courses co on co.id = c.course_id
  left join catalogue.categories cat on cat.id = c.category_id
  where c.account_id = auth.uid()
  order by c.issued_at desc;
$$;

create or replace function certificates.get_mine(p_reference text)
returns table (
  id uuid,
  reference text,
  course_id uuid,
  course_slug text,
  course_title text,
  thumbnail_path text,
  category_slug text,
  category_name text,
  course_level text,
  instructor_name text,
  learner_name text,
  issued_at timestamptz,
  revoked_at timestamptz,
  duration_seconds bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select *
  from certificates.list_mine() c
  where c.reference = upper(btrim(p_reference));
$$;

-- Public verification: name, course, date, issuer and the revoked state only (SN-MOD-014).
create or replace function certificates.verify(p_reference text)
returns table (
  reference text,
  learner_name text,
  course_title text,
  issued_at timestamptz,
  issuer_name text,
  revoked_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.reference,
         c.learner_name_snapshot,
         c.course_title_snapshot,
         c.issued_at,
         coalesce(c.instructor_name_snapshot, 'SkillNation'),
         c.revoked_at
  from certificates.certificates c
  where c.reference = upper(btrim(p_reference));
$$;

revoke all on function certificates.list_mine() from public;
revoke all on function certificates.get_mine(text) from public;
revoke all on function certificates.verify(text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function certificates.list_mine() to authenticated';
    execute 'grant execute on function certificates.get_mine(text) to authenticated';
    execute 'grant execute on function certificates.verify(text) to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function certificates.verify(text) to anon';
  end if;
end $$;

-- ---------------------------------------------------------------- certificates for completed courses

-- Courses that already have a completed learner start issuing certificates, and those learners
-- receive theirs now through the trigger above.
update catalogue.courses c
set certificate_enabled = true
where c.certificate_enabled = false
  and exists (
    select 1 from enrolment.enrolments e
    where e.course_id = c.id and e.status = 'completed'
  );
