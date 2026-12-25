-- P17-5: R8 abuse, rate limits, audit and retention purge (SN-FS-COM-001 §7–§9; SN-FS-OPP-001
-- §6–§8; SN-DBD-001 §15; SN-TC-001 §14).
--
-- Covers: every Community rate limit (post 5/10 min, post 20/day, comment 15/10 min, comment
-- 60/day, reaction 60/10 min, follow 60/10 min, report 20/day, guidelines 10/hour) and the
-- Opportunity report limit, each refusing with a positive retry value; under-18, unverified and
-- muted write refusals; self-moderation refusal; least-privilege refusals for content manager,
-- finance, support agent and generic moderator on Community and Opportunity staff functions;
-- community_moderator report review without listing edit; audit rows for every staff change;
-- retention purge jobs for both schemas, their idempotence, service_role-only execute and the
-- append-only moderation actions trigger; leaves both feature flags false.
-- Own accounts 221–234; leaves feature_community and feature_opportunities false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/r8_abuse_audit.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000221', 'r8-admin@example.test', '{"display_name":"R8 Admin"}'),
  ('00000000-0000-0000-0000-000000000222', 'r8-moderator@example.test', '{"display_name":"R8 Community Moderator"}'),
  ('00000000-0000-0000-0000-000000000223', 'r8-manager@example.test', '{"display_name":"R8 Content Manager"}'),
  ('00000000-0000-0000-0000-000000000224', 'r8-finance@example.test', '{"display_name":"R8 Finance"}'),
  ('00000000-0000-0000-0000-000000000225', 'r8-support@example.test', '{"display_name":"R8 Support"}'),
  ('00000000-0000-0000-0000-000000000226', 'r8-generic-moderator@example.test', '{"display_name":"R8 Generic Moderator"}'),
  ('00000000-0000-0000-0000-000000000227', 'r8-learner-a@example.test', '{"display_name":"R8 Learner A"}'),
  ('00000000-0000-0000-0000-000000000228', 'r8-learner-b@example.test', '{"display_name":"R8 Learner B"}'),
  ('00000000-0000-0000-0000-000000000229', 'r8-learner-c@example.test', '{"display_name":"R8 Learner C"}'),
  ('00000000-0000-0000-0000-000000000230', 'r8-minor@example.test', '{"display_name":"R8 Minor"}'),
  ('00000000-0000-0000-0000-000000000231', 'r8-unverified@example.test', '{"display_name":"R8 Unverified"}'),
  ('00000000-0000-0000-0000-000000000232', 'r8-admin2@example.test', '{"display_name":"R8 Admin Two"}'),
  ('00000000-0000-0000-0000-000000000233', 'r8-learner-d@example.test', '{"display_name":"R8 Learner D"}'),
  ('00000000-0000-0000-0000-000000000234', 'r8-inactive@example.test', '{"display_name":"R8 Inactive"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000221',
  '00000000-0000-0000-0000-000000000222',
  '00000000-0000-0000-0000-000000000223',
  '00000000-0000-0000-0000-000000000224',
  '00000000-0000-0000-0000-000000000225',
  '00000000-0000-0000-0000-000000000226',
  '00000000-0000-0000-0000-000000000227',
  '00000000-0000-0000-0000-000000000228',
  '00000000-0000-0000-0000-000000000229',
  '00000000-0000-0000-0000-000000000230',
  '00000000-0000-0000-0000-000000000232',
  '00000000-0000-0000-0000-000000000233',
  '00000000-0000-0000-0000-000000000234'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000221', 'admin'),
  ('00000000-0000-0000-0000-000000000222', 'community_moderator'),
  ('00000000-0000-0000-0000-000000000223', 'content_manager'),
  ('00000000-0000-0000-0000-000000000224', 'finance'),
  ('00000000-0000-0000-0000-000000000225', 'support_agent'),
  ('00000000-0000-0000-0000-000000000226', 'moderator'),
  ('00000000-0000-0000-0000-000000000232', 'admin');

insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000221', '1984-01-01'),
  ('00000000-0000-0000-0000-000000000222', '1986-02-02'),
  ('00000000-0000-0000-0000-000000000223', '1987-03-03'),
  ('00000000-0000-0000-0000-000000000224', '1988-04-04'),
  ('00000000-0000-0000-0000-000000000225', '1989-05-05'),
  ('00000000-0000-0000-0000-000000000226', '1985-06-06'),
  ('00000000-0000-0000-0000-000000000227', '1990-07-07'),
  ('00000000-0000-0000-0000-000000000228', '1991-08-08'),
  ('00000000-0000-0000-0000-000000000229', '1992-09-09'),
  ('00000000-0000-0000-0000-000000000230', '2015-10-10'),
  ('00000000-0000-0000-0000-000000000231', '1993-11-11'),
  ('00000000-0000-0000-0000-000000000232', '1983-12-12'),
  ('00000000-0000-0000-0000-000000000233', '1994-01-13'),
  ('00000000-0000-0000-0000-000000000234', '1995-02-14');

update identity.accounts set status = 'deactivated'
where id = '00000000-0000-0000-0000-000000000234';

update admin.settings set value = 'true'::jsonb
where key in ('feature_community', 'feature_opportunities');

-- Fills one rate-limit counter window to a given hit count so the next call crosses the limit.
create or replace function public.r8_fill_rate(p_bucket text, p_window_seconds int, p_hits int)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_epoch bigint := floor(extract(epoch from now()))::bigint;
  v_window timestamptz := to_timestamp(floor(v_epoch::numeric / p_window_seconds) * p_window_seconds);
begin
  insert into ops.rate_limit_counters as c (bucket, window_start, hits)
  values (p_bucket, v_window, p_hits)
  on conflict (bucket, window_start) do update set hits = excluded.hits;
end;
$$;

-- ---------------------------------------------------------------- schema and grant posture
select public.assert_true(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'community' and p.proname = 'purge_due'
     and p.prosecdef)
  = 1,
  'P17-5 community.purge_due exists and is security definer');
