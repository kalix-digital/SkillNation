-- Blog and homepage data (P14-6; SN-FS-CH-001 F01–F14, SN-BR-431…434, SN-BR-439/440, SN-DBD-001 §12.6).
--
-- Covers: imported posts and slugs, append-only versions, rollback appends a new version, closed
-- direct writes, guarded roles (learner and moderator refused), draft/scheduled/archived visibility,
-- raw HTML rejection, publish prerequisites (cover/category/author), immutable slug after first
-- publish, delete-draft, audit rows and published-only anonymous reads. Uses accounts 121–125 and
-- deletes its own posts, taxonomy and leaves the three imported posts in place.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/blog_home.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000121', 'blog-learner@example.test', '{"display_name":"Blog Learner"}'),
  ('00000000-0000-0000-0000-000000000122', 'blog-moderator@example.test', '{"display_name":"Blog Moderator"}'),
  ('00000000-0000-0000-0000-000000000123', 'blog-content@example.test', '{"display_name":"Blog Content Manager"}'),
  ('00000000-0000-0000-0000-000000000124', 'blog-admin@example.test', '{"display_name":"Blog Admin"}'),
  ('00000000-0000-0000-0000-000000000125', 'blog-course@example.test', '{"display_name":"Blog Course Manager"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000121',
  '00000000-0000-0000-0000-000000000122',
  '00000000-0000-0000-0000-000000000123',
  '00000000-0000-0000-0000-000000000124',
  '00000000-0000-0000-0000-000000000125'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000122', 'moderator'),
  ('00000000-0000-0000-0000-000000000123', 'content_manager'),
  ('00000000-0000-0000-0000-000000000124', 'admin'),
  ('00000000-0000-0000-0000-000000000125', 'course_manager');

-- ---------------------------------------------------------------- imported posts
select public.assert_true(
  (select count(*) = 3 from content.blog_posts where status = 'published')
  and (select count(*) = 3 from content.blog_posts where slug in (
    'ai-tools-every-student-should-know', 'build-a-career-in-tech', 'future-of-online-learning'
  )),
  'B1 the three existing posts are imported once with their slugs');

select public.assert_true(
  (select count(*) = 3 from content.blog_post_versions),
  'B1 each imported post has its version 1 snapshot');

set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 3 from content.blog_posts),
  'B2 anonymous reads see the three published posts');
reset role;

-- ---------------------------------------------------------------- Content Manager writes
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000123';

select library.create_category('blog-test-cat', 'Blog Test Category', 'Fixture category.') as category_id \gset
select set_config('test.blog_category', :'category_id', false);
select library.create_tag('blog-test-tag', 'Blog Test Tag') as tag_id \gset
select set_config('test.blog_tag', :'tag_id', false);

do $$
begin
  begin
    insert into content.blog_posts (slug, title, excerpt, body_sections)
    values ('direct-blog', 'Direct Blog Post', 'This row must never be accepted.', '[{"paragraphs":["Nope"]}]');
    raise exception 'ASSERT FAILED: content_manager inserted a blog post directly';
  exception when insufficient_privilege then null;
  end;
  begin
    select content.create_blog_post(
      'blog-test-xss', 'Test XSS Post', 'This description is long enough for the rule.',
      null, '/images/blog-ai-tools.jpg', 'Cover alt text', '[{"paragraphs":["<script>alert(1)</script>"]}]',
      'SkillNation Team', null, null, '{}'
    );
    raise exception 'ASSERT FAILED: raw HTML was accepted in a blog post';
  exception when invalid_parameter_value then null;
  end;
end $$;

select content.create_blog_post(
  'blog-test-draft',
  'Blog Test Draft',
  'A draft post used to check versions and publishing rules.',
  current_setting('test.blog_category')::uuid,
  '/images/blog-ai-tools.jpg',
  'A cover image description',
  '[{"heading":"First section","paragraphs":["Paragraph one."],"bullets":["Bullet one."]}]'::jsonb,
  'SkillNation Team',
  null,
  null,
  array['blog-test-tag']
) as post_id \gset
select set_config('test.blog_post', :'post_id', false);

select public.assert_true(
  (select status = 'draft' and version = 1 and category_id = current_setting('test.blog_category')::uuid
     from content.blog_posts where id = :'post_id'),
  'B3 a content manager creates a draft with its category');
select public.assert_true(
  (select count(*) = 1 from content.blog_post_versions where post_id = :'post_id' and version = 1),
  'B3 creation appends version 1');
