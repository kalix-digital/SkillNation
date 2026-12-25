-- P17-4: Opportunities core schema and RLS (SN-FS-OPP-001 §2–§11; SN-DBD-001 §15.2, §15.3, §16;
-- SN-API-001 §3.13; SN-LEG-006 §6).
--
-- Covers: feature flag gate; forced RLS and closed direct writes on all opportunity tables;
-- seeding; role guards (Administrator publishes; Content Manager, generic Moderator and
-- community_moderator cannot edit; moderator reports only); validation of fields, expiry and
-- https apply links (no shorteners); verification required before publish; material edit returns
-- a published listing to verified; public list/detail and filters; expiry treated as expired on
-- read before the job, expire_due idempotence and system audit row; reports (one open per
-- account, any verified age, three-reporter auto-hide, moderator dismiss/hide/restore, removal by
-- Administrator only, reporter outcome notice, organisation block); aggregate click counter;
-- rate limit (20 reports per UTC day); unpublish, archive and audit rows. Own accounts 201–211;
-- leaves feature_opportunities false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/opportunity_core.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000201', 'opps-admin@example.test', '{"display_name":"Opps Admin"}'),
  ('00000000-0000-0000-0000-000000000202', 'opps-moderator@example.test', '{"display_name":"Opps Moderator"}'),
  ('00000000-0000-0000-0000-000000000203', 'opps-manager@example.test', '{"display_name":"Opps Content Manager"}'),
  ('00000000-0000-0000-0000-000000000204', 'opps-a@example.test', '{"display_name":"Opps A"}'),
  ('00000000-0000-0000-0000-000000000205', 'opps-b@example.test', '{"display_name":"Opps B"}'),
  ('00000000-0000-0000-0000-000000000206', 'opps-c@example.test', '{"display_name":"Opps C"}'),
  ('00000000-0000-0000-0000-000000000207', 'opps-d@example.test', '{"display_name":"Opps D"}'),
  ('00000000-0000-0000-0000-000000000208', 'opps-minor@example.test', '{"display_name":"Opps Minor"}'),
  ('00000000-0000-0000-0000-000000000209', 'opps-unverified@example.test', '{"display_name":"Opps Unverified"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000201',
  '00000000-0000-0000-0000-000000000202',
  '00000000-0000-0000-0000-000000000203',
  '00000000-0000-0000-0000-000000000204',
  '00000000-0000-0000-0000-000000000205',
  '00000000-0000-0000-0000-000000000206',
  '00000000-0000-0000-0000-000000000207',
  '00000000-0000-0000-0000-000000000208'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000201', 'admin'),
  ('00000000-0000-0000-0000-000000000202', 'community_moderator'),
  ('00000000-0000-0000-0000-000000000203', 'content_manager');

insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000204', '1990-01-01'),
  ('00000000-0000-0000-0000-000000000205', '1991-02-02'),
  ('00000000-0000-0000-0000-000000000206', '1992-03-03'),
  ('00000000-0000-0000-0000-000000000207', '1993-04-04'),
  ('00000000-0000-0000-0000-000000000208', '2014-05-05');

-- Test helper: reads one listing past RLS so assertions can check its state inside role blocks.
create or replace function public.opp_test_row(p_id uuid)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$ select to_jsonb(l) from opportunity.listings l where l.id = p_id $$;

select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_opportunities') = 'false',
  'P17-4 feature_opportunities is seeded false');
select public.assert_true(
  (select count(*) from opportunity.categories where archived_at is null) = 8,
  'P17-4 the eight opportunity categories are seeded');

-- ---------------------------------------------------------------- schema and RLS posture
select public.assert_true(
  (select count(*) from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'opportunity' and c.relkind = 'r') = 5
  and not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'opportunity' and c.relkind = 'r'
      and not (c.relrowsecurity and c.relforcerowsecurity)
  ),
  'P17-4 all five opportunity tables use forced RLS');
select public.assert_true(
  not exists (
    select 1 from unnest(array[
      'opportunity.categories', 'opportunity.listings', 'opportunity.verifications',
      'opportunity.reports', 'opportunity.clicks'
    ]) as t(name)
    where has_table_privilege('authenticated', t.name, 'insert')
       or has_table_privilege('authenticated', t.name, 'update')
       or has_table_privilege('authenticated', t.name, 'delete')
  ),
  'P17-4 no client role holds direct insert, update or delete on any opportunity table');
