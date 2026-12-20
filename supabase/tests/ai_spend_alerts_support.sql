-- P15-6 follow-up: daily spend alerts at 70% and 90% (SN-FS-AI-001 F15, SN-FS-AIC-001 §6.4)
-- and the guarded support diagnostics read with audit (SN-FS-AI-001 F20, SN-FS-AIC-001 F14,
-- SN-TEST-279).
--
-- Covers: threshold evaluation (below 70% silent; 70% and 90% each fire once per day per
-- threshold; a repeat evaluates to zero), one audit row + one in-app notice + one queued email
-- per admin/finance/super_admin account, the completed-run trigger path with a raised cost, and
-- support diagnostics role guards (anon, learner, finance and moderator refused; Support Agent
-- and Admin allowed), ticket requirement, unknown account, default read with no conversation
-- content, explicit content view and its extra audit row.
-- Own accounts 152–154; reuses Admin 134 and Finance 135 from ai_platform.sql, the seeded `study`
-- preset and model `gpt-p156-cost-test` from ai_cost_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/ai_spend_alerts_support.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000152', 'ai-support-learner@example.test', '{"display_name":"AI Support Learner"}'),
  ('00000000-0000-0000-0000-000000000153', 'ai-support-agent@example.test', '{"display_name":"AI Support Agent"}'),
  ('00000000-0000-0000-0000-000000000154', 'ai-super-admin@example.test', '{"display_name":"AI Super Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000152',
  '00000000-0000-0000-0000-000000000153',
  '00000000-0000-0000-0000-000000000154'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000153', 'support_agent'),
  ('00000000-0000-0000-0000-000000000154', 'super_admin');

select id as p156_study from ai.presets where key = 'study' \gset
select id as p156_model from ai.models where model_id = 'gpt-p156-cost-test' \gset

-- ---------------------------------------------------------------- spend alerts: evaluation
-- Below 70% is silent.
select public.assert_true(
  ai.evaluate_spend_alert('2026-12-18', 6999999, 10000000) = 0
  and (select count(*) = 0 from admin.audit_log
        where action = 'ai.spend_alert' and target_id = '2026-12-18:70'),
  'P15-6 spend below 70% of the cap writes no alert');

-- Exactly 70% fires the 70% alert once: one audit row, one notice and one email per
-- admin/finance/super_admin account (134, 135, 154), and no 90% alert yet.
select public.assert_true(
  ai.evaluate_spend_alert('2026-12-18', 7000000, 10000000) = 1,
  'P15-6 spend at 70% of the cap emits one alert');
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'ai.spend_alert' and target_type = 'ai_spend_alert'
      and target_id = '2026-12-18:70'
      and after ->> 'thresholdPercent' = '70'
      and after ->> 'spendUsdMicros' = '7000000'
      and after ->> 'capUsdMicros' = '10000000')
  and (select count(*) = 0 from admin.audit_log
        where action = 'ai.spend_alert' and target_id = '2026-12-18:90'),
  'P15-6 the 70% alert writes one audit row and no 90% row yet');
select public.assert_true(
  (select count(*) = 3 from notify.notifications
    where kind = 'ai_spend_alert'
      and account_id in ('00000000-0000-0000-0000-000000000134',
                         '00000000-0000-0000-0000-000000000135',
                         '00000000-0000-0000-0000-000000000154')
      and title like '%70%')
  and (select count(*) = 3 from notify.email_deliveries
        where template = 'ai_spend_alert@1'
          and payload ->> 'thresholdPercent' = '70'
          and account_id in ('00000000-0000-0000-0000-000000000134',
                             '00000000-0000-0000-0000-000000000135',
                             '00000000-0000-0000-0000-000000000154')),
  'P15-6 the 70% alert reaches admin, finance and super_admin by notice and queued email');

-- A repeat evaluation is silent (no duplicate alert for the same day and threshold).
select public.assert_true(
  ai.evaluate_spend_alert('2026-12-18', 7500000, 10000000) = 0
  and (select count(*) = 1 from admin.audit_log
        where action = 'ai.spend_alert' and target_id = '2026-12-18:70'),
  'P15-6 a repeated evaluation writes no second 70% alert');

-- 90% fires the 90% alert once (separate statement so the counts see the committed rows).
select public.assert_true(
  ai.evaluate_spend_alert('2026-12-18', 9000000, 10000000) = 1,
  'P15-6 spend at 90% of the cap emits one alert');
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'ai.spend_alert' and target_type = 'ai_spend_alert'
      and target_id = '2026-12-18:90'
      and after ->> 'thresholdPercent' = '90'
      and after ->> 'spendUsdMicros' = '9000000')
  and (select count(*) = 3 from notify.notifications
        where kind = 'ai_spend_alert' and title like '%90%'
          and account_id in ('00000000-0000-0000-0000-000000000134',
                             '00000000-0000-0000-0000-000000000135',
                             '00000000-0000-0000-0000-000000000154'))
  and (select count(*) = 3 from notify.email_deliveries
        where template = 'ai_spend_alert@1' and payload ->> 'thresholdPercent' = '90'
          and account_id in ('00000000-0000-0000-0000-000000000134',
                             '00000000-0000-0000-0000-000000000135',
                             '00000000-0000-0000-0000-000000000154')),
  'P15-6 the 90% alert reaches admin, finance and super_admin by notice and queued email');
select public.assert_true(
  ai.evaluate_spend_alert('2026-12-18', 12000000, 10000000) = 0,
  'P15-6 spend above the cap does not repeat either alert');

-- ---------------------------------------------------------------- spend alerts: run path
-- A completed run that records provider cost triggers the alert check for the current UTC day.
-- Lower the cap to $10 so a large cost crosses both thresholds.
reset role;
update admin.settings set value = '10'::jsonb where key = 'ai.daily_spend_cap_usd';

