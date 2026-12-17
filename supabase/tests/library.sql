-- Knowledge Library (P14-5; SN-FS-LIB-001 F01–F19, SN-BR-421…430, SN-DBD-001 §12.3–12.5).
--
-- Covers: closed feature flag, closed direct writes, category/tag/resource lifecycle, publish rights
-- checks (attestation and rights note), anonymous published-only reads, atomic access counter with
-- no identity, archive/takedown hiding, restore, external https links, file type/size rejection,
-- role refusals and Administrator-only hub switch. Own accounts (111 learner, 112 moderator,
-- 113 content manager, 114 admin) keep it clear of earlier suites. Cleanup deletes its own rows and
-- leaves feature_library false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/library.sql

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000111', 'library-learner@example.test', '{"display_name":"Library Learner"}'),
  ('00000000-0000-0000-0000-000000000112', 'library-moderator@example.test', '{"display_name":"Library Moderator"}'),
  ('00000000-0000-0000-0000-000000000113', 'library-content@example.test', '{"display_name":"Library Content Manager"}'),
  ('00000000-0000-0000-0000-000000000114', 'library-admin@example.test', '{"display_name":"Library Admin"}');

update identity.accounts set email_verified_at = now()
where id in (
  '00000000-0000-0000-0000-000000000111',
  '00000000-0000-0000-0000-000000000112',
  '00000000-0000-0000-0000-000000000113',
  '00000000-0000-0000-0000-000000000114'
);

insert into identity.role_assignments (account_id, role) values
  ('00000000-0000-0000-0000-000000000112', 'moderator'),
  ('00000000-0000-0000-0000-000000000113', 'content_manager'),
  ('00000000-0000-0000-0000-000000000114', 'admin');

-- ---------------------------------------------------------------- flag and empty public state
select public.assert_true(
  orders.setting_bool('feature_library', true) = false,
  'L1 feature_library defaults to false');
select public.assert_true(
  (select count(*) = 0 from library.resources),
  'L1 the Library seeds no placeholder resources');

set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 0 from library.resources),
  'L2 anon reads no draft resources');
select public.assert_true(
  (select count(*) = 0 from library.categories)
  and (select count(*) = 0 from library.tags),
  'L2 anon reads no categories or tags before any exist');
reset role;

-- ---------------------------------------------------------------- Content Manager taxonomy
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000113';

select library.create_category('study-skills', 'Study Skills', 'Guides for better study habits.') as category_id \gset
select set_config('test.library_category', :'category_id', false);

select library.create_tag('exams', 'Exams') as tag_id \gset
select set_config('test.library_tag', :'tag_id', false);

select public.assert_true(
  (select count(*) = 1 from library.categories where slug = 'study-skills' and is_active)
  and (select count(*) = 1 from library.tags where slug = 'exams' and is_active),
  'L3 a content manager creates a category and a tag');

do $$
begin
  begin
    perform library.create_category('study-skills', 'Duplicate', null);
    raise exception 'ASSERT FAILED: a duplicate category slug was accepted';
  exception when unique_violation then null;
  end;
  begin
    perform library.create_tag('x', 'Bad slug');
    raise exception 'ASSERT FAILED: an invalid tag slug was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

select public.assert_true(
  (select count(*) = 1 from library.categories) and (select count(*) = 1 from library.tags),
  'L3 refused taxonomy writes leave the tables unchanged');

select library.create_resource(
  'study-timetable-guide',
  'Study Timetable Guide',
  'A practical guide to planning a weekly study timetable that you can keep.',
  '# Plan your week\n\nUse a simple timetable and review it each Sunday.',
  current_setting('test.library_category')::uuid,
  null,
  'pdf',
  'library/files/study-timetable.pdf',
  'study-timetable-guide.pdf',
  204800,
  'application/pdf',
  null,
  null,
  'SkillNation Team',
  'SkillNation',
  'CC BY 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
  'licensed',
  null,
  array['exams']
) as resource_id \gset
select set_config('test.library_resource', :'resource_id', false);

select public.assert_true(
  (select status = 'draft' and download_count = 0 and published_at is null
          and rights_confirmed_at is null
     from library.resources where id = :'resource_id'),
  'L4 a content manager creates a draft resource with no invented download count');

select public.assert_true(
  (select count(*) = 1 from library.resource_tags rt
    where rt.resource_id = :'resource_id' and rt.tag_id = :'tag_id'),
  'L4 the resource tag link is stored');

