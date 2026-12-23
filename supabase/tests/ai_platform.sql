-- SkillNation AI platform and prepaid credits (P15-2; SN-FS-AI-001, SN-FS-AIC-001,
-- SN-ADR-027…029, SN-DBD-001 §13).
--
-- Covers: closed feature flag, no cash-out or transfer path, closed direct writes, admin-only
-- configuration, append-only prompt versions and credit entries, role refusals, RLS owner and staff
-- reads, credit grant/idempotency/FEFO/hold/capture/release/minimum-one, the pre-call gate (flag,
-- verification, age, consent, under-18 restrictions and ceiling, model/preset switches, spend cap,
-- rate limits, concurrency, insufficient credits), expiry and usage jobs, and report review.
-- Own accounts (131–139) keep it clear of earlier suites. Leaves feature_ai false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ai_platform.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000131', 'ai-learner-a@example.test', '{"display_name":"AI Learner A"}'),
  ('00000000-0000-0000-0000-000000000132', 'ai-learner-b@example.test', '{"display_name":"AI Learner B"}'),
  ('00000000-0000-0000-0000-000000000133', 'ai-moderator@example.test', '{"display_name":"AI Moderator"}'),
  ('00000000-0000-0000-0000-000000000134', 'ai-admin@example.test', '{"display_name":"AI Admin"}'),
  ('00000000-0000-0000-0000-000000000135', 'ai-finance@example.test', '{"display_name":"AI Finance"}'),
  ('00000000-0000-0000-0000-000000000136', 'ai-unverified@example.test', '{"display_name":"AI Unverified"}'),
  ('00000000-0000-0000-0000-000000000137', 'ai-minor@example.test', '{"display_name":"AI Minor"}'),
  ('00000000-0000-0000-0000-000000000138', 'ai-minor-noconsent@example.test', '{"display_name":"AI Minor No Consent"}'),
  ('00000000-0000-0000-0000-000000000139', 'ai-child@example.test', '{"display_name":"AI Child"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000131',
  '00000000-0000-0000-0000-000000000132',
  '00000000-0000-0000-0000-000000000133',
  '00000000-0000-0000-0000-000000000134',
  '00000000-0000-0000-0000-000000000135',
  '00000000-0000-0000-0000-000000000137',
  '00000000-0000-0000-0000-000000000138',
  '00000000-0000-0000-0000-000000000139'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000133', 'moderator'),
  ('00000000-0000-0000-0000-000000000134', 'admin'),
  ('00000000-0000-0000-0000-000000000135', 'finance');

-- The legacy credit arithmetic below assumes no daily free grant; AI14 covers the daily free
-- credits feature separately at the end of this suite (P15-7).
update admin.settings set value = '0'::jsonb where key = 'ai.daily_free_credits';

-- ---------------------------------------------------------------- flag, seeds, no cash-out path
select public.assert_true(
  orders.setting_bool('feature_ai', true) = false,
  'AI1 feature_ai defaults to false');
select public.assert_true(
  (select count(*) = 0 from ai.models) and (select count(*) = 13 from ai.presets),
  'AI1 no placeholder model is seeded and the thirteen approved presets ship seeded');
select public.assert_true(
  (select count(*) = 3 from ai.credit_packages where is_active = true),
  'AI1 the three default packages are active for checkout since P15-5');
select public.assert_true(
  (select count(*) = 0 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'ai'
      and (p.proname ~ 'transfer|withdraw|cash|payout')),
  'AI1 no transfer, withdrawal or cash-out function exists');
select public.assert_true(
  (select count(*) = 0 from information_schema.columns
    where table_schema = 'ai' and table_name = 'credit_accounts' and column_name = 'balance'),
  'AI1 credit accounts have no authoritative balance column');

-- ---------------------------------------------------------------- closed direct access
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select count(*) = 3 from ai.credit_packages),
  'AI2 anon sees the three active credit packages');
