-- P17-3: Community viewer state (SN-FS-COM-001 §3, §4, §5; SN-API-001 §3.13).
--
-- Covers community.viewer_state: the feature flag gate, the signed-out answer, own follow,
-- guideline acceptance and Helpful reaction state, and that another account's state stays
-- invisible. Reuses the P17-2 fixtures (accounts 171–181, guidelines 1.0) and leaves
-- feature_community false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/community_viewer_state.sql

-- ---------------------------------------------------------------- flag gate
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
begin
  begin
    perform community.viewer_state(null, null);
    raise exception 'ASSERT FAILED: viewer_state worked while feature_community was off';
  exception when others then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
end $$;
reset role;

update admin.settings set value = 'true'::jsonb where key = 'feature_community';

-- ---------------------------------------------------------------- signed-out caller is refused
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform community.viewer_state(null, null);
    raise exception 'ASSERT FAILED: anon executed viewer_state';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- fixtures: a new group and a post
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000171';
select set_config('test.viewer_group', (
  community.save_group(
    null, 'viewer-state-group', 'Viewer state group',
    (select id from community.categories where slug = 'study-groups'),
    'Group for the viewer state test.',
    'A place to check the viewer state function without other rows.'
  ) ->> 'id'
), false);
select community.publish_group(current_setting('test.viewer_group')::uuid);
select community.accept_guidelines('v2');
select set_config('test.viewer_post', (
  community.create_post(
    current_setting('test.viewer_group')::uuid,
    'Viewer state post',
    'A post body for the viewer state test.'
  ) ->> 'id'
), false);
select set_config('test.viewer_comment', (
  community.create_comment(
    current_setting('test.viewer_post')::uuid,
    'A comment for the viewer state test.',
    null
  ) ->> 'id'
), false);
reset role;

-- ---------------------------------------------------------------- learner B: no state yet
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
do $$
declare
  v jsonb;
begin
  v := community.viewer_state(current_setting('test.viewer_group')::uuid,
                              current_setting('test.viewer_post')::uuid);
  perform public.assert_true(
    (v ->> 'authenticated')::boolean
      and not (v ->> 'following')::boolean
      and not (v ->> 'acceptedGuidelines')::boolean
      and not (v ->> 'reactedPost')::boolean
      and jsonb_array_length(v -> 'reactedCommentIds') = 0,
    'P17-3 a learner with no state gets false values and an empty comment list');
end $$;

-- B follows the group and accepts the current guidelines.
select community.toggle_follow(current_setting('test.viewer_group')::uuid);
select community.accept_guidelines('v2');
do $$
declare
  v jsonb;
begin
  v := community.viewer_state(current_setting('test.viewer_group')::uuid, null);
  perform public.assert_true(
    (v ->> 'following')::boolean and (v ->> 'acceptedGuidelines')::boolean,
    'P17-3 following and guideline acceptance are reported for the follower');
  perform public.assert_true(
    (v ->> 'currentGuidelinesVersion') = 'v2',
    'P17-3 the current guidelines version is returned');
end $$;

-- B marks the post and the comment Helpful.
select community.toggle_reaction(current_setting('test.viewer_post')::uuid, null);
select community.toggle_reaction(null, current_setting('test.viewer_comment')::uuid);
do $$
declare
  v jsonb;
begin
  v := community.viewer_state(current_setting('test.viewer_group')::uuid,
                              current_setting('test.viewer_post')::uuid);
  perform public.assert_true(
    (v ->> 'reactedPost')::boolean
      and (v -> 'reactedCommentIds') ? current_setting('test.viewer_comment'),
    'P17-3 own Helpful reactions on the post and comment are reported');
end $$;

-- ---------------------------------------------------------------- another learner sees none of B's state
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000176';
select community.accept_guidelines('v2');
do $$
declare
  v jsonb;
begin
  v := community.viewer_state(current_setting('test.viewer_group')::uuid,
                              current_setting('test.viewer_post')::uuid);
  perform public.assert_true(
    not (v ->> 'following')::boolean
      and not (v ->> 'reactedPost')::boolean
      and jsonb_array_length(v -> 'reactedCommentIds') = 0,
    'P17-3 another learner does not see the first learner''s follow or reactions');
end $$;

-- ---------------------------------------------------------------- toggles clear the state again
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000175';
select community.toggle_reaction(current_setting('test.viewer_post')::uuid, null);
select community.toggle_follow(current_setting('test.viewer_group')::uuid);
do $$
declare
  v jsonb;
begin
  v := community.viewer_state(current_setting('test.viewer_group')::uuid,
                              current_setting('test.viewer_post')::uuid);
  perform public.assert_true(
    not (v ->> 'following')::boolean and not (v ->> 'reactedPost')::boolean,
    'P17-3 toggling off clears the reported state');
end $$;
reset role;

update admin.settings set value = 'false'::jsonb where key = 'feature_community';
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_community') = 'false',
  'P17-3 feature_community is left false');