select public.assert_true(
  not has_table_privilege('authenticated', 'opportunity.verifications', 'select')
  and not has_table_privilege('authenticated', 'opportunity.reports', 'select')
  and not has_table_privilege('authenticated', 'opportunity.clicks', 'select'),
  'P17-4 verification, report and click tables have no client select');
select public.assert_true(
  (select array_agg(a.attname::text order by a.attnum) from pg_attribute a
   where a.attrelid = 'opportunity.clicks'::regclass and a.attnum > 0 and not a.attisdropped)
  = array['listing_id', 'day', 'count'],
  'P17-4 click counters hold only listing, day and count');

-- ---------------------------------------------------------------- flag gate
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform opportunity.list_public();
    raise exception 'ASSERT FAILED: list_public worked while feature_opportunities was off';
  exception when others then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
  begin
    perform opportunity.get_public('anything');
    raise exception 'ASSERT FAILED: get_public worked while feature_opportunities was off';
  exception when others then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
end $$;
reset role;

update admin.settings set value = 'true'::jsonb where key = 'feature_opportunities';

-- ---------------------------------------------------------------- role guards and validation
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000203';
do $$
begin
  begin
    perform opportunity.save_listing(null, 'manager-listing', 'Manager listing', 'Good Org',
      'jobs', 'full_time', repeat('A', 60), 'Lagos', false, null, null, now() + interval '30 days',
      'https://example.org/apply');
    raise exception 'ASSERT FAILED: a Content Manager created a listing';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000202';
do $$
begin
  begin
    perform opportunity.save_listing(null, 'mod-listing', 'Moderator listing', 'Good Org',
      'jobs', 'full_time', repeat('A', 60), 'Lagos', false, null, null, now() + interval '30 days',
      'https://example.org/apply');
    raise exception 'ASSERT FAILED: a community moderator created a listing';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.assert_true(
  (opportunity.admin_overview() ->> 'viewerRole') = 'community_moderator',
  'P17-4 a community moderator opens the overview as moderator');
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
do $$
begin
  begin
    perform opportunity.save_listing(null, 'bad-title', 'Job', 'Good Org', 'jobs', 'full_time',
      repeat('A', 60), 'Lagos', false, null, null, now() + interval '30 days', 'https://example.org/apply');
    raise exception 'ASSERT FAILED: a short title was accepted';
  exception when others then
    if sqlerrm not like 'Title must be 5 to 120%' then raise; end if;
  end;
  begin
    perform opportunity.save_listing(null, 'bad-link', 'Valid title here', 'Good Org', 'jobs', 'full_time',
      repeat('A', 60), 'Lagos', false, null, null, now() + interval '30 days', 'http://example.org/apply');
    raise exception 'ASSERT FAILED: an http apply link was accepted';
  exception when others then
    if sqlerrm not like 'The apply link must be%' then raise; end if;
  end;
  begin
    perform opportunity.save_listing(null, 'short-link', 'Valid title here', 'Good Org', 'jobs', 'full_time',
      repeat('A', 60), 'Lagos', false, null, null, now() + interval '30 days', 'https://bit.ly/abc123');
    raise exception 'ASSERT FAILED: a URL shortener was accepted';
  exception when others then
    if sqlerrm not like 'The apply link must be%' then raise; end if;
  end;
  begin
    perform opportunity.save_listing(null, 'past-link', 'Valid title here', 'Good Org', 'jobs', 'full_time',
      repeat('A', 60), 'Lagos', false, null, null, now() - interval '1 day', 'https://example.org/apply');
    raise exception 'ASSERT FAILED: a past expiry date was accepted';
  exception when others then
    if sqlerrm not like 'The expiry date must be in the future%' then raise; end if;
  end;
  begin
    perform opportunity.save_listing(null, 'long-link', 'Valid title here', 'Good Org', 'jobs', 'full_time',
      repeat('A', 60), 'Lagos', false, null, null, now() + interval '200 days', 'https://example.org/apply');
    raise exception 'ASSERT FAILED: an expiry over 180 days ahead was accepted';
  exception when others then
    if sqlerrm not like 'The expiry date must be at most 180 days%' then raise; end if;
  end;
  begin
    perform opportunity.save_listing(null, 'no-place', 'Valid title here', 'Good Org', 'jobs', 'full_time',
      repeat('A', 60), null, false, null, null, now() + interval '30 days', 'https://example.org/apply');
    raise exception 'ASSERT FAILED: a non-remote listing without a location was accepted';
  exception when others then
    if sqlerrm not like 'Location is required%' then raise; end if;
  end;
  begin
    perform opportunity.save_listing(null, 'bad-type', 'Valid title here', 'Good Org', 'jobs', 'gig',
      repeat('A', 60), 'Lagos', false, null, null, now() + interval '30 days', 'https://example.org/apply');
    raise exception 'ASSERT FAILED: an unknown type was accepted';
  exception when others then
    if sqlerrm not like 'Choose a valid opportunity type%' then raise; end if;
  end;