insert into ai.runs (id, account_id, preset_id, model_id, status, provider_cost_usd_micros,
  credit_charged, started_at)
values ('00000000-0000-4000-8000-000000000161', '00000000-0000-0000-0000-000000000152',
        :'p156_study'::uuid, :'p156_model'::uuid, 'reserved', null, null, now());
update ai.runs set status = 'completed', provider_cost_usd_micros = 20000000,
  credit_charged = 1, completed_at = now()
where id = '00000000-0000-4000-8000-000000000161';

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'ai.spend_alert'
      and target_id = to_char((now() at time zone 'UTC')::date, 'YYYY-MM-DD') || ':70')
  and (select count(*) = 1 from admin.audit_log
        where action = 'ai.spend_alert'
          and target_id = to_char((now() at time zone 'UTC')::date, 'YYYY-MM-DD') || ':90'),
  'P15-6 completing a run above both thresholds fires the 70% and 90% alerts for the UTC day');

update admin.settings set value = '50'::jsonb where key = 'ai.daily_spend_cap_usd';

-- ---------------------------------------------------------------- support diagnostics fixtures
insert into ai.conversations (id, account_id, preset_id, title)
values ('00000000-0000-4000-8000-000000000162', '00000000-0000-0000-0000-000000000152',
        :'p156_study'::uuid, 'Support ticket chat')
on conflict (id) do nothing;

insert into ai.messages (conversation_id, role, content)
values
  ('00000000-0000-4000-8000-000000000162', 'user', 'Private question for support diagnostics'),
  ('00000000-0000-4000-8000-000000000162', 'assistant', 'Private answer for support diagnostics');

-- ---------------------------------------------------------------- support diagnostics: guards
set role anon;
set request.jwt.claim.sub = '';
do $$
begin
  begin
    perform ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1001', false);
    raise exception 'ASSERT FAILED: anon read support diagnostics';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000152';
do $$
begin
  begin
    perform ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1001', false);
    raise exception 'ASSERT FAILED: a learner read support diagnostics';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000135';
do $$
begin
  begin
    perform ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1001', false);
    raise exception 'ASSERT FAILED: finance read support diagnostics';
  exception when insufficient_privilege then null;
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000133';
do $$
begin
  begin
    perform ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1001', false);
    raise exception 'ASSERT FAILED: a moderator read support diagnostics';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- support diagnostics: read
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000153';
select ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1001', false) as diag \gset
reset role;

select public.assert_true(
  (:'diag'::jsonb -> 'account' ->> 'id') = '00000000-0000-0000-0000-000000000152'
  and (:'diag'::jsonb ->> 'balanceCredits') is not null
  and jsonb_array_length(:'diag'::jsonb -> 'runs') >= 1
  and jsonb_array_length(:'diag'::jsonb -> 'entries') >= 0
  and (:'diag'::jsonb -> 'runs' -> 0) ? 'status',
  'P15-6 support agent reads account balance, entries and run status');

select public.assert_true(
  (:'diag'::jsonb -> 'content') = 'null'::jsonb
  and position('Private question' in :'diag') = 0
  and position('Private answer' in :'diag') = 0,
  'P15-6 support diagnostics hide conversation content by default');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'ai.support_diagnostics'
      and actor_account_id = '00000000-0000-0000-0000-000000000153'
      and target_type = 'identity.account'
      and target_id = '00000000-0000-0000-0000-000000000152'
      and after ->> 'ticket' = 'SUP-1001'
      and after ->> 'includeContent' = 'false')
  and (select count(*) = 0 from admin.audit_log
        where action = 'ai.support_content_viewed'
          and actor_account_id = '00000000-0000-0000-0000-000000000153'),
  'P15-6 every support diagnostic read writes one audit row without a content-view row');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000153';
do $$
begin
  begin
    perform ai.support_diagnostics('00000000-0000-0000-0000-000000000152', '', false);
    raise exception 'ASSERT FAILED: support diagnostics ran without a ticket';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform ai.support_diagnostics('00000000-0000-0000-0000-000000000999', 'SUP-1002', false);
    raise exception 'ASSERT FAILED: support diagnostics read an unknown account';
  exception when no_data_found then null;
  end;
end $$;

-- Viewing conversation content is explicit and writes a second audit row.
select ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1003', true) as diag_content \gset
reset role;
select public.assert_true(
  jsonb_array_length(:'diag_content'::jsonb -> 'content') >= 2
  and position('Private question for support diagnostics' in :'diag_content') > 0
  and position('Private answer for support diagnostics' in :'diag_content') > 0
  and (select count(*) = 1 from admin.audit_log
        where action = 'ai.support_content_viewed'
          and actor_account_id = '00000000-0000-0000-0000-000000000153'
          and target_id = '00000000-0000-0000-0000-000000000152'
          and after ->> 'ticket' = 'SUP-1003'
          and (after ->> 'messageCount')::int >= 2),
  'P15-6 explicit content view returns the messages and writes a content-view audit row');

-- Admin may also read support diagnostics; every read is audited.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000134';
select ai.support_diagnostics('00000000-0000-0000-0000-000000000152', 'SUP-1004', false) as diag_admin \gset
reset role;
select public.assert_true(
  (:'diag_admin'::jsonb -> 'account' ->> 'id') = '00000000-0000-0000-0000-000000000152'
  and (select count(*) = 1 from admin.audit_log
        where action = 'ai.support_diagnostics'
          and actor_account_id = '00000000-0000-0000-0000-000000000134'
          and after ->> 'ticket' = 'SUP-1004'),
  'P15-6 an administrator reads support diagnostics and writes audit');

reset role;
set request.jwt.claim.sub = '';
