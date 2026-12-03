-- Instructor application workflow tests (P10-1 slice A, SN-IAP-001 s10).
-- Runs after rls_smoke.sql, whose fixtures (accounts 0001-0004, admin role, course c1) it reuses.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/instructor_application.sql

create or replace function public.assert_raises(
  p_sql text,
  p_state text,
  p_message text
)
returns void
language plpgsql
as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state = p_state then
      return;
    end if;
    raise exception 'ASSERT FAILED: % (expected %, got % %)', p_message, p_state, v_state, sqlerrm;
  end;

  raise exception 'ASSERT FAILED: % (expected %, nothing raised)', p_message, p_state;
end;
$$;

-- ---------------------------------------------------------------- fixtures
-- Account 3 (stranger) applies; account 11 is rejected and cooling; account 13 is unverified.
-- Account 2 is the approved instructor from rls_smoke, with course c1.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000b', 'rejected@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'applicant-unverified@example.test');

update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-00000000000b';

insert into identity.profiles (account_id, display_name) values
  ('00000000-0000-0000-0000-00000000000b', 'Rejected Seven')
  on conflict (account_id) do nothing;

-- A prior rejection, inside the cooling period.
insert into instructor.applications (account_id, revision, payload, state, decision_reason)
values (
  '00000000-0000-0000-0000-00000000000b', 1,
  '{"expertise": ["Design"], "biography": "First attempt biography that is long enough to satisfy the eighty character minimum.", "portfolioLinks": [], "identityReference": "ID-0001"}'::jsonb,
  'rejected', 'Portfolio did not show enough teaching experience.'
);

-- ---------------------------------------------------------------- validation (SN-MOD-006 s7)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": [], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0001"}'::jsonb)$sql$,
  '22023',
  'zero expertise areas are refused');

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["A","B","C","D","E","F"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0001"}'::jsonb)$sql$,
  '22023',
  'six expertise areas are refused');

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "Too short to pass the eighty character minimum for the biography field.", "portfolioLinks": [], "identityReference": "ID-0001"}'::jsonb)$sql$,
  '22023',
  'a seventy-nine character biography is refused');

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": ["https://a.example","https://b.example","https://c.example","https://d.example","https://e.example","https://f.example"], "identityReference": "ID-0001"}'::jsonb)$sql$,
  '22023',
  'six portfolio links are refused');

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": ["not a url"], "identityReference": "ID-0001"}'::jsonb)$sql$,
  '22023',
  'an invalid portfolio URL is refused');

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID"}'::jsonb)$sql$,
  '22023',
  'a two-character identity reference is refused');

-- ---------------------------------------------------------------- submission (F01, F02)
select public.assert_true(
  (select (instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": ["https://portfolio.example/stranger"], "identityReference": "ID-0001"}'::jsonb
  )).revision) = 1,
  'a verified account submits revision 1');

select public.assert_true(
  (select state from instructor.applications
   where account_id = auth.uid() and state = 'submitted') is not null,
  'the application is open and submitted');

select public.assert_true(
  (select count(*) from notify.notifications
   where account_id = auth.uid() and kind = 'instructor_application_received') = 1,
  'the applicant receives the in-app acknowledgement');

-- The queue carries no learner-facing data and no role holds a grant on it, so this one is
-- checked as the owner.
reset role;
select public.assert_true(
  (select count(*) from notify.email_deliveries
   where account_id = '00000000-0000-0000-0000-000000000003'
     and template = 'instructor_application_received@1'
     and length(recipient_hash) = 64) = 1,
  'the email is queued with a digest, not an address');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0001"}'::jsonb)$sql$,
  '23505',
  'a second open application is refused');

-- ---------------------------------------------------------------- G1/G2: privilege escalation
select public.assert_raises(
  $sql$update instructor.applications set state = 'approved', reviewer_id = auth.uid()$sql$,
  '42501',
  'an applicant cannot approve their own application');

select public.assert_raises(
  $sql$update instructor.applications set decision_reason = 'self'$sql$,
  '42501',
  'an applicant cannot write a decision reason');

select public.assert_raises(
  $sql$insert into instructor.instructor_profiles (account_id, slug, status)
      values (auth.uid(), 'self-made', 'approved')$sql$,
  '42501',
  'an applicant cannot insert an approved profile');

select public.assert_raises(
  $sql$update instructor.instructor_profiles set status = 'approved'$sql$,
  '42501',
  'an applicant cannot flip their own profile to approved');

-- ---------------------------------------------------------------- unverified accounts (G7)
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0009"}'::jsonb)$sql$,
  '42501',
  'an unverified account cannot apply');

