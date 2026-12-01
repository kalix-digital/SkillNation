-- Static page CMS (P10-6 slice B, SN-SPC-001 §7 S1–S12, SN-FR-150, SN-MOD-018).
--
-- Runs last and owns the `content` schema's rows: it is the only suite that writes a page, and it
-- reuses the accounts the earlier suites leave behind — account 1 a learner, account 4 an admin,
-- account 6 a course manager and account 16 the moderator added by course_moderation.sql.
-- `public.assert_true` is defined by rls_smoke.sql and `public.assert_raises` by instructor_dashboard.sql.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/static_page_cms.sql

-- The plan's validation cases expect the refused *field* to be named in the error detail, which
-- assert_raises does not look at.
create or replace function public.assert_raises_detail(
  p_sql text,
  p_state text,
  p_detail text,
  p_message text
)
returns void
language plpgsql
as $$
declare
  v_state text;
  v_detail text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_detail = pg_exception_detail;
    if v_state = p_state and v_detail = p_detail then
      return;
    end if;
    raise exception 'ASSERT FAILED: % (expected %/%, got %/% %)',
      p_message, p_state, p_detail, v_state, v_detail, sqlerrm;
  end;

  raise exception 'ASSERT FAILED: % (expected %/%, nothing raised)', p_message, p_state, p_detail;
end;
$$;

-- ---------------------------------------------------------------- the seed (S12)
-- Every page enters published at version 1 with the R1 text, so nothing regresses when slice E
-- switches the public pages over to the database.

select public.assert_true(
  (select count(*) from content.pages) = 6,
  'the six static pages are seeded');

select public.assert_true(
  (select count(*) from content.pages
    where status = 'published' and version = 1 and publish_at <= now()) = 6,
  'every seeded page is published at version 1');

select public.assert_true(
  (select count(*) from content.pages where last_updated = '2026-11-16') = 6,
  'the seeded pages carry the R1 last-updated date');

select public.assert_true(
  (select sections -> 0 ->> 'heading' from content.pages where slug = 'about') = 'Our mission',
  'the about page starts with its R1 first heading');

select public.assert_true(
  (select count(*) from content.pages
    where btrim(title) <> '' and btrim(description) <> '') = 6,
  'every seeded page has a title and a meta description');

select public.assert_true(
  (select jsonb_array_length(faqs) from content.pages where slug = 'help') = 4,
  'the help page keeps its four FAQ groups');

select public.assert_true(
  (select count(*) from content.page_versions where version = 1 and published_at is not null) = 6,
  'each seeded page has its version 1 in the history');

-- ---------------------------------------------------------------- public reads (S1)
set role anon;

select public.assert_true(
  (select content.public_page('about') ->> 'title') = 'About SkillNation',
  'an anonymous caller reads a published page');

select public.assert_true(
  (select content.public_page('about') ->> 'lastUpdated') = '2026-11-16',
  'the public read carries the record''s own last-updated date');

select public.assert_raises(
  $sql$select content.public_page('pricing')$sql$,
  'P0002',
  'an unknown slug is not found, not an empty page');

reset role;

-- ---------------------------------------------------------------- refusals (S4, S5, S6)
set role anon;

select public.assert_raises(
  $sql$select content.save_page('terms', 'T', 'D', null, '[]'::jsonb, null, false)$sql$,
  '42501',
  'an anonymous caller cannot save a page');

select public.assert_raises(
  $sql$select content.publish_page('terms')$sql$,
  '42501',
  'an anonymous caller cannot publish a page');

select public.assert_raises(
  $sql$select content.revert_page('terms', 1)$sql$,
  '42501',
  'an anonymous caller cannot revert a page');

select public.assert_raises(
  $sql$select content.page_history('terms')$sql$,
  '42501',
  'an anonymous caller cannot read the page history');

reset role;

-- A learner holds `authenticated` but no staff role.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select content.save_page('terms', 'T', 'D', null, '[]'::jsonb, null, false)$sql$,
  '42501',
  'a learner cannot save a page');

select public.assert_raises(
  $sql$select content.page_history('terms')$sql$,
  '42501',
  'a learner cannot read the page history');

-- A moderator reviews courses, not policy text (D7).
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select public.assert_raises(
  $sql$select content.save_page('terms', 'T', 'D', null, '[]'::jsonb, null, false)$sql$,
  '42501',
  'a moderator cannot save a page');

select public.assert_raises(
  $sql$select content.publish_page('terms')$sql$,
  '42501',
  'a moderator cannot publish a page');

-- The closed tables: even a staff account cannot write them directly.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_raises(
  $sql$insert into content.pages (slug, title, description) values ('about', 'Hijacked', 'Hijacked')$sql$,
  '42501',
  'a page cannot be inserted directly');

