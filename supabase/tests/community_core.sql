-- P17-2: Community core schema and RLS (SN-FS-COM-001 §2–§12; SN-DBD-001 §15.1, §16;
-- SN-API-001 §3.13; SN-SEC-003 §4.4; SN-LEG-006 §5).
--
-- Covers: feature flag gate; forced RLS and closed direct writes on all community tables; staff
-- roles and group/category/guideline management; guideline acceptance; 18+ write gate and
-- unverified/no-age refusals; public reads; group-scoped posts (no global feed); comments and
-- one-level replies; Helpful reaction toggle and self-reaction refusal; follows and new-post
-- notifications; reports from any verified account including under-18; three-reporter auto-hide;
-- moderation actions with audit, self-moderation refusal, reporter outcome only, remove/restore,
-- mute and ban restrictions, appeals and different-Administrator rule, rate limiting, and
-- append-only moderation actions. Own accounts 171–181; leaves feature_community false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/community_core.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000171', 'community-admin@example.test', '{"display_name":"Community Admin"}'),
  ('00000000-0000-0000-0000-000000000172', 'community-moderator@example.test', '{"display_name":"Community Moderator"}'),
  ('00000000-0000-0000-0000-000000000173', 'community-manager@example.test', '{"display_name":"Community Content Manager"}'),
  ('00000000-0000-0000-0000-000000000174', 'community-a@example.test', '{"display_name":"Community A"}'),
  ('00000000-0000-0000-0000-000000000175', 'community-b@example.test', '{"display_name":"Community B"}'),
  ('00000000-0000-0000-0000-000000000176', 'community-c@example.test', '{"display_name":"Community C"}'),
  ('00000000-0000-0000-0000-000000000177', 'community-d@example.test', '{"display_name":"Community D"}'),
  ('00000000-0000-0000-0000-000000000178', 'community-minor@example.test', '{"display_name":"Community Minor"}'),
  ('00000000-0000-0000-0000-000000000179', 'community-unverified@example.test', '{"display_name":"Community Unverified"}'),
  ('00000000-0000-0000-0000-000000000180', 'community-noage@example.test', '{"display_name":"Community No Age"}'),
  ('00000000-0000-0000-0000-000000000181', 'community-admin2@example.test', '{"display_name":"Community Admin Two"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000171',
  '00000000-0000-0000-0000-000000000172',
  '00000000-0000-0000-0000-000000000173',
  '00000000-0000-0000-0000-000000000174',
  '00000000-0000-0000-0000-000000000175',
  '00000000-0000-0000-0000-000000000176',
  '00000000-0000-0000-0000-000000000177',
  '00000000-0000-0000-0000-000000000178',
  '00000000-0000-0000-0000-000000000180',
  '00000000-0000-0000-0000-000000000181'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000171', 'admin'),
  ('00000000-0000-0000-0000-000000000172', 'community_moderator'),
  ('00000000-0000-0000-0000-000000000173', 'content_manager'),
  ('00000000-0000-0000-0000-000000000181', 'admin');

insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000171', '1985-01-01'),
  ('00000000-0000-0000-0000-000000000172', '1988-02-02'),
  ('00000000-0000-0000-0000-000000000173', '1987-03-03'),
  ('00000000-0000-0000-0000-000000000174', '1990-04-04'),
  ('00000000-0000-0000-0000-000000000175', '1992-05-05'),
  ('00000000-0000-0000-0000-000000000176', '1994-06-06'),
  ('00000000-0000-0000-0000-000000000177', '1996-07-07'),
  ('00000000-0000-0000-0000-000000000178', '2015-08-08'),
  ('00000000-0000-0000-0000-000000000181', '1984-09-09');

select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_community') = 'false',
  'P17-2 feature_community is seeded false');
select public.assert_true(
  (select count(*) from community.categories where archived_at is null) = 6,
  'P17-2 the six purpose categories are seeded');

