-- P16-3: Studio font registry seed (SN-FS-STU-001 F16, SN-DSS-001 §8, SN-ADR-032).
--
-- Covers: the six approved OFL-1.1 fonts are present and enabled, each has licence evidence and a
-- repository font path; clients can read enabled fonts under RLS but cannot write the registry.
-- Own accounts 167; leaves feature_studio false.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/studio_fonts.sql

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000167', 'studio-fonts@example.test', '{"display_name":"Studio Fonts"}');
update identity.accounts set email_verified_at = now()
where id = '00000000-0000-0000-0000-000000000167';
insert into ai.account_age (account_id, date_of_birth) values
  ('00000000-0000-0000-0000-000000000167', '1991-03-03');

select public.assert_true(
  (select count(*) = 6
      and bool_and(is_enabled)
      and bool_and(licence = 'OFL-1.1')
      and bool_and(licence_source_url like 'https://%')
      and bool_and(file_path like '/fonts/studio/%.woff2')
      and bool_and(cardinality(scripts) >= 1)
   from studio.fonts
   where id in (
     'inter-400', 'inter-600', 'inter-700',
     'noto-sans-arabic-400', 'noto-sans-arabic-700', 'noto-naskh-arabic-700'
   )),
  'P16-3 six approved OFL fonts are seeded enabled with licence evidence and repository paths');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000167';
select public.assert_true(
  (select count(*) = 6 from studio.fonts where is_enabled),
  'P16-3 authenticated clients can read the enabled font registry');

do $$
begin
  begin
    insert into studio.fonts (id, family, weight, style, scripts, file_path, licence, licence_source_url, version)
    values ('evil-400', 'Evil', 400, 'normal', array['Latin'], '/x.woff2', 'OFL-1.1', 'https://x.test', '1');
    raise exception 'ASSERT FAILED: a client wrote to studio.fonts';
  exception when insufficient_privilege then
    null;
  end;
end $$;
reset role;