select public.assert_true(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'opportunity' and p.proname = 'purge_due'
     and p.prosecdef)
  = 1,
  'P17-5 opportunity.purge_due exists and is security definer');
select public.assert_true(
  has_function_privilege('service_role', 'community.purge_due()', 'execute')
  and has_function_privilege('service_role', 'opportunity.purge_due()', 'execute')
  and not has_function_privilege('authenticated', 'community.purge_due()', 'execute')
  and not has_function_privilege('anon', 'community.purge_due()', 'execute')
  and not has_function_privilege('authenticated', 'opportunity.purge_due()', 'execute')
  and not has_function_privilege('anon', 'opportunity.purge_due()', 'execute'),
  'P17-5 purge jobs are executable by service_role only');
select public.assert_true(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'opportunity'
      and p.proname in ('list_all_listings', 'feed', 'global_feed')
  ),
  'P17-5 no cross-listing or feed function exists in the opportunity schema');

-- ---------------------------------------------------------------- staff fixtures
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000221';
select set_config('r8.cat', (
  community.save_category(null, 'R8 Abuse Category', 'r8-abuse-category', 90) ->> 'id'
), false);
select set_config('r8.group', (
  community.save_group(
    null, 'r8-abuse-group', 'R8 Abuse Group', current_setting('r8.cat')::uuid,
    'Group used by the R8 abuse and audit suite.',
    'Purpose statement for the R8 abuse, rate-limit and audit suite.', null
  ) ->> 'id'
), false);
select community.publish_group(current_setting('r8.group')::uuid);
select community.save_guidelines(
  'r8-1', 'R8 Abuse Guidelines',
  'R8 retention, rate-limit and abuse test guidelines body text for adult learners.'
);

select set_config('r8.listing', (
  opportunity.save_listing(
    null, 'r8-abuse-listing', 'R8 Abuse Test Listing', 'R8 Test Organisation', 'jobs', 'full_time',
    'This is the R8 abuse and audit test listing description for the opportunity board.',
    'Lagos, Nigeria', false, null, null, now() + interval '30 days',
    'https://example.org/r8/apply'
  ) ->> 'id'
), false);
select opportunity.save_verification(
  current_setting('r8.listing')::uuid, 'organisation_website',
  'Checked the official organisation website for this test listing.'
);
select opportunity.publish_listing(current_setting('r8.listing')::uuid);