end $$;

-- Create the main listing and a second one for the same organisation (draft).
select set_config('test.opp_expiry', (now() + interval '30 days')::text, false);
select set_config('test.opp_listing', (
  opportunity.save_listing(
    null, '', 'Junior Data Analyst', 'Example Org', 'jobs', 'full_time',
    repeat('Analyse learner data and prepare clear weekly reports for the team. ', 2),
    'Lagos, Nigeria', false, 'Open to graduates with basic spreadsheet skills.', 'Competitive',
    current_setting('test.opp_expiry')::timestamptz, 'https://example.org/careers/data-analyst'
  ) ->> 'id'
), false);
select set_config('test.opp_listing2', (
  opportunity.save_listing(
    null, 'example-org-designer', 'Product Designer', 'Example Org', 'jobs', 'remote',
    repeat('Design clear learning screens and test them with learners every week. ', 2),
    null, true, 'Open to everyone with a portfolio.', null,
    now() + interval '45 days', 'https://example.org/careers/designer'
  ) ->> 'id'
), false);
reset role;

select public.assert_true(
  (select state from opportunity.listings where id = current_setting('test.opp_listing')::uuid) = 'draft',
  'P17-4 a new listing starts as draft');
select public.assert_true(
  (select slug from opportunity.listings where id = current_setting('test.opp_listing')::uuid) = 'junior-data-analyst',
  'P17-4 a slug is generated from the title when none is given');

-- Public reads see nothing while the listing is a draft.
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  jsonb_array_length(opportunity.list_public() -> 'listings') = 0,
  'P17-4 a draft listing does not appear in the public list');
do $$
begin
  begin
    perform opportunity.get_public('junior-data-analyst');
    raise exception 'ASSERT FAILED: a draft listing was readable publicly';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- verify, publish and read
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
do $$
begin
  begin
    perform opportunity.publish_listing(current_setting('test.opp_listing')::uuid);
    raise exception 'ASSERT FAILED: a draft was published without verification';
  exception when others then
    if sqlerrm not like 'invalid_state%' then raise; end if;
  end;
end $$;
select opportunity.save_verification(
  current_setting('test.opp_listing')::uuid, 'organisation_website',
  'Checked the role on the organisation careers page and matched the contact email domain.'
);
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'state') = 'verified',
  'P17-4 saving a verification record moves a draft to verified');
select opportunity.publish_listing(current_setting('test.opp_listing')::uuid);
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'state') = 'published',
  'P17-4 an Administrator publishes a verified listing');
reset role;

-- Anonymous visitor reads the board and detail.
set role anon;
set request.jwt.claim.sub = '';
do $$
declare
  v jsonb;
begin
  v := opportunity.list_public('jobs', 'full_time', false, false, null, 20);
  perform public.assert_true(
    jsonb_array_length(v -> 'listings') = 1
      and (v -> 'listings' -> 0 ->> 'slug') = 'junior-data-analyst'
      and (v -> 'counts' ->> 'published')::int = 1,
    'P17-4 a published listing appears in the public list with real counts');
  perform public.assert_true(
    jsonb_array_length(opportunity.list_public('scholarships'::text) -> 'listings') = 0,
    'P17-4 a category filter with no matches returns an empty list');

  v := opportunity.get_public('junior-data-analyst');
  perform public.assert_true(
    (v ->> 'state') = 'published'
      and (v ->> 'applyUrl') = 'https://example.org/careers/data-analyst'
      and (v ->> 'verifiedAt') is not null
      and (v ->> 'eligibility') like 'Open to graduates%',
    'P17-4 the detail returns the apply link and verification date');
