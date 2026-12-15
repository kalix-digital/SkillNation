-- P8-48 (Product Owner request, 18 December 2026; SN-MOD-016, SN-FR-110…113, SN-FR-023).
--
-- Bookmarks and reviews, and the data behind the My Bookmarks and My Reviews pages.
--
-- Reviews follow SN-DBD-001 §10.5 and SN-MOD-016:
--   * one review per learner per course (rating 1–5, optional comment up to 2000 characters);
--   * eligibility is a live entitlement at submission time, and an instructor cannot review a
--     course they author;
--   * a review starts `published`; the table already carries the hidden/removed moderation states
--     and the reason column for the administrator console (not built here);
--   * `reviews.helpful_votes` holds one vote per learner per review, so "Helpful Reviews" and
--     "Total Likes" on My Reviews are real counts of other learners' votes.
--
-- Bookmarks are one table for the three kinds the sample page names — a course, an instructor
-- and an article (blog post). The row names its target by id (course uuid) or slug (instructor,
-- article); a course bookmark is accepted only for a published course and an instructor bookmark
-- only for an approved profile. Articles are fixed content in the app, so the database only bounds
-- the slug and the app checks it against the post list.
--
-- Reads that join private tables (review author names, a learner's own reviews and reviewable
-- courses) go through the security-definer functions at the foot of this file.

create schema if not exists reviews;

revoke all on schema reviews from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema reviews to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema reviews to anon';
  end if;
end $$;

-- ---------------------------------------------------------------- reviews (SN-DBD-001 §10.5)

create type reviews.review_state as enum ('published', 'hidden', 'removed');

create table reviews.reviews (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references catalogue.courses (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text check (body is null or char_length(body) <= 2000),
  state reviews.review_state not null default 'published',
  removed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reviews_one_per_course unique (course_id, account_id)
);

create index idx_reviews_course on reviews.reviews (course_id, state, created_at desc);
create index idx_reviews_account on reviews.reviews (account_id, created_at desc);

create trigger trg_reviews_updated
  before update on reviews.reviews
  for each row execute function identity.touch_updated_at();

create table reviews.helpful_votes (
  review_id uuid not null references reviews.reviews (id) on delete cascade,
  account_id uuid not null references identity.accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, account_id)
);

create index idx_helpful_votes_account on reviews.helpful_votes (account_id);

alter table reviews.reviews enable row level security;
alter table reviews.reviews force row level security;
alter table reviews.helpful_votes enable row level security;
alter table reviews.helpful_votes force row level security;

-- Published reviews are public; an author always sees their own row. Writing is the author's,
-- needs a live entitlement, and is refused on a course the caller authors (SN-MOD-016).
create policy reviews_read on reviews.reviews
  for select using (state = 'published' or account_id = auth.uid());

create policy reviews_insert_own on reviews.reviews
  for insert with check (
    account_id = auth.uid()
    and state = 'published'
    and identity.has_entitlement(course_id)
    and not identity.can_author_course(course_id)
  );

create policy reviews_update_own on reviews.reviews
  for update using (account_id = auth.uid())
  with check (
    account_id = auth.uid()
    and state = 'published'
    and identity.has_entitlement(course_id)
    and not identity.can_author_course(course_id)
  );

create policy reviews_delete_own on reviews.reviews
  for delete using (account_id = auth.uid());

-- A helpful vote is one per learner on a published review by another learner.
create policy helpful_votes_read on reviews.helpful_votes
  for select using (
    exists (
      select 1 from reviews.reviews r
      where r.id = review_id and (r.state = 'published' or r.account_id = auth.uid())
    )
  );

create policy helpful_votes_insert_own on reviews.helpful_votes
  for insert with check (
    account_id = auth.uid()
    and exists (
      select 1 from reviews.reviews r
      where r.id = review_id and r.state = 'published' and r.account_id <> auth.uid()
    )
  );