select public.assert_raises(
  $sql$update content.pages set title = 'Hijacked' where slug = 'about'$sql$,
  '42501',
  'a page cannot be updated directly');

select public.assert_raises(
  $sql$delete from content.page_versions where slug = 'about'$sql$,
  '42501',
  'a version cannot be deleted directly');

reset role;

select public.assert_true(
  (select title from content.pages where slug = 'about') = 'About SkillNation',
  'the refused writes left the page untouched');

select public.assert_true(
  (select count(*) from content.page_versions where slug = 'about') = 1,
  'the refused delete left the history untouched');

-- ---------------------------------------------------------------- save a draft (S7, S2)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select content.save_page(
  'terms',
  'Terms of service (draft)',
  'The terms that govern your use of SkillNation.',
  'Draft intro for review.',
  '[{"heading":"Using SkillNation","paragraphs":["Updated wording for the draft."]}]'::jsonb,
  null,
  false
);

reset role;

select public.assert_true(
  (select status = 'draft' and version = 2 and intro = 'Draft intro for review.'
     from content.pages where slug = 'terms'),
  'saving a draft moves the row to draft and bumps the version');

select public.assert_true(
  (select count(*) from content.page_versions where slug = 'terms') = 2,
  'a save appends exactly one version');

select public.assert_true(
  (select saved_by = '00000000-0000-0000-0000-000000000004' and published_at is null
     from content.page_versions where slug = 'terms' and version = 2),
  'the draft version records its author and is not published');

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'content.page_drafted' and target_type = 'content.page'
      and target_id = 'terms'
      and actor_account_id = '00000000-0000-0000-0000-000000000004') = 1,
  'the draft is audited against the editor');

-- The draft is invisible to the public (S2), and indistinguishable from a missing page.
set role anon;

select public.assert_raises(
  $sql$select content.public_page('terms')$sql$,
  'P0002',
  'a draft page is not found for an anonymous caller');

reset role;

-- ---------------------------------------------------------------- publish (S8)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select content.publish_page('terms');

reset role;

select public.assert_true(
  (select status = 'published' and last_updated = current_date from content.pages where slug = 'terms'),
  'publishing stamps today''s date on the record');

select public.assert_true(
  (select published_at is not null from content.page_versions where slug = 'terms' and version = 2),
  'publishing fills the published instant of the current version');

set role anon;

select public.assert_true(
  (select content.public_page('terms') ->> 'title') = 'Terms of service (draft)',
  'the published edit is what the public reads');

select public.assert_true(
  (select content.public_page('terms') ->> 'lastUpdated') = to_char(current_date, 'YYYY-MM-DD'),
  'the public read carries today''s date after publication');

reset role;

-- ---------------------------------------------------------------- scheduling (S3)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select content.publish_page('privacy', now() + interval '1 day');

reset role;

set role anon;

select public.assert_raises(
  $sql$select content.public_page('privacy')$sql$,
  'P0002',
  'a page scheduled for tomorrow is not public yet');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

-- Standing in for the same page read once its instant has passed.
select content.publish_page('privacy', now() - interval '1 minute');

reset role;

set role anon;

select public.assert_true(
  (select content.public_page('privacy') ->> 'title') = 'Privacy policy',
  'the same page is public once its publication instant has passed');

reset role;

-- ---------------------------------------------------------------- validation (S9)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, null, false)',
         'terms', '', 'The terms that govern your use of SkillNation.', '[]'),
  '22023', 'title',
  'an empty title is refused and names the field');

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, null, false)',
         'terms', repeat('a', 121), 'The terms that govern your use of SkillNation.', '[]'),
  '22023', 'title',
  'a 121-character title is refused');

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, null, false)',
         'terms', 'Terms of service', repeat('a', 321), '[]'),
  '22023', 'description',
  'a 321-character description is refused');

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, null, false)',
         'terms', 'Terms of service', 'The terms that govern your use of SkillNation.',
         (select jsonb_agg(jsonb_build_object('heading', 'Heading ' || i))::text
            from generate_series(1, 21) as i)),
  '22023', 'sections',
  'a page with 21 sections is refused');

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, null, false)',
         'terms', 'Terms of service', 'The terms that govern your use of SkillNation.',
         jsonb_build_array(jsonb_build_object(
           'heading', 'Using SkillNation',
           'paragraphs', jsonb_build_array(repeat('b', 4001))))::text),
  '22023', 'sections',
  'a 4,001-character paragraph is refused');

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, %L::jsonb, false)',
         'terms', 'Terms of service', 'The terms that govern your use of SkillNation.', '[]',
         jsonb_build_array(jsonb_build_object(
           'group', 'Learning',
           'items', jsonb_build_array(jsonb_build_object(
             'question', 'Is this answer too long?',
             'answer', repeat('c', 2001)))))::text),
  '22023', 'faqs',
  'a 2,001-character FAQ answer is refused');