-- ---------------------------------------------------------------- cooling period (F13)
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0007"}'::jsonb)$sql$,
  '42501',
  'a rejected applicant cannot reapply inside the cooling period');

-- The period runs from the decision, so the decision instant is what ages it, not the submission.
reset role;
update instructor.applications
   set created_at = now() - interval '31 days',
       decided_at = now() - interval '31 days'
 where account_id = '00000000-0000-0000-0000-00000000000b' and state = 'rejected';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';

select public.assert_true(
  (select (instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0007"}'::jsonb
  )).revision) = 2,
  'after the cooling period the reapplication increments the revision');

-- ---------------------------------------------------------------- the decision starts the period
-- Two rows with the submission and the decision crossed. The period follows `decided_at`, so a
-- submission older than 30 days does not end it (it used to, which is what SN-ACC-002 A.10 observed:
-- 2 January 2027 reported from a 3 December submission while the decision came 67 seconds later), and
-- a submission inside 30 days does not start it.
reset role;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000001b', 'late-decision@example.test'),
  ('00000000-0000-0000-0000-00000000001c', 'early-submission@example.test');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-00000000001b',
  '00000000-0000-0000-0000-00000000001c'
);

insert into instructor.applications
  (account_id, revision, payload, state, decision_reason, created_at, decided_at)
values
  ('00000000-0000-0000-0000-00000000001b', 1,
   '{"expertise": ["Design"], "biography": "First attempt biography that is long enough to satisfy the eighty character minimum.", "portfolioLinks": [], "identityReference": "ID-0011"}'::jsonb,
   'rejected', 'Not enough evidence of teaching.', now() - interval '41 days', now() - interval '5 days'),
  ('00000000-0000-0000-0000-00000000001c', 1,
   '{"expertise": ["Design"], "biography": "First attempt biography that is long enough to satisfy the eighty character minimum.", "portfolioLinks": [], "identityReference": "ID-0012"}'::jsonb,
   'rejected', 'Not enough evidence of teaching.', now() - interval '2 days', now() - interval '31 days');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000001b';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0011"}'::jsonb)$sql$,
  '42501',
  'a 41-day-old submission does not end cooling when the decision is five days old');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000001c';

select public.assert_true(
  (select (instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0012"}'::jsonb
  )).revision) = 2,
  'a 31-day-old decision ends cooling even when the submission is two days old');

-- ---------------------------------------------------------------- decisions (F05)
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_raises(
  $sql$select instructor.decide_application(
    (select id from instructor.applications where account_id = auth.uid() and state = 'submitted'),
    'approve')$sql$,
  '42501',
  'a non-staff account cannot decide an application');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_raises(
  $sql$select instructor.decide_application(
    (select id from instructor.applications where state = 'submitted' and account_id = '00000000-0000-0000-0000-000000000003'),
    'reject', 'too short')$sql$,
  '22023',
  'a nine-character rejection reason is refused');

select public.assert_raises(
  $sql$select instructor.decide_application(
    (select id from instructor.applications where state = 'submitted' and account_id = '00000000-0000-0000-0000-000000000003'),
    'climb')$sql$,
  '22023',
  'an unknown decision is refused');

select public.assert_true(
  (select (instructor.decide_application(
    (select id from instructor.applications where state = 'submitted' and account_id = '00000000-0000-0000-0000-000000000003'),
    'request_changes',
    'Please add a second portfolio link and describe your teaching experience.',
    'corr-changes-1'
  )).state) = 'changes_requested',
  'a moderator can request changes with a reason');

select public.assert_true(
  (select count(*) from admin.audit_log
   where action = 'instructor.application_decided'
     and correlation_id = 'corr-changes-1'
     and after ->> 'state' = 'changes_requested') = 1,
  'the decision writes an audit row with its correlation ID');

-- Read as the owner: another account's notices are (correctly) invisible to the reviewer.
reset role;
select public.assert_true(
  (select count(*) from notify.notifications
   where account_id = '00000000-0000-0000-0000-000000000003'
     and kind = 'instructor_changes_requested'
     and link_path = '/instructor/apply') = 1,
  'the applicant is told what to change and where');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_raises(
  $sql$select instructor.decide_application(
    (select id from instructor.applications where account_id = '00000000-0000-0000-0000-000000000003'),
    'reject', 'Attempting a second decision on a decided application.')$sql$,
  '23514',
  'a decided application cannot be decided again');

-- ---------------------------------------------------------------- resubmission (F02)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_true(
  (select (instructor.resubmit_application(
    '{"expertise": ["Design", "Teaching"], "biography": "An updated biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": ["https://portfolio.example/stranger", "https://portfolio.example/two"], "identityReference": "ID-0001"}'::jsonb
  )).revision) = 2,
  'a resubmission increments the revision');

