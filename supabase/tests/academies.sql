-- Academies (P14-2; SN-FS-ACA-001 F01–F12, SN-BR-401…410, SN-DBD-001 §12.1).
--
-- Covers: the seven seeded academies and their order, the four category mappings, the default
-- closed feature flag, anonymous read of active rows only, learner and moderator write refusals,
-- Content Manager create/edit/reorder/deactivate/reactivate/assign-category through guarded
-- functions with audit rows, direct write refusal on catalogue.academies, Administrator-only
-- visibility switch, hard-delete refusal for an academy with categories, and cleanup.
--
-- Its own accounts (91 learner, 92 moderator, 93 content manager, 94 admin) keep it clear of
-- every earlier suite's fixtures. The suite leaves feature_academies false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/academies.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000091', 'academy-learner@example.test', '{"display_name":"Academy Learner"}'),
  ('00000000-0000-0000-0000-000000000092', 'academy-moderator@example.test', '{"display_name":"Academy Moderator"}'),
  ('00000000-0000-0000-0000-000000000093', 'academy-content@example.test', '{"display_name":"Academy Content Manager"}'),
  ('00000000-0000-0000-0000-000000000094', 'academy-admin@example.test', '{"display_name":"Academy Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000091',
  '00000000-0000-0000-0000-000000000092',
  '00000000-0000-0000-0000-000000000093',
  '00000000-0000-0000-0000-000000000094'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000092', 'moderator'),
  ('00000000-0000-0000-0000-000000000093', 'content_manager'),
  ('00000000-0000-0000-0000-000000000094', 'admin');

-- ---------------------------------------------------------------- seed, mapping and flag
select public.assert_true(
  (select count(*) = 7 from catalogue.academies
   where slug in ('academic', 'technology', 'vocational', 'business', 'creative', 'language', 'islamic-education')
     and is_active),
  'A1 seven seeded academies exist and are active');

select public.assert_true(
  (select array_agg(slug order by position) from catalogue.academies where slug in (
     'academic', 'technology', 'vocational', 'business', 'creative', 'language', 'islamic-education'))
  = array['academic', 'technology', 'vocational', 'business', 'creative', 'language', 'islamic-education'],
  'A1 seeded academies are in the approved position order');

select public.assert_true(
  (select a.slug from catalogue.categories k join catalogue.academies a on a.id = k.academy_id
    where k.slug = 'ui-ux-design') = 'creative'
  and (select a.slug from catalogue.categories k join catalogue.academies a on a.id = k.academy_id
    where k.slug = 'web-development') = 'technology'
  and (select a.slug from catalogue.categories k join catalogue.academies a on a.id = k.academy_id
    where k.slug = 'digital-marketing') = 'business'
  and (select a.slug from catalogue.categories k join catalogue.academies a on a.id = k.academy_id
    where k.slug = 'practical-learning') = 'vocational',
  'A2 the four existing categories map to the approved academies');

select public.assert_true(
  (select count(*) = 0 from catalogue.categories where academy_id is null),
  'A2 every category belongs to an academy (SN-BR-402)');

-- The flag is seeded false and readable by anon through the existing settings helper.
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  orders.setting_bool('feature_academies', true) = false,
  'A3 feature_academies defaults to false');
select public.assert_true(
  (select count(*) = 7 from catalogue.academies),
  'A4 anon reads the seven active seeded academies');
reset role;

-- ---------------------------------------------------------------- learner refusals
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000091';

do $$
begin
  begin
    insert into catalogue.academies (slug, name) values ('learner-academy', 'Learner Academy');
    raise exception 'ASSERT FAILED: a learner could insert an academy directly';
  exception when insufficient_privilege then null;
  end;
  begin
    perform catalogue.create_academy('learner-academy', 'Learner Academy', null, null);
    raise exception 'ASSERT FAILED: a learner could create an academy through the RPC';
  exception when insufficient_privilege then null;
  end;
  begin
    perform catalogue.set_academy_visibility(true);
    raise exception 'ASSERT FAILED: a learner could open the academy hub';
  exception when insufficient_privilege then null;
  end;
end $$;

select public.assert_true(
  (select count(*) = 7 from catalogue.academies),
  'A4 a learner reads only the seven active academies and writes nothing');

reset role;

-- ---------------------------------------------------------------- moderator refusals
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000092';

select public.assert_true(
  (select count(*) >= 7 from catalogue.academies),
  'A5 a moderator reads the staff academy list');

do $$
declare
  v_first uuid;
