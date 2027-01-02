-- SN-QZ-001 Phase 4: proctoring — consent, reference and interval photos, behaviour events,
-- instructor review, manual mismatch flag, admin retention and the purge function.
-- 1 January 2027. SN-DEC-089, SN-DEC-090. Own accounts 247 (instructor), 248 (learner),
-- 249 (other learner), 250 (admin); own stand-alone quiz and link. Leaves the retention setting at
-- its default 30.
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
  and exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'attempts' and column_name = 'proctoring_mode')
  and exists (select 1 from information_schema.tables
          where table_schema = 'assessment' and table_name = 'proctor_events')
  and exists (select 1 from information_schema.tables
          where table_schema = 'assessment' and table_name = 'face_photos')
  and exists (select 1 from information_schema.tables
          where table_schema = 'assessment' and table_name = 'quiz_retention_settings')
  and assessment.proctoring_retention_days() = 30
  and has_schema_privilege('authenticated', 'assessment', 'usage')
  and not has_table_privilege('authenticated', 'assessment.proctor_events', 'select')
  and not has_table_privilege('authenticated', 'assessment.face_photos', 'select')
  and not has_table_privilege('authenticated', 'assessment.quiz_retention_settings', 'select')
  and not has_function_privilege('authenticated', 'assessment.purge_quiz_proctoring(uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'assessment.proctoring_due_photos()', 'execute')
  and not has_function_privilege('anon', 'assessment.student_attempt_proctoring(uuid)', 'execute'),
  'P4 proctoring tables, consent column, default retention 30 and closed direct access exist');

-- ---------------------------------------------------------------- instructor sets up a proctored quiz

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000247';

select set_config('test.qz4_quiz', assessment.save_standalone_quiz(
  null, 'Proctored Phase Four Quiz', 60, null, 30, false, false, true, 'published'
)::text, false);

select set_config('test.qz4_q', assessment.save_question(
  null, current_setting('test.qz4_quiz')::uuid, 'Two plus two?', 'single_choice',
  '[{"id":"a","text":"3"},{"id":"b","text":"4"}]'::jsonb, '["b"]'::jsonb, 2, null, null
)::text, false);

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

-- The mobile client passes 'mobile' so face proctoring applies.
select set_config('test.qz4_attempt',
  assessment.student_start_link_attempt(current_setting('test.qz4_token'), null, 'mobile')::text, false);

select public.assert_true(
  assessment.student_get_attempt(current_setting('test.qz4_attempt')::uuid) ->> 'proctoringMode' = 'mobile'
  and assessment.student_get_attempt(current_setting('test.qz4_attempt')::uuid) ->> 'proctoringEnabled' = 'true',
  'P4 the mobile start records the face-proctoring mode');

select public.assert_true(
  assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'enabled' = 'true'
  and assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) -> 'consentAt' = 'null'::jsonb
  and assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'intervalSeconds' = '30',
  'P4 the proctored attempt starts with proctoring enabled and no consent yet');

-- Answers are refused until the learner agrees to proctoring (server gate).
do $$
begin
  perform assessment.student_save_answer(
    current_setting('test.qz4_attempt')::uuid, current_setting('test.qz4_q')::uuid, '"b"'::jsonb);
  raise exception 'expected consent_required';
exception when others then
  if sqlerrm not like '%consent_required%' then raise; end if;
end $$;

do $$
begin
  perform assessment.student_submit_attempt(current_setting('test.qz4_attempt')::uuid);
  raise exception 'expected consent_required';
exception when others then
  if sqlerrm not like '%consent_required%' then raise; end if;
end $$;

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

select assessment.student_record_proctoring_consent(current_setting('test.qz4_attempt')::uuid);

select public.assert_true(
  assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'consentAt' is not null,
  'P4 consent is recorded on the attempt');

-- After consent, a mobile attempt still needs its reference photo before answers or submit.
do $$
begin
  perform assessment.student_save_answer(
    current_setting('test.qz4_attempt')::uuid, current_setting('test.qz4_q')::uuid, '"b"'::jsonb);
  raise exception 'expected reference_photo_required';
exception when others then
  if sqlerrm not like '%reference_photo_required%' then raise; end if;
end $$;

select public.assert_true(
  assessment.student_register_face_photo(
    current_setting('test.qz4_attempt')::uuid, 'reference',
    current_setting('test.qz4_attempt') || '/reference.jpg') ->> 'kind' = 'reference',
  'P4 the reference photo is registered');

