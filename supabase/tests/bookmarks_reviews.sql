-- Bookmarks and reviews (P8-48; SN-MOD-016, SN-FR-110…113).
--
-- Covers: one review per learner per course, entitlement and author checks, rating and body
-- bounds, aggregate and distribution reads, helpful votes, own-review reads and edits, the
-- reviewable list, the public read, moderation hiding, and the bookmark rules for courses,
-- instructors and articles. Its own accounts (81 learner, 82 instructor/author, 83 another
-- learner) and its own courses (d81, d82) keep it clear of every earlier suite's fixtures.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/bookmarks_reviews.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000081', 'review-learner@example.test', '{"display_name":"Review Learner"}'),
  ('00000000-0000-0000-0000-000000000082', 'review-instructor@example.test', '{"display_name":"Review Instructor"}'),
  ('00000000-0000-0000-0000-000000000083', 'review-other@example.test', '{"display_name":"Other Reviewer"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000081',
  '00000000-0000-0000-0000-000000000082',
  '00000000-0000-0000-0000-000000000083'
);

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-000000000a81', '00000000-0000-0000-0000-000000000082',
        'review-instructor', 'approved', now());

-- d81: published and approved. d82: draft, so it is not bookmarkable.
insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-00000000d801', 'review-course-one', 'Review Course One',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000082',
       '00000000-0000-0000-0000-000000000a81', 'free', 'published', 'approved', now()
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-00000000d802', 'review-course-draft', 'Review Course Draft',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000082',
       '00000000-0000-0000-0000-000000000a81', 'free', 'draft', 'pending', null
from catalogue.categories c where c.slug = 'web-development';

-- Learner 81 and learner 83 have access to d81. The author (82) also holds an entitlement, to
-- prove the author check refuses the review even then.
insert into enrolment.enrolments (account_id, course_id, status, source) values
  ('00000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-00000000d801', 'active', 'free'),
  ('00000000-0000-0000-0000-000000000083', '00000000-0000-0000-0000-00000000d801', 'active', 'free'),
  ('00000000-0000-0000-0000-000000000082', '00000000-0000-0000-0000-00000000d801', 'active', 'free');

insert into enrolment.entitlements (account_id, course_id, source) values
  ('00000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-00000000d801', 'free'),
  ('00000000-0000-0000-0000-000000000083', '00000000-0000-0000-0000-00000000d801', 'free'),
  ('00000000-0000-0000-0000-000000000082', '00000000-0000-0000-0000-00000000d801', 'free');

-- ---------------------------------------------------------------- R1: learner 81 writes a review
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000081';

insert into reviews.reviews (course_id, account_id, rating, body)
values ('00000000-0000-0000-0000-00000000d801', '00000000-0000-0000-0000-000000000081', 5, 'Great course.');

select public.assert_true(
  (select count(*) from reviews.reviews
   where course_id = '00000000-0000-0000-0000-00000000d801'
     and account_id = '00000000-0000-0000-0000-000000000081'
     and state = 'published') = 1,
  'R1 a learner with an entitlement can publish one review');

-- A second review for the same course is refused by the unique constraint.
do $$
begin
  insert into reviews.reviews (course_id, account_id, rating, body)
  values ('00000000-0000-0000-0000-00000000d801', '00000000-0000-0000-0000-000000000081', 3, 'Duplicate');
  raise exception 'expected the second review to be refused';
exception
  when unique_violation then null;
end $$;

-- Rating outside 1..5 and a comment over 2000 characters are refused by check constraints.
do $$
begin
  update reviews.reviews set rating = 6
  where course_id = '00000000-0000-0000-0000-00000000d801'
    and account_id = '00000000-0000-0000-0000-000000000081';
  raise exception 'expected rating 6 to be refused';
exception
  when check_violation then null;
end $$;

do $$
begin
  update reviews.reviews set body = repeat('a', 2001)
  where course_id = '00000000-0000-0000-0000-00000000d801'
    and account_id = '00000000-0000-0000-0000-000000000081';
  raise exception 'expected a 2001-character comment to be refused';
exception
  when check_violation then null;