begin
  select id into v_first from catalogue.academies where slug = 'academic';
  begin
    insert into catalogue.academies (slug, name) values ('moderator-academy', 'Moderator Academy');
    raise exception 'ASSERT FAILED: a moderator could insert an academy directly';
  exception when insufficient_privilege then null;
  end;
  begin
    perform catalogue.create_academy('moderator-academy', 'Moderator Academy', null, null);
    raise exception 'ASSERT FAILED: a moderator could create an academy through the RPC';
  exception when insufficient_privilege then null;
  end;
  begin
    perform catalogue.update_academy(v_first, 'Renamed by moderator', null, null);
    raise exception 'ASSERT FAILED: a moderator could edit an academy through the RPC';
  exception when insufficient_privilege then null;
  end;
  begin
    perform catalogue.set_academy_active(v_first, false);
    raise exception 'ASSERT FAILED: a moderator could deactivate an academy';
  exception when insufficient_privilege then null;
  end;
  begin
    perform catalogue.set_academy_visibility(true);
    raise exception 'ASSERT FAILED: a moderator could open the academy hub';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

select public.assert_true(
  (select name from catalogue.academies where slug = 'academic') = 'Academic Academy'
  and (select is_active from catalogue.academies where slug = 'academic'),
  'A5 moderator refusals leave the academy unchanged');

-- ---------------------------------------------------------------- Content Manager workflow
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000093';

-- settings.read reaches Content Manager through settings_staff_read.
select public.assert_true(
  (select count(*) = 1 from admin.settings where key = 'feature_academies'),
  'A6 a content manager can read platform settings');

-- Direct writes to catalogue.academies are closed even for a manager; use the guarded RPC.
do $$
begin
  begin
    insert into catalogue.academies (slug, name) values ('direct-academy', 'Direct Academy');
    raise exception 'ASSERT FAILED: content_manager could insert an academy directly';
  exception when insufficient_privilege then null;
  end;
end $$;

select catalogue.create_academy(
  'academy-test',
  'Academy Test',
  'A test academy',
  'Created by the academies test suite.'
) as test_academy_id \gset

select public.assert_true(
  (select position = 8 and is_active and name = 'Academy Test'
      and tagline = 'A test academy'
   from catalogue.academies where id = :'test_academy_id'),
  'A6 create_academy adds an active academy at the end of the order');

select catalogue.update_academy(:'test_academy_id', 'Academy Test Renamed', 'New tagline', null);
select public.assert_true(
  (select name = 'Academy Test Renamed' and tagline = 'New tagline' and description is null
   from catalogue.academies where id = :'test_academy_id'),
  'A6 update_academy edits name, tagline and clears empty description');

insert into catalogue.categories (slug, name, description, academy_id)
values ('academy-test-category', 'Academy Test Category', 'Temporary', :'test_academy_id')
returning id as test_category_id \gset

select public.assert_true(
  (select academy_id = :'test_academy_id' from catalogue.categories where id = :'test_category_id'),
  'A6 a content manager creates a category and maps it to an academy');

update catalogue.categories set name = 'Academy Test Category Updated'
where id = :'test_category_id';
select public.assert_true(
  (select name = 'Academy Test Category Updated' from catalogue.categories where id = :'test_category_id'),
  'A6 a content manager can edit a category directly under categories_manager_write');

select public.assert_true(
  admin.record_audit('category.created', 'category', :'test_category_id', null,
    '{"slug":"academy-test-category"}'::jsonb) is not null,
  'A7 a content manager can write the category audit entry');

select catalogue.assign_category_academy(:'test_category_id', (select id from catalogue.academies where slug = 'academic'));
select public.assert_true(
  (select a.slug from catalogue.categories k join catalogue.academies a on a.id = k.academy_id
    where k.id = :'test_category_id') = 'academic',
  'A6 assign_category_academy moves a category to another academy');

-- Move it back so the hard-delete refusal below sees an academy that owns a category.
select catalogue.assign_category_academy(:'test_category_id', :'test_academy_id');

-- Reorder must name every academy once; a short list is refused and changes nothing.
do $$
declare
  v_id uuid;
begin
  select id into v_id from catalogue.academies where slug = 'academic';
  begin
    perform catalogue.reorder_academies(array[v_id]);
    raise exception 'ASSERT FAILED: a partial reorder list was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

select catalogue.reorder_academies(
  array(select id from catalogue.academies
         order by case when slug = 'academy-test' then 0 else 1 end, position, name)
);

select public.assert_true(
  (select position from catalogue.academies where slug = 'academy-test') = 1
  and (select position from catalogue.academies where slug = 'academic') = 2,
  'A6 reorder_academies puts the requested academy first');

