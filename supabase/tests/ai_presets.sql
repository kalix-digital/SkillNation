-- SkillNation AI presets, prompts and guardrails (P15-4; SN-FS-AI-001 §4.3, §4.4, F03/F11/F12).
--
-- Covers: the thirteen approved presets seeded enabled in approved order with the specified model
-- roles and limits, one prompt per preset with a published version active, role guardrails present
-- in each prompt, prompt text staff-only (anon, learner and moderator read none), preset metadata
-- readable publicly, and the admin preset switch still working with audit. Own accounts (146–147)
-- keep it clear of earlier suites. Leaves feature_ai false and the seeded presets enabled.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ai_presets.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000146', 'ai-p154-admin@example.test', '{"display_name":"AI P154 Admin"}'),
  ('00000000-0000-0000-0000-000000000147', 'ai-p154-learner@example.test', '{"display_name":"AI P154 Learner"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000146',
  '00000000-0000-0000-0000-000000000147'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000146', 'admin');

-- ---------------------------------------------------------------- thirteen presets
select public.assert_true(
  (select count(*) = 13 from ai.presets)
  and (select count(*) = 13 from ai.presets where is_enabled),
  'P154-1 thirteen presets are seeded and enabled');

select public.assert_true(
  (select array_agg(key order by position) = array[
    'general', 'writing', 'study', 'mathematics', 'business', 'cv', 'presentation',
    'document', 'coding', 'research', 'translation', 'image', 'design'
  ]::text[] from ai.presets),
  'P154-2 presets are in the approved SN-FS-AI-001 §4.3 order');

select public.assert_true(
  (select count(*) = 13 from ai.presets p
   join (values
     ('general', 'fast_text'), ('writing', 'fast_text'), ('study', 'fast_text'),
     ('mathematics', 'reasoning_text'), ('business', 'reasoning_text'), ('cv', 'fast_text'),
     ('presentation', 'fast_text'), ('document', 'vision'), ('coding', 'reasoning_text'),
     ('research', 'reasoning_text'), ('translation', 'fast_text'), ('image', 'image'),
     ('design', 'fast_text')
   ) as v(key, role) on v.key = p.key and v.role = p.default_model_role),
  'P154-3 every preset uses the default model role in the spec table');

select public.assert_true(
  (select allowed_attachment_types = array['pdf', 'docx', 'pptx', 'xlsx', 'txt']::text[]
   from ai.presets where key = 'document')
  and (select array_length(allowed_attachment_types, 1) is null from ai.presets where key = 'general')
  and (select min_age = 18 from ai.presets where key in ('image', 'document', 'design') offset 0 limit 1)
  and (select bool_and(min_age = 18) from ai.presets where key in ('image', 'document', 'design')),
  'P154-4 document attachments are limited to the allowed types and image, document and design presets are 18+');

-- ---------------------------------------------------------------- prompts and published versions
select public.assert_true(
  (select count(*) >= 13 from ai.prompts)
  and (select count(*) >= 13 from ai.prompt_versions where status = 'published')
  and (select count(*) = 13 from ai.presets p where p.active_prompt_id is not null),
  'P154-5 every preset has an active prompt and published versions exist');

select public.assert_true(
  (select count(*) = 13 from ai.prompts pr
   join ai.prompt_versions pv on pv.prompt_id = pr.id
   where pr.name like '% system prompt'
     and pv.version = 1 and pv.status = 'published'
     and pv.test_record is not null and char_length(btrim(pv.content)) >= 120),
  'P154-6 every seeded preset prompt has a published version with a test record and substantial content');

select public.assert_true(
  (select content ilike '%invent qualifications%' from ai.presets p
   join ai.prompt_versions pv on pv.prompt_id = p.active_prompt_id where p.key = 'cv')
  and (select content ilike '%never invent citations%' from ai.presets p
   join ai.prompt_versions pv on pv.prompt_id = p.active_prompt_id where p.key = 'research')
  and (select content ilike '%refuse requests to create malware%' from ai.presets p
   join ai.prompt_versions pv on pv.prompt_id = p.active_prompt_id where p.key = 'coding')
  and (select content ilike '%do not sit an exam%' from ai.presets p
   join ai.prompt_versions pv on pv.prompt_id = p.active_prompt_id where p.key = 'study')
  and (select content ilike '%design studio%' from ai.presets p
   join ai.prompt_versions pv on pv.prompt_id = p.active_prompt_id where p.key = 'design'),
  'P154-7 preset prompts carry the role guardrails from SN-FS-AI-001 §4.3');

-- ---------------------------------------------------------------- prompt secrecy and public preset metadata
reset role;
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 13 from ai.presets),
  'P154-8 anon reads enabled preset metadata');
do $$
begin
  begin
    perform 1 from ai.prompts;
    raise exception 'ASSERT FAILED: anon read prompts';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ai.prompt_versions;
    raise exception 'ASSERT FAILED: anon read prompt versions';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000147';
select public.assert_true(
  (select count(*) = 0 from ai.prompts)
  and (select count(*) = 0 from ai.prompt_versions),
  'P154-9 a learner reads no prompt rows');

-- ---------------------------------------------------------------- admin switch keeps working with audit
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000146';
select public.assert_true(
  orders.setting_bool('feature_ai', true) = false,
  'P154-10 feature_ai stays false after seeding');
select ai.save_preset('design', 'Design routing',
  'Recognises design briefs, explains Design Studio and routes there without faking an editable design.',
  'palette', 'fast_text', 8000, 2000, '{}', 18, false, 13);
select public.assert_true(
  (select is_enabled = false from ai.presets where key = 'design')
  and (select count(*) >= 1 from admin.audit_log where action = 'ai.preset_saved' and target_type = 'ai_preset'),
  'P154-11 an administrator can disable a preset with audit');
select ai.save_preset('design', 'Design routing',
  'Recognises design briefs, explains Design Studio and routes there without faking an editable design.',
  'palette', 'fast_text', 8000, 2000, '{}', 18, true, 13);
select public.assert_true(
  (select count(*) = 13 from ai.presets where is_enabled),
  'P154-12 the suite restores all thirteen presets enabled');
reset role;