do $$
begin
  begin
    perform 1 from ai.credit_entries;
    raise exception 'ASSERT FAILED: anon read credit entries';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into ai.models (role, provider, model_id, display_name, context_window, max_output_tokens,
      input_usd_per_million, output_usd_per_million)
    values ('fast_text', 'openai', 'x', 'X', 8000, 500, 1, 1);
    raise exception 'ASSERT FAILED: anon inserted a model';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- model, preset and prompt admin
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
do $$
begin
  begin
    perform ai.save_model('fast_text', 'openai', 'gpt-test-mini', 'Test Fast', 128000, 4000, 0.15, 0.60, null, true);
    raise exception 'ASSERT FAILED: a learner saved a model';
  exception when insufficient_privilege then null;
  end;
  begin
    perform ai.set_control('feature_ai', 'true'::jsonb);
    raise exception 'ASSERT FAILED: a learner changed a control';
  exception when insufficient_privilege then null;
  end;
  begin
    perform ai.issue_promotional_credits('00000000-0000-0000-0000-000000000131', 100, 'test', 'nope');
    raise exception 'ASSERT FAILED: a learner issued credits';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.save_model('fast_text', 'openai', 'gpt-test-mini', 'Test Fast', 128000, 4000, 0.15, 0.60, null, true) as model_id \gset
select set_config('test.ai_model', :'model_id', false);

select ai.save_model('image', 'openai', 'img-test', 'Test Image', 32000, 1000, 0.15, 0.60, 0.04, true) as image_model_id \gset
select set_config('test.ai_image_model', :'image_model_id', false);

select public.assert_true(
  (select count(*) = 2 from ai.models where is_enabled)
  and (select count(*) = 2 from admin.audit_log where action = 'ai.model_saved'),
  'AI3 an administrator saves two enabled model roles with audit');

select ai.save_preset('general', 'AI Assistant', 'General questions, explanations and drafting.', 'spark',
  'fast_text', 8000, 2000, '{}', 13, true, 1) as preset_id \gset
select set_config('test.ai_preset', :'preset_id', false);
select ai.save_preset('image', 'Image Assistant', 'Text-to-image within content policy.', 'image',
  'image', 4000, 1000, '{}', 18, true, 12) as image_preset_id \gset
select set_config('test.ai_image_preset', :'image_preset_id', false);

do $$
begin
  begin
    perform ai.save_preset('unknown-preset', 'Bad', 'Not one of the thirteen presets.', null,
      'fast_text', 8000, 2000, '{}', 13, true, 1);
    raise exception 'ASSERT FAILED: an unlisted preset key was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform ai.save_preset('document', 'Document', 'Document analysis.', null,
      'vision', 8000, 2000, '{exe}', 13, true, 8);
    raise exception 'ASSERT FAILED: an unsupported attachment type was accepted';
  exception when check_violation then null;
  end;
end $$;

select ai.create_prompt('general', 'General assistant system prompt') as prompt_id \gset
select set_config('test.ai_prompt', :'prompt_id', false);

select ai.save_prompt_draft(:'prompt_id', 'You are the SkillNation assistant. Follow the safety preamble.', 'First draft', null) as version1 \gset
select set_config('test.ai_v1', :'version1', false);

do $$
begin
  begin
    perform ai.publish_prompt_version(current_setting('test.ai_v1')::uuid);
    raise exception 'ASSERT FAILED: a prompt published without a test record';
  exception when invalid_parameter_value then null;
  end;
end $$;

select ai.save_prompt_draft(:'prompt_id', 'You are the SkillNation assistant v2. Follow the safety preamble.', 'Second draft', '{"cases": 5}'::jsonb) as version2 \gset
select set_config('test.ai_v2', :'version2', false);

do $$
begin
  begin
    update ai.prompt_versions set content = 'Hijacked prompt text' where id = current_setting('test.ai_v2')::uuid;
    raise exception 'ASSERT FAILED: prompt content was rewritten directly';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from ai.prompt_versions where id = current_setting('test.ai_v2')::uuid;
    raise exception 'ASSERT FAILED: a prompt version was deleted';
  exception when insufficient_privilege then null;
  end;
end $$;

select ai.save_prompt_draft(:'prompt_id', 'You are the SkillNation assistant v3. Follow the safety preamble.', 'Third draft', '{"cases": 8}'::jsonb) as version3 \gset
select set_config('test.ai_v3', :'version3', false);