select catalogue.reorder_academies(
  array(select id from catalogue.academies
         order by case when slug = 'academy-test' then 1 else 0 end, position, name)
);

select public.assert_true(
  (select position from catalogue.academies where slug = 'academic') = 1
  and (select position from catalogue.academies where slug = 'academy-test') = 8,
  'A6 reorder_academies restores the seeded order');

-- Deactivation hides the academy from public reads; reactivation restores it.
select catalogue.set_academy_active(:'test_academy_id', false);
select public.assert_true(
  (select not is_active from catalogue.academies where id = :'test_academy_id'),
  'A6 set_academy_active deactivates an academy');

reset role;
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select count(*) = 7 from catalogue.academies)
  and not exists (select 1 from catalogue.academies where slug = 'academy-test'),
  'A4 anon cannot read an inactive academy (SN-BR-403)');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000093';

select catalogue.set_academy_active(:'test_academy_id', true);
select public.assert_true(
  (select is_active from catalogue.academies where id = :'test_academy_id'),
  'A6 set_academy_active reactivates an academy');

-- Content Manager may not open the public hub.
do $$
begin
  begin
    perform catalogue.set_academy_visibility(true);
    raise exception 'ASSERT FAILED: content_manager could open the academy hub';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- ---------------------------------------------------------------- Administrator visibility switch
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000094';

select catalogue.set_academy_visibility(true);
select public.assert_true(
  orders.setting_bool('feature_academies', false) = true,
  'A8 an administrator can open the academy hub');

select catalogue.set_academy_visibility(false);
select public.assert_true(
  orders.setting_bool('feature_academies', true) = false,
  'A8 an administrator can close the academy hub again');

reset role;

-- ---------------------------------------------------------------- audit trail (SN-BR-410)
select public.assert_true(
  exists (select 1 from admin.audit_log
           where action = 'academy.created' and target_id = :'test_academy_id'::text
             and actor_account_id = '00000000-0000-0000-0000-000000000093'),
  'A7 academy.created records the content manager as actor');

select public.assert_true(
  exists (select 1 from admin.audit_log
           where action = 'academy.updated' and target_id = :'test_academy_id'::text
             and actor_account_id = '00000000-0000-0000-0000-000000000093'),
  'A7 academy.updated records the content manager as actor');

select public.assert_true(
  (select count(*) = 2 from admin.audit_log
    where action = 'academy.active_changed' and target_id = :'test_academy_id'::text
      and actor_account_id = '00000000-0000-0000-0000-000000000093'),
  'A7 deactivation and reactivation each write an audit entry');

select public.assert_true(
  exists (select 1 from admin.audit_log
           where action = 'academy.reordered'
             and actor_account_id = '00000000-0000-0000-0000-000000000093'),
  'A7 academy.reordered records the content manager as actor');

select public.assert_true(
  exists (select 1 from admin.audit_log
           where action = 'category.academy_changed' and target_id = :'test_category_id'::text
             and actor_account_id = '00000000-0000-0000-0000-000000000093'),
  'A7 category.academy_changed records the old and new academy');

select public.assert_true(
  (select count(*) = 2 from admin.audit_log
    where action = 'setting.academies_visibility' and target_id = 'feature_academies'
      and actor_account_id = '00000000-0000-0000-0000-000000000094'),
  'A7 both visibility toggles record the administrator as actor');

select public.assert_true(
  exists (select 1 from admin.audit_log
           where action = 'category.created' and target_id = :'test_category_id'::text
             and actor_account_id = '00000000-0000-0000-0000-000000000093'),
  'A7 category.created by a content manager is stored');

-- ---------------------------------------------------------------- hard delete blocked, cleanup
do $$
declare
  v_id uuid;
begin
  select id into v_id from catalogue.academies where slug = 'academy-test';
  begin
    delete from catalogue.academies where id = v_id;
    raise exception 'ASSERT FAILED: an academy with categories could be deleted';
  exception when foreign_key_violation then null;
  end;
end $$;

delete from catalogue.categories where id = :'test_category_id';
delete from catalogue.academies where id = :'test_academy_id';

select public.assert_true(
  (select count(*) = 7 from catalogue.academies)
  and (select count(*) = 0 from catalogue.categories where slug = 'academy-test-category')
  and (select count(*) = 0 from catalogue.categories where academy_id is null),
  'A9 cleanup leaves the seven seeded academies and every category mapped');

select public.assert_true(
  orders.setting_bool('feature_academies', true) = false,
  'A9 the academy hub flag is left false');

select 'academies test passed' as result;