select public.assert_true(
  (select state = 'submitted'
          and decided_at is null
          and decision_reason like 'Please add%'
   from instructor.applications
   where account_id = auth.uid()),
  'the open row returns to submitted, keeps the reviewer note, and clears the decision date');

-- ---------------------------------------------------------------- approval effects (F06)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_true(
  (select (instructor.decide_application(
    (select id from instructor.applications where account_id = '00000000-0000-0000-0000-000000000003'),
    'approve', null::text, 'corr-approve-1'
  )).state) = 'approved',
  'an administrator can approve without a reason');

select public.assert_true(
  (select status = 'approved' and approved_by = '00000000-0000-0000-0000-000000000004'
   from instructor.instructor_profiles
   where account_id = '00000000-0000-0000-0000-000000000003'),
  'approval creates an approved profile with the reviewer recorded');

select public.assert_true(
  (select instructor.public_profile(ip.slug) ->> 'displayName'
   from instructor.instructor_profiles ip
   where ip.account_id = '00000000-0000-0000-0000-000000000003')
  = (select display_name from identity.profiles
     where account_id = '00000000-0000-0000-0000-000000000003'),
  'the approved instructor has a public profile');

select public.assert_true(
  (select jsonb_array_length(instructor.public_profile(slug) -> 'courses') from instructor.instructor_profiles
   where account_id = '00000000-0000-0000-0000-000000000003') = 0,
  'a new instructor has no published courses yet');

reset role;

select public.assert_true(
  (select count(*) from admin.audit_log
   where action = 'instructor.application_decided'
     and correlation_id = 'corr-approve-1'
     and after ->> 'decision' = 'approve') = 1,
  'the approval is audited with its decision');

-- Self-review is refused (SN-IAP-001 D3).
insert into instructor.applications (account_id, revision, payload, state)
values (
  '00000000-0000-0000-0000-000000000004', 1,
  '{"expertise": ["Design"], "biography": "An administrator biography that is long enough to satisfy the eighty character minimum.", "portfolioLinks": [], "identityReference": "ID-0004"}'::jsonb,
  'submitted'
);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_raises(
  $sql$select instructor.decide_application(
    (select id from instructor.applications where account_id = auth.uid()),
    'approve')$sql$,
  '42501',
  'staff cannot decide their own application');

-- ---------------------------------------------------------------- revoked accounts (F12)
reset role;

select public.assert_true(
  instructor.revoke_instructor(
    '00000000-0000-0000-0000-000000000002',
    'Repeated policy breaches in published course material.',
    'corr-revoke-1'
  ) = 1,
  'revocation unlists the instructor''s published courses');

select public.assert_true(
  (select status = 'revoked' and revoked_at is not null and revocation_reason like 'Repeated%'
   from instructor.instructor_profiles
   where account_id = '00000000-0000-0000-0000-000000000002'),
  'the profile records the revocation and its reason');

select public.assert_true(
  (select lifecycle_state = 'unpublished'
   from catalogue.courses where id = '00000000-0000-0000-0000-0000000000c1'),
  'the course leaves the catalogue');

select public.assert_true(
  (select count(*) from admin.audit_log
   where action = 'instructor.revoked'
     and correlation_id = 'corr-revoke-1'
     and (after ->> 'coursesUnlisted')::int = 1
     and (after ->> 'entitlementsRetained')::boolean) = 1,
  'the revocation audit records the course count and that entitlements were kept');

select public.assert_true(
  (select instructor.public_profile(slug) from instructor.instructor_profiles
   where account_id = '00000000-0000-0000-0000-000000000002') is null,
  'a revoked instructor has no public profile');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0002"}'::jsonb)$sql$,
  '42501',
  'a revoked instructor cannot submit a new application');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

select public.assert_raises(
  $sql$select instructor.submit_application(
    '{"expertise": ["Design"], "biography": "A biography that is long enough to satisfy the eighty character minimum for the field.", "portfolioLinks": [], "identityReference": "ID-0003"}'::jsonb)$sql$,
  '23505',
  'an approved instructor cannot apply again');

reset role;

-- Restore the rls_smoke fixture state so later suites see what they expect.
update instructor.instructor_profiles
set status = 'approved', revoked_at = null, revocation_reason = null
where account_id = '00000000-0000-0000-0000-000000000002';
update catalogue.courses set lifecycle_state = 'published'
where id = '00000000-0000-0000-0000-0000000000c1';

select 'Instructor application workflow test passed' as result;
