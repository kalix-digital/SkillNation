-- P21-1 (28 December 2026 Product Owner decision): academic private courses and student IDs.
--
-- Three ideas in one migration:
--   1. Every account gets one short, permanent student ID: SN-XXXX-XXXX, drawn from an alphabet
--      with no easily confused characters (no 0/O, 1/I/L). It names a student. It is not a secret
--      and it is never a login credential.
--   2. A course gains a visibility separate from its price: `public` (the catalogue), `link` (only
--      a learner holding the course's share link) or `list` (only a named student list, reached
--      through the share link). Private courses never appear in public reads, search, counts,
--      suggestions or the review picker. A private course exposes no preview chapters before the
--      learner joins; after joining, the normal entitlement gate applies unchanged.
--   3. The share link is a random token (XXXX-XXXX-XXXX). Only its SHA-256 hash is stored, so a
--      database read does not give out working links. The plaintext is returned once by
--      `create_course_link`; a new link replaces the old hash, which stops the old link.
--
-- Price still decides how a learner joins (free or paid checkout). Paid private courses are still
-- reviewed, published and bought through the existing order and entitlement path; the join
-- function only enrols a paid learner who already holds the entitlement. Enrolment sources keep
-- their existing enum values: a free private join is `free`, a paid one copies the entitlement's
-- source.

-- ------------------------------------------------------------------ 1. student ID

create or replace function identity.new_student_id()
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_candidate text;
begin
  loop
    v_candidate := 'SN-'
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || '-'
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1)
      || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1);
    exit when not exists (select 1 from identity.accounts a where a.student_id = v_candidate);
  end loop;
  return v_candidate;
end;
$$;

alter table identity.accounts add column if not exists student_id text;

do $$
declare
  r record;
begin
  for r in select id from identity.accounts where student_id is null loop
    update identity.accounts set student_id = identity.new_student_id() where id = r.id;
  end loop;
end $$;

alter table identity.accounts alter column student_id set default identity.new_student_id();
alter table identity.accounts alter column student_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'accounts_student_id_unique'
  ) then
    alter table identity.accounts add constraint accounts_student_id_unique unique (student_id);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'accounts_student_id_format'
  ) then
    alter table identity.accounts
      add constraint accounts_student_id_format check (student_id ~ '^SN-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$');
  end if;
end $$;

-- ------------------------------------------------------------------ 2. course visibility

do $$
begin
  if not exists (select 1 from pg_type where typname = 'course_visibility') then
    create type catalogue.course_visibility as enum ('public', 'link', 'list');
  end if;
end $$;

alter table catalogue.courses
  add column if not exists visibility catalogue.course_visibility not null default 'public';

-- Closed tables: reached only through the guarded functions below.
create table if not exists catalogue.course_links (
  course_id uuid primary key references catalogue.courses (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz,
  created_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  rotated_at timestamptz
);

create table if not exists catalogue.course_students (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  email citext not null,
  account_id uuid references identity.accounts (id) on delete set null,
  added_by uuid references identity.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (course_id, email)
);

create index if not exists idx_course_students_account on catalogue.course_students (account_id);

alter table catalogue.course_links enable row level security;
alter table catalogue.course_links force row level security;
alter table catalogue.course_students enable row level security;
alter table catalogue.course_students force row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on catalogue.course_links, catalogue.course_students from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on catalogue.course_links, catalogue.course_students from anon';
  end if;
end $$;

-- ------------------------------------------------------------------ 3. visibility helpers

create or replace function identity.course_list_match(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from catalogue.course_students cs
    join identity.accounts a on a.id = auth.uid()
    where cs.course_id = p_course
      and (cs.account_id = a.id or cs.email = a.email)
  );
$$;

-- A private course is readable only by its authors, staff, entitled learners, and (while live)
-- by its listed students. Everyone else, including anonymous callers, sees only public courses.
create or replace function identity.can_view_course(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from catalogue.courses c
    where c.id = p_course
      and c.deleted_at is null
      and (
        identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[])
        or c.owner_account_id = auth.uid()
        or (identity.email_verified() and identity.has_entitlement(c.id))
        or (
          c.lifecycle_state = 'published'
          and c.moderation_state = 'approved'
          and (
            c.visibility = 'public'
            or (c.visibility = 'list' and identity.course_list_match(c.id))
          )
        )
      )
  );
$$;