-- ---------------------------------------------------------------- schema and RLS posture
select public.assert_true(
  (select count(*) from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'community' and c.relkind = 'r') = 12
  and not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'community' and c.relkind = 'r'
      and not (c.relrowsecurity and c.relforcerowsecurity)
  ),
  'P17-2 all 12 community tables use forced RLS');
select public.assert_true(
  not exists (
    select 1 from unnest(array[
      'categories', 'groups', 'guidelines', 'guideline_acceptances', 'posts', 'comments',
      'reactions', 'follows', 'reports', 'moderation_actions', 'restrictions', 'appeals'
    ]) t
    where has_table_privilege('authenticated', 'community.' || t, 'insert')
       or has_table_privilege('authenticated', 'community.' || t, 'update')
       or has_table_privilege('authenticated', 'community.' || t, 'delete')
       or has_table_privilege('anon', 'community.' || t, 'insert')
       or has_table_privilege('anon', 'community.' || t, 'update')
       or has_table_privilege('anon', 'community.' || t, 'delete')
  ),
  'P17-2 direct writes to community tables are closed');
select public.assert_true(
  not has_table_privilege('anon', 'community.posts', 'select')
  and not has_table_privilege('anon', 'community.reports', 'select')
  and not has_table_privilege('authenticated', 'community.posts', 'select')
  and not has_table_privilege('authenticated', 'community.comments', 'select')
  and not has_table_privilege('authenticated', 'community.moderation_actions', 'select')
  and not has_table_privilege('authenticated', 'community.restrictions', 'select')
  and not has_table_privilege('authenticated', 'community.appeals', 'select'),
  'P17-2 posts, comments and moderation data are reachable only through guarded functions');
select public.assert_true(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'community'
      and p.proname in ('list_all_posts', 'list_feed', 'feed', 'global_feed')
  ),
  'P17-2 no global feed function exists');

-- ---------------------------------------------------------------- flag off and anon refusals
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform community.list_groups();
    raise exception 'ASSERT FAILED: public groups were listed while feature_community is off';
  exception when others then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
  begin
    perform community.create_post(gen_random_uuid(), 'Anon title', 'Anon body that is long enough');
    raise exception 'ASSERT FAILED: anon created a post';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- flag on and staff management
update admin.settings set value = 'true'::jsonb where key = 'feature_community';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select set_config('test.community_guideline',
  community.save_guidelines('v1', 'Community Guidelines',
    'Be kind. Share useful answers. No spam, scams, harassment, hate, or personal data.') ->> 'id', false);

-- Content manager cannot publish guidelines or publish/archive groups.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000173';
do $$
begin
  begin
    perform community.save_guidelines('v-bad', 'Not allowed', 'A body long enough to pass validation checks.');
    raise exception 'ASSERT FAILED: content manager published guidelines';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

select set_config('test.community_cat',
  (community.save_category(null, 'Test Category', 'test-category', 70) ->> 'id'), false);
do $$
begin
  begin
    perform community.save_category(null, 'Duplicate Category', 'test-category', 71);
    raise exception 'ASSERT FAILED: duplicate category slug was accepted';
  exception when others then
    if sqlerrm not like 'conflict%' then raise; end if;
  end;
end $$;

select set_config('test.community_group', (
  community.save_group(
    null, 'test-group', 'Test Group', current_setting('test.community_cat')::uuid,
    'A short group description.', 'A longer purpose statement for the test group.', 'Be respectful.'
  ) ->> 'id'
), false);
select set_config('test.community_group2', (
  community.save_group(
    null, 'second-group', 'Second Group', current_setting('test.community_cat')::uuid,
    'Another short description.', 'Another purpose statement for the second group.', null
  ) ->> 'id'
), false);
select set_config('test.community_group_draft', (
  community.save_group(
    null, 'draft-group', 'Draft Group', current_setting('test.community_cat')::uuid,
    'A draft group description.', 'A draft purpose statement waiting for review.', null
  ) ->> 'id'
), false);

