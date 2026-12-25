-- P17-3 (SN-FS-COM-001 §3, §4, §5; SN-API-001 §3.13): viewer state for Community pages.
--
-- The Community tables keep direct select access closed (P17-2), so a page cannot read its own
-- follow, reaction or guideline acceptance rows. This guarded function returns only the caller's
-- own state for the requested group and post, so the Follow, Helpful and guideline controls show
-- the true state instead of guessing.

create or replace function community.viewer_state(
  p_group uuid default null,
  p_post uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_gid uuid := community.current_guidelines_id();
begin
  if not community.setting_bool('feature_community', false) then
    raise exception 'feature_disabled' using errcode = 'P0001';
  end if;
  if v_uid is null then
    return jsonb_build_object('authenticated', false);
  end if;
  return jsonb_build_object(
    'authenticated', true,
    'currentGuidelinesVersion', (select version from community.guidelines where id = v_gid),
    'acceptedGuidelines', v_gid is not null and exists (
      select 1 from community.guideline_acceptances a
      where a.account_id = v_uid and a.guidelines_id = v_gid
    ),
    'following', case when p_group is null then false else exists (
      select 1 from community.follows f where f.account_id = v_uid and f.group_id = p_group
    ) end,
    'reactedPost', case when p_post is null then false else exists (
      select 1 from community.reactions r
      where r.account_id = v_uid and r.post_id = p_post and r.kind = 'helpful'
    ) end,
    'reactedCommentIds', case when p_post is null then '[]'::jsonb else coalesce((
      select jsonb_agg(r.comment_id)
      from community.reactions r
      join community.comments c on c.id = r.comment_id
      where r.account_id = v_uid and c.post_id = p_post and r.kind = 'helpful'
    ), '[]'::jsonb) end
  );
end;
$$;

revoke all on function community.viewer_state(uuid, uuid) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function community.viewer_state(uuid, uuid) to authenticated';
  end if;
end $$;