end $$;

select id as review_one from reviews.reviews
where account_id = '00000000-0000-0000-0000-000000000081' \gset

-- A learner with no entitlement cannot review the course at all (draft course, no access).
do $$
begin
  insert into reviews.reviews (course_id, account_id, rating, body)
  values ('00000000-0000-0000-0000-00000000d802', '00000000-0000-0000-0000-000000000081', 4, 'No access');
  raise exception 'expected review without entitlement to be refused';
exception
  when insufficient_privilege then null;
end $$;

-- ---------------------------------------------------------------- R2: learner 83 reviews and votes
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000083';

-- Another learner cannot change learner 81's review.
with changed as (
  update reviews.reviews set rating = 1
  where id = :'review_one'
  returning 1
)
select public.assert_true(
  (select count(*) from changed) = 0,
  'R2 another learner cannot edit a review they do not own');

insert into reviews.reviews (course_id, account_id, rating, body)
values ('00000000-0000-0000-0000-00000000d801', '00000000-0000-0000-0000-000000000083', 4, 'Good course.');

select id as review_two from reviews.reviews
where account_id = '00000000-0000-0000-0000-000000000083' \gset

-- Learner 83 can mark learner 81's review as helpful, once.
insert into reviews.helpful_votes (review_id, account_id)
values (:'review_one', '00000000-0000-0000-0000-000000000083');

do $$
declare
  v_review uuid;
begin
  select id into v_review from reviews.reviews
  where account_id = '00000000-0000-0000-0000-000000000081'
    and course_id = '00000000-0000-0000-0000-00000000d801';
  insert into reviews.helpful_votes (review_id, account_id)
  values (v_review, '00000000-0000-0000-0000-000000000083');
  raise exception 'expected a second helpful vote to be refused';
exception
  when unique_violation then null;
end $$;

-- A learner cannot mark their own review as helpful.
do $$
declare
  v_review uuid;
begin
  select id into v_review from reviews.reviews
  where account_id = '00000000-0000-0000-0000-000000000083'
    and course_id = '00000000-0000-0000-0000-00000000d801';
  insert into reviews.helpful_votes (review_id, account_id)
  values (v_review, '00000000-0000-0000-0000-000000000083');
  raise exception 'expected a vote on own review to be refused';
exception
  when insufficient_privilege then null;
end $$;

-- ---------------------------------------------------------------- R3: learner 81 reads the aggregate
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000081';

-- Learner 81 marks learner 83's review helpful, so each review has one vote.
insert into reviews.helpful_votes (review_id, account_id)
values (:'review_two', '00000000-0000-0000-0000-000000000081');

select public.assert_true(
  (select average = 4.5 and review_count = 2 and stars_5 = 1 and stars_4 = 1
      and stars_3 = 0 and stars_2 = 0 and stars_1 = 0
   from reviews.course_summary('00000000-0000-0000-0000-00000000d801')),
  'R3 the course summary gives the average, count and star distribution');

select public.assert_true(
  (select count(*) = 2
      and count(*) filter (where author_name = 'Review Learner' and is_mine and helpful_count = 1) = 1
      and count(*) filter (where author_name = 'Other Reviewer' and not is_mine and helpful_count = 1 and helpful_by_me) = 1
   from reviews.course_reviews('00000000-0000-0000-0000-00000000d801')),
  'R3 course reviews list newest first with author names and helpful counts');

select public.assert_true(
  (select count(*) = 1 and min(course_slug) = 'review-course-one'
      and min(course_title) = 'Review Course One'
      and min(instructor_name) = 'Review Instructor'
      and min(helpful_count) = 1
   from reviews.my_reviews()),
  'R3 my_reviews returns the caller''s own review with course details and votes');

select public.assert_true(
  (select count(*) = 1 and bool_and(review_id is not null)
   from reviews.reviewable_courses()
   where course_id = '00000000-0000-0000-0000-00000000d801')
  and (select count(*) = 0 from reviews.reviewable_courses()
       where course_id = '00000000-0000-0000-0000-00000000d802'),
  'R3 reviewable_courses lists only entitled courses and returns the existing review');

