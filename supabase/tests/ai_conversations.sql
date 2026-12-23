-- SkillNation AI Assistant conversations and feedback (P15-3; SN-FS-AI-001 §4.2, §6, §7,
-- SN-API-001 §3.11 SN-API-150…159, SN-DBD-001 §13.2).
--
-- Covers: the flag gate on conversation creation, enabled-preset requirement, title validation,
-- the unverified-account refusal, anon refusal, owner-only reads and writes (another learner sees
-- nothing and cannot rename, delete, save messages, estimate, give feedback or report), run
-- estimate inputs without prompt text, message persistence and last_message_at, cursor-friendly
-- conversation listing, feedback upsert, report creation, safety event insertion, cancel releasing
-- the hold, and delete removing messages and hiding the conversation. Own accounts (141–145) keep
-- it clear of earlier suites. Leaves feature_ai false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ai_conversations.sql

-- ---------------------------------------------------------------- fixtures
-- Legacy hold arithmetic assumes no daily free grant (P15-7); AI14 in ai_platform.sql covers it.
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000141', 'ai-p153-a@example.test', '{"display_name":"AI P153 A"}'),
  ('00000000-0000-0000-0000-000000000142', 'ai-p153-b@example.test', '{"display_name":"AI P153 B"}'),
  ('00000000-0000-0000-0000-000000000143', 'ai-p153-admin@example.test', '{"display_name":"AI P153 Admin"}'),
  ('00000000-0000-0000-0000-000000000144', 'ai-p153-unverified@example.test', '{"display_name":"AI P153 Unverified"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000141',
  '00000000-0000-0000-0000-000000000142',
  '00000000-0000-0000-0000-000000000143'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000143', 'admin');

-- Own model and text preset for the suite (does not depend on another suite's rows).
insert into ai.models (role, provider, model_id, display_name, context_window, max_output_tokens,
  input_usd_per_million, output_usd_per_million)
values ('fast_text', 'openai', 'gpt-p153-test', 'P153 Fast', 128000, 4000, 0.15, 0.60)
on conflict (role, provider, model_id) do nothing;

insert into ai.presets (key, name, description, icon_key, default_model_role, max_input_tokens,
  max_output_tokens, allowed_attachment_types, min_age, is_enabled, position)
values ('study', 'Study Assistant', 'Explaining topics, study plans and practice questions.', 'spark',
  'fast_text', 16000, 2000, '{}', 13, true, 2)
on conflict (key) do update set
  default_model_role = 'fast_text', max_input_tokens = 16000, max_output_tokens = 2000, is_enabled = true;

select id as p153_study_preset from ai.presets where key = 'study' \gset

-- ---------------------------------------------------------------- flag off: no conversation
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000141';

do $$
begin
  begin
    perform ai.create_conversation('study', 'Blocked while off');
    raise exception 'ASSERT FAILED: a conversation was created while feature_ai is off';
  exception when raise_exception then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
end $$;

-- Anon cannot execute the owner functions.
reset role;
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform ai.create_conversation('study', 'Anon chat');
    raise exception 'ASSERT FAILED: anon created a conversation';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.my_conversation('00000000-0000-0000-0000-000000000001'::uuid);
    raise exception 'ASSERT FAILED: anon read a conversation';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- admin setup: flag, ages, credits
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000143';
select ai.set_control('feature_ai', 'true'::jsonb);
select ai.record_age_details('00000000-0000-0000-0000-000000000141', '1990-01-01', false);
select ai.record_age_details('00000000-0000-0000-0000-000000000142', '1995-05-05', false);
select ai.issue_promotional_credits('00000000-0000-0000-0000-000000000141', 500, 'P15-3 suite grant', 'p153-grant-1');
select ai.issue_promotional_credits('00000000-0000-0000-0000-000000000142', 100, 'P15-3 suite grant B', 'p153-grant-2');
reset role;
-- A seeded preset is disabled for the refusal case below and restored in the cleanup.
update ai.presets set is_enabled = false where key = 'document';

-- ---------------------------------------------------------------- create and validate
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000144';
do $$
begin
  begin
    perform ai.create_conversation('study', 'Unverified chat');
    raise exception 'ASSERT FAILED: an unverified account created a conversation';
  exception when raise_exception then
    if sqlerrm not like 'email_verification_required%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000141';
do $$
begin
  begin
    perform ai.create_conversation('document', 'Disabled preset');
    raise exception 'ASSERT FAILED: a disabled preset created a conversation';
  exception when raise_exception then
    if sqlerrm not like 'preset_disabled%' then raise; end if;
  end;
  begin
    perform ai.create_conversation('study', 'x');
    raise exception 'ASSERT FAILED: a one-character title was accepted';
  exception when sqlstate '22023' then null;
  end;
end $$;

select ai.create_conversation('study', 'First study chat') as conv_one \gset
select ai.create_conversation('study', null) as conv_two \gset
select set_config('test.p153_conv_one', :'conv_one', false);
select set_config('test.p153_conv_two', :'conv_two', false);
select public.assert_true(
  :'conv_one' <> '' and :'conv_two' <> ''
  and (select count(*) = 2 from ai.list_my_conversations(20, null, null))
  and (select count(*) = 0 from ai.list_my_conversations(20, null, null)
       where id not in (:'conv_one'::uuid, :'conv_two'::uuid)),
  'A1 owner creates conversations via the guarded function and lists only their own');

select ai.rename_conversation(:'conv_two', 'Renamed study chat');
select public.assert_true(
  (select title = 'Renamed study chat' from ai.conversations where id = :'conv_two'::uuid),
  'A2 owner renames a conversation');
do $$
begin
  begin
    perform ai.rename_conversation(current_setting('test.p153_conv_two')::uuid, 'x');
    raise exception 'ASSERT FAILED: a one-character rename was accepted';
  exception when sqlstate '22023' then null;
  end;
end $$;

-- ---------------------------------------------------------------- run estimate never exposes the prompt
select public.assert_true(
  (ai.run_estimate(:'conv_one'::uuid, 1000) ? 'presetKey')
  and (ai.run_estimate(:'conv_one'::uuid, 1000) ->> 'presetKey' = 'study')
  and (ai.run_estimate(:'conv_one'::uuid, 1000) ->> 'modelRole' = 'fast_text')
  and (ai.run_estimate(:'conv_one'::uuid, 1000) ->> 'maxOutputTokens' = '2000')
  and not (ai.run_estimate(:'conv_one'::uuid, 1000) ? 'systemPrompt')
  and not (ai.run_estimate(:'conv_one'::uuid, 1000) ? 'prompt'),
  'A3 run estimate returns model and preset limits without prompt text');

-- ---------------------------------------------------------------- ownership: another learner is locked out
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000142';
select public.assert_true(
  (select count(*) = 0 from ai.list_my_conversations(20, null, null))
  and ai.my_conversation(:'conv_one'::uuid) is null
  and (select count(*) = 0 from ai.conversations where id = :'conv_one'::uuid),
  'A4 another learner cannot read the conversation through the function or the table');
do $$
begin
  begin
    perform ai.run_estimate(current_setting('test.p153_conv_one')::uuid, 10);
    raise exception 'ASSERT FAILED: another learner estimated a run on this conversation';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform ai.rename_conversation(current_setting('test.p153_conv_one')::uuid, 'Hijacked');
    raise exception 'ASSERT FAILED: another learner renamed the conversation';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform ai.delete_conversation(current_setting('test.p153_conv_one')::uuid);
    raise exception 'ASSERT FAILED: another learner deleted the conversation';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- messages, run status, feedback, report
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000141';
select ai.begin_run(:'conv_one'::uuid, 10, null) as run_one \gset
select set_config('test.p153_run_one', :'run_one', false);
select ai.save_message(:'conv_one', :'run_one', 'user', 'Explain photosynthesis simply.') as msg_one \gset
select ai.save_message(:'conv_one', :'run_one', 'assistant', 'Plants turn light into food.', 8, false) as msg_two \gset
select public.assert_true(
  (select count(*) = 2 from ai.messages where conversation_id = :'conv_one'::uuid)
  and (select last_message_at is not null from ai.conversations where id = :'conv_one'::uuid)
  and (ai.my_conversation(:'conv_one'::uuid) ->> 'presetKey' = 'study')
  and jsonb_array_length(ai.my_conversation(:'conv_one'::uuid) -> 'messages') = 2
  and jsonb_array_length(ai.my_conversation(:'conv_one'::uuid) -> 'runs') = 1
  and (select count(*) = 2 from ai.conversation_history(:'conv_one'::uuid, 20)),
  'A5 owner saves user and assistant messages and reads them with run status');

do $$
begin
  begin
    perform ai.save_message(current_setting('test.p153_conv_one')::uuid, null, 'system', 'Forged system prompt');
    raise exception 'ASSERT FAILED: a system message was saved';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform ai.save_message(current_setting('test.p153_conv_one')::uuid, null, 'user', '');
    raise exception 'ASSERT FAILED: an empty message was saved';
  exception when sqlstate '22023' then null;
  end;
end $$;

select ai.save_feedback(:'run_one', 'up', 'Clear answer') as feedback_id \gset
select ai.save_feedback(:'run_one', 'down', 'Changed my mind') as feedback_id2 \gset
select public.assert_true(
  :'feedback_id' = :'feedback_id2'
  and (select count(*) = 1 from ai.feedback where run_id = :'run_one'::uuid)
  and (select rating = 'down' and comment = 'Changed my mind' from ai.feedback where run_id = :'run_one'::uuid),
  'A6 feedback is one row per run and learner, and a second vote updates it');

select ai.create_report(:'run_one', 'inaccurate', 'The example was too vague.') as report_id \gset
select public.assert_true(
  (select count(*) = 1 from ai.reports where id = :'report_id'::uuid and status = 'open' and account_id = auth.uid()),
  'A7 the owner reports a response into the open review queue');

select ai.record_safety_event(null, 'input', 'malware_credentials', 'blocked') as safety_id \gset
reset role;
select public.assert_true(
  (select count(*) = 1 from ai.safety_events
   where id = :'safety_id'::uuid and stage = 'input'
     and account_id = '00000000-0000-0000-0000-000000000141'),
  'A8 the owner records a minimal pre-call safety event');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000141';

do $$
begin
  begin
    perform ai.save_feedback(current_setting('test.p153_run_one')::uuid, 'sideways', null);
    raise exception 'ASSERT FAILED: an invalid rating was accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform ai.create_report(current_setting('test.p153_run_one')::uuid, 'x', null);
    raise exception 'ASSERT FAILED: a one-character report category was accepted';
  exception when sqlstate '22023' then null;
  end;
end $$;

-- Another learner cannot feedback, report or attach a safety event to this run.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000142';
do $$
begin
  begin
    perform ai.save_feedback(current_setting('test.p153_run_one')::uuid, 'up', null);
    raise exception 'ASSERT FAILED: another learner rated this run';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform ai.create_report(current_setting('test.p153_run_one')::uuid, 'abuse', 'No');
    raise exception 'ASSERT FAILED: another learner reported this run';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
  begin
    perform ai.record_safety_event(current_setting('test.p153_run_one')::uuid, 'output', 'abuse', 'blocked');
    raise exception 'ASSERT FAILED: another learner attached a safety event to this run';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- cancel releases the hold
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000141';
select public.assert_true(
  (select state = 'held' from ai.credit_holds where run_id = :'run_one'::uuid)
  and ai.my_credit_balance() = 490,
  'A9 the run holds credits before any provider call');
select ai.cancel_run(:'run_one'::uuid);
select public.assert_true(
  (select status = 'cancelled' and credit_charged = 0 from ai.runs where id = :'run_one'::uuid)
  and (select state = 'released' from ai.credit_holds where run_id = :'run_one'::uuid)
  and ai.my_credit_balance() = 500
  and (select count(*) = 1 from ai.credit_entries where run_id = :'run_one'::uuid and kind = 'release'),
  'A10 cancelling an active run releases the hold in full and charges zero');

-- ---------------------------------------------------------------- list order and cursor
select coalesce(last_message_at, created_at) as cursor_at, id as cursor_id
from ai.list_my_conversations(20, null, null) limit 1 \gset
select public.assert_true(
  (select count(*) = 1 from ai.list_my_conversations(20, :'cursor_at'::timestamptz, :'cursor_id'::uuid))
  and (select id = :'conv_one'::uuid from ai.list_my_conversations(20, null, null) limit 1),
  'A11 conversations list newest first and the cursor returns the next page only');

-- ---------------------------------------------------------------- delete removes messages and hides the conversation
select ai.delete_conversation(:'conv_one'::uuid);
select public.assert_true(
  (select count(*) = 0 from ai.messages where conversation_id = :'conv_one'::uuid)
  and (select deleted_at is not null from ai.conversations where id = :'conv_one'::uuid)
  and ai.my_conversation(:'conv_one'::uuid) is null
  and (select count(*) = 1 from ai.list_my_conversations(20, null, null)),
  'A12 deleting a conversation removes its messages and hides it from reads and lists');
do $$
begin
  begin
    perform ai.save_message(current_setting('test.p153_conv_one')::uuid, null, 'user', 'Too late');
    raise exception 'ASSERT FAILED: a message was saved to a deleted conversation';
  exception when others then
    if sqlerrm not like 'not_found%' then raise; end if;
  end;
end $$;

-- ---------------------------------------------------------------- cleanup: close the flag, disable the test preset
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000143';
select ai.set_control('feature_ai', 'false'::jsonb);
select public.assert_true(
  orders.setting_bool('feature_ai', true) = false,
  'A13 the suite closes feature_ai');
reset role;
update ai.presets set is_enabled = true where key in ('study', 'document');