reset role;
select public.assert_true(
  (select state from community.groups where id = current_setting('test.community_group')::uuid) = 'draft',
  'P17-2 a saved group starts as a draft');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000173';

do $$
begin
  begin
    perform community.publish_group(current_setting('test.community_group')::uuid);
    raise exception 'ASSERT FAILED: content manager published a group';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
  begin
    perform community.save_group(
      null, 'test-group', 'Duplicate Group', current_setting('test.community_cat')::uuid,
      'Duplicate description.', 'Duplicate purpose statement for the group.', null
    );
    raise exception 'ASSERT FAILED: duplicate group slug was accepted';
  exception when others then
    if sqlerrm not like 'conflict%' then raise; end if;
  end;
end $$;

-- A learner and a moderator cannot manage groups or categories.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
do $$
begin
  begin
    perform community.save_category(null, 'Learner Category', 'learner-category', 99);
    raise exception 'ASSERT FAILED: learner saved a category';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select community.publish_group(current_setting('test.community_group')::uuid);
select community.publish_group(current_setting('test.community_group2')::uuid);

-- Public read: two published groups only; draft stays hidden, including in direct select.
set role anon;
set request.jwt.claim.sub = '';
select set_config('test.community_public_groups', community.list_groups()::text, false);
select set_config('test.community_public_group', community.get_group('test-group')::text, false);
reset role;
select public.assert_true(
  jsonb_array_length(current_setting('test.community_public_groups')::jsonb -> 'groups') = 2
  and (current_setting('test.community_public_group')::jsonb ->> 'slug') = 'test-group'
  and jsonb_array_length(current_setting('test.community_public_groups')::jsonb -> 'categories') >= 7,
  'P17-2 public list shows the published groups and active categories');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
do $$
begin
  perform public.assert_true(
    (select count(*) from community.groups where id = current_setting('test.community_group_draft')::uuid) = 0
    and not exists (select 1 from community.groups where state <> 'published'),
    'P17-2 draft groups are hidden by the direct-select RLS policy');
end $$;
reset role;

-- ---------------------------------------------------------------- guideline acceptance and age gate
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000179';
do $$
begin
  begin
    perform community.accept_guidelines('v1');
    raise exception 'ASSERT FAILED: unverified account accepted guidelines';
  exception when others then
    if sqlerrm not like 'email_verification_required%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000180';
do $$
begin
  begin
    perform community.accept_guidelines('v1');
    raise exception 'ASSERT FAILED: account with no age accepted guidelines';
  exception when others then
    if sqlerrm not like 'age_verification_required%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000178';
do $$
begin
  begin
    perform community.accept_guidelines('v1');
    raise exception 'ASSERT FAILED: under-18 account accepted guidelines';
  exception when others then
    if sqlerrm not like 'community_adults_only%' then raise; end if;
  end;
  begin
    perform community.create_post(
      current_setting('test.community_group')::uuid,
      'Minor post', 'Under-18 account must not create this community post.'
    );
    raise exception 'ASSERT FAILED: under-18 account wrote a post';
  exception when others then
    if sqlerrm not like 'community_adults_only%' then raise; end if;
  end;
end $$;

-- Account 174: wrong version refusal, then accept, then post.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
do $$
begin
  begin
    perform community.accept_guidelines('v0');
    raise exception 'ASSERT FAILED: wrong guideline version was accepted';
  exception when others then
    if sqlerrm not like 'guideline_version_mismatch%' then raise; end if;
  end;
end $$;
select community.accept_guidelines('v1');
select set_config('test.community_post1', (
  community.create_post(
    current_setting('test.community_group')::uuid,
    'First community post', 'This is the first test post body for the community suite.'
  ) ->> 'id'
), false);
select set_config('test.community_post2', (
  community.create_post(
    current_setting('test.community_group2')::uuid,
    null, 'This is a second group post body without a title in the community suite.'
  ) ->> 'id'
), false);
select set_config('test.community_post3', (
  community.create_post(
    current_setting('test.community_group')::uuid,
    'Third community post', 'This is the third test post body that followers should be notified about.'
  ) ->> 'id'
), false);