-- Direct writes are closed for everyone, including Content Manager.
do $$
begin
  begin
    insert into library.resources (slug, title, summary, description, category_id, resource_type,
      external_url, author_name, source_name, licence_name, rights_basis)
    values ('direct-resource', 'Direct Resource', 'This row must never be accepted.', 'Nope',
      current_setting('test.library_category')::uuid, 'external_link', 'https://example.test',
      'Author', 'Source', 'CC BY 4.0', 'platform_authored');
    raise exception 'ASSERT FAILED: content_manager inserted a resource directly';
  exception when insufficient_privilege then null;
  end;
  begin
    update library.resources set download_count = 999 where id = current_setting('test.library_resource')::uuid;
    raise exception 'ASSERT FAILED: content_manager changed a download count directly';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into library.categories (slug, name) values ('direct-category', 'Direct Category');
    raise exception 'ASSERT FAILED: content_manager inserted a category directly';
  exception when insufficient_privilege then null;
  end;
  begin
    update library.tags set name = 'Hijacked' where slug = 'exams';
    raise exception 'ASSERT FAILED: content_manager changed a tag directly';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- publish rules (F05, BR-422)
do $$
begin
  begin
    perform library.set_resource_status(current_setting('test.library_resource')::uuid, 'publish', null, false);
    raise exception 'ASSERT FAILED: publish succeeded without a rights attestation';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform library.set_resource_status(current_setting('test.library_resource')::uuid, 'publish', null, true);
    raise exception 'ASSERT FAILED: publish succeeded with a missing rights note';
  exception when invalid_parameter_value then null;
  end;
end $$;

select public.assert_true(
  (select status = 'draft' from library.resources where id = :'resource_id'),
  'L5 refused publish attempts leave the resource as a draft');

select library.update_resource(
  :'resource_id',
  'Study Timetable Guide',
  'A practical guide to planning a weekly study timetable that you can keep.',
  '# Plan your week\n\nUse a simple timetable and review it each Sunday.',
  :'category_id'::uuid,
  null,
  'pdf',
  'library/files/study-timetable.pdf',
  'study-timetable-guide.pdf',
  204800,
  'application/pdf',
  null,
  null,
  'SkillNation Team',
  'SkillNation',
  'CC BY 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
  'licensed',
  'Written by the SkillNation team and shared under CC BY 4.0.',
  array['exams'],
  false
);

select library.set_resource_status(:'resource_id', 'publish', null, true);
select public.assert_true(
  (select status = 'published' and published_at is not null
          and rights_confirmed_at is not null
          and rights_confirmed_by = '00000000-0000-0000-0000-000000000113'
     from library.resources where id = :'resource_id'),
  'L5 publishing records the timestamp, the attesting staff member and the rights state');

-- ---------------------------------------------------------------- anon reads published only
reset role;
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  (select count(*) = 1 from library.resources where slug = 'study-timetable-guide')
  and (select count(*) = 1 from library.resource_tags)
  and (select count(*) = 1 from library.categories where slug = 'study-skills')
  and (select count(*) = 1 from library.tags where slug = 'exams'),
  'L6 anon reads the published resource, its tags and active taxonomy');

do $$
begin
  begin
    update library.resources set title = 'Anon edit' where slug = 'study-timetable-guide';
    raise exception 'ASSERT FAILED: anon updated a resource';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into library.tags (slug, name) values ('anon-tag', 'Anon Tag');
    raise exception 'ASSERT FAILED: anon inserted a tag';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Closed flag: the access function returns no row and never increments.
select public.assert_true(
  (select count(*) = 0 from library.record_access('study-timetable-guide')),
  'L7 record_access refuses while feature_library is false');
reset role;
select public.assert_true(
  (select download_count = 0 from library.resources where id = :'resource_id'),
  'L7 the closed-flag refusal does not increment the counter');

-- Administrator opens the hub.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000114';
select library.set_library_visibility(true);
select public.assert_true(
  orders.setting_bool('feature_library', false) = true,
  'L8 an administrator opens the Library hub');

reset role;
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select resource_type = 'pdf' and file_path = 'library/files/study-timetable.pdf'
          and external_url is null and file_name = 'study-timetable-guide.pdf'
     from library.record_access('study-timetable-guide')),
  'L7 record_access returns the hosted file target when the hub is open');
reset role;
select public.assert_true(
  (select download_count = 1 from library.resources where id = :'resource_id'),
  'L7 record_access increments the real download counter once');

-- No per-user history table or identity is recorded by the access function.
select public.assert_true(
  (select count(*) = 0 from information_schema.columns
    where table_schema = 'library' and table_name = 'resources' and column_name like '%account%'),
  'L7 the resource table stores no per-user download history');

-- ---------------------------------------------------------------- archive, restore, takedown
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000113';