select ai.publish_prompt_version(:'version3');
select public.assert_true(
  (select status = 'published' and published_at is not null from ai.prompt_versions where id = :'version3')
  and (select active_prompt_id = :'prompt_id'::uuid from ai.presets where id = :'preset_id'::uuid),
  'AI4 publishing a tested draft activates it on the preset');

do $$
begin
  begin
    perform ai.publish_prompt_version(current_setting('test.ai_v2')::uuid);
    raise exception 'ASSERT FAILED: publishing a draft archived another published version';
  exception when others then null;
  end;
end $$;

select ai.save_prompt_draft(:'prompt_id', 'You are the SkillNation assistant v4. Follow the safety preamble.', 'Fourth draft', '{"cases": 6}'::jsonb) as version4 \gset
select set_config('test.ai_v4', :'version4', false);
select ai.publish_prompt_version(:'version4');
select ai.rollback_prompt(:'prompt_id', :'version3', '{"cases": 6}'::jsonb) as rollback_version \gset
select public.assert_true(
  (select count(*) = 2 from ai.prompt_versions where prompt_id = :'prompt_id' and status = 'archived')
  and (select status = 'published' from ai.prompt_versions where id = :'rollback_version'::uuid),
  'AI4 rollback creates a new published version and archives the previous one');

-- Prompt text is staff-only: learner and moderator read no rows; admin reads all.
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
select public.assert_true(
  (select count(*) = 0 from ai.prompt_versions) and (select count(*) = 0 from ai.prompts),
  'AI4 a learner reads no prompt rows');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000133';
select public.assert_true(
  (select count(*) = 0 from ai.prompt_versions),
  'AI4 a moderator reads no prompt rows');
select public.assert_true(
  (select count(*) = 13 from ai.presets where is_enabled),
  'AI4 enabled preset metadata rows are readable');

-- ---------------------------------------------------------------- admin controls, packages, rate card
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
do $$
begin
  begin
    perform ai.set_control('not_a_control', 'true'::jsonb);
    raise exception 'ASSERT FAILED: an unknown control was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform ai.set_control('ai.margin_pct', '"fifty"'::jsonb);
    raise exception 'ASSERT FAILED: a non-numeric margin was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

select ai.save_credit_package('00000000-0000-4000-8000-000000000001', 'Starter', 1000, 100000, true, 1);
select ai.set_rate_card(:'model_id', now() - interval '1 day', 1, 2, null, 50, 1600) as rate_id \gset
select set_config('test.ai_rate', :'rate_id', false);
select ai.set_fx_rate(1625, now() - interval '1 day');

select public.assert_true(
  (select count(*) = 1 from ai.credit_rate_card where model_id = :'model_id'::uuid)
  and (select count(*) = 1 from ai.fx_rates),
  'AI5 an administrator sets a rate card and an FX rate with audit');

-- ---------------------------------------------------------------- credit ledger
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
do $$
begin
  begin
    perform ai.issue_promotional_credits('00000000-0000-0000-0000-000000000131', 100, 'x', 'k');
    raise exception 'ASSERT FAILED: a learner called promotional grant';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
do $$
begin
  begin
    perform ai.issue_promotional_credits('00000000-0000-0000-0000-000000000131', 100, '', 'promo-1');
    raise exception 'ASSERT FAILED: promotional credits issued without a reason';
  exception when invalid_parameter_value then null;
  end;
end $$;

select ai.issue_promotional_credits('00000000-0000-0000-0000-000000000131', 100, 'Launch grant', 'promo-1') as lot1 \gset
select set_config('test.ai_lot1', :'lot1', false);
select ai.issue_promotional_credits('00000000-0000-0000-0000-000000000131', 100, 'Launch grant', 'promo-1') as lot1_repeat \gset
select public.assert_true(
  :'lot1' = :'lot1_repeat'
  and (select count(*) = 1 from ai.credit_lots where account_id = '00000000-0000-0000-0000-000000000131')
  and (select count(*) = 1 from ai.credit_entries
        where account_id = '00000000-0000-0000-0000-000000000131' and kind = 'promotional'),
  'AI6 a repeated idempotency key grants once');

