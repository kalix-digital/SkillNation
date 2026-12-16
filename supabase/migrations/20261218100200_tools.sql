-- P14-3 (SN-FS-TOOLS-001, SN-FR-230…244, SN-BR-411…420, SN-API-122/123/133,
-- SN-DBD-001 §12.2).
--
-- Free Tools registry. The 20 tools from FREE-TOOLS §6 are seeded inactive; `feature_tools` starts
-- false so the public hub returns 404 until an Administrator opens it and tools are enabled after
-- verification. Tool formulas are application code in modules/tools; this table carries metadata
-- only and has no personal data columns.
--
-- Readers: anonymous read active rows only; staff read all rows (public list roles plus Content
-- Manager and Course Manager, with Moderator read-only per SN-SEC-003 §4.1).
-- Writers: no direct insert/update/delete grants or policies. Metadata edits, visibility changes
-- and the hub flag go through guarded security-definer functions that check the staff role and
-- write an audit entry in the same transaction (SN-BR-418).

-- ---------------------------------------------------------------- feature flag
insert into admin.settings (key, value)
values ('feature_tools', 'false'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- schema and table
create schema if not exists tools;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema tools to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema tools to authenticated';
  end if;
end $$;

create table tools.tools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  summary text not null,
  description text not null,
  category_key text not null,
  icon_key text,
  related_category_slug text references catalogue.categories (slug) on update cascade,
  position int not null default 0,
  is_active boolean not null default false,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tools_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 80
  ),
  constraint tools_name_length check (char_length(name) between 2 and 80),
  constraint tools_summary_length check (char_length(summary) between 1 and 160),
  constraint tools_description_length check (char_length(description) between 1 and 4000),
  constraint tools_category_key_check check (
    category_key in ('education', 'business', 'documents', 'career', 'technology', 'practical')
  ),
  constraint tools_position_check check (position >= 0),
  constraint tools_seo_title_length check (seo_title is null or char_length(seo_title) <= 70),
  constraint tools_seo_description_length check (seo_description is null or char_length(seo_description) <= 160)
);

create index idx_tools_public on tools.tools (is_active, category_key, position);

create trigger trg_tools_updated
  before update on tools.tools
  for each row execute function identity.touch_updated_at();

-- ---------------------------------------------------------------- seed the 20 tools (all inactive)
insert into tools.tools
  (slug, name, summary, description, category_key, icon_key, related_category_slug, position, is_active, seo_title, seo_description)