select public.assert_true(
  (select count(*) = 1 from content.blog_post_tags
    where post_id = :'post_id' and tag_id = current_setting('test.blog_tag')::uuid),
  'B3 the category and tag links are stored');

-- Version append and rollback copies forward as a new version.
select content.update_blog_post(
  :'post_id', 'blog-test-draft', 'Blog Test Draft v2',
  'An edited draft used to check version history and rollback.',
  current_setting('test.blog_category')::uuid,
  '/images/blog-ai-tools.jpg', 'A cover image description',
  '[{"heading":"Second section","paragraphs":["Paragraph two."]}]'::jsonb,
  'SkillNation Team', null, null, array['blog-test-tag']
);
select public.assert_true(
  (select version = 2 and title = 'Blog Test Draft v2' from content.blog_posts where id = :'post_id')
  and (select count(*) = 2 from content.blog_post_versions where post_id = :'post_id'),
  'B4 editing a post appends a second version');

select content.rollback_blog_post(:'post_id', 1);
select public.assert_true(
  (select version = 3 and title = 'Blog Test Draft' and body_sections -> 0 ->> 'heading' = 'First section'
     from content.blog_posts where id = :'post_id')
  and (select count(*) = 3 from content.blog_post_versions where post_id = :'post_id'),
  'B4 rollback copies the old content forward as version 3 and keeps history');

-- Publish prerequisite: a draft without a cover cannot publish.
select content.create_blog_post(
  'blog-test-nocover', 'Blog Test No Cover', 'A draft without a cover image for the publish rule.',
  current_setting('test.blog_category')::uuid, null, null,
  '[{"paragraphs":["Body text."]}]'::jsonb, 'SkillNation Team', null, null, '{}'
) as nocover_id \gset
select set_config('test.blog_nocover', :'nocover_id', false);

do $$
begin
  begin
    perform content.set_blog_status(current_setting('test.blog_nocover')::uuid, 'publish', null);
    raise exception 'ASSERT FAILED: publishing without a cover was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.assert_true(
  (select status = 'draft' from content.blog_posts where id = current_setting('test.blog_nocover')::uuid),
  'B5 a draft without a cover stays a draft');

-- Publish the complete draft.
select content.set_blog_status(:'post_id', 'publish', null);
select public.assert_true(
  (select status = 'published' and published_at is not null from content.blog_posts where id = :'post_id'),
  'B5 a content manager publishes a complete post');

-- Slug is immutable after first publish.
do $$
begin
  begin
    perform content.update_blog_post(
      current_setting('test.blog_post')::uuid, 'blog-test-renamed', 'Blog Test Draft',
      'An edited draft used to check version history and rollback.',
      current_setting('test.blog_category')::uuid,
      '/images/blog-ai-tools.jpg', 'A cover image description',
      '[{"paragraphs":["Paragraph two."]}]'::jsonb,
      'SkillNation Team', null, null, array['blog-test-tag']
    );
    raise exception 'ASSERT FAILED: the slug changed after first publish';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

-- A published post cannot lose its category on edit.
do $$
begin
  begin
    perform content.update_blog_post(
      current_setting('test.blog_post')::uuid, 'blog-test-draft', 'Blog Test Draft',
      'An edited draft used to check version history and rollback.',
      null,
      '/images/blog-ai-tools.jpg', 'A cover image description',
      '[{"paragraphs":["Paragraph two."]}]'::jsonb,
      'SkillNation Team', null, null, array['blog-test-tag']
    );
    raise exception 'ASSERT FAILED: a published post lost its category';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- Scheduled post stays hidden until its time is due.
select content.create_blog_post(
  'blog-test-scheduled', 'Blog Test Scheduled', 'A scheduled post used to check publication timing.',
  current_setting('test.blog_category')::uuid,
  '/images/blog-ai-tools.jpg', 'A cover image description',
  '[{"paragraphs":["Scheduled body text."]}]'::jsonb,
  'SkillNation Team', null, null, '{}'
) as scheduled_id \gset
select set_config('test.blog_scheduled', :'scheduled_id', false);
select content.set_blog_status(:'scheduled_id', 'schedule', now() + interval '1 day');
select public.assert_true(
  (select status = 'published' and publish_at > now() and published_at > now()
     from content.blog_posts where id = :'scheduled_id'),
  'B6 scheduling records a future publish time');