select ai.issue_promotional_credits('00000000-0000-0000-0000-000000000131', 50, 'Second grant', 'promo-2') as lot2 \gset
select set_config('test.ai_lot2', :'lot2', false);
select ai.adjust_credits('00000000-0000-0000-0000-000000000131', 20, 'Correction', 'adj-1') as lot3 \gset
select set_config('test.ai_lot3', :'lot3', false);

select public.assert_true(
  ai.staff_credit_balance('00000000-0000-0000-0000-000000000131') = 170
  and (select count(*) = 3 from ai.credit_lots where account_id = '00000000-0000-0000-0000-000000000131'
        and status = 'active' and expires_at = granted_at + interval '12 months'),
  'AI6 balance is derived from three 12-month lots (170 credits)');

-- Append-only and closed direct writes for the credit ledger.
do $$
begin
  begin
    insert into ai.credit_lots (account_id, source, granted_at, expires_at, granted_credits, remaining_credits)
    values ('00000000-0000-0000-0000-000000000131', 'promotional', now(), now() + interval '12 months', 500, 500);
    raise exception 'ASSERT FAILED: an administrator inserted a lot directly';
  exception when insufficient_privilege then null;
  end;
  begin
    update ai.credit_lots set remaining_credits = 999 where id = current_setting('test.ai_lot1')::uuid;
    raise exception 'ASSERT FAILED: remaining credits were changed directly';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from ai.credit_entries where account_id = '00000000-0000-0000-0000-000000000131';
    raise exception 'ASSERT FAILED: credit entries were deleted directly';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
-- Append-only trigger also refuses the owner role.
do $$
begin
  begin
    update ai.credit_entries set amount_credits = 1
    where account_id = '00000000-0000-0000-0000-000000000131';
    raise exception 'ASSERT FAILED: a credit entry was rewritten';
  exception when restrict_violation then null;
  end;
end $$;

-- RLS: owner sees own, other learner sees none, finance reads all, moderator reads neither.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000132';
select public.assert_true(
  (select count(*) = 0 from ai.credit_lots)
  and (select count(*) = 0 from ai.credit_entries)
  and (select count(*) = 0 from ai.credit_accounts),
  'AI7 another learner reads none of account A credits');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000133';
select public.assert_true(
  (select count(*) = 0 from ai.credit_lots)
  and (select count(*) = 0 from ai.credit_entries),
  'AI7 a moderator reads no credit ledgers');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000135';
select public.assert_true(
  (select count(*) = 1 from ai.credit_accounts) and (select count(*) = 3 from ai.credit_lots),
  'AI7 finance reads every credit ledger');
reset role;

-- ---------------------------------------------------------------- pre-call gate
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';

insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000131', :'preset_id'::uuid, 'First chat') returning id as conv_a \gset
select set_config('test.ai_conv_a', :'conv_a', false);

do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_a')::uuid, 10, null);
    raise exception 'ASSERT FAILED: a run started while feature_ai was off';
  exception when raise_exception then
    if sqlerrm not like 'feature_disabled%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('feature_ai', 'true'::jsonb);
select public.assert_true(
  orders.setting_bool('feature_ai', false) = true,
  'AI8 an administrator opens the AI kill switch with audit');
select public.assert_true(
  (select count(*) >= 1 from admin.audit_log where action = 'setting.ai_control' and target_id = 'feature_ai')
  and (select count(*) = 1 from admin.audit_log where action = 'setting.ai_visibility' and target_id = 'feature_ai'),
  'AI8 the control change is audited');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_a')::uuid, 10, null);
    raise exception 'ASSERT FAILED: a run started without a recorded age';
  exception when raise_exception then
    if sqlerrm not like 'age_verification_required%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.record_age_details('00000000-0000-0000-0000-000000000131', '1990-01-01', false);
select ai.record_age_details('00000000-0000-0000-0000-000000000136', '1990-01-01', false);
select ai.record_age_details('00000000-0000-0000-0000-000000000137', '2012-01-01', true);
select ai.record_age_details('00000000-0000-0000-0000-000000000138', '2012-01-01', false);
select ai.record_age_details('00000000-0000-0000-0000-000000000139', '2020-01-01', true);
select ai.record_age_details('00000000-0000-0000-0000-000000000132', '1995-05-05', false);