-- The author can edit their own review while access lasts.
with edited as (
  update reviews.reviews set rating = 4, body = 'Updated review.'
  where id = :'review_one'
  returning 1
)
select public.assert_true(
  (select count(*) from edited) = 1,
  'R3 the author can edit their own review');

-- ---------------------------------------------------------------- B1: bookmarks for learner 81
insert into identity.bookmarks (account_id, kind, target_id) values
  ('00000000-0000-0000-0000-000000000081', 'course', '00000000-0000-0000-0000-00000000d801'),
  ('00000000-0000-0000-0000-000000000081', 'instructor', 'review-instructor'),
  ('00000000-0000-0000-0000-000000000081', 'article', 'build-a-career-in-tech');

select public.assert_true(
  (select count(*) = 3 from identity.bookmarks),
  'B1 a learner can bookmark a published course, an approved instructor and an article');

do $$
begin
  insert into identity.bookmarks (account_id, kind, target_id) values
    ('00000000-0000-0000-0000-000000000081', 'course', '00000000-0000-0000-0000-00000000d801');
  raise exception 'expected a duplicate bookmark to be refused';
exception
  when unique_violation then null;
end $$;

do $$
begin
  insert into identity.bookmarks (account_id, kind, target_id) values
    ('00000000-0000-0000-0000-000000000081', 'course', '00000000-0000-0000-0000-00000000d802');
  raise exception 'expected a draft course bookmark to be refused';
exception
  when insufficient_privilege then null;
end $$;

do $$
begin
  insert into identity.bookmarks (account_id, kind, target_id) values
    ('00000000-0000-0000-0000-000000000081', 'instructor', 'not-an-instructor');
  raise exception 'expected an unknown instructor bookmark to be refused';
exception
  when insufficient_privilege then null;
end $$;

delete from identity.bookmarks
where kind = 'article' and target_id = 'build-a-career-in-tech';

select public.assert_true(
  (select count(*) = 2 from identity.bookmarks),
  'B1 a learner can remove their own bookmark');

-- ---------------------------------------------------------------- B2: learner 83 cannot see or remove them
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000083';

select public.assert_true(
  (select count(*) = 0 from identity.bookmarks),
  'B2 another learner cannot read bookmarks they do not own');

with removed as (
  delete from identity.bookmarks
  where account_id = '00000000-0000-0000-0000-000000000081'
  returning 1
)
select public.assert_true(
  (select count(*) from removed) = 0,
  'B2 another learner cannot delete bookmarks they do not own');

-- ---------------------------------------------------------------- R4: the author cannot review their own course
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000082';

do $$
begin
  insert into reviews.reviews (course_id, account_id, rating, body)
  values ('00000000-0000-0000-0000-00000000d801', '00000000-0000-0000-0000-000000000082', 5, 'Self review');
  raise exception 'expected an author review to be refused';
exception
  when insufficient_privilege then null;
end $$;

select public.assert_true(
  (select count(*) = 0 from reviews.reviewable_courses()),
  'R4 the author''s reviewable list leaves out the course they teach');

-- ---------------------------------------------------------------- R5: public read and moderation
reset role;
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select review_count = 2 and average = 4
   from reviews.course_summary('00000000-0000-0000-0000-00000000d801')),
  'R5 anyone can read the published aggregate');

select public.assert_true(
  (select count(*) = 2 and bool_and(not is_mine and not helpful_by_me)
   from reviews.course_reviews('00000000-0000-0000-0000-00000000d801')),
  'R5 anyone can read the published reviews');

-- A hidden review leaves the public aggregate and list, but stays visible to its author.
reset role;
update reviews.reviews set state = 'hidden'
where account_id = '00000000-0000-0000-0000-000000000083';

set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select review_count = 1 and average = 4
   from reviews.course_summary('00000000-0000-0000-0000-00000000d801')),
  'R5 a hidden review is left out of the public aggregate');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000083';
select public.assert_true(
  (select count(*) = 1 and min(state) = 'hidden' from reviews.my_reviews()),
  'R5 the author still sees their hidden review on My Reviews');

reset role;