-- Private courses expose no preview chapters before joining: only an entitlement opens a lesson.
create or replace function identity.can_read_lesson(p_lesson uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from catalogue.lessons l
    join catalogue.courses c on c.id = l.course_id
    join catalogue.chapters ch on ch.id = l.chapter_id
    where l.id = p_lesson
      and l.is_published
      and c.deleted_at is null
      and (
        identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[])
        or c.owner_account_id = auth.uid()
        or (identity.email_verified() and identity.has_entitlement(c.id))
        or (
          c.lifecycle_state = 'published'
          and c.moderation_state = 'approved'
          and c.visibility = 'public'
          and identity.email_verified()
          and ch.is_preview
        )
      )
  );
$$;

create or replace function catalogue.lesson_gate(p_course uuid, p_lesson uuid)
returns table (
  is_preview boolean,
  is_published boolean,
  entitled boolean,
  course_published boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (ch.is_preview and c.visibility = 'public'),
         l.is_published,
         identity.has_entitlement(l.course_id),
         (c.lifecycle_state = 'published'
           and c.moderation_state = 'approved'
           and c.deleted_at is null)
  from catalogue.lessons l
  join catalogue.chapters ch on ch.id = l.chapter_id
  join catalogue.courses c on c.id = l.course_id
  where l.id = p_lesson and l.course_id = p_course;
$$;

-- The review picker never offers a private course.
create or replace function reviews.reviewable_courses()
returns table (
  course_id uuid,
  course_slug text,
  course_title text,
  thumbnail_path text,
  category_slug text,
  review_id uuid,
  rating int,
  body text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id,
         c.slug,
         c.title,
         c.thumbnail_path,
         cat.slug,
         r.id,
         r.rating,
         r.body
  from enrolment.enrolments e
  join catalogue.courses c on c.id = e.course_id
  join catalogue.categories cat on cat.id = c.category_id
  left join reviews.reviews r on r.course_id = c.id and r.account_id = auth.uid()
  where e.account_id = auth.uid()
    and e.status <> 'cancelled'
    and c.visibility = 'public'
    and exists (
      select 1 from enrolment.entitlements en
      where en.account_id = auth.uid()
        and en.course_id = c.id
        and en.revoked_at is null
        and (en.expires_at is null or en.expires_at > now())
    )
    and not identity.can_author_course(c.id)
  order by coalesce(e.last_activity_at, e.enrolled_at) desc;
$$;

-- The browser's own enrolment insert stays for public courses only; private courses join through
-- `enrolment.enrol_private` or `enrolment.enrol_entitled`.
drop policy if exists enrolments_self_insert on enrolment.enrolments;
create policy enrolments_self_insert on enrolment.enrolments
  for insert with check (
    account_id = auth.uid()
    and exists (
      select 1 from catalogue.courses c
      where c.id = course_id
        and c.visibility = 'public'
        and c.lifecycle_state = 'published'
        and c.moderation_state = 'approved'
        and (
          (c.access_type <> 'paid' and source = 'free')
          or (
            c.access_type = 'paid'
            and source = 'purchase'
            and identity.has_entitlement(c.id)
          )
        )
    )
  );

-- ------------------------------------------------------------------ 4. instructor tools

create or replace function catalogue.new_link_token()
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(12);
  v_out text := '';
  i int;
begin
  for i in 0..11 loop
    if i = 4 or i = 8 then v_out := v_out || '-'; end if;
    v_out := v_out || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
  end loop;
  return v_out;
end;
$$;

create or replace function catalogue.hash_link_token(p_token text)
returns text
language sql
immutable
security definer
set search_path = public, pg_temp
as $$
  select encode(sha256(convert_to(btrim(coalesce(p_token, '')), 'UTF8')), 'hex');
$$;

-- Settings and the student list for the course editor. Author or staff only.
create or replace function catalogue.course_access_settings(p_course uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_course catalogue.courses;
  v_link catalogue.course_links;
  v_students jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_course from catalogue.courses where id = p_course and deleted_at is null;
  if not found then raise exception 'course_not_found' using errcode = 'P0002'; end if;

  select * into v_link from catalogue.course_links where course_id = p_course;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', cs.id,
           'email', cs.email::text,
           'studentId', a.student_id,
           'accountId', cs.account_id,
           'joined', e.id is not null,
           'status', coalesce(e.status::text, 'invited'),
           'percent', coalesce(cp.percent, 0)
         ) order by cs.created_at asc), '[]'::jsonb)
    into v_students
  from catalogue.course_students cs
  left join identity.accounts a on a.id = cs.account_id
  left join enrolment.enrolments e
    on e.account_id = cs.account_id and e.course_id = cs.course_id and e.status <> 'cancelled'
  left join enrolment.course_progress cp
    on cp.account_id = cs.account_id and cp.course_id = cs.course_id
  where cs.course_id = p_course;

  return jsonb_build_object(
    'visibility', v_course.visibility::text,
    'link', case when v_link.course_id is null then null else jsonb_build_object(
      'active', v_link.expires_at is null or v_link.expires_at > now(),
      'expiresAt', v_link.expires_at,
      'createdAt', v_link.created_at,
      'rotatedAt', v_link.rotated_at
    ) end,
    'students', v_students
  );