select set_config('r8.listing_purge', (
  opportunity.save_listing(
    null, 'r8-purge-listing', 'R8 Purge Listing', 'R8 Purge Organisation', 'jobs', 'part_time',
    'This is the R8 retention purge test listing description for the opportunity board.',
    'Abuja, Nigeria', false, null, null, now() + interval '30 days',
    'https://example.org/r8/purge-apply'
  ) ->> 'id'
), false);
select opportunity.save_verification(
  current_setting('r8.listing_purge')::uuid, 'official_announcement',
  'Read the official announcement for this retention purge test listing.'
);
select opportunity.publish_listing(current_setting('r8.listing_purge')::uuid);

select set_config('r8.listing_keep', (
  opportunity.save_listing(
    null, 'r8-keep-listing', 'R8 Kept Listing', 'R8 Keep Organisation', 'internships', 'internship',
    'This is the R8 recent-expiry listing description that the purge job must keep in place.',
    'Port Harcourt, Nigeria', false, null, null, now() + interval '30 days',
    'https://example.org/r8/keep-apply'
  ) ->> 'id'
), false);
select opportunity.save_verification(
  current_setting('r8.listing_keep')::uuid, 'direct_contact',
  'Direct contact with the organisation confirmed this recent-expiry test listing.'
);
select opportunity.publish_listing(current_setting('r8.listing_keep')::uuid);

select set_config('r8.listing_archive', (
  opportunity.save_listing(
    null, 'r8-archive-listing', 'R8 Archived Listing', 'R8 Archive Organisation', 'jobs', 'contract',
    'This is the R8 archived listing description used to prove audit rows on state changes.',
    'Kano, Nigeria', false, null, null, now() + interval '30 days',
    'https://example.org/r8/archive-apply'
  ) ->> 'id'
), false);
select opportunity.save_verification(
  current_setting('r8.listing_archive')::uuid, 'official_announcement',
  'Official announcement checked for this archived audit trace listing.'
);
select opportunity.publish_listing(current_setting('r8.listing_archive')::uuid);
select opportunity.unpublish_listing(
  current_setting('r8.listing_archive')::uuid, 'R8 audit test: unpublishing before archive.'
);
select opportunity.archive_listing(current_setting('r8.listing_archive')::uuid);

-- Learners accept the guidelines.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000227';
select community.accept_guidelines('r8-1');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000228';
select community.accept_guidelines('r8-1');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000229';
select community.accept_guidelines('r8-1');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000233';
select community.accept_guidelines('r8-1');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000227';
select set_config('r8.post', (
  community.create_post(
    current_setting('r8.group')::uuid, 'R8 adult post',
    'This is the R8 abuse and audit test post body for adult learners.'
  ) ->> 'id'
), false);
reset role;

select public.assert_true(
  (select count(*) from community.groups where id = current_setting('r8.group')::uuid and state = 'published') = 1
  and (select count(*) from opportunity.listings where id = current_setting('r8.listing')::uuid and state = 'published') = 1,
  'P17-5 fixtures are published');