values
  ('cgpa-calculator', 'CGPA Calculator',
   'Work out your cumulative grade point average from course grades and credit units.',
   'Enter each course grade and its credit units to calculate your CGPA on the 5-point scale. A=5, B=4, C=3, D=2, E=1, F=0. Add more courses or semesters as needed. Your entries stay in this browser tab and are not sent to the server.',
   'education', 'calculator', null, 1, false,
   'CGPA Calculator — Free Student Tool', 'Calculate your CGPA from course grades and credit units on the 5-point scale. Free, no account needed.'),
  ('gpa-calculator', 'GPA Calculator',
   'Calculate your GPA on the 4.0 or 5.0 scale for a semester.',
   'Choose the 4.0 or 5.0 grade scale, then enter each course grade and credit units. The GPA is the credit-weighted average of your grade points, rounded to two decimal places. Everything is calculated on your device.',
   'education', 'calculator', null, 2, false,
   'GPA Calculator — 4.0 and 5.0 Scales', 'Calculate your GPA on the 4.0 or 5.0 scale from your grades and credit units. Free and private.'),
  ('waec-grade-calculator', 'WAEC Grade Calculator',
   'Find your WAEC aggregate and average grade from A1 to F9.',
   'Enter your WAEC subject grades from A1 to F9 to see the subject count, aggregate sum and average grade. This is a planning estimate only and does not replace your official WAEC results.',
   'education', 'grades', null, 3, false,
   'WAEC Grade Calculator — Aggregate and Average', 'Enter WAEC grades from A1 to F9 to see your aggregate and average. A planning estimate only.'),
  ('jamb-score-calculator', 'JAMB Score Calculator',
   'Add your four JAMB subject scores to get your total and average out of 400.',
   'Enter your English score and three other subject scores, each out of 100. The tool adds the four scores and shows your total out of 400 and your average. It runs on your device and saves nothing.',
   'education', 'grades', null, 4, false,
   'JAMB Score Calculator — Total out of 400', 'Calculate your JAMB total from four subject scores out of 100. Free and device-only.'),
  ('percentage-calculator', 'Percentage Calculator',
   'Solve percentage, share and percentage change questions.',
   'Pick a mode: find a percentage of a number, find what percentage X is of Y, or find a percentage increase or decrease. Enter the numbers and get a result rounded to four decimal places. Division by zero is refused with a clear message.',
   'education', 'percent', null, 5, false,
   'Percentage Calculator — Three Modes', 'Find a percentage of a number, a share of a whole, or a percentage change. Free and private.'),
  ('profit-calculator', 'Profit Calculator',
   'Work out profit, margin and markup from cost and selling prices.',
   'Enter your cost price and selling price to see profit or loss, profit margin and markup. Margin and markup are shown only when cost and selling price are above zero. Results use naira and kobo, rounded half-up.',
   'business', 'coins', 'digital-marketing', 1, false,
   'Profit Calculator — Margin and Markup', 'Calculate profit or loss, margin and markup from cost and selling prices. Free business tool.'),
  ('vat-calculator', 'VAT Calculator',
   'Add or remove 7.5% VAT from an amount.',
   'Add 7.5% VAT to an amount or remove VAT from a VAT-inclusive amount. The tool shows the net amount, the VAT and the total, rounded to two decimal places. The VAT rate is fixed at 7.5%.',
   'business', 'receipt', 'digital-marketing', 2, false,
   'VAT Calculator — Add or Remove 7.5%', 'Add or remove 7.5% VAT from any naira amount. Shows net, VAT and total instantly.'),
  ('loan-calculator', 'Loan Calculator',
   'Estimate monthly repayment, total repayment and interest.',
   'Enter the principal, annual interest rate and term in months to estimate your monthly payment, total repaid and total interest. A zero rate splits the principal evenly across the term. Results are a planning estimate only.',
   'business', 'bank', 'digital-marketing', 3, false,
   'Loan Calculator — Monthly Repayment Estimate', 'Estimate monthly repayment, total interest and total repaid for a loan. Planning estimate only.'),
  ('invoice-generator', 'Invoice Generator',
   'Create a simple invoice and download it as a PDF on your device.',
   'Enter your business details, client details, invoice number, date and line items. The tool adds each line and the invoice total, then generates a PDF in your browser. No invoice data is uploaded or saved to SkillNation.',
   'business', 'document', 'digital-marketing', 4, false,
   'Invoice Generator — Free PDF Invoice', 'Create a simple invoice with line items and totals, then download a PDF. Data never leaves your device.'),
  ('word-counter', 'Word Counter',
   'Count words, characters, sentences, paragraphs and reading time.',
   'Paste your text to count words, characters with and without spaces, sentences and paragraphs. Reading time is estimated at 200 words per minute, rounded up to the nearest minute. Your text is processed in this browser tab only.',
   'documents', 'text', null, 1, false,
   'Word Counter — Words, Characters and Reading Time', 'Count words, characters, sentences and paragraphs, and estimate reading time. Your text stays private.'),
  ('text-formatter', 'Text Formatter',
   'Clean and reshape text with common formatting actions.',
   'Choose an action to trim text, collapse repeated spaces, remove extra blank lines, change case to upper, lower, sentence or title case. Each action preserves Unicode text and runs on your device.',
   'documents', 'text', null, 2, false,
   'Text Formatter — Clean and Change Case', 'Trim text, remove extra spaces or blank lines, and change case. Free document helper.'),
  ('qr-code-generator', 'QR Code Generator',
   'Turn text or a link into a QR code and download PNG or SVG.',
   'Enter text or a URL and pick a size to generate a QR code in your browser, with PNG and SVG download. The encoded text is shown under the code. Do not encode passwords, private keys or other secrets.',
   'documents', 'qr', 'web-development', 3, false,
   'QR Code Generator — Download PNG or SVG', 'Create a QR code from text or a link and download it as PNG or SVG. Free, no account.'),
  ('cv-builder', 'CV Builder',
   'Build a clean one-column CV and download it as a PDF.',
   'Add your name, contact details, summary, work experience, education and skills to build a one-column CV in your browser. Download a PDF or print it. Nothing is uploaded or saved, so download your CV before you leave the page.',
   'career', 'briefcase', null, 1, false,
   'CV Builder — Free One-Page PDF CV', 'Build a clean one-column CV and download it as a PDF. Your details stay on your device.'),
  ('career-interest-assessment', 'Career Interest Assessment',
   'Explore six career interest types through 18 either-or choices.',
   'Answer 18 quick either-or activity choices. Each choice scores one of six career interest types: Realistic, Investigative, Artistic, Social, Enterprising and Conventional. The tool shows your three highest types with a short description. Results are guidance only and are not saved.',
   'career', 'compass', null, 2, false,
   'Career Interest Assessment — 18 Quick Choices', 'Explore your top three career interest types with 18 either-or activity choices. Guidance only.'),
  ('password-generator', 'Password Generator',
   'Create a strong random password on your device.',
   'Choose length from 8 to 64, pick upper-case, lower-case, number and symbol sets, and optionally exclude ambiguous characters. Passwords use your browser''s cryptographic random generator and are never sent, logged or stored. Default length is 16 with all four sets.',
   'technology', 'key', 'web-development', 1, false,
   'Password Generator — Strong Random Passwords', 'Generate a strong random password with your browser''s secure generator. Never transmitted or stored.'),
  ('json-formatter', 'JSON Formatter',
   'Format or minify JSON text in your browser.',
   'Paste JSON text and choose format or minify. Format indents with two spaces; minify removes non-essential whitespace. Parsing uses the browser''s strict JSON parser, and errors are shown as given without guessing a fix. Nothing is sent to the server.',
   'technology', 'braces', 'web-development', 2, false,
   'JSON Formatter and Minifier — Free Developer Tool', 'Format JSON with 2-space indentation or minify it in your browser. Errors shown clearly.'),
  ('colour-palette-generator', 'Colour Palette Generator',
   'Generate tints, shades and WCAG contrast ratios from a base colour.',
   'Pick a base colour or type a hex value to create tints and shades at fixed lightness steps. Each colour shows its hex value and WCAG contrast ratio against white and black, with an AA mark when normal-text contrast is at least 4.5:1. Copy hex values as needed.',
   'technology', 'palette', 'ui-ux-design', 3, false,
   'Colour Palette Generator — Tints, Shades and Contrast', 'Build a colour palette from a base colour with hex values, tints, shades and WCAG contrast checks.'),
  ('paint-calculator', 'Paint Calculator',
   'Estimate litres of paint and pack sizes for a room.',
   'Enter the room perimeter, wall height, coats, deductions for doors and windows, and paint coverage per litre (default 10 m²/L). The tool rounds litres up to the nearest 0.5 L and suggests a pack mix of 4 L, 10 L and 20 L. This is a planning estimate only.',
   'practical', 'roller', 'practical-learning', 1, false,
   'Paint Calculator — Litres and Pack Sizes', 'Estimate paint litres and 4 L, 10 L or 20 L packs for a room. Planning estimate only.'),
  ('farm-profit-calculator', 'Farm Profit Calculator',
   'Work out farm revenue, costs, profit and margin per hectare.',
   'Enter yield in kilograms, selling price per kilogram and your cost lines for seed, fertiliser, labour, transport and other costs. The tool shows revenue, total cost, profit or loss and margin, plus profit per hectare when you enter a farm area. Figures are a planning estimate only.',
   'practical', 'sprout', 'practical-learning', 2, false,
   'Farm Profit Calculator — Revenue, Cost and Margin', 'Calculate farm revenue, total cost, profit and profit per hectare in naira. Planning estimate only.'),
  ('construction-material-estimator', 'Construction Material Estimator',
   'Estimate cement, sand and gravel for a concrete slab or volume.',
   'Enter length, width and thickness in metres and choose a concrete mix ratio. The tool shows wet and dry volume, cement bags, sand and gravel rounded up. Estimates follow standard dry-volume factors and are a planning estimate only because local practice varies.',
   'practical', 'trowel', 'practical-learning', 3, false,
   'Construction Material Estimator — Cement, Sand, Gravel', 'Estimate cement bags, sand and gravel for a concrete volume with common mix ratios. Planning estimate only.')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- RLS and grants
