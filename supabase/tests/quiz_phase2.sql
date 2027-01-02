-- SN-QZ-001 Phase 2: stand-alone quiz, timed link, access code, payment and auto-submit on close.
-- 1 January 2027. SN-DEC-086. Own accounts 244 (instructor), 245 (learner), 246 (other learner);
-- own stand-alone quiz and links. Leaves no shared figure changed.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/quiz_phase2.sql

-- ---------------------------------------------------------------- fixtures

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000244', 'quiz2-instructor@example.test', '{"display_name":"Quiz2 Instructor"}'),
  ('00000000-0000-0000-0000-000000000245', 'quiz2-learner@example.test', '{"display_name":"Quiz2 Learner"}'),
  ('00000000-0000-0000-0000-000000000246', 'quiz2-other@example.test', '{"display_name":"Quiz2 Other"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000245',
  '00000000-0000-0000-0000-000000000246'
);

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('00000000-0000-0000-0000-000000000b44', '00000000-0000-0000-0000-000000000244',
        'quiz-phase2-instructor', 'approved', now());

-- ---------------------------------------------------------------- schema posture

select public.assert_true(
  exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'quiz_links' and column_name = 'access_code_hash')
  and exists (select 1 from information_schema.columns
          where table_schema = 'assessment' and table_name = 'attempts' and column_name = 'link_id')
  and exists (select 1 from information_schema.columns
          where table_schema = 'orders' and table_name = 'orders' and column_name = 'quiz_link_id')
  and not has_table_privilege('authenticated', 'assessment.quiz_links', 'select')
  and not has_table_privilege('authenticated', 'assessment.quiz_link_access', 'select')
  and not has_function_privilege('authenticated', 'assessment.attempt_past_limit(uuid)', 'execute')
  and not has_function_privilege('anon', 'assessment.save_standalone_quiz(uuid,text,int,int,int,boolean,boolean,boolean,text)', 'execute'),
  'P2 quiz link tables, columns and closed internal helpers exist');

-- ---------------------------------------------------------------- instructor authoring

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000244';

select set_config('test.qz2_quiz', assessment.save_standalone_quiz(
  null, 'Stand-alone Phase Two Quiz', 60, null, 30, false, false, false, 'published'
)::text, false);

select public.assert_true(
  assessment.instructor_get_quiz(current_setting('test.qz2_quiz')::uuid) ->> 'scope' = 'standalone'
  and assessment.instructor_get_quiz(current_setting('test.qz2_quiz')::uuid) -> 'courseId' = 'null'::jsonb
  and assessment.instructor_list_quizzes() @> jsonb_build_array(
    jsonb_build_object('quizId', current_setting('test.qz2_quiz'), 'scope', 'standalone')),
  'P2 the instructor owns a stand-alone quiz and lists it');

select set_config('test.qz2_q1', assessment.save_question(
  null, current_setting('test.qz2_quiz')::uuid, 'Two plus two?', 'single_choice',
  '[{"id":"a","text":"3"},{"id":"b","text":"4"}]'::jsonb, '["b"]'::jsonb, 2, null, null
)::text, false);

-- A future-window link first: not open yet.
select set_config('test.qz2_link', assessment.save_quiz_link(
  null, current_setting('test.qz2_quiz')::uuid, now() + interval '1 day', now() + interval '1 day 2 hours',
  1, 'pass1234', true, 500000, 'ngn'
)::text, false);

select public.assert_true(
  assessment.instructor_list_quiz_links(current_setting('test.qz2_quiz')::uuid) @> jsonb_build_array(
    jsonb_build_object('id', current_setting('test.qz2_link'), 'hasAccessCode', true,
                       'paymentRequired', true, 'currency', 'NGN')),
  'P2 the link is stored with a hashed access code, price and currency');

reset role;
select public.assert_true(
  (select access_code_hash = md5('pass1234') from assessment.quiz_links
   where id = current_setting('test.qz2_link')::uuid),
  'P2 the access code is stored as an MD5 hash, not plain text');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000244';

-- Tighten to an open window (starts now, closes in two hours); the code is kept because p_access_code is null.
select assessment.save_quiz_link(
  current_setting('test.qz2_link')::uuid, current_setting('test.qz2_quiz')::uuid,
  null, now() + interval '2 hours', 1, null, true, 500000, 'NGN'
);

-- Read the token while the instructor is the caller (learners cannot list links).
select set_config('test.qz2_token', (
  select l ->> 'token'
  from jsonb_array_elements(assessment.instructor_list_quiz_links(current_setting('test.qz2_quiz')::uuid)) l
  where l ->> 'id' = current_setting('test.qz2_link')
), false);

-- ---------------------------------------------------------------- other account cannot author

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000245';