do $$
begin
  begin
    perform library.set_resource_status(current_setting('test.library_resource')::uuid, 'archive', '  ', false);
    raise exception 'ASSERT FAILED: archive succeeded without a reason';
  exception when invalid_parameter_value then null;
  end;
end $$;

select library.set_resource_status(:'resource_id', 'archive', 'Replaced by a newer edition.', false);
reset role;
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 0 from library.resources where slug = 'study-timetable-guide')
  and (select count(*) = 0 from library.record_access('study-timetable-guide')),
  'L9 archiving hides the resource from anonymous reads and access');
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000113';
select library.set_resource_status(:'resource_id', 'restore', 'Restored for review.', false);
select public.assert_true(
  (select status = 'draft' from library.resources where id = :'resource_id'),
  'L9 restore returns an archived resource to draft');
select library.set_resource_status(:'resource_id', 'publish', null, true);
select library.set_resource_status(:'resource_id', 'takedown', 'Rights concern reported by a reader.', false);
select public.assert_true(
  (select status = 'archived' from library.resources where id = :'resource_id'),
  'L9 takedown archives the resource');
reset role;
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 0 from library.resources where slug = 'study-timetable-guide'),
  'L9 a taken-down resource is hidden immediately');
reset role;

-- ---------------------------------------------------------------- reassign rights basis requires confirmation
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000113';
select library.set_resource_status(:'resource_id', 'restore', 'Review again.', false);
select library.set_resource_status(:'resource_id', 'publish', null, true);

do $$
begin
  begin
    perform library.update_resource(
      current_setting('test.library_resource')::uuid,
      'Study Timetable Guide',
      'A practical guide to planning a weekly study timetable that you can keep.',
      '# Plan your week',
      current_setting('test.library_category')::uuid,
      null, 'pdf', 'library/files/study-timetable.pdf', 'study-timetable-guide.pdf',
      204800, 'application/pdf', null, null,
      'SkillNation Team', 'SkillNation', 'CC BY 4.0',
      'https://creativecommons.org/licenses/by/4.0/',
      'platform_authored', null, array['exams'], false
    );
    raise exception 'ASSERT FAILED: a published resource changed rights basis without confirmation';
  exception when invalid_parameter_value then null;
  end;
end $$;

select library.update_resource(
  :'resource_id',
  'Study Timetable Guide',
  'A practical guide to planning a weekly study timetable that you can keep.',
  '# Plan your week',
  :'category_id'::uuid,
  null, 'pdf', 'library/files/study-timetable.pdf', 'study-timetable-guide.pdf',
  204800, 'application/pdf', null, null,
  'SkillNation Team', 'SkillNation', 'CC BY 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
  'platform_authored', null, array['exams'], true
);
select public.assert_true(
  (select rights_basis = 'platform_authored'
          and rights_confirmed_by = '00000000-0000-0000-0000-000000000113'
     from library.resources where id = :'resource_id'),
  'L10 a rights-basis change on a published resource succeeds with new confirmation');

-- ---------------------------------------------------------------- external links and file validation
select library.create_resource(
  'free-study-checklist',
  'Free Study Checklist',
  'A short external checklist for planning revision sessions and tracking progress.',
  'Open the external checklist.',
  :'category_id'::uuid,
  null, 'external_link', null, null, null, null,
  'https://example.org/study-checklist', null,
  'SkillNation Team', 'SkillNation', 'SkillNation authored', null,
  'platform_authored', null, array['exams']
) as external_id \gset
select set_config('test.library_external', :'external_id', false);
select library.set_resource_status(:'external_id', 'publish', null, true);

do $$
begin
  begin
    perform library.create_resource(
      'bad-external-links', 'Bad External Link', 'This external link uses a forbidden scheme.',
      'Nope', current_setting('test.library_category')::uuid, null, 'external_link',
      null, null, null, null, 'javascript:alert(1)', null,
      'Author', 'Source', 'CC BY 4.0', null, 'platform_authored', null, array[]::text[]
    );
    raise exception 'ASSERT FAILED: a javascript: link was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform library.create_resource(
      'too-big-file', 'Too Big File', 'A hosted file over the 25 MB limit must be refused.',
      'Nope', current_setting('test.library_category')::uuid, null, 'pdf',
      'library/files/too-big.pdf', 'too-big.pdf', 30000000, 'application/pdf', null, null,
      'Author', 'Source', 'CC BY 4.0', null, 'platform_authored', null, array[]::text[]
    );
    raise exception 'ASSERT FAILED: a file over 25 MB was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform library.create_resource(
      'html-file', 'HTML File', 'An executable or HTML file must be refused as a Library file.',
      'Nope', current_setting('test.library_category')::uuid, null, 'document',
      'library/files/evil.html', 'evil.html', 100, 'text/html', null, null,
      'Author', 'Source', 'CC BY 4.0', null, 'platform_authored', null, array[]::text[]
    );
    raise exception 'ASSERT FAILED: an HTML file was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform library.create_resource(
      'traversal-file', 'Traversal File', 'A path traversal object key must be refused.',
      'Nope', current_setting('test.library_category')::uuid, null, 'pdf',
      'library/files/../secret.pdf', 'secret.pdf', 100, 'application/pdf', null, null,
      'Author', 'Source', 'CC BY 4.0', null, 'platform_authored', null, array[]::text[]
    );
    raise exception 'ASSERT FAILED: a traversal path was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