alter table tools.tools enable row level security;
alter table tools.tools force row level security;

revoke all on tools.tools from public;
revoke all on tools.tools from anon;
revoke all on tools.tools from authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant select on tools.tools to anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on tools.tools to authenticated';
  end if;
end $$;

create policy tools_public_read on tools.tools
  for select using (is_active);

-- Moderator and Course Manager read the admin list; Content Manager and Administrator manage it.
create policy tools_staff_read on tools.tools
  for select using (identity.is_staff(
    array['admin', 'course_manager', 'moderator', 'content_manager']::identity.staff_role[]
  ));

-- ---------------------------------------------------------------- guarded writers
create or replace function tools.require_tool_manager()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(
    array['admin', 'course_manager', 'content_manager']::identity.staff_role[]
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_actor;
end;
$$;

revoke all on function tools.require_tool_manager() from public;
revoke all on function tools.require_tool_manager() from anon, authenticated;

create or replace function tools.update_tool(
  p_id uuid,
  p_description text,
  p_related_category_slug text,
  p_position int
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before tools.tools%rowtype;
  v_description text := trim(coalesce(p_description, ''));
  v_related text := nullif(trim(coalesce(p_related_category_slug, '')), '');
  v_position int := p_position;
begin
  perform tools.require_tool_manager();

  if char_length(v_description) not between 1 and 4000 then
    raise exception 'Description is required and must be at most 4000 characters.' using errcode = '22023';
  end if;

  if v_related is not null and not exists (
    select 1 from catalogue.categories where slug = v_related and is_active
  ) then
    raise exception 'Related category must be an active course category.' using errcode = '22023';
  end if;

  if v_position is null or v_position < 0 then
    raise exception 'Position must be a whole number of zero or more.' using errcode = '22023';
  end if;

  select * into v_before from tools.tools where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update tools.tools
  set description = v_description,
      related_category_slug = v_related,
      position = v_position
  where id = p_id;

  perform admin.record_audit(
    'tool.updated',
    'tool',
    p_id::text,
    jsonb_build_object(
      'description', v_before.description,
      'related_category_slug', v_before.related_category_slug,
      'position', v_before.position
    ),
    jsonb_build_object(
      'description', v_description,
      'related_category_slug', v_related,
      'position', v_position
    )
  );
end;
$$;

revoke all on function tools.update_tool(uuid, text, text, int) from public;
revoke all on function tools.update_tool(uuid, text, text, int) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function tools.update_tool(uuid, text, text, int) to authenticated';
  end if;
end $$;

create or replace function tools.set_tool_active(p_id uuid, p_is_active boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before boolean;
begin
  perform tools.require_tool_manager();

  if p_is_active is null then
    raise exception 'is_active is required.' using errcode = '22023';
  end if;

  select is_active into v_before from tools.tools where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update tools.tools set is_active = p_is_active where id = p_id;

  perform admin.record_audit(
    'tool.active_changed',
    'tool',
    p_id::text,
    jsonb_build_object('is_active', v_before),
    jsonb_build_object('is_active', p_is_active)
  );
end;
$$;

revoke all on function tools.set_tool_active(uuid, boolean) from public;
revoke all on function tools.set_tool_active(uuid, boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function tools.set_tool_active(uuid, boolean) to authenticated';
  end if;
end $$;

create or replace function tools.set_tools_visibility(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_before boolean := false;
begin
  if v_actor is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if not identity.is_staff(array['admin']::identity.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_enabled is null then
    raise exception 'enabled is required.' using errcode = '22023';
  end if;

  select coalesce(orders.setting_bool('feature_tools', false), false) into v_before;

  insert into admin.settings (key, value, updated_by)
  values ('feature_tools', to_jsonb(p_enabled), v_actor)
  on conflict (key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();

  perform admin.record_audit(
    'setting.tools_visibility',
    'setting',
    'feature_tools',
    jsonb_build_object('enabled', v_before),
    jsonb_build_object('enabled', p_enabled)
  );
end;
$$;

revoke all on function tools.set_tools_visibility(boolean) from public;
revoke all on function tools.set_tools_visibility(boolean) from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function tools.set_tools_visibility(boolean) to authenticated';
  end if;
end $$;