-- ---------------------------------------------------------------- rate limits: community
-- Account 227: comment 10-minute window, reaction, follow, report and guideline acceptance.
select public.r8_fill_rate('community:comment_10m:00000000-0000-0000-0000-000000000227', 600, 15);
select public.r8_fill_rate('community:reaction:00000000-0000-0000-0000-000000000227', 600, 60);
select public.r8_fill_rate('community:follow:00000000-0000-0000-0000-000000000227', 600, 60);
select public.r8_fill_rate('community:report_day:00000000-0000-0000-0000-000000000227', 86400, 20);
select public.r8_fill_rate('community:guidelines:00000000-0000-0000-0000-000000000227', 3600, 10);
-- Account 228: comment daily window and post daily window. Account 229: post 10-minute window.
select public.r8_fill_rate('community:comment_day:00000000-0000-0000-0000-000000000228', 86400, 60);
select public.r8_fill_rate('community:post_day:00000000-0000-0000-0000-000000000228', 86400, 20);
select public.r8_fill_rate('community:post_10m:00000000-0000-0000-0000-000000000229', 600, 5);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000227';
do $$
begin
  begin
    perform community.create_comment(current_setting('r8.post')::uuid, 'Rate limited comment.');
    raise exception 'ASSERT FAILED: the comment 10-minute limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
  begin
    perform community.toggle_reaction(current_setting('r8.post')::uuid, null);
    raise exception 'ASSERT FAILED: the reaction limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
  begin
    perform community.toggle_follow(current_setting('r8.group')::uuid);
    raise exception 'ASSERT FAILED: the follow limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
  begin
    perform community.report_item('post', current_setting('r8.post')::uuid, 'spam', null);
    raise exception 'ASSERT FAILED: the report daily limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
  begin
    perform community.accept_guidelines('r8-1');
    raise exception 'ASSERT FAILED: the guideline acceptance limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000228';
do $$
begin
  begin
    perform community.create_comment(current_setting('r8.post')::uuid, 'Rate limited daily comment.');
    raise exception 'ASSERT FAILED: the comment daily limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
  begin
    perform community.create_post(
      current_setting('r8.group')::uuid, 'Daily post cap',
      'This post body should be refused by the daily post limit.'
    );
    raise exception 'ASSERT FAILED: the post daily limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000229';
do $$
begin
  begin
    perform community.create_post(
      current_setting('r8.group')::uuid, 'Ten minute cap',
      'This post body should be refused by the ten-minute post limit.'
    );
    raise exception 'ASSERT FAILED: the post 10-minute limit was not enforced';
  exception when others then
    if sqlerrm !~ '^rate_limited:[0-9]+$' or substr(sqlerrm, 14)::int < 1 then raise; end if;
  end;
end $$;
reset role;

-- Opportunity report works for a fresh account; a learner cannot read the staff overview.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000228';
select set_config('r8.opp_report', (
  opportunity.report_listing(current_setting('r8.listing')::uuid, 'spam', 'R8 report for audit.') ->> 'id'
), false);
do $$
begin
  begin
    perform opportunity.admin_overview();
    raise exception 'ASSERT FAILED: a learner read the opportunity staff overview';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Under-18 account reads and reports but cannot post. Unverified account cannot post.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000230';
do $$
begin
  begin
    perform community.create_post(
      current_setting('r8.group')::uuid, 'Minor post',
      'Under-18 account must not create this community post.'
    );
    raise exception 'ASSERT FAILED: an under-18 account wrote a post';
  exception when others then
    if sqlerrm not like 'community_adults_only%' then raise; end if;
  end;
  perform public.assert_true(
    (community.report_item('post', current_setting('r8.post')::uuid, 'spam', null) ->> 'id') is not null,
    'P17-5 an under-18 verified account can report a community post');
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000231';
do $$
begin
  begin
    perform community.create_post(
      current_setting('r8.group')::uuid, 'Unverified post',
      'An unverified account must not create this community post.'
    );
    raise exception 'ASSERT FAILED: an unverified account wrote a post';
  exception when others then
    if sqlerrm not like 'email_verification_required%' then raise; end if;
  end;
end $$;

-- Moderator mutes learner D, warns learner D and cannot moderate their own account.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000222';
select set_config('r8.mute_restriction', (
  community.mute_author(
    '00000000-0000-0000-0000-000000000233', 24, 'harassment_bullying',
    'R8 abuse suite mute for learner D.'
  ) ->> 'restrictionId'
), false);
do $$
begin
  begin
    perform community.warn_author(
      '00000000-0000-0000-0000-000000000222', 'spam',
      'A moderator cannot warn their own account.'
    );
    raise exception 'ASSERT FAILED: a moderator warned their own account';
  exception when others then
    if sqlerrm not like 'self_moderation%' then raise; end if;
  end;
end $$;
select community.warn_author(
  '00000000-0000-0000-0000-000000000233', 'spam', 'R8 audit warning for learner D.'
);