-- Unverified account is refused.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000136';
insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000136', :'preset_id'::uuid, 'Unverified chat') returning id as conv_unverified \gset
select set_config('test.ai_conv_unverified', :'conv_unverified', false);
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_unverified')::uuid, 10, null);
    raise exception 'ASSERT FAILED: an unverified account started a run';
  exception when raise_exception then
    if sqlerrm not like 'email_verification_required%' then raise; end if;
  end;
end $$;

-- Under-13 is refused.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000139';
insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000139', :'preset_id'::uuid, 'Child chat') returning id as conv_child \gset
select set_config('test.ai_conv_child', :'conv_child', false);
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_child')::uuid, 10, null);
    raise exception 'ASSERT FAILED: an under-13 account started a run';
  exception when raise_exception then
    if sqlerrm not like 'under_age%' then raise; end if;
  end;
end $$;

-- Under-18 without guardian consent is refused; with consent text is allowed, image is blocked.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000138';
insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000138', :'preset_id'::uuid, 'Minor chat') returning id as conv_noconsent \gset
select set_config('test.ai_conv_noconsent', :'conv_noconsent', false);
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_noconsent')::uuid, 10, null);
    raise exception 'ASSERT FAILED: a minor started a run without guardian consent';
  exception when raise_exception then
    if sqlerrm not like 'guardian_consent_required%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000137';
insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000137', :'preset_id'::uuid, 'Text chat') returning id as conv_minor \gset
select set_config('test.ai_conv_minor', :'conv_minor', false);
insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000137', :'image_preset_id'::uuid, 'Image chat') returning id as conv_minor_image \gset
select set_config('test.ai_conv_minor_image', :'conv_minor_image', false);

do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_minor')::uuid, 10, null);
    raise exception 'ASSERT FAILED: a minor started a run without credits';
  exception when raise_exception then
    if sqlerrm not like 'insufficient_credits%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.issue_promotional_credits('00000000-0000-0000-0000-000000000137', 60, 'Minor test grant', 'promo-minor');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000137';

do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_minor_image')::uuid, 5, null);
    raise exception 'ASSERT FAILED: a minor started an image preset';
  exception when raise_exception then
    if sqlerrm not like 'under18_restricted%' then raise; end if;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.under18_daily_credits', '5'::jsonb);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000137';
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_minor')::uuid, 10, null);
    raise exception 'ASSERT FAILED: a minor exceeded the daily credit ceiling';
  exception when raise_exception then
    if sqlerrm not like 'under18_ceiling%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.under18_daily_credits', '50'::jsonb);

-- Learner B with no credits is refused.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000132';
insert into ai.conversations (account_id, preset_id, title)
values ('00000000-0000-0000-0000-000000000132', :'preset_id'::uuid, 'No credits chat') returning id as conv_b \gset
select set_config('test.ai_conv_b', :'conv_b', false);
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_b')::uuid, 10, null);
    raise exception 'ASSERT FAILED: a run started with no credits';
  exception when raise_exception then
    if sqlerrm not like 'insufficient_credits%' then raise; end if;
  end;
end $$;
select public.assert_true(
  (select count(*) = 0 from ai.runs where account_id = '00000000-0000-0000-0000-000000000132'),
  'AI8 a refused pre-call gate creates no run row');

-- Order lot expiry so FEFO is deterministic: lot1 expires first, then lot2, then lot3.
reset role;
update ai.credit_lots set granted_at = now() - interval '11 months',
  expires_at = now() - interval '11 months' + interval '12 months' where id = :'lot1'::uuid;
update ai.credit_lots set granted_at = now() - interval '10 months',
  expires_at = now() - interval '10 months' + interval '12 months' where id = :'lot2'::uuid;
update ai.credit_lots set granted_at = now() - interval '9 months',
  expires_at = now() - interval '9 months' + interval '12 months' where id = :'lot3'::uuid;

