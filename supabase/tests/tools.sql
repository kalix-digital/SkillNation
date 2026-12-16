-- Free Tools framework (P14-3; SN-FS-TOOLS-001 F09–F13, SN-BR-414/418/420, SN-DBD-001 §12.2).
--
-- Covers: the 20 seeded inactive tools, the default closed feature flag, anonymous reads of active
-- rows only, learner and moderator refusals, Content Manager metadata/order/visibility changes
-- through guarded functions with audit rows, Administrator-only hub switch, direct write refusal
-- and cleanup. Own accounts (95 learner, 96 moderator, 97 content manager, 98 admin) keep it clear
-- of earlier suites. The suite deletes its test tool and leaves feature_tools false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/tools.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000095', 'tools-learner@example.test', '{"display_name":"Tools Learner"}'),
  ('00000000-0000-0000-0000-000000000096', 'tools-moderator@example.test', '{"display_name":"Tools Moderator"}'),
  ('00000000-0000-0000-0000-000000000097', 'tools-content@example.test', '{"display_name":"Tools Content Manager"}'),
  ('00000000-0000-0000-0000-000000000098', 'tools-admin@example.test', '{"display_name":"Tools Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000095',
  '00000000-0000-0000-0000-000000000096',
  '00000000-0000-0000-0000-000000000097',
  '00000000-0000-0000-0000-000000000098'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000096', 'moderator'),
  ('00000000-0000-0000-0000-000000000097', 'content_manager'),
  ('00000000-0000-0000-0000-000000000098', 'admin');

-- ---------------------------------------------------------------- seed and flag
select public.assert_true(
  (select count(*) = 20 from tools.tools
   where slug in (
     'cgpa-calculator', 'gpa-calculator', 'waec-grade-calculator', 'jamb-score-calculator',
     'percentage-calculator', 'profit-calculator', 'vat-calculator', 'loan-calculator',
     'invoice-generator', 'word-counter', 'text-formatter', 'qr-code-generator', 'cv-builder',
     'career-interest-assessment', 'password-generator', 'json-formatter',
     'colour-palette-generator', 'paint-calculator', 'farm-profit-calculator',
     'construction-material-estimator')),
  'T1 all 20 seeded tools exist');

select public.assert_true(
  (select count(*) = 20 and bool_and(not is_active) from tools.tools),
  'T1 all seeded tools start inactive (SN-BR-420)');

select public.assert_true(
  (select count(*) filter (where category_key = 'education') = 5
      and count(*) filter (where category_key = 'business') = 4
      and count(*) filter (where category_key = 'documents') = 3
      and count(*) filter (where category_key = 'career') = 2
      and count(*) filter (where category_key = 'technology') = 3
      and count(*) filter (where category_key = 'practical') = 3
   from tools.tools),
  'T1 the 20 tools sit in the six fixed categories with the documented counts');

set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  orders.setting_bool('feature_tools', true) = false,
  'T2 feature_tools defaults to false');
select public.assert_true(
  (select count(*) = 0 from tools.tools),
  'T3 anon reads no inactive tool');
reset role;

-- A dedicated inactive test tool keeps the 20 seeded slugs untouched.
insert into tools.tools
  (slug, name, summary, description, category_key, icon_key, related_category_slug, position, is_active)
values
  ('framework-test-tool', 'Framework Test Tool', 'A test tool for the framework suite.',
   'Fixture row for the tools suite.', 'technology', 'test', 'web-development', 99, false)
returning id as test_tool_id \gset
select set_config('test.tool_id', :'test_tool_id', false);

-- ---------------------------------------------------------------- learner refusals
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000095';

select public.assert_true(
  (select count(*) = 0 from tools.tools),
  'T3 a learner reads no inactive tool');

do $$
begin
  begin
    insert into tools.tools (slug, name, summary, description, category_key, is_active)
    values ('learner-tool', 'Learner Tool', 'Nope', 'Nope', 'education', true);
    raise exception 'ASSERT FAILED: a learner could insert a tool directly';
  exception when insufficient_privilege then null;
  end;
  begin
    perform tools.update_tool(
      (select id from tools.tools limit 1), 'Hijacked', null, 1
    );
    raise exception 'ASSERT FAILED: a learner could call tools.update_tool';
  exception when insufficient_privilege then null;
  end;
  begin
    perform tools.set_tool_active((select id from tools.tools limit 1), true);
    raise exception 'ASSERT FAILED: a learner could call tools.set_tool_active';
  exception when insufficient_privilege then null;
  end;
  begin
    perform tools.set_tools_visibility(true);
    raise exception 'ASSERT FAILED: a learner could open the tools hub';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- ---------------------------------------------------------------- moderator read-only
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000096';

select public.assert_true(
  (select count(*) = 21 from tools.tools)
  and (select count(*) = 1 from tools.tools where slug = 'framework-test-tool'),
  'T4 a moderator reads the full admin tool list');

do $$
begin
  begin
    insert into tools.tools (slug, name, summary, description, category_key, is_active)
    values ('moderator-tool', 'Moderator Tool', 'Nope', 'Nope', 'education', true);
    raise exception 'ASSERT FAILED: a moderator could insert a tool directly';
  exception when insufficient_privilege then null;
  end;
  begin
    perform tools.update_tool(current_setting('test.tool_id')::uuid, 'Moderator edit', null, 1);
    raise exception 'ASSERT FAILED: a moderator could edit a tool';
  exception when insufficient_privilege then null;
  end;
  begin
    perform tools.set_tool_active(current_setting('test.tool_id')::uuid, true);
    raise exception 'ASSERT FAILED: a moderator could activate a tool';
  exception when insufficient_privilege then null;
  end;
  begin
    perform tools.set_tools_visibility(true);
    raise exception 'ASSERT FAILED: a moderator could open the tools hub';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