end;
$$;

create or replace function catalogue.set_course_visibility(p_course uuid, p_visibility text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before catalogue.courses;
  v_value catalogue.course_visibility;
begin
  if auth.uid() is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_visibility not in ('public', 'link', 'list') then
    raise exception 'invalid_visibility' using errcode = '22023';
  end if;
  v_value := p_visibility::catalogue.course_visibility;

  select * into v_before from catalogue.courses where id = p_course and deleted_at is null;
  if not found then raise exception 'course_not_found' using errcode = 'P0002'; end if;

  update catalogue.courses set visibility = v_value where id = p_course;

  perform admin.record_course_audit(
    'course.visibility_set', 'catalogue.course', p_course::text, p_course,
    jsonb_build_object('visibility', v_before.visibility::text),
    jsonb_build_object('visibility', p_visibility)
  );
  return p_visibility;
end;
$$;

-- Makes (or replaces) the course's share link and returns the plaintext token once. Only the hash
-- is stored, so the link cannot be read back later; make a new link instead.
create or replace function catalogue.create_course_link(p_course uuid, p_expires_at timestamptz default null)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_token text;
  v_hash text;
begin
  if v_actor is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from catalogue.courses where id = p_course and deleted_at is null) then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'expiry_in_past' using errcode = '22023';
  end if;

  v_token := catalogue.new_link_token();
  v_hash := catalogue.hash_link_token(v_token);

  insert into catalogue.course_links (course_id, token_hash, expires_at, created_by, created_at, rotated_at)
  values (p_course, v_hash, p_expires_at, v_actor, now(), now())
  on conflict (course_id) do update
    set token_hash = excluded.token_hash,
        expires_at = excluded.expires_at,
        created_by = excluded.created_by,
        rotated_at = now();

  perform admin.record_course_audit(
    'course.link_created', 'catalogue.course', p_course::text, p_course, null,
    jsonb_build_object('expiresAt', p_expires_at)
  );
  return v_token;
end;
$$;