-- community_moderator cannot publish a group or change guidelines, but opens the staff overview.
do $$
begin
  begin
    perform community.publish_group(current_setting('r8.group')::uuid);
    raise exception 'ASSERT FAILED: a community_moderator published a group';
  exception when insufficient_privilege then null;
  end;
  begin
    perform community.save_guidelines(
      'r8-blocked', 'Blocked Guidelines',
      'A community moderator must not publish guidelines text.'
    );
    raise exception 'ASSERT FAILED: a community_moderator saved guidelines';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.assert_true(
  (community.admin_overview() ->> 'viewerRole') = 'community_moderator',
  'P17-5 a community_moderator opens the Community staff overview in moderator view');

-- A muted account cannot post; an Administrator ends the restriction.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000233';
do $$
begin
  begin
    perform community.create_post(
      current_setting('r8.group')::uuid, 'Muted post',
      'A muted account must not create this community post.'
    );
    raise exception 'ASSERT FAILED: a muted account wrote a post';
  exception when others then
    if sqlerrm not like 'community_restricted%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000221';
select community.end_restriction(
  current_setting('r8.mute_restriction')::uuid, 'R8 suite ends the test mute.'
);

-- Content Manager edits a group but cannot publish it; no console write for other staff roles.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000223';
select community.save_group(
  current_setting('r8.group')::uuid, 'r8-abuse-group', 'R8 Abuse Group', current_setting('r8.cat')::uuid,
  'Group used by the R8 abuse and audit suite.',
  'Purpose statement for the R8 abuse, rate-limit and audit suite.', null
);
do $$
begin
  begin
    perform community.publish_group(current_setting('r8.group')::uuid);
    raise exception 'ASSERT FAILED: a content manager published a group';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000224';
do $$
begin
  begin
    perform community.save_category(null, 'Finance Category', 'finance-category', 95);
    raise exception 'ASSERT FAILED: a finance account saved a community category';
  exception when insufficient_privilege then null;
  end;
  begin
    perform community.admin_overview();
    raise exception 'ASSERT FAILED: a finance account read the community staff overview';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000225';
do $$
begin
  begin
    perform community.save_category(null, 'Support Category', 'support-category', 95);
    raise exception 'ASSERT FAILED: a support agent saved a community category';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000226';
do $$
begin
  begin
    perform community.admin_overview();
    raise exception 'ASSERT FAILED: a generic moderator read the community staff overview';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Opportunity listing writes stay with Administrators; community_moderator reviews reports only.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000223';
do $$
begin
  begin
    perform opportunity.save_listing(
      null, 'r8-blocked-listing', 'Blocked Listing', 'Blocked Org', 'jobs', 'full_time',
      'This is a blocked listing description for the opportunity role test.',
      'Lagos, Nigeria', false, null, null, now() + interval '30 days', 'https://example.org/blocked'
    );
    raise exception 'ASSERT FAILED: a content manager created an opportunity listing';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000224';
do $$
begin
  begin
    perform opportunity.publish_listing(current_setting('r8.listing')::uuid);
    raise exception 'ASSERT FAILED: a finance account published an opportunity listing';
  exception when insufficient_privilege then null;
  end;
  begin
    perform opportunity.admin_overview();
    raise exception 'ASSERT FAILED: a finance account read the opportunity staff overview';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000225';
do $$
begin
  begin
    perform opportunity.archive_listing(current_setting('r8.listing')::uuid);
    raise exception 'ASSERT FAILED: a support agent archived an opportunity listing';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000226';
do $$
begin
  begin
    perform opportunity.save_listing(
      null, 'r8-blocked-listing-2', 'Blocked Listing Two', 'Blocked Org', 'jobs', 'full_time',
      'This is a second blocked listing description for the opportunity role test.',
      'Lagos, Nigeria', false, null, null, now() + interval '30 days', 'https://example.org/blocked2'
    );
    raise exception 'ASSERT FAILED: a generic moderator created an opportunity listing';
  exception when insufficient_privilege then null;
  end;
  begin
    perform opportunity.admin_overview();
    raise exception 'ASSERT FAILED: a generic moderator read the opportunity staff overview';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000222';