select public.assert_true(
  (select description from tools.tools where slug = 'framework-test-tool') = 'Fixture row for the tools suite.'
  and (select not is_active from tools.tools where slug = 'framework-test-tool'),
  'T4 moderator refusals leave the tool unchanged');

-- ---------------------------------------------------------------- Content Manager workflow
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000097';

select public.assert_true(
  (select count(*) = 1 from admin.settings where key = 'feature_tools'),
  'T5 a content manager can read platform settings');

do $$
begin
  begin
    insert into tools.tools (slug, name, summary, description, category_key, is_active)
    values ('content-direct-tool', 'Content Direct Tool', 'Nope', 'Nope', 'education', true);
    raise exception 'ASSERT FAILED: content_manager could insert a tool directly';
  exception when insufficient_privilege then null;
  end;
  begin
    update tools.tools set description = 'Direct edit' where id = current_setting('test.tool_id')::uuid;
    raise exception 'ASSERT FAILED: content_manager could update a tool directly';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from tools.tools where id = current_setting('test.tool_id')::uuid;
    raise exception 'ASSERT FAILED: content_manager could delete a tool directly';
  exception when insufficient_privilege then null;
  end;
end $$;

select tools.update_tool(
  :'test_tool_id',
  'Updated fixture description.',
  'web-development',
  5
);
select public.assert_true(
  (select description = 'Updated fixture description.'
      and related_category_slug = 'web-development'
      and position = 5
   from tools.tools where id = :'test_tool_id'),
  'T5 a content manager edits description, related category and order');

select tools.update_tool(:'test_tool_id', 'Updated fixture description.', null, 5);
select public.assert_true(
  (select related_category_slug is null from tools.tools where id = :'test_tool_id'),
  'T5 a content manager can clear the related category');

do $$
begin
  begin
    perform tools.update_tool(current_setting('test.tool_id')::uuid, 'Still valid', 'missing-category', 5);
    raise exception 'ASSERT FAILED: an unknown related category was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform tools.update_tool(current_setting('test.tool_id')::uuid, '   ', null, 5);
    raise exception 'ASSERT FAILED: an empty description was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform tools.update_tool(current_setting('test.tool_id')::uuid, 'Still valid', null, -1);
    raise exception 'ASSERT FAILED: a negative position was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

select public.assert_true(
  (select description = 'Updated fixture description.' from tools.tools where id = :'test_tool_id'),
  'T5 refused metadata updates leave the row unchanged');

-- Activation exposes the tool to anon; deactivation hides it again.
select tools.set_tool_active(:'test_tool_id', true);
select public.assert_true(
  (select is_active from tools.tools where id = :'test_tool_id'),
  'T5 set_tool_active activates a tool');

reset role;
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select count(*) = 1 from tools.tools)
  and (select slug = 'framework-test-tool' from tools.tools),
  'T3 anon reads the one active test tool only');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000097';

select tools.set_tool_active(:'test_tool_id', false);
select public.assert_true(
  (select not is_active from tools.tools where id = :'test_tool_id'),
  'T5 set_tool_active deactivates a tool');

do $$
begin
  begin
    perform tools.set_tools_visibility(true);
    raise exception 'ASSERT FAILED: content_manager could open the tools hub';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- ---------------------------------------------------------------- Administrator hub switch
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000098';

select tools.set_tools_visibility(true);
select public.assert_true(
  orders.setting_bool('feature_tools', false) = true,
  'T6 an administrator can open the Free Tools hub');

select tools.set_tools_visibility(false);
select public.assert_true(
  orders.setting_bool('feature_tools', true) = false,
  'T6 an administrator can close the Free Tools hub again');

do $$
begin
  begin
    insert into tools.tools (slug, name, summary, description, category_key, is_active)
    values ('admin-direct-tool', 'Admin Direct Tool', 'Nope', 'Nope', 'education', true);
    raise exception 'ASSERT FAILED: an administrator could insert a tool directly';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- ---------------------------------------------------------------- audit trail (SN-BR-418)
select public.assert_true(
  (select count(*) = 2 from admin.audit_log
    where action = 'tool.updated' and target_id = current_setting('test.tool_id')
      and actor_account_id = '00000000-0000-0000-0000-000000000097'),
  'T7 each tool metadata edit writes an audit entry for the content manager');

select public.assert_true(
  (select count(*) = 2 from admin.audit_log
    where action = 'tool.active_changed' and target_id = current_setting('test.tool_id')
      and actor_account_id = '00000000-0000-0000-0000-000000000097'),
  'T7 activation and deactivation each write an audit entry');

select public.assert_true(
  (select count(*) = 2 from admin.audit_log
    where action = 'setting.tools_visibility' and target_id = 'feature_tools'
      and actor_account_id = '00000000-0000-0000-0000-000000000098'),
  'T7 both hub visibility toggles record the administrator as actor');

-- ---------------------------------------------------------------- cleanup
delete from tools.tools where id = :'test_tool_id';

select public.assert_true(
  (select count(*) = 20 and bool_and(not is_active) from tools.tools),
  'T8 cleanup leaves the 20 seeded tools inactive');

select public.assert_true(
  orders.setting_bool('feature_tools', true) = false,
  'T8 the Free Tools hub flag is left false');

select 'tools test passed' as result;
