-- Media upload pipeline tests (P10-4 slice B, SN-UPL-001 §6).
-- Runs after instructor_dashboard.sql and instructor_authoring.sql, reusing their fixtures:
-- account 2 is an approved instructor, 14 a second approved instructor, 15 a revoked one,
-- 12 a pending applicant, 1 a learner and 4 an admin.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/media_upload_pipeline.sql

create or replace function public.assert_raises(
  p_sql text,
  p_state text,
  p_message text
)
returns void
language plpgsql
as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state = p_state then
      return;
    end if;
    raise exception 'ASSERT FAILED: % (expected %, got % %)', p_message, p_state, v_state, sqlerrm;
  end;

  raise exception 'ASSERT FAILED: % (expected %, nothing raised)', p_message, p_state;
end;
$$;

-- Every request and confirmation result is kept here so later statements can reach its id and path.
-- Created as `authenticated` so the role owns the table it then inserts into.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

create temp table asset_probe (label text primary key, body jsonb);

-- ---------------------------------------------------------------- approved instructor: intents (S1)

insert into asset_probe (label, body)
values ('image', media.request_asset('image', 'diagram.png', 'image/png', 1024));

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'image') = 'pending',
  'a new intent starts pending');

select public.assert_true(
  (select body ->> 'path' from asset_probe where label = 'image')
    like '00000000-0000-0000-0000-000000000002/%',
  'the reserved path is scoped to the requesting account');

select public.assert_true(
  (select body ->> 'path' from asset_probe where label = 'image') like '%.png',
  'the reserved path keeps the file extension');

select public.assert_true(
  (select body ->> 'path' from asset_probe where label = 'image') not like '%..%',
  'the reserved path cannot carry a traversal segment');

insert into asset_probe (label, body)
values ('resource', media.request_asset('resource', 'workbook.pdf', 'application/pdf', 4096));

select public.assert_true(
  (select body ->> 'kind' from asset_probe where label = 'resource') = 'resource'
  and (select body ->> 'status' from asset_probe where label = 'resource') = 'pending',
  'a resource intent is pending and carries its kind');

-- ---------------------------------------------------------------- SN-FS-CM-001 §7 refusals (S3-S5)
select public.assert_raises(
  $sql$select media.request_asset('image', 'big.png', 'image/png', 5242881)$sql$,
  '22023',
  'an image over 5 MB is refused');

select public.assert_raises(
  $sql$select media.request_asset('image', 'anim.gif', 'image/gif', 1024)$sql$,
  '22023',
  'a non JPEG/PNG/WebP image is refused');

-- The storage plan caps an object at 50 MiB, so the effective ceiling is 50 MB and not s7's 200 MB
-- (SN-UPL-001 D13). The boundary itself is admitted.
insert into asset_probe (label, body)
values ('resource_at_ceiling', media.request_asset('resource', 'ceiling.zip', 'application/zip', 52428800));

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'resource_at_ceiling') = 'pending',
  'a resource at the 50 MB storage ceiling is admitted');

select public.assert_raises(
  $sql$select media.request_asset('resource', 'huge.zip', 'application/zip', 52428801)$sql$,
  '22023',
  'a resource over the 50 MB storage ceiling is refused');

select public.assert_raises(
  $sql$select media.request_asset('resource', 'huge.zip', 'application/zip', 209715201)$sql$,
  '22023',
  'a resource over 200 MB is refused');

select public.assert_raises(
  $sql$select media.request_asset('resource', 'page.html', 'text/html', 1024)$sql$,
  '22023',
  'an HTML resource is refused');

select public.assert_raises(
  $sql$select media.request_asset('resource', 'vector.svg', 'image/svg+xml', 1024)$sql$,
  '22023',
  'an SVG resource is refused');

select public.assert_raises(
  $sql$select media.request_asset('resource', '', 'application/pdf', 1024)$sql$,
  '22023',
  'a blank file name is refused');

select public.assert_raises(
  $sql$select media.request_asset('resource', repeat('a', 121) || '.pdf', 'application/pdf', 1024)$sql$,
  '22023',
  'a 121-character file name is refused');

select public.assert_raises(
  $sql$select media.request_asset('video', 'clip.mp4', 'video/mp4', 1024)$sql$,
  '22023',
  'an unknown asset kind is refused');