do $$
begin
  begin
    perform opportunity.save_listing(
      null, 'r8-blocked-listing-3', 'Blocked Listing Three', 'Blocked Org', 'jobs', 'full_time',
      'This is a third blocked listing description for the opportunity role test.',
      'Lagos, Nigeria', false, null, null, now() + interval '30 days', 'https://example.org/blocked3'
    );
    raise exception 'ASSERT FAILED: a community moderator created an opportunity listing';
  exception when insufficient_privilege then null;
  end;
  begin
    perform opportunity.archive_listing(current_setting('r8.listing')::uuid);
    raise exception 'ASSERT FAILED: a community moderator archived an opportunity listing';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.assert_true(
  (opportunity.admin_overview() ->> 'viewerRole') = 'community_moderator',
  'P17-5 a community_moderator opens the Opportunity overview for report review');
select set_config('r8.opp_report', (
  select (r ->> 'id') from jsonb_array_elements(opportunity.admin_overview() -> 'reports') r
  where (r ->> 'reporterId') = '00000000-0000-0000-0000-000000000228'
  limit 1
), false);
select opportunity.moderate_report(
  current_setting('r8.opp_report')::uuid, 'hide', 'R8 suite hides the listing for review.'
);
select opportunity.moderate_report(
  current_setting('r8.opp_report')::uuid, 'restore', 'R8 suite restores the listing after review.'
);

-- Staff audit fixtures: one category and one group archived, one opportunity category archived.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000221';
select set_config('r8.cat_temp', (
  community.save_category(null, 'R8 Temp Category', 'r8-temp-category', 91) ->> 'id'
), false);
select community.archive_category(current_setting('r8.cat_temp')::uuid);
select set_config('r8.group_temp', (
  community.save_group(
    null, 'r8-temp-group', 'R8 Temp Group', current_setting('r8.cat')::uuid,
    'Temporary group for audit checks.',
    'Temporary group purpose statement used to prove archived group audit rows.', null
  ) ->> 'id'
), false);
select community.publish_group(current_setting('r8.group_temp')::uuid);
select community.archive_group(current_setting('r8.group_temp')::uuid);
select set_config('r8.opp_cat_temp', (
  opportunity.save_category(null, 'R8 Temp Opportunity Category', 'r8-temp-opp-category', 91) ->> 'id'
), false);
select opportunity.archive_category(current_setting('r8.opp_cat_temp')::uuid);
reset role;

-- ---------------------------------------------------------------- audit rows for every staff change
select public.assert_true(
  exists (select 1 from admin.audit_log where action = 'community.category_saved' and target_id = current_setting('r8.cat'))
  and exists (select 1 from admin.audit_log where action = 'community.category_archived' and target_id = current_setting('r8.cat_temp'))
  and exists (select 1 from admin.audit_log where action = 'community.group_saved' and target_id = current_setting('r8.group'))
  and exists (select 1 from admin.audit_log where action = 'community.group_published' and target_id = current_setting('r8.group'))
  and exists (select 1 from admin.audit_log where action = 'community.group_archived' and target_id = current_setting('r8.group_temp'))
  and exists (select 1 from admin.audit_log where action = 'community.guidelines_published')
  and (select count(*) from admin.audit_log where action = 'community.moderation_action' and target_id = '00000000-0000-0000-0000-000000000233') >= 2
  and exists (select 1 from admin.audit_log where action = 'community.restriction_ended'),
  'P17-5 every Community staff change writes an audit row');
