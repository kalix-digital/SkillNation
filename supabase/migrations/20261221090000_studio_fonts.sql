-- P16-3 (SN-FS-STU-001 F16, SN-DSS-001 §4, §8; SN-ADR-032; SN-API-001 §3.12).
--
-- Approved self-hosted Studio font registry. Six OFL-1.1 font files live in the repository under
-- `public/fonts/studio/` with their licence texts next to them. Only these approved fonts appear
-- in the Studio font picker; users cannot upload fonts in R7. Rows are seeded enabled because the
-- licence evidence (OFL-1.1 and source URL) is recorded here and the licence text is committed.
-- The files are Fontsource static builds of Inter (Latin) and Noto Sans Arabic / Noto Naskh Arabic
-- (Arabic); the Fontsource packages are released under the SIL Open Font License 1.1.

insert into studio.fonts
  (id, family, weight, style, scripts, file_path, licence, licence_source_url, version, is_enabled)
values
  ('inter-400', 'Inter', 400, 'normal', array['Latin'],
   '/fonts/studio/inter-latin-400-normal.woff2', 'OFL-1.1',
   'https://github.com/google/fonts/blob/main/ofl/inter/OFL.txt', '5.1.0', true),
  ('inter-600', 'Inter', 600, 'normal', array['Latin'],
   '/fonts/studio/inter-latin-600-normal.woff2', 'OFL-1.1',
   'https://github.com/google/fonts/blob/main/ofl/inter/OFL.txt', '5.1.0', true),
  ('inter-700', 'Inter', 700, 'normal', array['Latin'],
   '/fonts/studio/inter-latin-700-normal.woff2', 'OFL-1.1',
   'https://github.com/google/fonts/blob/main/ofl/inter/OFL.txt', '5.1.0', true),
  ('noto-sans-arabic-400', 'Noto Sans Arabic', 400, 'normal', array['Arabic'],
   '/fonts/studio/noto-sans-arabic-arabic-400-normal.woff2', 'OFL-1.1',
   'https://github.com/google/fonts/blob/main/ofl/notosansarabic/OFL.txt', '5.1.0', true),
  ('noto-sans-arabic-700', 'Noto Sans Arabic', 700, 'normal', array['Arabic'],
   '/fonts/studio/noto-sans-arabic-arabic-700-normal.woff2', 'OFL-1.1',
   'https://github.com/google/fonts/blob/main/ofl/notosansarabic/OFL.txt', '5.1.0', true),
  ('noto-naskh-arabic-700', 'Noto Naskh Arabic', 700, 'normal', array['Arabic'],
   '/fonts/studio/noto-naskh-arabic-arabic-700-normal.woff2', 'OFL-1.1',
   'https://github.com/google/fonts/blob/main/ofl/notonaskharabic/OFL.txt', '5.1.0', true)
on conflict (id) do update set
  family = excluded.family,
  weight = excluded.weight,
  style = excluded.style,
  scripts = excluded.scripts,
  file_path = excluded.file_path,
  licence = excluded.licence,
  licence_source_url = excluded.licence_source_url,
  version = excluded.version,
  is_enabled = excluded.is_enabled;