select public.assert_raises(
  $sql$select media.request_asset('resource', 'empty.pdf', 'application/pdf', 0)$sql$,
  '22023',
  'a zero size is refused');

-- The table is closed to the client role, so the count is taken as the migration owner.
reset role;
select public.assert_true(
  (select count(*) from media.assets
    where owner_account_id = '00000000-0000-0000-0000-000000000002') = 3,
  'a refused request never leaves an asset row behind');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

-- ---------------------------------------------------------------- confirmation (S7, S8)
select public.assert_true(
  media.ready_asset_path(((select body ->> 'id' from asset_probe where label = 'image'))::uuid) is null,
  'a pending asset is not attachable');

insert into asset_probe (label, body)
select 'image_confirmed', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'image'))::uuid, 1024, 'image/png');

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'image_confirmed') = 'ready',
  'a confirmed object within its limits becomes ready');

select public.assert_true(
  media.ready_asset_path(((select body ->> 'id' from asset_probe where label = 'image'))::uuid)
    = (select body ->> 'path' from asset_probe where label = 'image'),
  'a ready asset hands its owner the stored path');

insert into asset_probe (label, body)
select 'image_again', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'image'))::uuid, 2048, 'image/png');

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'image_again') = 'ready',
  'confirming a ready asset is idempotent');

select public.assert_true(
  (media.asset(((select body ->> 'id' from asset_probe where label = 'image'))::uuid) ->> 'status') = 'ready',
  'the stored asset stays ready after a repeated confirmation');

-- A resource the client declared as a PDF but uploaded as HTML is rejected with a reason.
insert into asset_probe (label, body)
select 'resource_html', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'resource'))::uuid, 4096, 'text/html');

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'resource_html') = 'rejected'
  and (select body ->> 'reason' from asset_probe where label = 'resource_html')
    = 'That file type cannot be shared as a resource.',
  'a resource that arrived as HTML is rejected with its reason');

select public.assert_true(
  (media.asset(((select body ->> 'id' from asset_probe where label = 'resource'))::uuid) ->> 'rejectionReason')
    = 'That file type cannot be shared as a resource.',
  'the rejection reason is persisted');

select public.assert_true(
  media.ready_asset_path(((select body ->> 'id' from asset_probe where label = 'resource'))::uuid) is null,
  'a rejected asset is not attachable');

-- An object larger than the confirmed limit.
insert into asset_probe (label, body)
values ('resource_big', media.request_asset('resource', 'bundle.zip', 'application/zip', 1024));

insert into asset_probe (label, body)
select 'resource_big_confirmed', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'resource_big'))::uuid, 250000000, 'application/zip');

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'resource_big_confirmed') = 'rejected'
  and (select body ->> 'reason' from asset_probe where label = 'resource_big_confirmed')
    = 'Resources are limited to 50 MB.',
  'an oversized object is rejected at confirmation with the ceiling');

-- An intent whose object never arrived.
insert into asset_probe (label, body)
values ('never_arrived', media.request_asset('image', 'missing.webp', 'image/webp', 2048));

insert into asset_probe (label, body)
select 'never_arrived_confirmed', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'never_arrived'))::uuid, null, null);

select public.assert_true(
  (select body ->> 'reason' from asset_probe where label = 'never_arrived_confirmed')
    = 'The upload did not arrive.',
  'a missing object is rejected rather than left pending');

-- ---------------------------------------------------------------- another author cannot touch it (S6, S9)
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';

select public.assert_raises(
  format(
    $sql$select media.confirm_asset(%L::uuid, 1024, 'image/png')$sql$,
    (select body ->> 'id' from asset_probe where label = 'image')
  ),
  '42501',
  'another instructor cannot confirm a foreign asset');

select public.assert_raises(
  format(
    $sql$select media.asset(%L::uuid)$sql$,
    (select body ->> 'id' from asset_probe where label = 'image')
  ),
  '42501',
  'another instructor cannot read a foreign asset');

select public.assert_true(
  media.ready_asset_path(((select body ->> 'id' from asset_probe where label = 'image'))::uuid) is null,
  'another instructor gets no attachable path');

insert into asset_probe (label, body)
values ('fourteen_image', media.request_asset('image', 'own.png', 'image/png', 512));