select public.assert_true(
  assessment.instructor_get_quiz(current_setting('test.qz2_quiz')::uuid) is null,
  'P2 another account cannot open the stand-alone quiz authoring read');

do $$
begin
  begin
    perform assessment.save_quiz_link(
      current_setting('test.qz2_link')::uuid, current_setting('test.qz2_quiz')::uuid,
      null, null, null, null, false, null, null);
    raise exception 'ASSERT FAILED: a learner changed the link';
  exception when others then
    if sqlerrm not like 'forbidden%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- link gates

select public.assert_true(
  assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'windowState' = 'open'
  and assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'requiresCode' = 'true'
  and assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'codeVerified' = 'false'
  and assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'paymentRequired' = 'true'
  and assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'paid' = 'false',
  'P2 an open paid coded link reports each gate to the learner');

do $$
begin
  begin
    perform assessment.student_start_link_attempt(current_setting('test.qz2_token'), null);
    raise exception 'ASSERT FAILED: start passed without the access code';
  exception when others then
    if sqlerrm not like 'access_code_required%' then raise; end if;
  end;
  begin
    perform assessment.student_verify_quiz_code(current_setting('test.qz2_token'), 'wrong-code');
    raise exception 'ASSERT FAILED: a wrong access code was accepted';
  exception when others then
    if sqlerrm not like 'invalid_access_code%' then raise; end if;
  end;
end $$;

select public.assert_true(
  assessment.student_verify_quiz_code(current_setting('test.qz2_token'), 'pass1234'),
  'P2 the correct access code is accepted');

select public.assert_true(
  assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'codeVerified' = 'true',
  'P2 the code verification is remembered for this account');

do $$
begin
  begin
    perform assessment.student_start_link_attempt(current_setting('test.qz2_token'), null);
    raise exception 'ASSERT FAILED: start passed without payment';
  exception when others then
    if sqlerrm not like 'payment_required%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- payment through orders

select set_config('test.qz2_order', (select (orders.create_quiz_order(
  current_setting('test.qz2_link')::uuid, 'quiz-order-key-one'
)).reference), false);

select public.assert_true(
  (select amount_minor = 500000 and currency = 'NGN' and commission_bps = 0
          and course_id is null
          and quiz_link_id = current_setting('test.qz2_link')::uuid
          and state = 'created'
     from orders.orders where reference = current_setting('test.qz2_order')),
  'P2 the quiz order snapshots the link price with zero commission');

select public.assert_true(
  (select (orders.create_quiz_order(
    current_setting('test.qz2_link')::uuid, 'quiz-order-key-one')).reference)
    = current_setting('test.qz2_order'),
  'P2 a repeated idempotency key returns the same quiz order');

reset role;

insert into payments.provider_events
  (id, provider, event_type, provider_reference, payload, payload_hash, signature_valid)
values
  ('00000000-0000-0000-0000-00000000e201', 'paystack', 'charge.success',
   current_setting('test.qz2_order'), '{}'::jsonb, repeat('a', 64), true);

select public.assert_true(
  payments.fulfil_order('00000000-0000-0000-0000-00000000e201', 'success', 500000, 'NGN', 'card', now()) = 'fulfilled',
  'P2 a successful payment fulfils the quiz order');

select public.assert_true(
  (select state = 'fulfilled' and provider_status = 'success' and paid_at is not null
     from orders.orders where reference = current_setting('test.qz2_order'))
  and exists (
    select 1 from ledger.entries en
    join orders.orders o on o.id = en.order_id
    where o.reference = current_setting('test.qz2_order')
      and en.entry_type = 'commission' and en.direction = 'credit' and en.amount_minor = 500000
  ),
  'P2 fulfilment moves the order to fulfilled and credits the platform commission');

select public.assert_true(
  payments.fulfil_order('00000000-0000-0000-0000-00000000e201', 'success', 500000, 'NGN', 'card', now()) = 'settled',
  'P2 a replay of the paid quiz event returns settled');

-- ---------------------------------------------------------------- attempt after payment

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000245';

select public.assert_true(
  assessment.quiz_link_for_student(current_setting('test.qz2_token')) ->> 'paid' = 'true',
  'P2 the link is marked paid after fulfilment');

select set_config('test.qz2_attempt', assessment.student_start_link_attempt(
  current_setting('test.qz2_token'), null
)::text, false);

select public.assert_true(
  assessment.student_get_attempt(current_setting('test.qz2_attempt')::uuid) ->> 'status' = 'in_progress'
  and jsonb_array_length(assessment.student_get_attempt(current_setting('test.qz2_attempt')::uuid) -> 'questions') = 1
  and not (assessment.student_get_attempt(current_setting('test.qz2_attempt')::uuid) -> 'questions' -> 0 ? 'correctOptionIds'),
  'P2 a paid, verified learner starts the attempt and sees no answers');