end $$;

-- The public table read also respects the policy: only published, unexpired listings.
select public.assert_true(
  (select count(*) from opportunity.listings) = 1,
  'P17-4 anonymous select on opportunity.listings returns only published rows');
reset role;

select public.assert_true(
  (select count(*) from opportunity.verifications) = 1,
  'P17-4 the verification record is stored');

-- ---------------------------------------------------------------- reports, auto-hide, moderation
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000209';
do $$
begin
  begin
    perform opportunity.report_listing(current_setting('test.opp_listing')::uuid, 'scam_fee_request', 'Asks for a fee.');
    raise exception 'ASSERT FAILED: an unverified account reported a listing';
  exception when others then
    if sqlerrm not like 'email_verification_required%' then raise; end if;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000208';
do $$
declare
  v jsonb;
begin
  v := opportunity.report_listing(current_setting('test.opp_listing')::uuid, 'scam_fee_request', 'Asks for a fee.');
  perform public.assert_true(
    not (v ->> 'hidden')::boolean,
    'P17-4 a verified under-18 account can report a listing and one report does not hide it');
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
declare
  v_first jsonb;
  v_second jsonb;
begin
  v_first := opportunity.report_listing(current_setting('test.opp_listing')::uuid, 'spam', 'First note.');
  v_second := opportunity.report_listing(current_setting('test.opp_listing')::uuid, 'fake_misleading', 'Updated note.');
  perform public.assert_true(
    (v_first ->> 'id') = (v_second ->> 'id') and not (v_second ->> 'hidden')::boolean,
    'P17-4 a second report from the same account updates the open report and is not counted twice');
end $$;
reset role;

select public.assert_true(
  (select count(*) from opportunity.reports where state = 'open') = 2,
  'P17-4 two accounts hold two open reports after the duplicate update');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000205';
do $$
declare
  v jsonb;
begin
  v := opportunity.report_listing(current_setting('test.opp_listing')::uuid, 'scam_fee_request', 'Fee request.');
  perform public.assert_true(
    (v ->> 'hidden')::boolean,
    'P17-4 the third distinct reporter auto-hides the listing');
end $$;
reset role;

select public.assert_true(
  (select state from opportunity.listings where id = current_setting('test.opp_listing')::uuid) = 'unpublished_pending_review',
  'P17-4 auto-hide moves the listing to unpublished_pending_review');
select public.assert_true(
  exists (
    select 1 from admin.audit_log
    where action = 'opportunity.listing_auto_hidden'
      and target_id = current_setting('test.opp_listing')
      and actor_account_id is null
  ),
  'P17-4 auto-hide writes a system audit row');

set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  jsonb_array_length(opportunity.list_public() -> 'listings') = 0,
  'P17-4 an auto-hidden listing leaves the public list');
do $$
begin
  begin
    perform opportunity.get_public('junior-data-analyst');
    raise exception 'ASSERT FAILED: an auto-hidden listing was readable publicly';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;
reset role;

-- A second listing for the same organisation cannot be published while one is under review.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
select opportunity.save_verification(
  current_setting('test.opp_listing2')::uuid, 'official_announcement',
  'Read the announcement on the organisation official news page and checked the dates.');
do $$
begin
  begin
    perform opportunity.publish_listing(current_setting('test.opp_listing2')::uuid);
    raise exception 'ASSERT FAILED: a listing from an organisation under review was published';
  exception when others then
    if sqlerrm not like 'organisation_under_review%' then raise; end if;
  end;
end $$;
reset role;

-- Moderator reports queue and actions.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000202';
select set_config('test.opp_report', (
  select (r ->> 'id') from jsonb_array_elements(opportunity.admin_overview() -> 'reports') r
  where (r ->> 'reporterId') = '00000000-0000-0000-0000-000000000204'
  limit 1
), false);
select public.assert_true(
  (select (opportunity.admin_overview() -> 'counts' ->> 'openReports')::int) = 3,
  'P17-4 the moderator overview shows three open reports');
do $$
begin
  begin
    perform opportunity.moderate_report(current_setting('test.opp_report')::uuid, 'remove', 'Final removal.');
    raise exception 'ASSERT FAILED: a moderator removed a listing';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Restore one report to dismissed? Restore keeps the listing hidden; test restore brings it back.