select public.assert_raises_detail(
  format('select content.save_page(%L, %L, %L, null, %L::jsonb, null, false)',
         'pricing', 'Pricing', 'A page the application has no route for.', '[]'),
  '22023', 'slug',
  'a slug outside the six known pages is refused');

reset role;

select public.assert_true(
  (select title = 'Terms of service (draft)' and version = 2
     from content.pages where slug = 'terms'),
  'a refused save leaves the page unchanged');

select public.assert_true(
  (select count(*) from content.page_versions where slug = 'terms') = 2,
  'a refused save appends no version');

-- ---------------------------------------------------------------- revert (S10)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select content.revert_page('terms', 1);

reset role;

select public.assert_true(
  (select version = 3 and title = 'Terms of service' and status = 'published'
     from content.pages where slug = 'terms'),
  'revert republishes the old text as a new version');

select public.assert_true(
  (select count(*) from content.page_versions where slug = 'terms') = 3,
  'revert appends rather than rewriting the history');

select public.assert_true(
  (select title from content.page_versions where slug = 'terms' and version = 2)
    = 'Terms of service (draft)',
  'the version that was reverted from is still in the history');

select public.assert_true(
  (select title = 'Terms of service' from content.page_versions where slug = 'terms' and version = 3),
  'the new version carries version 1''s text');

set role anon;

select public.assert_true(
  (select content.public_page('terms') ->> 'version') = '3'
    and (select content.public_page('terms') ->> 'title') = 'Terms of service',
  'the public read serves the reverted text');

reset role;

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'content.page_reverted' and target_id = 'terms') = 1,
  'the revert is audited');

-- ---------------------------------------------------------------- actors and history (S11)
-- A Course Manager may edit too, and their save names them, not the admin who edited before.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

select content.save_page(
  'help',
  'Help centre',
  'Find answers about learning, payments, teaching and your SkillNation account.',
  'Answers to common questions about learning on SkillNation.',
  '[]'::jsonb,
  '[{"group":"Learning","items":[{"question":"How do I enrol in a course?","answer":"Open a course page and choose the enrol or start option."}]}]'::jsonb,
  false
);

reset role;

select public.assert_true(
  (select saved_by = '00000000-0000-0000-0000-000000000006'
     from content.page_versions where slug = 'help' and version = 2),
  'a Course Manager''s save names them as the author');

select public.assert_true(
  (select count(*) from admin.audit_log
    where action = 'content.page_drafted' and target_id = 'help'
      and actor_account_id = '00000000-0000-0000-0000-000000000006') = 1,
  'the Course Manager''s save is audited against them');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select content.publish_page('help');

select public.assert_true(
  (select jsonb_array_length(content.page_history('help')) = 2
      and (content.page_history('help') -> 0 ->> 'version')::int = 2),
  'the history reads newest first for staff');

reset role;

-- ---------------------------------------------------------------- staff reads (slice C)
-- SN-API-115 and SN-API-116 read through guarded functions, because both tables are closed to
-- clients and `public_page` only ever returns a published, due page. The refusals come before the
-- reads so the reader can tell a closed function from one that happens to return nothing.
set role anon;

select public.assert_raises(
  $sql$select content.list_pages()$sql$,
  '42501',
  'an anonymous caller cannot list the pages');

select public.assert_raises(
  $sql$select content.staff_page('about')$sql$,
  '42501',
  'an anonymous caller cannot read a page''s stored body');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select content.list_pages()$sql$,
  '42501',
  'a learner cannot list the pages');

-- A moderator reviews courses, not policy text (D7), so the staff reads are closed to them too.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';

select public.assert_raises(
  $sql$select content.staff_page('about')$sql$,
  '42501',
  'a moderator cannot read a page''s stored body');

reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

select public.assert_true(
  (select jsonb_array_length(content.list_pages()) = 6),
  'a Course Manager lists the six pages');

select public.assert_true(
  (select content.list_pages() -> 0 ->> 'slug') = 'about'
    and (select content.list_pages() -> 0 ->> 'title') = 'About SkillNation',
  'the list is ordered by slug and carries each page''s title');

select public.assert_true(
  (select content.staff_page('help') ->> 'version') = '2'
    and (select content.staff_page('help') ->> 'status') = 'published',
  'the staff read carries the current version and status');

select public.assert_true(
  (select content.staff_page('help') -> 'sections') = '[]'::jsonb,
  'the staff read carries the stored body, not the rendered page');

select public.assert_raises(
  $sql$select content.staff_page('pricing')$sql$,
  'P0002',
  'a slug outside the six has no staff row');

reset role;

select 'Static page CMS test passed' as result;