do $$
begin
  begin
    perform community.create_post(
      current_setting('test.community_group')::uuid,
      'Duplicate body', 'This is the first test post body for the community suite.'
    );
    raise exception 'ASSERT FAILED: duplicate post body inside 10 minutes was accepted';
  exception when others then
    if sqlerrm not like 'duplicate_post%' then raise; end if;
  end;
  begin
    perform community.create_post(
      current_setting('test.community_group')::uuid,
      'Bad HTML', '<script>alert(1)</script> This body has raw HTML and should fail.'
    );
    raise exception 'ASSERT FAILED: raw HTML post was accepted';
  exception when others then
    if sqlerrm not like 'Raw HTML is not allowed%' then raise; end if;
  end;
end $$;

-- Posts are scoped to one group: no cross-group feed.
set role anon;
set request.jwt.claim.sub = '';
select set_config('test.community_group1_posts',
  community.list_posts(current_setting('test.community_group')::uuid, 20, null)::text, false);
select set_config('test.community_group2_posts',
  community.list_posts(current_setting('test.community_group2')::uuid, 20, null)::text, false);
select set_config('test.community_post1_view',
  community.get_post(current_setting('test.community_post1')::uuid)::text, false);
reset role;
select public.assert_true(
  jsonb_array_length(current_setting('test.community_group1_posts')::jsonb) = 2
  and jsonb_array_length(current_setting('test.community_group2_posts')::jsonb) = 1
  and (current_setting('test.community_group1_posts')::jsonb @> jsonb_build_array(jsonb_build_object('id', current_setting('test.community_post1'))))
  and not (current_setting('test.community_group1_posts')::jsonb @> jsonb_build_array(jsonb_build_object('id', current_setting('test.community_post2'))))
  and (current_setting('test.community_group2_posts')::jsonb @> jsonb_build_array(jsonb_build_object('id', current_setting('test.community_post2'))))
  and (current_setting('test.community_post1_view')::jsonb ->> 'groupId') = current_setting('test.community_group')
  and (current_setting('test.community_post1_view')::jsonb ->> 'authorName') = 'Community A',
  'P17-2 posts are returned only for the requested group and show the author display name');

-- ---------------------------------------------------------------- edit and delete rules
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
select community.edit_post(
  current_setting('test.community_post1')::uuid,
  'First community post edited', 'This is the edited first test post body for the community suite.'
);
select public.assert_true(
  (community.get_post(current_setting('test.community_post1')::uuid) ->> 'edited')::boolean,
  'P17-2 the author can edit a post inside 30 minutes');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
begin
  begin
    perform community.edit_post(
      current_setting('test.community_post1')::uuid,
      'Not mine', 'Learner B tries to edit a post that belongs to learner A.'
    );
    raise exception 'ASSERT FAILED: another learner edited a post';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- comments and replies
-- Guidelines acceptance is required before the first write.
do $$
begin
  begin
    perform community.create_comment(current_setting('test.community_post1')::uuid, 'Before accepting guidelines.');
    raise exception 'ASSERT FAILED: a comment was created without guideline acceptance';
  exception when others then
    if sqlerrm not like 'guidelines_acceptance_required%' then raise; end if;
  end;
end $$;
select community.accept_guidelines('v1');
select set_config('test.community_comment1', (
  community.create_comment(
    current_setting('test.community_post1')::uuid, 'A top-level comment from learner B.'
  ) ->> 'id'
), false);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
select set_config('test.community_comment2', (
  community.create_comment(
    current_setting('test.community_post1')::uuid,
    'A reply from learner A to learner B.', current_setting('test.community_comment1')::uuid
  ) ->> 'id'
), false);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000176';
select community.accept_guidelines('v1');
select set_config('test.community_comment3', (
  community.create_comment(
    current_setting('test.community_post1')::uuid,
    'A nested reply from learner C that stays one level deep.',
    current_setting('test.community_comment2')::uuid
  ) ->> 'id'
), false);