select opportunity.moderate_report(current_setting('test.opp_report')::uuid, 'restore', 'Looks fine on review.');
reset role;
select public.assert_true(
  (select state from opportunity.listings where id = current_setting('test.opp_listing')::uuid) = 'published',
  'P17-4 a moderator restore returns the auto-hidden listing to published');
select public.assert_true(
  exists (
    select 1 from notify.notifications
    where account_id = '00000000-0000-0000-0000-000000000204'
      and kind = 'opportunity_report_outcome'
  ),
  'P17-4 the reporter gets an outcome notice only');

-- Publishing the second listing now works.
select set_config('test.opp_report205', (
  select r.id::text from opportunity.reports r
  where r.listing_id = current_setting('test.opp_listing')::uuid
    and r.reporter_id = '00000000-0000-0000-0000-000000000205'
    and r.state = 'open'
), false);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
select opportunity.publish_listing(current_setting('test.opp_listing2')::uuid);
-- Administrator removes the first listing through the report queue.
select opportunity.moderate_report(
  current_setting('test.opp_report205')::uuid,
  'remove', 'Confirmed fee request; removed from the board.'
);
reset role;
select public.assert_true(
  (select state from opportunity.listings where id = current_setting('test.opp_listing')::uuid) = 'unpublished'
  and (select unpublished_reason from opportunity.listings where id = current_setting('test.opp_listing')::uuid)
      like 'Confirmed fee request%',
  'P17-4 an Administrator removes a listing with a recorded reason');

-- ---------------------------------------------------------------- material edit returns to review
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
select opportunity.publish_listing(current_setting('test.opp_listing')::uuid);
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'content_version')::int = 1,
  'P17-4 content version starts at 1');
-- Non-material edit (reward text) keeps the listing published.
select opportunity.save_listing(
  current_setting('test.opp_listing')::uuid, 'junior-data-analyst', 'Junior Data Analyst', 'Example Org',
  'jobs', 'full_time', repeat('Analyse learner data and prepare clear weekly reports for the team. ', 2),
  'Lagos, Nigeria', false, 'Open to graduates with basic spreadsheet skills.', 'Updated reward text',
  current_setting('test.opp_expiry')::timestamptz, 'https://example.org/careers/data-analyst'
);
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'state') = 'published',
  'P17-4 a non-material edit keeps the listing published');
-- Material edit (title) returns it to verified and bumps the content version.
select opportunity.save_listing(
  current_setting('test.opp_listing')::uuid, 'junior-data-analyst', 'Junior Data Analyst Role', 'Example Org',
  'jobs', 'full_time', repeat('Analyse learner data and prepare clear weekly reports for the team. ', 2),
  'Lagos, Nigeria', false, 'Open to graduates with basic spreadsheet skills.', 'Updated reward text',
  current_setting('test.opp_expiry')::timestamptz, 'https://example.org/careers/data-analyst'
);
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'state') = 'verified'
    and (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'content_version')::int = 2,
  'P17-4 a material edit returns a published listing to verified with a new content version');
do $$
begin
  begin
    perform opportunity.publish_listing(current_setting('test.opp_listing')::uuid);
    raise exception 'ASSERT FAILED: edited content was published without a fresh verification';
  exception when others then
    if sqlerrm not like 'verification_required%' then raise; end if;
  end;
end $$;
select opportunity.save_verification(
  current_setting('test.opp_listing')::uuid, 'direct_contact',
  'Called the organisation contact and confirmed the updated role title and link.'
);
select opportunity.publish_listing(current_setting('test.opp_listing')::uuid);
reset role;

-- ---------------------------------------------------------------- expiry on read and the job
-- Simulate a listing whose expiry passed between job runs.
reset role;
update opportunity.listings
set expires_at = now() - interval '1 hour'
where id = current_setting('test.opp_listing2')::uuid;

set role anon;
set request.jwt.claim.sub = '';
do $$
declare
  v jsonb;
begin
  v := opportunity.get_public('example-org-designer');
  perform public.assert_true(
    (v ->> 'state') = 'expired' and (v ->> 'applyUrl') is null,
    'P17-4 a past-expiry listing reads as expired with no apply link before the job runs');
  perform public.assert_true(
    not exists (
      select 1 from jsonb_array_elements(opportunity.list_public() -> 'listings') x
      where (x ->> 'slug') = 'example-org-designer'
    ),
    'P17-4 a past-expiry listing is not in the public list before the job runs');
  perform public.assert_true(
    not (opportunity.record_click(current_setting('test.opp_listing2')::uuid) ->> 'counted')::boolean,
    'P17-4 a click on an expired listing is not counted');