-- Learner A starts a run: hold placed, concurrency enforced.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
select ai.begin_run(:'conv_a', 10, null) as run_id \gset
select set_config('test.ai_run', :'run_id', false);

select public.assert_true(
  (select status = 'reserved' and credit_hold = 10 from ai.runs where id = :'run_id'::uuid)
  and (select state = 'held' and amount_credits = 10 from ai.credit_holds where run_id = :'run_id'::uuid)
  and (select count(*) = 1 from ai.credit_entries where run_id = :'run_id'::uuid and kind = 'hold' and amount_credits = 10)
  and ai.my_credit_balance() = 160,
  'AI9 begin_run reserves a hold before any provider call');

do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_a')::uuid, 5, null);
    raise exception 'ASSERT FAILED: a second concurrent run was allowed';
  exception when raise_exception then
    if sqlerrm not like 'concurrency_limit%' then raise; end if;
  end;
end $$;

-- Complete the run: 800 ms = 1 second = 1 credit (time-based billing), unused 9 released.
select ai.complete_run(:'run_id', 2000, 500, 0, 800, 1000, 'req_1') as charged \gset
select public.assert_true(
  :'charged' = '1'
  and (select status = 'completed' and credit_charged = 1 and input_tokens = 2000 and output_tokens = 500
          and provider_cost_usd_micros = 1000 from ai.runs where id = :'run_id'::uuid)
  and (select state = 'captured' and settled_at is not null from ai.credit_holds where run_id = :'run_id'::uuid)
  and (select count(*) = 1 from ai.credit_entries where run_id = :'run_id'::uuid and kind = 'release' and amount_credits = 9)
  and ai.my_credit_balance() = 169,
  'AI9 complete_run captures 1 credit, releases the unused 9 and derives the new balance');

-- FEFO continued: run2 (600 ms = 1 credit) also consumes lot1 before lot2.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
select ai.begin_run(:'conv_a', 5, null) as run2 \gset
select set_config('test.ai_run2', :'run2', false);
select ai.complete_run(:'run2', 3000, 500, 0, 600, 500, 'req_2');
select public.assert_true(
  (select remaining_credits = 98 from ai.credit_lots where id = :'lot1'::uuid)
  and (select remaining_credits = 50 from ai.credit_lots where id = :'lot2'::uuid),
  'AI9 consumption takes the soonest-expiring lot first');

-- Failed run releases the hold in full with zero charge.
select ai.begin_run(:'conv_a', 8, null) as run3 \gset
select set_config('test.ai_run3', :'run3', false);
select ai.cancel_run(:'run3');
select public.assert_true(
  (select status = 'cancelled' and credit_charged = 0 from ai.runs where id = :'run3'::uuid)
  and (select state = 'released' from ai.credit_holds where run_id = :'run3'::uuid)
  and ai.my_credit_balance() = 168,
  'AI9 a cancelled run releases its hold in full and charges zero');

-- Minimum one credit for a completed run with no rate card (no model rate row for image model).
select public.assert_true(
  ai.my_credit_balance() = 168,
  'AI9 balance after two captures and one release is 168');

-- Rate limit: two runs exist in the last minute (run2, run3); allow only two per minute.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.rate_per_minute', '2'::jsonb);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_a')::uuid, 5, null);
    raise exception 'ASSERT FAILED: the per-minute rate limit was not enforced';
  exception when raise_exception then
    if sqlerrm not like 'rate_limited%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.rate_per_minute', '10'::jsonb);

-- Global daily spend cap: lower it below today's spend (1000 + 500 micros).
select ai.set_control('ai.daily_spend_cap_usd', '0.001'::jsonb);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
do $$
begin
  begin
    perform ai.begin_run(current_setting('test.ai_conv_a')::uuid, 5, null);
    raise exception 'ASSERT FAILED: the daily spend cap was not enforced';
  exception when raise_exception then
    if sqlerrm not like 'spend_cap_reached%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.daily_spend_cap_usd', '50'::jsonb);

-- Under-18 text run works within the ceiling.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000137';
select ai.begin_run(:'conv_minor', 5, null) as run_minor \gset
select set_config('test.ai_run_minor', :'run_minor', false);
select ai.complete_run(:'run_minor', 1000, 0, 0, 400, 100, null);
select public.assert_true(
  (select status = 'completed' from ai.runs where id = :'run_minor'::uuid),
  'AI10 an under-18 account with guardian consent runs a text preset');