reset role;
set role anon;
set request.jwt.claim.sub = '';
select public.assert_true(
  (select count(*) = 1 from library.record_access('free-study-checklist'))
  and (select resource_type = 'external_link' and external_url = 'https://example.org/study-checklist'
          and file_path is null
     from library.record_access('free-study-checklist')),
  'L11 external access returns the https target and records the access count');
reset role;
select public.assert_true(
  (select download_count = 2 from library.resources where id = :'external_id'),
  'L11 the external access action increments the real counter twice');

-- ---------------------------------------------------------------- role matrix
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000112';
select public.assert_true(
  (select count(*) = 2 from library.resources)
  and (select count(*) = 1 from library.categories)
  and (select count(*) = 1 from library.tags),
  'L12 a moderator reads the full admin Library list');
do $$
begin
  begin
    perform library.create_tag('moderator-tag', 'Moderator Tag');
    raise exception 'ASSERT FAILED: a moderator created a tag';
  exception when insufficient_privilege then null;
  end;
  begin
    perform library.set_resource_status(current_setting('test.library_resource')::uuid, 'archive', 'No right', false);
    raise exception 'ASSERT FAILED: a moderator archived a resource';
  exception when insufficient_privilege then null;
  end;
  begin
    perform library.set_library_visibility(false);
    raise exception 'ASSERT FAILED: a moderator closed the hub';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000111';
select public.assert_true(
  (select count(*) = 1 from library.resources where slug = 'study-timetable-guide')
  and (select count(*) = 1 from library.resources where slug = 'free-study-checklist'),
  'L12 a learner reads published resources');
do $$
begin
  begin
    perform library.create_category('learner-category', 'Learner Category', null);
    raise exception 'ASSERT FAILED: a learner created a category';
  exception when insufficient_privilege then null;
  end;
  begin
    update library.resources set title = 'Learner edit' where slug = 'study-timetable-guide';
    raise exception 'ASSERT FAILED: a learner updated a resource directly';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from library.resources where slug = 'study-timetable-guide';
    raise exception 'ASSERT FAILED: a learner deleted a resource directly';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000113';
do $$
begin
  begin
    perform library.set_library_visibility(false);
    raise exception 'ASSERT FAILED: a content manager closed the Library hub';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- audit trail and cleanup
select public.assert_true(
  (select count(*) >= 1 from admin.audit_log
    where action = 'library.resource_created' and target_id = current_setting('test.library_resource')
      and actor_account_id = '00000000-0000-0000-0000-000000000113'),
  'L13 resource creation writes an audit entry for the content manager');
select public.assert_true(
  (select count(*) >= 1 from admin.audit_log
    where action = 'library.resource_published' and target_id = current_setting('test.library_resource')
      and actor_account_id = '00000000-0000-0000-0000-000000000113'),
  'L13 publishing writes an audit entry for the content manager');
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'library.resource_takedown' and target_id = current_setting('test.library_resource')
      and after ->> 'reason' = 'Rights concern reported by a reader.'),
  'L13 takedown writes an audit entry with its recorded reason');
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'setting.library_visibility' and target_id = 'feature_library'
      and actor_account_id = '00000000-0000-0000-0000-000000000114'
      and after ->> 'enabled' = 'true'),
  'L13 the Administrator hub switch records the actor and new value');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000114';
select library.set_library_visibility(false);
select public.assert_true(
  orders.setting_bool('feature_library', true) = false,
  'L14 an administrator closes the Library hub again');
reset role;

delete from library.resources;
delete from library.tags;
delete from library.categories;

select public.assert_true(
  (select count(*) = 0 from library.resources)
  and (select count(*) = 0 from library.tags)
  and (select count(*) = 0 from library.categories)
  and orders.setting_bool('feature_library', true) = false,
  'L15 cleanup leaves no Library rows and feature_library false');

select 'library test passed' as result;