select public.assert_true(
  (select body ->> 'path' from asset_probe where label = 'fourteen_image')
    like '00000000-0000-0000-0000-00000000000e/%',
  'the second instructor gets a path of their own');

select public.assert_true(
  media.ready_asset_path(((select body ->> 'id' from asset_probe where label = 'fourteen_image'))::uuid) is null,
  'the second instructor cannot attach their own pending asset either');

-- ---------------------------------------------------------------- callers without the capability (S2)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $sql$select media.request_asset('image', 'x.png', 'image/png', 1024)$sql$,
  '42501',
  'a learner cannot request an upload');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';

select public.assert_raises(
  $sql$select media.request_asset('image', 'x.png', 'image/png', 1024)$sql$,
  '42501',
  'a pending applicant cannot request an upload');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';

select public.assert_raises(
  $sql$select media.request_asset('image', 'x.png', 'image/png', 1024)$sql$,
  '42501',
  'a revoked instructor cannot request an upload');

-- ---------------------------------------------------------------- the table is closed to clients (S11)
select public.assert_raises(
  $sql$insert into media.assets (owner_account_id, kind, original_name, content_type, declared_size_bytes, storage_path)
       values ('00000000-0000-0000-0000-000000000002', 'image', 'x.png', 'image/png', 1024, 'forged/path.png')$sql$,
  '42501',
  'a client cannot insert an asset row directly');

select public.assert_raises(
  $sql$select count(*) from media.assets$sql$,
  '42501',
  'a client cannot read the asset table directly');

-- Staff authoring platform courses keep the intent path.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

insert into asset_probe (label, body)
values ('admin_image', media.request_asset('image', 'console.png', 'image/png', 1024));

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'admin_image') = 'pending'
  and (select body ->> 'path' from asset_probe where label = 'admin_image')
    like '00000000-0000-0000-0000-000000000004/%',
  'an admin can request an upload intent');

reset role;

-- ---------------------------------------------------------------- anonymous has no grant (S10)
set role anon;

select public.assert_raises(
  $sql$select media.request_asset('image', 'x.png', 'image/png', 1024)$sql$,
  '42501',
  'an anonymous caller cannot request an upload');

reset role;

-- ---------------------------------------------------------------- audio intents (P8-45)
-- Placed last so the account-2 count above stays as it was.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

insert into asset_probe (label, body)
values ('audio', media.request_asset('audio', 'lesson.mp3', 'audio/mpeg', 52428800));

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'audio') = 'pending'
  and (select body ->> 'kind' from asset_probe where label = 'audio') = 'audio'
  and (select body ->> 'path' from asset_probe where label = 'audio') like '%.mp3',
  'an audio intent at the 50 MB ceiling is pending with an mp3 path');

select public.assert_raises(
  $sql$select media.request_asset('audio', 'huge.mp3', 'audio/mpeg', 52428801)$sql$,
  '22023',
  'an audio file over 50 MB is refused');

select public.assert_raises(
  $sql$select media.request_asset('audio', 'page.html', 'text/html', 1024)$sql$,
  '22023',
  'a non-audio file type is refused as audio');

insert into asset_probe (label, body)
select 'audio_html', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'audio'))::uuid, 2048, 'text/html');

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'audio_html') = 'rejected'
  and (select body ->> 'reason' from asset_probe where label = 'audio_html')
    = 'Audio files must be MP3, M4A, AAC, Ogg or WAV.',
  'an audio object that arrived as HTML is rejected with the audio reason');

insert into asset_probe (label, body)
values ('audio_good', media.request_asset('audio', 'narration.m4a', 'audio/mp4', 4096));

insert into asset_probe (label, body)
select 'audio_good_confirmed', media.confirm_asset(
  ((select body ->> 'id' from asset_probe where label = 'audio_good'))::uuid, 4096, 'audio/mp4');

select public.assert_true(
  (select body ->> 'status' from asset_probe where label = 'audio_good_confirmed') = 'ready'
  and media.ready_asset_path(((select body ->> 'id' from asset_probe where label = 'audio_good'))::uuid)
    = (select body ->> 'path' from asset_probe where label = 'audio_good'),
  'a confirmed audio file becomes ready and hands its path to its owner');

reset role;

select 'Media upload pipeline test passed' as result;
