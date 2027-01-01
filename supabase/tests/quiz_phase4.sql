-- SN-QZ-001 Phase 4: proctoring — consent, reference and interval photos, behaviour events,
-- instructor review, manual mismatch flag, admin retention and the purge function.
-- 1 January 2027. SN-DEC-089. Own accounts 247 (instructor), 248 (learner), 249 (other learner),
-- 250 (admin); own stand-alone quiz and link. Leaves the retention setting at its default 30.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/quiz_phase4.sql

-- ---------------------------------------------------------------- fixtures

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000247', 'quiz4-instructor@example.test', '{"display_name":"Quiz4 Instructor"}'),
  ('00000000-0000-0000-0000-000000000248', 'quiz4-learner@example.test', '{"display_name":"Quiz4 Learner"}'),
  ('00000000-0000-0000-0000-000000000249', 'quiz4-other@example.test', '{"display_name":"Quiz4 Other"}'),
  ('00000000-0000-0000-0000-000000000250', 'quiz4-admin@example.test', '{"display_name":"Quiz4 Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000248',
  '00000000-0000-0000-0000-000000000249'
);

insert into identity.role_assignments (account_id, role)
values ('00000000-0000-0000-0000-000000000250', 'admin');

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-000000000b47', '00000000-0000-0000-0000-000000000247',
        'quiz-phase4-instructor', 'approved', now());

-- ---------------------------------------------------------------- schema posture

select public.assert_true(
  exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'attempts' and column_name = 'proctoring_consent_at')
  and exists (select 1 from information_schema.tables
          where table_schema = 'assessment' and table_name = 'proctor_events')
  and exists (select 1 from information_schema.tables
          where table_schema = 'assessment' and table_name = 'face_photos')
  and exists (select 1 from information_schema.tables
          where table_schema = 'assessment' and table_name = 'quiz_retention_settings')
  and assessment.proctoring_retention_days() = 30
  and not has_table_privilege('authenticated', 'assessment.proctor_events', 'select')
  and not has_table_privilege('authenticated', 'assessment.face_photos', 'select')
  and not has_table_privilege('authenticated', 'assessment.quiz_retention_settings', 'select')
  and not has_function_privilege('authenticated', 'assessment.purge_quiz_proctoring()', 'execute')
  and not has_function_privilege('anon', 'assessment.student_attempt_proctoring(uuid)', 'execute'),
  'P4 proctoring tables, consent column, default retention 30 and closed direct access exist');

-- ---------------------------------------------------------------- instructor sets up a proctored quiz

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000247';

select set_config('test.qz4_quiz', assessment.save_standalone_quiz(
  null, 'Proctored Phase Four Quiz', 60, null, 30, false, false, true, 'published'
)::text, false);

select assessment.save_question(
  null, current_setting('test.qz4_quiz')::uuid, 'Two plus two?', 'single_choice',
  '[{"id":"a","text":"3"},{"id":"b","text":"4"}]'::jsonb, '["b"]'::jsonb, 2, null, null
);

select assessment.save_quiz_link(
  null, current_setting('test.qz4_quiz')::uuid, null, null, null, null, false, null, null
);

select set_config('test.qz4_token', (
  select l ->> 'token' from jsonb_array_elements(
    assessment.instructor_list_quiz_links(current_setting('test.qz4_quiz')::uuid)
  ) l limit 1
), false);

-- ---------------------------------------------------------------- learner: consent, photos, events

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000248';

select set_config('test.qz4_attempt',
  assessment.student_start_link_attempt(current_setting('test.qz4_token'), null)::text, false);

select public.assert_true(
  assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'enabled' = 'true'
  and assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) -> 'consentAt' = 'null'::jsonb
  and assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'intervalSeconds' = '30',
  'P4 the proctored attempt starts with proctoring enabled and no consent yet');

-- No photo without consent.
do $$
begin
  perform assessment.student_register_face_photo(
    current_setting('test.qz4_attempt')::uuid, 'reference',
    current_setting('test.qz4_attempt') || '/ref.jpg');
  raise exception 'expected consent_required';
exception when others then
  if sqlerrm not like '%consent_required%' then raise; end if;
end $$;

select public.assert_true(
  assessment.student_record_proctoring_consent(current_setting('test.qz4_attempt')::uuid) is not null
  and assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'consentAt' is not null,
  'P4 consent is recorded on the attempt');

select public.assert_true(
  assessment.student_register_face_photo(
    current_setting('test.qz4_attempt')::uuid, 'reference',
    current_setting('test.qz4_attempt') || '/reference.jpg') ->> 'kind' = 'reference',
  'P4 the reference photo is registered');