end $$;
reset role;

select public.assert_true(
  (opportunity.expire_due() ->> 'expired')::int = 1,
  'P17-4 the expiry job moves the due listing to expired');
select public.assert_true(
  (select state from opportunity.listings where id = current_setting('test.opp_listing2')::uuid) = 'expired',
  'P17-4 the due listing is expired after the job');
select public.assert_true(
  (opportunity.expire_due() ->> 'expired')::int = 0,
  'P17-4 the expiry job is idempotent');
select public.assert_true(
  exists (
    select 1 from admin.audit_log
    where action = 'opportunity.listing_expired'
      and target_id = current_setting('test.opp_listing2')
      and actor_account_id is null
      and (after ->> 'actor') = 'system'
  ),
  'P17-4 the expiry job writes an audit row with actor system');

-- ---------------------------------------------------------------- click counter and rate limit
set role anon;
set request.jwt.claim.sub = '';
select opportunity.record_click(current_setting('test.opp_listing')::uuid);
select opportunity.record_click(current_setting('test.opp_listing')::uuid);
reset role;
select public.assert_true(
  (select sum(count)::int from opportunity.clicks where listing_id = current_setting('test.opp_listing')::uuid) = 2,
  'P17-4 apply-link clicks are counted in the aggregate daily counter');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000204';
do $$
declare
  i int;
  v_blocked boolean := false;
begin
  -- Account 204 already holds one report from today; twenty more calls exceed 20 per UTC day.
  for i in 1..20 loop
    begin
      perform opportunity.report_listing(current_setting('test.opp_listing2')::uuid, 'expired', 'Still open?');
    exception when others then
      if sqlerrm like 'rate_limited:%' then
        v_blocked := true;
      else
        raise;
      end if;
    end;
  end loop;
  perform public.assert_true(v_blocked, 'P17-4 reporting is limited to 20 per UTC day');
end $$;
reset role;

-- ---------------------------------------------------------------- unpublish, archive, audit
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000201';
do $$
begin
  begin
    perform opportunity.unpublish_listing(current_setting('test.opp_listing')::uuid, '');
    raise exception 'ASSERT FAILED: unpublish without a reason was accepted';
  exception when others then
    if sqlerrm not like 'A reason of 3 to 500 characters%' then raise; end if;
  end;
end $$;
select opportunity.unpublish_listing(current_setting('test.opp_listing')::uuid, 'Deadline moved; updating the details.');
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'state') = 'unpublished',
  'P17-4 unpublish hides the listing with a reason');
select opportunity.archive_listing(current_setting('test.opp_listing')::uuid);
do $$
begin
  begin
    perform opportunity.save_listing(
      current_setting('test.opp_listing')::uuid, 'junior-data-analyst', 'Junior Data Analyst Role', 'Example Org',
      'jobs', 'full_time', repeat('Analyse learner data and prepare clear weekly reports for the team. ', 2),
      'Lagos, Nigeria', false, null, null, current_setting('test.opp_expiry')::timestamptz, 'https://example.org/careers/data-analyst');
    raise exception 'ASSERT FAILED: an archived listing was edited';
  exception when others then
    if sqlerrm not like 'invalid_state%' then raise; end if;
  end;
end $$;
select public.assert_true(
  (public.opp_test_row(current_setting('test.opp_listing')::uuid) ->> 'state') = 'archived',
  'P17-4 archive keeps the listing for audit');
select public.assert_true(
  (select count(*) from admin.audit_log where target_id = current_setting('test.opp_listing') and target_type = 'opportunity_listing') >= 5,
  'P17-4 every listing state change wrote an audit row');
reset role;

set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform opportunity.get_public('junior-data-analyst');
    raise exception 'ASSERT FAILED: an archived listing was readable publicly';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- leave the flag false
update admin.settings set value = 'false'::jsonb where key = 'feature_opportunities';
select public.assert_true(
  (select value #>> '{}' from admin.settings where key = 'feature_opportunities') = 'false',
  'P17-4 feature_opportunities is left false');