reset role;
select public.assert_true(
  (select parent_id from community.comments where id = current_setting('test.community_comment3')::uuid)
    = current_setting('test.community_comment1')::uuid,
  'P17-2 replies stay one level deep under the top-level comment');
select public.assert_true(
  exists (select 1 from notify.notifications
          where account_id = '00000000-0000-0000-0000-000000000174' and kind = 'community_reply')
  and exists (select 1 from notify.notifications
              where account_id = '00000000-0000-0000-0000-000000000175' and kind = 'community_reply'),
  'P17-2 comment and reply notifications reach the post author and parent comment author');

-- Comment deletion is author-only.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
begin
  begin
    perform community.delete_comment(current_setting('test.community_comment2')::uuid);
    raise exception 'ASSERT FAILED: learner B deleted learner A''s comment';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- reactions and follows
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
declare
  v_result jsonb;
begin
  v_result := community.toggle_reaction(current_setting('test.community_post1')::uuid, null);
  perform public.assert_true((v_result ->> 'active')::boolean and (v_result ->> 'count')::int = 1,
    'P17-2 marking Helpful adds one reaction');
  v_result := community.toggle_reaction(current_setting('test.community_post1')::uuid, null);
  perform public.assert_true(not (v_result ->> 'active')::boolean and (v_result ->> 'count')::int = 0,
    'P17-2 toggling Helpful again removes the reaction');
  v_result := community.toggle_reaction(current_setting('test.community_post1')::uuid, null);
  perform public.assert_true((v_result ->> 'count')::int = 1,
    'P17-2 each account holds at most one Helpful reaction per item');
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
do $$
begin
  begin
    perform community.toggle_reaction(current_setting('test.community_post1')::uuid, null);
    raise exception 'ASSERT FAILED: author marked their own post Helpful';
  exception when others then
    if sqlerrm not like 'self_reaction%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
declare
  v_follow jsonb;
begin
  v_follow := community.toggle_follow(current_setting('test.community_group')::uuid);
  perform public.assert_true((v_follow ->> 'following')::boolean and (v_follow ->> 'count')::int = 1,
    'P17-2 a learner can follow a group');
end $$;

-- A new post in the followed group notifies the follower.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
select set_config('test.community_post4', (
  community.create_post(
    current_setting('test.community_group')::uuid,
    'Fourth community post', 'A new post that should notify followers of the test group.'
  ) ->> 'id'
), false);
reset role;
select public.assert_true(
  exists (select 1 from notify.notifications
          where account_id = '00000000-0000-0000-0000-000000000175'
            and kind = 'community_new_post'),
  'P17-2 followers receive a new-post notification');

-- ---------------------------------------------------------------- reports and three-reporter auto-hide
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000178';
select set_config('test.community_minor_report', (
  community.report_item(
    'post', current_setting('test.community_post1')::uuid, 'spam', 'Minor reporter test'
  ) ->> 'id'
), false);
reset role;
select public.assert_true(
  (select count(*) from community.reports where id = current_setting('test.community_minor_report')::uuid) = 1,
  'P17-2 an under-18 verified account can file a report');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
select community.report_item(
  'post', current_setting('test.community_post1')::uuid, 'harassment_bullying', 'Reporter B detail'
);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000176';
select community.report_item(
  'post', current_setting('test.community_post1')::uuid, 'harassment_bullying', 'Reporter C detail'
);
-- Three different reporters now exist even before the fourth: minor + B + C.
reset role;
select public.assert_true(
  (select hidden_at is not null from community.posts where id = current_setting('test.community_post1')::uuid),
  'P17-2 three different reporters auto-hide the post');
select public.assert_true(
  exists (select 1 from community.moderation_actions
          where target_type = 'post' and target_id = current_setting('test.community_post1')::uuid
            and action = 'hide' and moderator_id is null
            and reason_category = 'auto_report_threshold'),
  'P17-2 auto-hide records a moderation action with no moderator');