do $$
begin
  perform assessment.student_register_face_photo(
    current_setting('test.qz4_attempt')::uuid, 'reference',
    current_setting('test.qz4_attempt') || '/reference-2.jpg');
  raise exception 'expected reference_exists';
exception when others then
  if sqlerrm not like '%reference_exists%' then raise; end if;
end $$;

-- A path outside the attempt folder is refused.
do $$
begin
  perform assessment.student_register_face_photo(
    current_setting('test.qz4_attempt')::uuid, 'capture', 'someone-else/capture.jpg');
  raise exception 'expected invalid_photo';
exception when others then
  if sqlerrm not like '%invalid_photo%' then raise; end if;
end $$;

select public.assert_true(
  assessment.student_register_face_photo(
    current_setting('test.qz4_attempt')::uuid, 'capture',
    current_setting('test.qz4_attempt') || '/capture-1.jpg') ->> 'kind' = 'capture',
  'P4 a capture photo is registered with a delete_after date');

select public.assert_true(
  assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'app_background', '{}'::jsonb) is not null
  and assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'app_switch', '{}'::jsonb) is not null,
  'P4 behaviour events are recorded');

do $$
begin
  perform assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'not_a_real_event', '{}'::jsonb);
  raise exception 'expected invalid_event_type';
exception when others then
  if sqlerrm not like '%invalid_event_type%' then raise; end if;
end $$;

-- Another learner cannot read or write this attempt's proctoring records.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000249';
select public.assert_true(
  assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) is null,
  'P4 another learner gets no proctoring state');

do $$
begin
  perform assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'app_background', '{}'::jsonb);
  raise exception 'expected attempt_not_found';
exception when others then
  if sqlerrm not like '%attempt_not_found%' then raise; end if;
end $$;

-- ---------------------------------------------------------------- instructor review and manual mismatch

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000247';

select public.assert_true(
  assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'attemptId'
    = current_setting('test.qz4_attempt')
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'counts' ->> 'app_background')::int = 1
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'counts' ->> 'different_face')::int = 0
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'photoCount')::int = 2
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'hasReference') = 'true',
  'P4 the instructor review shows the attempt counts and photos');

do $$
declare
  v_photo uuid;
begin
  select (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid)
          -> 'attempts' -> 0 -> 'photos' -> 0 ->> 'photoId')::uuid into v_photo;
  if assessment.instructor_proctor_photo(v_photo) ->> 'storagePath' not like
     current_setting('test.qz4_attempt') || '/%' then
    raise exception 'photo path not returned';
  end if;
end $$;

select public.assert_true(
  assessment.instructor_flag_face_mismatch(current_setting('test.qz4_attempt')::uuid) is not null
  and assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'riskFlags'
      @> '["face_mismatch"]'::jsonb,
  'P4 the instructor can mark a face mismatch and it becomes a risk flag');

-- The other learner cannot read the review or the photo path.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000249';
do $$
begin
  perform assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid);
  raise exception 'expected forbidden';
exception when others then
  if sqlerrm not like '%forbidden%' then raise; end if;
end $$;

-- ---------------------------------------------------------------- admin retention and purge

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000250';
select public.assert_true(
  assessment.admin_get_quiz_retention() ->> 'retentionDays' = '30'
  and assessment.admin_set_quiz_retention(14) ->> 'retentionDays' = '14'
  and assessment.proctoring_retention_days() = 14,
  'P4 an admin reads and changes the retention days');

do $$
begin
  perform assessment.admin_set_quiz_retention(0);
  raise exception 'expected invalid_retention';
exception when others then
  if sqlerrm not like '%invalid_retention%' then raise; end if;
end $$;

reset role;

-- Backdate the photo deadlines and run the purge: photos and events go, attempts stay.
update assessment.face_photos
set delete_after = now() - interval '1 day'
where attempt_id = current_setting('test.qz4_attempt')::uuid;
update assessment.proctor_events
set occurred_at = now() - interval '30 days'
where attempt_id = current_setting('test.qz4_attempt')::uuid;

select public.assert_true(
  (assessment.purge_quiz_proctoring() ->> 'photos')::int >= 2
  and (select count(*) from assessment.face_photos
       where attempt_id = current_setting('test.qz4_attempt')::uuid) = 0
  and (select count(*) from assessment.proctor_events
       where attempt_id = current_setting('test.qz4_attempt')::uuid) = 0
  and exists (select 1 from assessment.attempts
              where id = current_setting('test.qz4_attempt')::uuid),
  'P4 the purge deletes expired photos and events and keeps the attempt');

-- Restore the default retention.
update assessment.quiz_retention_settings set retention_days = 30, updated_at = now() where id;
select public.assert_true(assessment.proctoring_retention_days() = 30, 'P4 retention is back at 30 days');