reset role;
select public.assert_true(
  (select count(*) >= 1 from admin.audit_log
    where action = 'blog.post_created' and target_id = current_setting('test.blog_post')),
  'B8 creating a post writes an audit entry');
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'blog.post_scheduled' and target_id = current_setting('test.blog_scheduled')),
  'B8 scheduling writes an audit entry');

-- ---------------------------------------------------------------- anonymous visibility
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select count(*) = 1 from content.blog_posts where slug = 'blog-test-draft'),
  'B7 a published post is public');
select public.assert_true(
  (select count(*) = 0 from content.blog_posts where slug in ('blog-test-nocover', 'blog-test-scheduled')),
  'B7 drafts and future-scheduled posts are hidden from anonymous reads');

do $$
begin
  begin
    insert into content.blog_posts (slug, title, excerpt, body_sections)
    values ('anon-blog', 'Anon Blog Post', 'This row must never be accepted.', '[{"paragraphs":["Nope"]}]');
    raise exception 'ASSERT FAILED: anon inserted a blog post directly';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
update content.blog_posts
set publish_at = now() - interval '1 minute', published_at = now() - interval '1 minute'
where id = :'scheduled_id';

set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 1 from content.blog_posts where slug = 'blog-test-scheduled'),
  'B7 a scheduled post becomes public when the time is due');

do $$
begin
  begin
    insert into content.blog_posts (slug, title, excerpt, body_sections)
    values ('anon-blog', 'Anon Blog Post', 'This row must never be accepted.', '[{"paragraphs":["Nope"]}]');
    raise exception 'ASSERT FAILED: anon inserted a blog post directly';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- archive, restore and delete draft
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000123';

select content.set_blog_status(:'scheduled_id', 'archive', null);
select content.set_blog_status(:'scheduled_id', 'restore', null);
select public.assert_true(
  (select status = 'draft' and published_at is null from content.blog_posts where id = :'scheduled_id'),
  'B9 archive then restore returns the post to draft');

select content.set_blog_status(:'post_id', 'unpublish', null);
select public.assert_true(
  (select status = 'draft' and published_at is null from content.blog_posts where id = :'post_id'),
  'B9 unpublishing returns a published post to draft');

select content.set_blog_status(:'scheduled_id', 'delete_draft', null);
select public.assert_true(
  (select count(*) = 0 from content.blog_posts where id = :'scheduled_id'),
  'B9 delete_draft removes a draft post');

-- ---------------------------------------------------------------- role refusals and read-only staff
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000121';

do $$
begin
  begin
    perform content.create_blog_post(
      'blog-learner', 'Learner Post', 'This description is long enough for the rule.',
      null, null, null, '[{"paragraphs":["Nope"]}]'::jsonb, null, null, null, '{}'
    );
    raise exception 'ASSERT FAILED: a learner created a blog post';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.assert_true(
  (select count(*) = 0 from content.blog_posts where slug like 'blog-learner%')
  and (select count(*) = 0 from content.blog_posts where status <> 'published'),
  'B10 a learner cannot write and cannot read drafts');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000122';
do $$
begin
  begin
    perform content.create_blog_post(
      'blog-moderator', 'Moderator Post', 'This description is long enough for the rule.',
      null, null, null, '[{"paragraphs":["Nope"]}]'::jsonb, null, null, null, '{}'
    );
    raise exception 'ASSERT FAILED: a moderator created a blog post';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.assert_true(
  (select count(*) >= 1 from content.blog_posts where slug = 'blog-test-draft' and status = 'draft'),
  'B10 a moderator can read the draft admin list');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000125';
select public.assert_true(
  (select count(*) >= 1 from content.blog_posts),
  'B10 a course manager can read the admin list');
do $$
begin
  begin
    perform content.create_blog_post(
      'blog-course', 'Course Manager Post', 'This description is long enough for the rule.',
      null, null, null, '[{"paragraphs":["Nope"]}]'::jsonb, null, null, null, '{}'
    );
    raise exception 'ASSERT FAILED: a course manager created a blog post';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- cleanup
delete from content.blog_posts where slug like 'blog-test-%';
delete from library.tags where slug = 'blog-test-tag';
delete from library.categories where slug = 'blog-test-cat';

select public.assert_true(
  (select count(*) = 3 from content.blog_posts where status = 'published')
  and (select count(*) = 0 from content.blog_posts where slug like 'blog-test-%'),
  'B11 cleanup leaves only the three imported published posts');

select 'blog_home test passed' as result;