select public.assert_true(
  exists (select 1 from community.reports
          where target_type = 'post' and target_id = current_setting('test.community_post1')::uuid
            and state = 'open' and urgent)
  and exists (select 1 from notify.notifications
              where account_id = '00000000-0000-0000-0000-000000000174'
                and kind = 'community_item_hidden'),
  'P17-2 auto-hide marks reports urgent and notifies the author');

set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform community.get_post(current_setting('test.community_post1')::uuid);
    raise exception 'ASSERT FAILED: anon read an auto-hidden post';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
select public.assert_true(
  (community.get_post(current_setting('test.community_post1')::uuid) ->> 'hidden')::boolean,
  'P17-2 the author can still see their hidden post notice');
reset role;

select set_config('test.community_report1', (
  select id::text from community.reports
  where target_type = 'post' and target_id = current_setting('test.community_post1')::uuid
    and state = 'open' limit 1
), false);

-- ---------------------------------------------------------------- moderation queue and self-moderation
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000172';
select public.assert_true(
  (community.admin_overview() -> 'counts' ->> 'urgentReports')::int >= 1
  and exists (
    select 1 from jsonb_array_elements(community.admin_overview() -> 'reports') e
    where e ->> 'id' = current_setting('test.community_report1')
      and e ->> 'reporterId' is not null
      and e -> 'item' ->> 'authorName' = 'Community A'
  ),
  'P17-2 staff overview lists the urgent report with reporter and item snapshot');

select set_config('test.community_mod_self_report', (
  community.report_item(
    'post', current_setting('test.community_post4')::uuid, 'spam', 'Moderator self-report'
  ) ->> 'id'
), false);
do $$
begin
  begin
    perform community.moderate_report(
      current_setting('test.community_mod_self_report')::uuid,
      'hide', 'spam', 'Moderator tries to act on their own report', null, null, false
    );
    raise exception 'ASSERT FAILED: moderator acted on a report they filed';
  exception when others then
    if sqlerrm not like 'self_moderation%' then raise; end if;
  end;
end $$;

-- Remove the reported post, with reason and audit.
select community.moderate_report(
  current_setting('test.community_report1')::uuid,
  'remove', 'harassment_bullying', 'Removed after reports from several learners', null, null, false
);
reset role;
select public.assert_true(
  (select removed_at is not null from community.posts where id = current_setting('test.community_post1')::uuid)
  and exists (select 1 from admin.audit_log
              where action = 'community.moderation_action'
                and actor_account_id = '00000000-0000-0000-0000-000000000172')
  and exists (select 1 from notify.notifications
              where account_id = '00000000-0000-0000-0000-000000000174'
                and kind = 'community_item_removed'),
  'P17-2 a moderator removal sets removed_at, writes audit and notifies the author');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
do $$
begin
  begin
    perform community.get_post(current_setting('test.community_post1')::uuid);
    raise exception 'ASSERT FAILED: a removed post stayed readable';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- Restore resolves the open reports as dismissed and notifies reporters with outcome only.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000172';
select community.restore_item(
  'post', current_setting('test.community_post1')::uuid,
  'review', 'Restored after a moderator reviewed the reports'
);
reset role;
select public.assert_true(
  (select hidden_at is null and removed_at is null
   from community.posts where id = current_setting('test.community_post1')::uuid)
  and not exists (select 1 from community.reports
                  where target_type = 'post'
                    and target_id = current_setting('test.community_post1')::uuid
                    and state = 'open')
  and exists (select 1 from notify.notifications
              where account_id = '00000000-0000-0000-0000-000000000175'
                and kind = 'community_report_outcome'
                and body like 'Outcome: dismissed%'),
  'P17-2 restoring an item clears hidden/removed and closes reports with a reporter outcome');