select assessment.student_save_answer(
  current_setting('test.qz2_attempt')::uuid, current_setting('test.qz2_q1')::uuid, '"b"'::jsonb);

select public.assert_true(
  assessment.student_submit_attempt(current_setting('test.qz2_attempt')::uuid) ->> 'scorePercent' = '100'
  and assessment.student_submit_attempt(current_setting('test.qz2_attempt')::uuid) ->> 'passed' = 'true',
  'P2 the stand-alone attempt is graded on submit');

do $$
begin
  begin
    perform assessment.student_start_link_attempt(current_setting('test.qz2_token'), null);
    raise exception 'ASSERT FAILED: a second attempt passed the link limit of one';
  exception when others then
    if sqlerrm not like 'attempt_limit_reached%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- closing time auto-submits

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000244';

select set_config('test.qz2_link_free', assessment.save_quiz_link(
  null, current_setting('test.qz2_quiz')::uuid, null, now() + interval '1 hour',
  null, '', false, null, null
)::text, false);

select set_config('test.qz2_token_free', (
  select l ->> 'token'
  from jsonb_array_elements(assessment.instructor_list_quiz_links(current_setting('test.qz2_quiz')::uuid)) l
  where l ->> 'id' = current_setting('test.qz2_link_free')
), false);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000246';

select set_config('test.qz2_attempt2', assessment.student_start_link_attempt(
  current_setting('test.qz2_token_free'), null
)::text, false);

select assessment.student_save_answer(
  current_setting('test.qz2_attempt2')::uuid, current_setting('test.qz2_q1')::uuid, '"b"'::jsonb);

reset role;
update assessment.quiz_links set opens_at = null, closes_at = now() - interval '1 minute'
where id = current_setting('test.qz2_link_free')::uuid;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000246';

select public.assert_true(
  assessment.student_get_attempt(current_setting('test.qz2_attempt2')::uuid) ->> 'status' = 'timed_out'
  and assessment.student_get_attempt(current_setting('test.qz2_attempt2')::uuid) ->> 'scorePercent' = '100',
  'P2 an attempt still open when the link closes is graded as timed_out with the answers given');

do $$
begin
  begin
    perform assessment.student_save_answer(
      current_setting('test.qz2_attempt2')::uuid, current_setting('test.qz2_q1')::uuid, '"a"'::jsonb);
    raise exception 'ASSERT FAILED: an answer was saved after the link closed';
  exception when others then
    if sqlerrm not like 'attempt_closed%' then raise; end if;
  end;
end $$;

select public.assert_true(
  assessment.quiz_link_for_student(current_setting('test.qz2_token_free')) ->> 'windowState' = 'closed',
  'P2 a closed link reports the closed window');

do $$
begin
  begin
    perform assessment.student_start_link_attempt(current_setting('test.qz2_token_free'), null);
    raise exception 'ASSERT FAILED: a closed link started an attempt';
  exception when others then
    if sqlerrm not like 'quiz_closed%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- instructor reads the stand-alone attempts

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000244';

select public.assert_true(
  jsonb_array_length(assessment.instructor_list_attempts(current_setting('test.qz2_quiz')::uuid)) = 2
  and jsonb_array_length(assessment.instructor_export_data(current_setting('test.qz2_quiz')::uuid) -> 'attempts') = 2
  and assessment.instructor_export_data(current_setting('test.qz2_quiz')::uuid) ->> 'scope' = 'standalone',
  'P2 the instructor lists and exports the stand-alone attempts');

-- Revoking a link stops new starts and hides the link.
select assessment.revoke_quiz_link(current_setting('test.qz2_link_free')::uuid);

select public.assert_true(
  assessment.quiz_link_for_student(current_setting('test.qz2_token_free')) is null,
  'P2 a revoked link is no longer visible to learners');

-- A quiz with an order (even unpaid) cannot be deleted; the link cascade would break the order.
select set_config('test.qz2_quiz_ordered', assessment.save_standalone_quiz(
  null, 'Ordered Phase Two Quiz', 60, null, null, false, false, false, 'published'
)::text, false);
select set_config('test.qz2_link_ordered', assessment.save_quiz_link(
  null, current_setting('test.qz2_quiz_ordered')::uuid, null, now() + interval '1 hour',
  null, null, true, 500000, 'NGN'
)::text, false);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000246';
select orders.create_quiz_order(
  current_setting('test.qz2_link_ordered')::uuid, 'quiz-order-key-two'
);

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000244';
do $$
begin
  perform assessment.delete_quiz(current_setting('test.qz2_quiz_ordered')::uuid);
  raise exception 'ASSERT FAILED: a quiz with an order was deleted';
exception when others then
  if sqlerrm not like '%quiz_has_orders%' then raise; end if;
end $$;