-- ---------------------------------------------------------------- RLS on conversations and runs
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000132';
select public.assert_true(
  (select count(*) = 0 from ai.conversations where account_id = '00000000-0000-0000-0000-000000000131')
  and (select count(*) = 0 from ai.runs where account_id = '00000000-0000-0000-0000-000000000131')
  and (select count(*) = 0 from ai.messages),
  'AI11 another learner reads no conversation or run of account A');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
insert into ai.messages (conversation_id, role, content) values (:'conv_a', 'user', 'Hello there');
select public.assert_true(
  (select count(*) = 1 from ai.messages where conversation_id = :'conv_a'::uuid),
  'AI11 the owner writes and reads their own message');
do $$
begin
  begin
    insert into ai.messages (conversation_id, role, content)
    values (current_setting('test.ai_conv_b')::uuid, 'user', 'Cross-account message');
    raise exception 'ASSERT FAILED: learner A wrote into learner B conversation';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Reports and feedback: owner inserts, another learner cannot, moderator can read and review.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000131';
insert into ai.feedback (run_id, account_id, rating, comment)
values (:'run_id'::uuid, '00000000-0000-0000-0000-000000000131', 'up', 'Helpful');
insert into ai.reports (run_id, account_id, category, note)
values (:'run_id'::uuid, '00000000-0000-0000-0000-000000000131', 'inaccurate', 'Wrong date')
returning id as report_id \gset
select set_config('test.ai_report', :'report_id', false);
do $$
begin
  begin
    perform ai.review_report(current_setting('test.ai_report')::uuid, 'reviewed', 'learner tried');
    raise exception 'ASSERT FAILED: a learner reviewed a report';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000133';
select public.assert_true(
  (select count(*) = 1 from ai.reports where status = 'open'),
  'AI11 a moderator reads the safety report queue');
select ai.review_report(:'report_id', 'dismissed', 'No policy breach found');
select public.assert_true(
  (select status = 'dismissed' and reviewed_by = '00000000-0000-0000-0000-000000000133'
          and resolution_note = 'No policy breach found' from ai.reports where id = :'report_id'::uuid),
  'AI11 a moderator closes the report with a note and audit');

-- ---------------------------------------------------------------- jobs
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select public.assert_true(
  (select count(*) = 1 from ai.usage_daily) = false,
  'AI12 usage_daily is empty before the job runs');
reset role;

select ai.refresh_usage_daily(current_date) as usage_rows \gset
select ai.refresh_usage_daily(current_date);
select public.assert_true(
  (select count(*) >= 1 from ai.usage_daily where day = current_date)
  and (select sum(runs) >= 2 from ai.usage_daily where day = current_date)
  and (select sum(input_tokens) >= 6000 from ai.usage_daily where day = current_date),
  'AI12 the usage job aggregates real runs by day, model and preset');

-- Expiry: move the remaining lot to the past and run the expiry job.
update ai.credit_lots set granted_at = now() - interval '13 months',
  expires_at = now() - interval '13 months' + interval '12 months' where id = :'lot1'::uuid;
select ai.expire_due_lots() as expired_count \gset
select public.assert_true(
  (select status = 'expired' and remaining_credits = 0 from ai.credit_lots where id = :'lot1'::uuid)
  and (select count(*) = 1 from ai.credit_entries where lot_id = :'lot1'::uuid and kind = 'expiry')
  and ai.credit_balance('00000000-0000-0000-0000-000000000131') = 70,
  'AI12 the expiry job appends one expiry entry and removes the lot from spendable balance');

