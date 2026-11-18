#!/usr/bin/env node
/**
 * Apply the Supabase auth email templates in this folder to a project (P9-3 / P1-6).
 *
 *   export SUPABASE_ACCESS_TOKEN=...        # personal access token, auth:write scope
 *   export SUPABASE_PROJECT_REF=...         # optional; derived from NEXT_PUBLIC_SUPABASE_URL
 *   node supabase/email-templates/apply.mjs
 *
 * Only the confirmation and recovery subject/template fields are patched, so SMTP settings, the Site URL and the
 * redirect allow-list are left as they are. The script re-reads the config afterwards and fails if the project does
 * not hold exactly what these files contain. It never prints the token, and it will not run without one.
 */

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const FIELDS = {
  mailer_subjects_confirmation: 'Confirm your SkillNation email',
  mailer_templates_confirmation_content: await readFile(join(here, 'confirmation.html'), 'utf8'),
  mailer_subjects_recovery: 'Reset your SkillNation password',
  mailer_templates_recovery_content: await readFile(join(here, 'recovery.html'), 'utf8'),
};

function projectRef() {
  const explicit = process.env.SUPABASE_PROJECT_REF?.trim();
  if (explicit) return explicit;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) {
    fail('Set SUPABASE_PROJECT_REF, or NEXT_PUBLIC_SUPABASE_URL to derive it from.');
  }
  const host = new URL(url).hostname;
  const ref = host.split('.')[0];
  if (!/^[a-z0-9]{20}$/i.test(ref ?? '')) {
    fail('Could not read a project ref from NEXT_PUBLIC_SUPABASE_URL.');
  }
  return ref;
}

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
if (!token) {
  fail('SUPABASE_ACCESS_TOKEN is not set. Create a personal access token with the auth:write scope and export it.');
}

const ref = projectRef();
const endpoint = `https://api.supabase.com/v1/projects/${encodeURIComponent(ref)}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

const patch = await fetch(endpoint, { method: 'PATCH', headers, body: JSON.stringify(FIELDS) });
if (!patch.ok) {
  fail(`PATCH failed with ${patch.status}: ${(await patch.text()).slice(0, 500)}`);
}

const readback = await fetch(endpoint, { headers });
if (!readback.ok) {
  fail(`GET after PATCH failed with ${readback.status}: ${(await readback.text()).slice(0, 500)}`);
}
const config = await readback.json();

let mismatched = 0;
for (const [field, expected] of Object.entries(FIELDS)) {
  const actual = typeof config[field] === 'string' ? config[field] : '';
  const ok = actual === expected;
  if (!ok) mismatched += 1;
  const shape = field.startsWith('mailer_subjects') ? JSON.stringify(actual) : `${actual.length} bytes`;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${field} (${shape})`);
}

console.log(`\nproject ${ref}: site_url=${JSON.stringify(config.site_url ?? '')}`);
if (config.uri_allow_list !== undefined) {
  console.log(`uri_allow_list=${JSON.stringify(config.uri_allow_list)}`);
}
if (config.mailer_autoconfirm) {
  console.log('warning: mailer_autoconfirm is on, so signup mails are not sent at all.');
}
if (!config.smtp_host) {
  console.log('warning: no custom smtp_host is set; the project is on the shared sender.');
}

if (mismatched > 0) {
  fail(`${mismatched} field(s) did not match after the update.`);
}
console.log('\nTemplates applied. Confirm the deployed origin is in site_url and uri_allow_list, then register a test account.');