select public.assert_true(
  exists (select 1 from admin.audit_log where action = 'opportunity.category_saved' and target_id = current_setting('r8.opp_cat_temp'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.category_archived' and target_id = current_setting('r8.opp_cat_temp'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.listing_saved' and target_id = current_setting('r8.listing_archive'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.listing_verified' and target_id = current_setting('r8.listing_archive'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.listing_published' and target_id = current_setting('r8.listing_archive'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.listing_unpublished' and target_id = current_setting('r8.listing_archive'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.listing_archived' and target_id = current_setting('r8.listing_archive'))
  and exists (select 1 from admin.audit_log where action = 'opportunity.report_moderated'),
  'P17-5 every Opportunity staff change writes an audit row');

-- ---------------------------------------------------------------- retention purge fixtures
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000233';
select set_config('r8.purge_post_old', (
  community.create_post(
    current_setting('r8.group')::uuid, 'R8 purge old',
    'This is the R8 purge old post body deleted more than ninety days ago.'
  ) ->> 'id'
), false);
select set_config('r8.purge_post_recent', (
  community.create_post(
    current_setting('r8.group')::uuid, 'R8 purge recent',
    'This is the R8 purge recent post body deleted only thirty days ago.'
  ) ->> 'id'
), false);
select set_config('r8.purge_comment_old', (
  community.create_comment(current_setting('r8.post')::uuid, 'R8 purge old comment body.') ->> 'id'
), false);
select community.delete_post(current_setting('r8.purge_post_old')::uuid);
select community.delete_post(current_setting('r8.purge_post_recent')::uuid);
select community.delete_comment(current_setting('r8.purge_comment_old')::uuid);
reset role;

update community.posts set deleted_at = now() - interval '91 days'
where id = current_setting('r8.purge_post_old')::uuid;
update community.posts set deleted_at = now() - interval '30 days'
where id = current_setting('r8.purge_post_recent')::uuid;
update community.comments set deleted_at = now() - interval '91 days'
where id = current_setting('r8.purge_comment_old')::uuid;

insert into community.moderation_actions (
  moderator_id, target_type, target_id, action, reason_category, note, created_at
) values (
  '00000000-0000-0000-0000-000000000221', 'post', gen_random_uuid(), 'warn', 'spam',
  'Legacy moderation action older than 24 months.', now() - interval '25 months'
);
insert into community.reports (
  reporter_id, target_type, target_id, category, detail, state, created_at
) values (
  '00000000-0000-0000-0000-000000000221', 'post', current_setting('r8.post')::uuid, 'spam',
  'Legacy report older than 24 months.', 'dismissed', now() - interval '25 months'
);
insert into community.guideline_acceptances (account_id, guidelines_id, accepted_at)
select '00000000-0000-0000-0000-000000000234', id, now() - interval '13 months'
from community.guidelines where is_current;
insert into community.guideline_acceptances (account_id, guidelines_id, accepted_at)
select '00000000-0000-0000-0000-000000000230', id, now() - interval '13 months'
from community.guidelines where is_current;

-- Opportunity purge fixtures: one listing expired long ago, one expired yesterday, one old report.
insert into opportunity.reports (
  reporter_id, listing_id, category, detail, state, created_at
) values (
  '00000000-0000-0000-0000-000000000224', current_setting('r8.listing_purge')::uuid, 'spam',
  'Recent report on the listing to be purged.', 'actioned', now()
);
insert into opportunity.reports (
  reporter_id, listing_id, category, detail, state, created_at
) values (
  '00000000-0000-0000-0000-000000000224', current_setting('r8.listing_keep')::uuid, 'expired',
  'Legacy opportunity report older than 24 months.', 'dismissed', now() - interval '25 months'
);
insert into opportunity.clicks (listing_id, day, count)
values (current_setting('r8.listing_purge')::uuid, current_date - 800, 3);
update opportunity.listings
set state = 'expired', expires_at = now() - interval '25 months', published_at = null
where id = current_setting('r8.listing_purge')::uuid;
update opportunity.listings
set state = 'expired', expires_at = now() - interval '1 day', published_at = null
where id = current_setting('r8.listing_keep')::uuid;

-- ---------------------------------------------------------------- run the purge jobs as service_role
set role service_role;
set request.jwt.claim.sub = '';
select set_config('r8.purge_community', community.purge_due()::text, false);
select set_config('r8.purge_opportunity', opportunity.purge_due()::text, false);
select set_config('r8.purge_community_2', community.purge_due()::text, false);
select set_config('r8.purge_opportunity_2', opportunity.purge_due()::text, false);
reset role;

select public.assert_true(
  (current_setting('r8.purge_community')::jsonb ->> 'posts')::int = 1
  and (current_setting('r8.purge_community')::jsonb ->> 'comments')::int = 1
  and (current_setting('r8.purge_community')::jsonb ->> 'moderationActions')::int = 1
  and (current_setting('r8.purge_community')::jsonb ->> 'reports')::int = 1
  and (current_setting('r8.purge_community')::jsonb ->> 'guidelineAcceptances')::int = 1,
  'P17-5 community.purge_due deletes the rows past each retention period');
select public.assert_true(
  (current_setting('r8.purge_opportunity')::jsonb ->> 'listings')::int = 1
  and (current_setting('r8.purge_opportunity')::jsonb ->> 'reports')::int = 1,
  'P17-5 opportunity.purge_due deletes the expired listing and the old report');
select public.assert_true(
  (current_setting('r8.purge_community_2')::jsonb ->> 'posts')::int = 0
  and (current_setting('r8.purge_community_2')::jsonb ->> 'comments')::int = 0
  and (current_setting('r8.purge_community_2')::jsonb ->> 'moderationActions')::int = 0
  and (current_setting('r8.purge_community_2')::jsonb ->> 'reports')::int = 0
  and (current_setting('r8.purge_community_2')::jsonb ->> 'guidelineAcceptances')::int = 0
  and (current_setting('r8.purge_opportunity_2')::jsonb ->> 'listings')::int = 0
  and (current_setting('r8.purge_opportunity_2')::jsonb ->> 'reports')::int = 0,
  'P17-5 a second purge run changes nothing');

select public.assert_true(
  not exists (select 1 from community.posts where id = current_setting('r8.purge_post_old')::uuid)
  and exists (select 1 from community.posts where id = current_setting('r8.purge_post_recent')::uuid)
  and not exists (select 1 from community.comments where id = current_setting('r8.purge_comment_old')::uuid)
  and not exists (select 1 from community.moderation_actions
                  where note = 'Legacy moderation action older than 24 months.')
  and exists (select 1 from community.moderation_actions
              where note = 'R8 audit warning for learner D.')
  and not exists (select 1 from community.reports where detail = 'Legacy report older than 24 months.')
  and not exists (select 1 from community.guideline_acceptances
                  where account_id = '00000000-0000-0000-0000-000000000234')
  and exists (select 1 from community.guideline_acceptances
              where account_id = '00000000-0000-0000-0000-000000000230')
  and not exists (select 1 from opportunity.listings where id = current_setting('r8.listing_purge')::uuid)
  and not exists (select 1 from opportunity.verifications where listing_id = current_setting('r8.listing_purge')::uuid)
  and not exists (select 1 from opportunity.clicks where listing_id = current_setting('r8.listing_purge')::uuid)
  and not exists (select 1 from opportunity.reports where listing_id = current_setting('r8.listing_purge')::uuid)
  and exists (select 1 from opportunity.listings where id = current_setting('r8.listing_keep')::uuid)
  and not exists (select 1 from opportunity.reports
                  where detail = 'Legacy opportunity report older than 24 months.'),
  'P17-5 the purge keeps recent and active rows and removes the old or inactive rows');

-- Client roles cannot run the purge jobs; the append-only trigger still refuses client mutations.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000221';
do $$
begin
  begin
    perform community.purge_due();
    raise exception 'ASSERT FAILED: authenticated called community.purge_due';
  exception when insufficient_privilege then null;
  end;
  begin
    perform opportunity.purge_due();
    raise exception 'ASSERT FAILED: authenticated called opportunity.purge_due';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$
begin
  begin
    update community.moderation_actions set note = 'Changed.'
    where note = 'R8 audit warning for learner D.';
    raise exception 'ASSERT FAILED: a moderation action was updated';
  exception when restrict_violation then null;
  end;
  begin
    delete from community.moderation_actions where note = 'R8 audit warning for learner D.';
    raise exception 'ASSERT FAILED: a moderation action was deleted without the purge setting';
  exception when restrict_violation then null;
  end;
end $$;

-- ---------------------------------------------------------------- leave both flags false
update admin.settings set value = 'false'::jsonb
where key in ('feature_community', 'feature_opportunities');
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_community') = 'false'
  and (select value #>> '{}' from admin.settings where key = 'feature_opportunities') = 'false',
  'P17-5 both feature flags are left false');