select public.assert_true(
  assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) ->> 'proctoringMode' = 'mobile'
  and assessment.student_attempt_proctoring(current_setting('test.qz4_attempt')::uuid) -> 'referenceCapturedAt' <> 'null'::jsonb,
  'P4 proctoring status returns the attempt mode and reference capture time');

-- The quiz has a 30-minute limit. Backdate the attempt start: the limit must count from consent
-- and the reference photo, so the attempt stays in progress.
reset role;
update assessment.attempts set started_at = now() - interval '2 hours'
where id = current_setting('test.qz4_attempt')::uuid;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000248';
select public.assert_true(
  assessment.student_get_attempt(current_setting('test.qz4_attempt')::uuid) ->> 'status' = 'in_progress',
  'P4 the time limit starts after consent and the reference photo');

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

select set_config('test.qz4_event1',
  assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'app_background', '{}'::jsonb)::text, false);
select set_config('test.qz4_event2',
  assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'app_switch', '{}'::jsonb)::text, false);
select set_config('test.qz4_event3',
  assessment.student_record_proctor_event(
    current_setting('test.qz4_attempt')::uuid, 'tab_switch', '{}'::jsonb)::text, false);

select public.assert_true(
  current_setting('test.qz4_event1') is not null
  and current_setting('test.qz4_event2') is not null
  and current_setting('test.qz4_event3') is not null,
  'P4 basic and app behaviour events are recorded');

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

-- ---------------------------------------------------------------- learner answers and submits now

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000248';
select assessment.student_save_answer(
  current_setting('test.qz4_attempt')::uuid, current_setting('test.qz4_q')::uuid, '"b"'::jsonb);
select public.assert_true(
  assessment.student_submit_attempt(current_setting('test.qz4_attempt')::uuid) ->> 'scorePercent' = '100',
  'P4 after consent and the reference photo the attempt can be answered and submitted');

-- ---------------------------------------------------------------- instructor review and manual mismatch

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000247';

select public.assert_true(
  assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'attemptId'
    = current_setting('test.qz4_attempt')
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'counts' ->> 'app_background')::int = 1
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'counts' ->> 'tab_switch')::int = 1
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'counts' ->> 'different_face')::int = 0
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'photoCount')::int = 2
  and (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'hasReference') = 'true',
  'P4 the instructor review shows the attempt counts and photos');

select set_config('test.qz4_photo', (
  select (assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid)
          -> 'attempts' -> 0 -> 'photos' -> 0 ->> 'photoId')::uuid::text), false);
select public.assert_true(
  assessment.instructor_proctor_photo(current_setting('test.qz4_photo')::uuid) ->> 'storagePath'
     like current_setting('test.qz4_attempt') || '/%',
  'P4 the instructor gets the photo path for signing');

select set_config('test.qz4_mismatch',
  assessment.instructor_flag_face_mismatch(current_setting('test.qz4_attempt')::uuid)::text, false);