create or replace function catalogue.revoke_course_link(p_course uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from catalogue.course_links where course_id = p_course;
  perform admin.record_course_audit(
    'course.link_revoked', 'catalogue.course', p_course::text, p_course, null, null
  );
  return true;
end;
$$;

-- Adds a student by email (may not have an account yet) or by student ID (resolved to the account).
create or replace function catalogue.add_course_student(
  p_course uuid,
  p_email text default null,
  p_student_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_email citext;
  v_account uuid;
  v_student text;
  v_row catalogue.course_students;
begin
  if v_actor is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from catalogue.courses where id = p_course and deleted_at is null) then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  v_student := upper(btrim(coalesce(p_student_id, '')));
  if v_student = '' then v_student := null; end if;
  v_email := nullif(lower(btrim(coalesce(p_email, ''))), '')::citext;

  if v_student is not null then
    select a.id, a.email into v_account, v_email
    from identity.accounts a
    where a.student_id = v_student and a.deleted_at is null;
    if v_account is null then raise exception 'student_not_found' using errcode = 'P0002'; end if;
  end if;

  if v_email is null or position('@' in v_email::text) < 2 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;

  if v_account is null then
    select a.id into v_account from identity.accounts a where a.email = v_email and a.deleted_at is null;
  end if;

  insert into catalogue.course_students (course_id, email, account_id, added_by)
  values (p_course, v_email, v_account, v_actor)
  on conflict (course_id, email) do update
    set account_id = coalesce(excluded.account_id, catalogue.course_students.account_id);

  select * into v_row from catalogue.course_students where course_id = p_course and email = v_email;

  perform admin.record_course_audit(
    'course.student_added', 'catalogue.course', p_course::text, p_course, null,
    jsonb_build_object('email', v_email::text, 'studentId', v_student, 'accountId', v_account)
  );

  return jsonb_build_object(
    'id', v_row.id,
    'email', v_row.email::text,
    'studentId', (select a.student_id from identity.accounts a where a.id = v_row.account_id),
    'accountId', v_row.account_id
  );
end;
$$;

-- Removing a listed student revokes their access and cancels the enrolment; saved progress stays,
-- so adding them back restores where they left off.
create or replace function catalogue.remove_course_student(p_course uuid, p_student uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row catalogue.course_students;
  v_entitlements int := 0;
  v_enrolments int := 0;
begin
  if auth.uid() is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if not identity.can_author_course(p_course) then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_row from catalogue.course_students where id = p_student and course_id = p_course;
  if not found then raise exception 'student_not_found' using errcode = 'P0002'; end if;

  delete from catalogue.course_students where id = p_student;

  if v_row.account_id is not null then
    update enrolment.entitlements
       set revoked_at = now(),
           revocation_reason = 'removed_from_student_list'
     where account_id = v_row.account_id
       and course_id = p_course
       and revoked_at is null;
    get diagnostics v_entitlements = row_count;

    update enrolment.enrolments
       set status = 'cancelled'
     where account_id = v_row.account_id
       and course_id = p_course
       and status <> 'cancelled';
    get diagnostics v_enrolments = row_count;
  end if;

  perform admin.record_course_audit(
    'course.student_removed', 'catalogue.course', p_course::text, p_course,
    jsonb_build_object('email', v_row.email::text, 'accountId', v_row.account_id),
    jsonb_build_object('entitlementsRevoked', v_entitlements, 'enrolmentsCancelled', v_enrolments)
  );

  return jsonb_build_object('removed', true, 'entitlementsRevoked', v_entitlements, 'enrolmentsCancelled', v_enrolments);
end;
$$;

revoke all on function identity.new_student_id() from public;
revoke all on function identity.course_list_match(uuid) from public;
revoke all on function catalogue.new_link_token() from public;
revoke all on function catalogue.hash_link_token(text) from public;
revoke all on function catalogue.course_access_settings(uuid) from public;
revoke all on function catalogue.set_course_visibility(uuid, text) from public;
revoke all on function catalogue.create_course_link(uuid, timestamptz) from public;
revoke all on function catalogue.revoke_course_link(uuid) from public;
revoke all on function catalogue.add_course_student(uuid, text, text) from public;
revoke all on function catalogue.remove_course_student(uuid, uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.course_access_settings(uuid) to authenticated';
    execute 'grant execute on function catalogue.set_course_visibility(uuid, text) to authenticated';
    execute 'grant execute on function catalogue.create_course_link(uuid, timestamptz) to authenticated';
    execute 'grant execute on function catalogue.revoke_course_link(uuid) to authenticated';
    execute 'grant execute on function catalogue.add_course_student(uuid, text, text) to authenticated';
    execute 'grant execute on function catalogue.remove_course_student(uuid, uuid) to authenticated';
  end if;
end $$;

-- ------------------------------------------------------------------ 5. learner link page and join

-- Reads a private course from its share link. Anonymous callers only learn the fields below; the
-- visibility of `listedForCaller` is false without a session.
create or replace function catalogue.resolve_course_link(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_hash text;
  v_info jsonb;
  v_course_id uuid;
begin
  if p_token is null or btrim(p_token) = '' then return null; end if;
  v_hash := catalogue.hash_link_token(p_token);

  select c.id into v_course_id
  from catalogue.course_links l
  join catalogue.courses c on c.id = l.course_id
  where l.token_hash = v_hash
    and (l.expires_at is null or l.expires_at > now())
    and c.deleted_at is null
    and c.lifecycle_state = 'published'
    and c.moderation_state = 'approved'
    and c.visibility in ('link', 'list');

  if v_course_id is null then return null; end if;

  select jsonb_build_object(
    'courseId', c.id,
    'slug', c.slug,
    'title', c.title,
    'subtitle', c.subtitle,
    'description', c.description,
    'level', c.level::text,
    'accessType', c.access_type::text,
    'priceMinor', c.price_minor,
    'currency', btrim(c.currency),
    'thumbnailPath', c.thumbnail_path,
    'categorySlug', cat.slug,
    'categoryName', cat.name,
    'instructorName', p.display_name,
    'visibility', c.visibility::text,
    'totalLessons', (select count(*)::int from catalogue.chapters ch join catalogue.lessons le on le.chapter_id = ch.id where ch.course_id = c.id and le.is_published),
    'durationSeconds', (select coalesce(sum(le.duration_seconds), 0)::int from catalogue.chapters ch join catalogue.lessons le on le.chapter_id = ch.id where ch.course_id = c.id and le.is_published),
    'listedForCaller', (
      (c.visibility = 'link')
      or auth.uid() is null
      or identity.course_list_match(c.id)
      or identity.can_author_course(c.id)
      or identity.is_staff(array['admin', 'course_manager', 'moderator']::identity.staff_role[])
    ),
    'hasEntitlement', coalesce(identity.has_entitlement(c.id), false),
    'alreadyEnrolled', exists (
      select 1 from enrolment.enrolments e
      where e.course_id = c.id and e.account_id = auth.uid() and e.status <> 'cancelled'
    )
  )
    into v_info
  from catalogue.courses c
  join catalogue.categories cat on cat.id = c.category_id
  left join instructor.instructor_profiles ip on ip.id = c.instructor_profile_id
  left join identity.profiles p on p.account_id = ip.account_id
  where c.id = v_course_id;

  return v_info;
end;
$$;

revoke all on function catalogue.resolve_course_link(text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function catalogue.resolve_course_link(text) to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function catalogue.resolve_course_link(text) to authenticated';
  end if;
end $$;

-- Join a private course through an active share link. Free courses create the enrolment and the
-- entitlement; paid courses only enrol a learner who already holds the purchase entitlement. A
-- list-only course also requires the caller's account or email on the list.
create or replace function enrolment.enrol_private(p_token text)
returns table (
  enrolment_id uuid,
  entitlement_id uuid,
  already_enrolled boolean,
  course_id uuid,
  course_slug text,
  course_title text,
  source text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account uuid := auth.uid();
  v_status identity.account_status;
  v_course catalogue.courses;
  v_entitlement_id uuid;
  v_enrolment uuid;
  v_source text;
begin
  if v_account is null then raise exception 'unauthenticated' using errcode = '42501'; end if;

  select a.status into v_status from identity.accounts a where a.id = v_account;
  if v_status is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  if v_status <> 'active' then raise exception 'account_inactive' using errcode = '42501'; end if;
  if not identity.email_verified() then raise exception 'email_unverified' using errcode = '42501'; end if;

  select c.* into v_course
  from catalogue.course_links l
  join catalogue.courses c on c.id = l.course_id
  where l.token_hash = catalogue.hash_link_token(p_token)
    and (l.expires_at is null or l.expires_at > now())
    and c.deleted_at is null;

  if not found then raise exception 'link_not_active' using errcode = 'P0002'; end if;
  if v_course.lifecycle_state <> 'published' or v_course.moderation_state <> 'approved' then
    raise exception 'course_not_published' using errcode = 'P0001';
  end if;
  if v_course.visibility not in ('link', 'list') then
    raise exception 'link_not_active' using errcode = 'P0002';
  end if;
  if v_course.visibility = 'list' then
    if not identity.course_list_match(v_course.id)
       and not identity.can_author_course(v_course.id)
       and not identity.is_staff(array['admin', 'course_manager']::identity.staff_role[]) then
      raise exception 'not_on_list' using errcode = '42501';
    end if;
  end if;

  if v_course.access_type = 'free_referral' then
    raise exception 'entitlement_required' using errcode = '42501';
  end if;

  if v_course.access_type = 'paid' then
    select en.id, en.source::text into v_entitlement_id, v_source
    from enrolment.entitlements en
    where en.account_id = v_account
      and en.course_id = v_course.id
      and en.revoked_at is null
      and (en.expires_at is null or en.expires_at > now());
    if v_entitlement_id is null then
      raise exception 'payment_required' using errcode = 'P0001';
    end if;
  else
    v_source := 'free';
  end if;

  select e.id into v_enrolment
  from enrolment.enrolments e
  where e.account_id = v_account
    and e.course_id = v_course.id
    and e.status <> 'cancelled';

  if v_enrolment is null then
    insert into enrolment.enrolments (account_id, course_id, status, source, last_activity_at)
    values (v_account, v_course.id, 'active', v_source::enrolment.enrolment_source, now())
    returning id into v_enrolment;
    already_enrolled := false;
  else
    already_enrolled := true;
  end if;

  if v_course.access_type = 'free' then
    select en.id into v_entitlement_id
    from enrolment.entitlements en
    where en.account_id = v_account
      and en.course_id = v_course.id
      and en.revoked_at is null;

    if v_entitlement_id is null then
      insert into enrolment.entitlements (account_id, course_id, source, granted_by)
      values (v_account, v_course.id, 'free', v_course.owner_account_id)
      returning id into v_entitlement_id;
    end if;
  end if;

  perform enrolment.refresh_course_progress(v_account, v_course.id);

  enrolment_id := v_enrolment;
  entitlement_id := v_entitlement_id;
  course_id := v_course.id;
  course_slug := v_course.slug;
  course_title := v_course.title;
  source := v_source;
  return next;
end;
$$;

revoke all on function enrolment.enrol_private(text) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function enrolment.enrol_private(text) to authenticated';
  end if;
end $$;