-- Reporter B reports post2 in the second group; moderator resolves it as dismissed.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
select set_config('test.community_report_post2', (
  community.report_item(
    'post', current_setting('test.community_post2')::uuid, 'spam', 'Report on second group post'
  ) ->> 'id'
), false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000172';
select community.moderate_report(
  current_setting('test.community_report_post2')::uuid,
  'resolve', 'spam', 'No breach found', null, 'dismissed', false
);
reset role;
select public.assert_true(
  (select state = 'dismissed' and resolved_by is not null
   from community.reports where id = current_setting('test.community_report_post2')::uuid)
  and exists (select 1 from admin.audit_log
              where action = 'community.moderation_action'
                and target_id = current_setting('test.community_report_post2')),
  'P17-2 a moderator can dismiss a report with an outcome and audit entry');

-- Direct report read: B sees own reports; A sees none.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
select public.assert_true(
  (select count(*) from community.reports) >= 2,
  'P17-2 a reporter can read only their own report rows');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
select public.assert_true(
  (select count(*) from community.reports) = 0,
  'P17-2 another learner cannot read report rows directly');

-- Direct write attempt is refused at the table privilege.
do $$
begin
  begin
    insert into community.posts (group_id, author_id, body)
    values (current_setting('test.community_group')::uuid,
            '00000000-0000-0000-0000-000000000174',
            'Direct write should not be allowed even with valid values.');
    raise exception 'ASSERT FAILED: direct post insert succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- mute, ban, restrictions and appeals
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000172';
select set_config('test.community_mute_action', (
  community.mute_author(
    '00000000-0000-0000-0000-000000000175', 24, 'spam', 'Muted for repeated spam posts'
  ) ->> 'actionId'
), false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
begin
  begin
    perform community.create_post(
      current_setting('test.community_group')::uuid,
      'Muted post', 'A muted learner must not be able to create this post.'
    );
    raise exception 'ASSERT FAILED: a muted learner created a post';
  exception when others then
    if sqlerrm not like 'community_restricted:%' or sqlerrm like 'community_restricted:permanent%' then
      raise;
    end if;
  end;
end $$;
select set_config('test.community_appeal1', (
  community.create_appeal(
    current_setting('test.community_mute_action')::uuid,
    'I did not send spam; please review this mute decision.'
  ) ->> 'id'
), false);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select community.appeal_decision(
  current_setting('test.community_appeal1')::uuid, 'overturned', 'First mute overturned on review'
);
reset role;
select public.assert_true(
  (select ended_at is not null from community.restrictions
   where moderation_action_id = current_setting('test.community_mute_action')::uuid)
  and exists (select 1 from notify.notifications
              where account_id = '00000000-0000-0000-0000-000000000175'
                and kind = 'community_appeal_outcome'),
  'P17-2 an overturned appeal ends the mute restriction and notifies the learner');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
select public.assert_true(
  (community.toggle_reaction(current_setting('test.community_post4')::uuid, null) ->> 'active')::boolean,
  'P17-2 a learner can write again after an overturned appeal');

-- Admin mutes learner C; C appeals; the same admin cannot decide; a second admin overturns.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select set_config('test.community_c_mute_result', (
  community.mute_author(
    '00000000-0000-0000-0000-000000000176', 168, 'harassment_bullying', 'Muted pending appeal review'
  )::text
), false);
select set_config('test.community_c_action',
  current_setting('test.community_c_mute_result')::jsonb ->> 'actionId', false);
select set_config('test.community_c_restriction',
  current_setting('test.community_c_mute_result')::jsonb ->> 'restrictionId', false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000176';
select set_config('test.community_c_appeal', (
  community.create_appeal(
    current_setting('test.community_c_action')::uuid,
    'I want a second review of this mute decision.'
  ) ->> 'id'
), false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
do $$
begin
  begin
    perform community.appeal_decision(
      current_setting('test.community_c_appeal')::uuid, 'overturned', 'Original admin tries to decide own case'
    );
    raise exception 'ASSERT FAILED: the original decision maker decided the appeal';
  exception when others then
    if sqlerrm not like 'different_admin_required%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000181';
select community.appeal_decision(
  current_setting('test.community_c_appeal')::uuid, 'overturned', 'Second administrator overturns the mute'
);
reset role;
select public.assert_true(
  (select ended_at is not null from community.restrictions
   where id = current_setting('test.community_c_restriction')::uuid),
  'P17-2 a different Administrator decides the appeal and restores access');

-- Only an Administrator can ban directly; the ban is indefinite and can be ended.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000172';
do $$
begin
  begin
    perform community.ban_author(
      '00000000-0000-0000-0000-000000000177', 'scam_fraud', 'Moderator tries direct ban', true
    );
    raise exception 'ASSERT FAILED: a moderator banned an account directly';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select set_config('test.community_ban_result', (
  community.ban_author(
    '00000000-0000-0000-0000-000000000177', 'scam_fraud', 'Confirmed scam account ban', true
  )::text
), false);
select set_config('test.community_ban_restriction',
  current_setting('test.community_ban_result')::jsonb ->> 'restrictionId', false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000177';
do $$
begin
  begin
    perform community.create_comment(current_setting('test.community_post4')::uuid, 'Banned learner comment');
    raise exception 'ASSERT FAILED: a banned learner wrote a comment';
  exception when others then
    if sqlerrm not like 'community_restricted:permanent%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select community.end_restriction(
  current_setting('test.community_ban_restriction')::uuid, 'Community access restored after review'
);
reset role;
select public.assert_true(
  (select ended_at is not null from community.restrictions
   where id = current_setting('test.community_ban_restriction')::uuid),
  'P17-2 an Administrator can end an indefinite ban');

-- ---------------------------------------------------------------- rate limit
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000176';
do $$
declare
  i int;
begin
  for i in 1..5 loop
    perform community.create_post(
      current_setting('test.community_group')::uuid,
      'Rate post ' || i,
      'Rate limit test post body number ' || i || ' for learner C.'
    );
  end loop;
  begin
    perform community.create_post(
      current_setting('test.community_group')::uuid,
      'Rate post 6',
      'Rate limit test post body number six should be refused.'
    );
    raise exception 'ASSERT FAILED: the sixth post in ten minutes was accepted';
  exception when others then
    if sqlerrm not like 'rate_limited:%' then raise; end if;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- new guideline version
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select community.save_guidelines(
  'v2', 'Community Guidelines Version Two',
  'Updated guidelines: be kind, stay on topic, and keep personal data private.'
);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000174';
do $$
begin
  begin
    perform community.create_comment(
      current_setting('test.community_post4')::uuid, 'Comment before accepting the new guidelines.'
    );
    raise exception 'ASSERT FAILED: a new guideline version did not require a new acceptance';
  exception when others then
    if sqlerrm not like 'guidelines_acceptance_required%' then raise; end if;
  end;
end $$;
select community.accept_guidelines('v2');
select community.create_comment(
  current_setting('test.community_post4')::uuid, 'Comment after accepting the new guidelines.'
);
reset role;

-- ---------------------------------------------------------------- append-only actions
do $$
begin
  begin
    update community.moderation_actions
    set note = 'changed by test'
    where id = current_setting('test.community_mute_action')::uuid;
    raise exception 'ASSERT FAILED: a moderation action was updated';
  exception when restrict_violation then null;
  end;
  begin
    delete from community.moderation_actions
    where id = current_setting('test.community_mute_action')::uuid;
    raise exception 'ASSERT FAILED: a moderation action was deleted';
  exception when restrict_violation then null;
  end;
end $$;

-- ---------------------------------------------------------------- archive group and flag cleanup
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select community.archive_group(current_setting('test.community_group2')::uuid);
reset role;
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform community.get_group('second-group');
    raise exception 'ASSERT FAILED: an archived group stayed public';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform community.get_post(current_setting('test.community_post2')::uuid);
    raise exception 'ASSERT FAILED: a post in an archived group stayed public';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;
reset role;
update admin.settings set value = 'false'::jsonb where key = 'feature_community';
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_community') = 'false',
  'P17-2 feature_community is left false');