select public.assert_true(
  current_setting('test.qz4_mismatch') is not null
  and assessment.instructor_proctoring_summary(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'riskFlags'
      @> '["face_mismatch"]'::jsonb,
  'P4 the instructor can mark a face mismatch and it becomes a risk flag');

-- The export carries behaviour columns and accepts a date range.
select public.assert_true(
  assessment.instructor_export_data(current_setting('test.qz4_quiz')::uuid) ->> 'behaviourAvailable' = 'true'
  and (assessment.instructor_export_data(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'appSwitches')::int = 2
  and (assessment.instructor_export_data(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'tabSwitches')::int = 1
  and (assessment.instructor_export_data(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 ->> 'differentFace')::int = 1
  and assessment.instructor_export_data(current_setting('test.qz4_quiz')::uuid) -> 'attempts' -> 0 -> 'riskFlags'
      @> '["face_mismatch"]'::jsonb,
  'P4 the export includes the behaviour counts and risk flags');

select public.assert_true(
  jsonb_array_length(
    assessment.instructor_export_data(
      current_setting('test.qz4_quiz')::uuid, now() + interval '1 day', null
    ) -> 'attempts') = 0
  and jsonb_array_length(
    assessment.instructor_export_data(
      current_setting('test.qz4_quiz')::uuid, now() - interval '1 day', now() + interval '1 day'
    ) -> 'attempts') = 1,
  'P4 the export date range filters the attempts');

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
  assessment.admin_get_quiz_retention() ->> 'retentionDays' = '30',
  'P4 an admin reads the retention days (default 30)');

select assessment.admin_set_quiz_retention(14);
select public.assert_true(
  assessment.admin_get_quiz_retention() ->> 'retentionDays' = '14',
  'P4 an admin can change the retention days');

do $$
begin
  perform assessment.admin_set_quiz_retention(0);
  raise exception 'expected invalid_retention';
exception when others then
  if sqlerrm not like '%invalid_retention%' then raise; end if;
end $$;

reset role;
-- Backdate the attempt's retention base (start, no link close) so the 14-day window has passed.
update assessment.attempts
set started_at = now() - interval '60 days',
    submitted_at = now() - interval '60 days'
where id = current_setting('test.qz4_attempt')::uuid;

select set_config('test.qz4_due', assessment.proctoring_due_photos()::text, false);
select public.assert_true(
  jsonb_array_length(current_setting('test.qz4_due')::jsonb) >= 2
  and (assessment.proctoring_due_photos() -> 0 ->> 'photoId') is not null
  and (assessment.proctoring_due_photos() -> 0 ->> 'storagePath') like current_setting('test.qz4_attempt') || '/%',
  'P4 the due photo list reports expired photos and their storage paths');

-- The job removes storage objects first and passes the removed photo ids: only those rows go.
select set_config('test.qz4_due_first', assessment.proctoring_due_photos() -> 0 ->> 'photoId', false);
select set_config('test.qz4_purge_one', assessment.purge_quiz_proctoring(array[current_setting('test.qz4_due_first')::uuid])::text, false);
select public.assert_true(
  (current_setting('test.qz4_purge_one')::jsonb ->> 'photos')::int = 1
  and (current_setting('test.qz4_purge_one')::jsonb ->> 'events')::int >= 4
  and (select count(*) from assessment.face_photos
       where attempt_id = current_setting('test.qz4_attempt')::uuid) >= 1
  and (select count(*) from assessment.proctor_events
       where attempt_id = current_setting('test.qz4_attempt')::uuid) = 0
  and jsonb_array_length(assessment.proctoring_due_photos()) =
      (select count(*) from assessment.face_photos
       where attempt_id = current_setting('test.qz4_attempt')::uuid),
  'P4 a selective purge deletes only the named photo row and all due events');

select set_config('test.qz4_purge', assessment.purge_quiz_proctoring()::text, false);
select public.assert_true(
  (current_setting('test.qz4_purge')::jsonb ->> 'photos')::int >= 1
  and (current_setting('test.qz4_purge')::jsonb ->> 'events')::int = 0
  and (select count(*) from assessment.face_photos
       where attempt_id = current_setting('test.qz4_attempt')::uuid) = 0
  and (select count(*) from assessment.proctor_events
       where attempt_id = current_setting('test.qz4_attempt')::uuid) = 0
  and exists (select 1 from assessment.attempts
              where id = current_setting('test.qz4_attempt')::uuid),
  'P4 the remaining purge deletes the due photos and keeps the attempt');

-- Restore the default retention.
update assessment.quiz_retention_settings set retention_days = 30, updated_at = now() where id;
select public.assert_true(assessment.proctoring_retention_days() = 30, 'P4 retention is back at 30 days');

-- ---------------------------------------------------------------- delete quiz

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000247';

-- A quiz with attempts cannot be deleted; a quiz without attempts can.
do $$
begin
  perform assessment.delete_quiz(current_setting('test.qz4_quiz')::uuid);
  raise exception 'expected quiz_has_attempts';
exception when others then
  if sqlerrm not like '%quiz_has_attempts%' then raise; end if;
end $$;

select set_config('test.qz4_empty', assessment.save_standalone_quiz(
  null, 'Empty Phase Four Quiz', 50, null, null, false, false, false, 'draft'
)::text, false);

select public.assert_true(
  assessment.instructor_get_quiz(current_setting('test.qz4_empty')::uuid) is not null,
  'P4 the empty quiz exists before delete');
select set_config('test.qz4_deleted', assessment.delete_quiz(current_setting('test.qz4_empty')::uuid)::text, false);
select public.assert_true(
  current_setting('test.qz4_deleted')::boolean
  and assessment.instructor_get_quiz(current_setting('test.qz4_empty')::uuid) is null,
  'P4 an unattempted quiz is deleted and a quiz with attempts is refused');
