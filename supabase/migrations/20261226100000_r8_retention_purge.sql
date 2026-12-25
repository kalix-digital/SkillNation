-- P17-5 (SN-FS-COM-001 §8, SN-FS-OPP-001 §7, SN-DBD-001 §15.4; SN-FR-347, SN-FR-363).
--
-- Retention purge jobs for the R8 schemas. Both jobs are idempotent, security definer, scheduled
-- and executable by `service_role` only. They change no access rules and no write path.
--
-- Community retention:
--   * posts and comments soft-deleted or removed more than 90 days ago are deleted;
--   * moderation actions and reports more than 24 months old are deleted;
--   * guideline acceptances are kept while the account is active and are deleted 12 months after
--     acceptance when the account is no longer active.
--
-- The append-only trigger on community.moderation_actions still refuses every client update and
-- delete. The purge job alone may delete old rows, through the transaction-local setting
-- `community.purge`, which only the security-definer purge function sets.
--
-- Opportunity retention:
--   * expired listings (24 months after expires_at), archived listings (24 months after
--     archived_at) and unpublished listings (24 months after the last update) are deleted with
--     their verification records, reports and click counters;
--   * reports on remaining listings more than 24 months old are deleted.

create or replace function community.reject_mutation()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and current_setting('community.purge', true) = 'on' then
    return old;
  end if;
  raise exception 'community.% is append-only: % is not permitted', tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;

create or replace function community.purge_due()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_posts int := 0;
  v_comments int := 0;
  v_actions int := 0;
  v_reports int := 0;
  v_acceptances int := 0;
begin
  delete from community.posts p
  where p.deleted_at < now() - interval '90 days'
     or p.removed_at < now() - interval '90 days';
  get diagnostics v_posts = row_count;

  delete from community.comments c
  where c.deleted_at < now() - interval '90 days'
     or c.removed_at < now() - interval '90 days';
  get diagnostics v_comments = row_count;

  perform set_config('community.purge', 'on', true);
  delete from community.moderation_actions m
  where m.created_at < now() - interval '24 months';
  get diagnostics v_actions = row_count;
  perform set_config('community.purge', 'off', true);

  delete from community.reports r
  where r.created_at < now() - interval '24 months';
  get diagnostics v_reports = row_count;

  delete from community.guideline_acceptances g
  where g.accepted_at < now() - interval '12 months'
    and not exists (
      select 1 from identity.accounts a
      where a.id = g.account_id and a.status = 'active'
    );
  get diagnostics v_acceptances = row_count;

  return jsonb_build_object(
    'posts', v_posts,
    'comments', v_comments,
    'moderationActions', v_actions,
    'reports', v_reports,
    'guidelineAcceptances', v_acceptances
  );
end;
$$;

create or replace function opportunity.purge_due()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_listings int := 0;
  v_reports int := 0;
begin
  delete from opportunity.listings l
  where (l.state = 'expired' and l.expires_at < now() - interval '24 months')
     or (l.state = 'archived' and l.archived_at < now() - interval '24 months')
     or (l.state = 'unpublished' and l.updated_at < now() - interval '24 months');
  get diagnostics v_listings = row_count;

  delete from opportunity.reports r
  where r.created_at < now() - interval '24 months';
  get diagnostics v_reports = row_count;

  return jsonb_build_object('listings', v_listings, 'reports', v_reports);
end;
$$;

revoke all on function community.purge_due() from public;
revoke all on function opportunity.purge_due() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function community.purge_due() from anon';
    execute 'revoke all on function opportunity.purge_due() from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function community.purge_due() from authenticated';
    execute 'revoke all on function opportunity.purge_due() from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function community.purge_due() to service_role';
    execute 'grant execute on function opportunity.purge_due() to service_role';
  end if;
end $$;