create policy helpful_votes_delete_own on reviews.helpful_votes
  for delete using (account_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select, insert, update, delete on reviews.reviews to authenticated';
    execute 'grant select, insert, delete on reviews.helpful_votes to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant select on reviews.reviews to anon';
    execute 'grant select on reviews.helpful_votes to anon';
  end if;
end $$;

-- ---------------------------------------------------------------- bookmarks

create type identity.bookmark_kind as enum ('course', 'instructor', 'article');

create table identity.bookmarks (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references identity.accounts (id) on delete cascade,
  kind identity.bookmark_kind not null,
  -- A course id (uuid text), an instructor slug or a blog post slug.
  target_id text not null check (char_length(target_id) between 1 and 200),
  created_at timestamptz not null default now(),
  constraint bookmarks_one_per_target unique (account_id, kind, target_id)
);

create index idx_bookmarks_account on identity.bookmarks (account_id, created_at desc);

alter table identity.bookmarks enable row level security;
alter table identity.bookmarks force row level security;

create policy bookmarks_self_read on identity.bookmarks
  for select using (account_id = auth.uid());

create policy bookmarks_self_insert on identity.bookmarks
  for insert with check (
    account_id = auth.uid()
    and (
      kind <> 'course'
      or exists (
        select 1 from catalogue.courses c
        where c.id::text = target_id
          and c.deleted_at is null
          and c.lifecycle_state = 'published'
          and c.moderation_state = 'approved'
      )
    )
    and (
      kind <> 'instructor'
      or exists (
        select 1 from instructor.instructor_profiles ip
        where ip.slug = target_id and ip.status = 'approved'
      )
    )
  );

create policy bookmarks_self_delete on identity.bookmarks
  for delete using (account_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select, insert, delete on identity.bookmarks to authenticated';
  end if;
end $$;

-- ---------------------------------------------------------------- review reads

-- Published reviews of one course, newest first, with the author name and helpful counts. The
-- caller's own vote and ownership are answered for auth.uid().
create or replace function reviews.course_reviews(p_course uuid)
returns table (
  id uuid,
  rating int,
  body text,
  created_at timestamptz,
  updated_at timestamptz,
  author_name text,
  helpful_count int,
  helpful_by_me boolean,
  is_mine boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id,
         r.rating,
         r.body,
         r.created_at,
         r.updated_at,
         coalesce(nullif(btrim(p.display_name), ''), 'Learner') as author_name,
         (select count(*)::int from reviews.helpful_votes hv where hv.review_id = r.id),
         exists (
           select 1 from reviews.helpful_votes hv
           where hv.review_id = r.id and hv.account_id = auth.uid()
         ),
         (auth.uid() is not null and r.account_id = auth.uid())
  from reviews.reviews r
  left join identity.profiles p on p.account_id = r.account_id
  where r.course_id = p_course and r.state = 'published'
  order by r.created_at desc;
$$;

-- Aggregate of the published reviews: average, count and the 1–5 star counts for the bars.
create or replace function reviews.course_summary(p_course uuid)
returns table (
  average numeric,
  review_count int,
  stars_1 int,
  stars_2 int,
  stars_3 int,
  stars_4 int,
  stars_5 int
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(round(avg(r.rating), 2), 0)::numeric as average,
         count(*)::int as review_count,
         count(*) filter (where r.rating = 1)::int as stars_1,
         count(*) filter (where r.rating = 2)::int as stars_2,
         count(*) filter (where r.rating = 3)::int as stars_3,
         count(*) filter (where r.rating = 4)::int as stars_4,
         count(*) filter (where r.rating = 5)::int as stars_5
  from reviews.reviews r
  where r.course_id = p_course and r.state = 'published';
$$;

-- The caller's own reviews with their course details, for My Reviews.
create or replace function reviews.my_reviews()
returns table (
  id uuid,
  course_id uuid,
  course_slug text,
  course_title text,
  thumbnail_path text,
  category_slug text,
  instructor_name text,
  rating int,
  body text,
  state text,
  created_at timestamptz,
  updated_at timestamptz,
  helpful_count int
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id,
         c.id,
         c.slug,
         c.title,
         c.thumbnail_path,
         cat.slug,
         ipn.display_name,
         r.rating,
         r.body,
         r.state::text,
         r.created_at,
         r.updated_at,
         (select count(*)::int from reviews.helpful_votes hv where hv.review_id = r.id)
  from reviews.reviews r
  join catalogue.courses c on c.id = r.course_id
  join catalogue.categories cat on cat.id = c.category_id
  left join instructor.instructor_profiles ip on ip.id = c.instructor_profile_id
  left join identity.profiles ipn on ipn.account_id = ip.account_id
  where r.account_id = auth.uid()
  order by r.created_at desc;
$$;

-- Courses the caller may review: a live enrolment with an entitlement, not a course they author.
-- The left join returns the caller's existing review so the form can edit it.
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

revoke all on function reviews.course_reviews(uuid) from public;
revoke all on function reviews.course_summary(uuid) from public;
revoke all on function reviews.my_reviews() from public;
revoke all on function reviews.reviewable_courses() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function reviews.course_reviews(uuid) to authenticated';
    execute 'grant execute on function reviews.course_summary(uuid) to authenticated';
    execute 'grant execute on function reviews.my_reviews() to authenticated';
    execute 'grant execute on function reviews.reviewable_courses() to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function reviews.course_reviews(uuid) to anon';
    execute 'grant execute on function reviews.course_summary(uuid) to anon';
  end if;
end $$;