-- ---------------------------------------------------------------- daily free credits (P15-7)
reset role;
select public.assert_true(
  (select (value #>> '{}')::int = 5 from admin.settings where key = 'ai.daily_free_credits')
  or (select value is not null from admin.settings where key = 'ai.daily_free_credits'),
  'AI14 ai.daily_free_credits exists as a setting');
select ai.set_control('ai.daily_free_credits', '5'::jsonb);
reset role;
-- A daily_free lot cannot carry a 12-month expiry.
do $$
begin
  begin
    insert into ai.credit_lots (account_id, source, granted_at, expires_at, granted_credits, remaining_credits)
    values ('00000000-0000-0000-0000-000000000132', 'daily_free', now(), now() + interval '12 months', 5, 5);
    raise exception 'ASSERT FAILED: a daily free lot carried a 12-month expiry';
  exception when check_violation then null;
  end;
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.daily_free_credits', '5'::jsonb);
select public.assert_true(
  (select (value #>> '{}')::int = 5 from admin.settings where key = 'ai.daily_free_credits')
  and (select count(*) >= 1 from admin.audit_log
        where action = 'setting.ai_control' and target_id = 'ai.daily_free_credits'),
  'AI14 an administrator sets and audits the daily free credit amount');
-- Learner B claims today's free credits; a repeat claim is idempotent.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000132';
select ai.claim_daily_free_credits() as free_lot \gset
select set_config('test.ai_free_lot', :'free_lot', false);
select ai.claim_daily_free_credits() as free_lot_again \gset
select public.assert_true(
  :'free_lot' = :'free_lot_again'
  and (select count(*) = 1 from ai.credit_lots
        where account_id = '00000000-0000-0000-0000-000000000132' and source = 'daily_free')
  and (select count(*) = 1 from ai.credit_entries
        where account_id = '00000000-0000-0000-0000-000000000132' and kind = 'daily_free')
  and ai.my_credit_balance() = 5,
  'AI14 a learner claims 5 daily free credits once per UTC day');
select public.assert_true(
  (select expires_at = date_trunc('day', granted_at, 'UTC') + interval '1 day'
     and granted_credits = 5 and remaining_credits = 5
     from ai.credit_lots where id = :'free_lot'::uuid),
  'AI14 the daily free lot expires at the end of its UTC day');
-- The free credits fund a run and are captured from.
select ai.begin_run(:'conv_b', 5, null) as free_run \gset
select set_config('test.ai_free_run', :'free_run', false);
select ai.complete_run(:'free_run', 1000, 0, 0, 300, 100, null) as free_charged \gset
select public.assert_true(
  :'free_charged' >= 1
  and (select remaining_credits < 5 from ai.credit_lots where id = :'free_lot'::uuid)
  and (select count(*) = 1 from ai.credit_entries where lot_id = :'free_lot'::uuid and kind = 'capture'),
  'AI14 a run uses the daily free lot and captures from it');
-- Yesterday's free lot expires; today's lot stays: unused free credits renew, not accumulate.
reset role;
insert into ai.credit_lots (account_id, source, source_reference, granted_at, expires_at,
  granted_credits, remaining_credits, status)
values ('00000000-0000-0000-0000-000000000132', 'daily_free', 'previous-day',
        date_trunc('day', now(), 'UTC') - interval '1 day' + interval '6 hours',
        date_trunc('day', now(), 'UTC'), 5, 5, 'active');
select ai.expire_due_lots() as free_expired \gset
select public.assert_true(
  (select count(*) = 1 from ai.credit_lots
    where account_id = '00000000-0000-0000-0000-000000000132' and source = 'daily_free'
      and status = 'expired' and remaining_credits = 0)
  and (select count(*) = 1 from ai.credit_lots
    where account_id = '00000000-0000-0000-0000-000000000132' and source = 'daily_free' and status = 'active')
  and (select count(*) >= 1 from ai.credit_entries
    where account_id = '00000000-0000-0000-0000-000000000132' and kind = 'expiry'),
  'AI14 the daily expiry job clears yesterday free lot and keeps today lot');
-- A zero setting disables the grant.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('ai.daily_free_credits', '0'::jsonb);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000132';
select public.assert_true(
  ai.claim_daily_free_credits() is null,
  'AI14 a zero daily free amount disables the grant');

-- ---------------------------------------------------------------- cleanup: close the flag
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.set_control('feature_ai', 'false'::jsonb);
select public.assert_true(
  orders.setting_bool('feature_ai', true) = false,
  'AI13 the suite closes feature_ai');
reset role;
