import type { EmailTemplate, TemplateVariables } from '../domain/notification';

/**
 * Versioned templates with validated variables (SN-FS-OTH-001 s7).
 *
 * The stored `template` column carries the version (`enrolment_confirmed@1`) so a delivery always
 * renders with the copy that was current when it was queued. Variables are checked before send: a
 * template that cannot render is a permanent failure, not a retry.
 */

export type RenderedEmail = { subject: string; text: string; html: string };

export type RenderResult =
  | ({ ok: true } & RenderedEmail)
  | { ok: false; error: string; permanent: boolean };

const VERSION: Record<EmailTemplate, number> = {
  enrolment_confirmed: 1,
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function appUrl(): string {
  const url = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return url.replace(/\/$/, '');
}

function required(payload: TemplateVariables, keys: string[]): string[] {
  return keys.filter((key) => !payload[key] || payload[key].trim().length === 0);
}

export function templateKey(template: EmailTemplate): string {
  return `${template}@${VERSION[template]}`;
}

export function parseTemplate(template: string): EmailTemplate | null {
  const name = template.split('@')[0] ?? '';
  return name in VERSION ? (name as EmailTemplate) : null;
}

export function renderEmail(template: string, payload: TemplateVariables): RenderResult {
  const name = parseTemplate(template);
  if (!name) {
    return { ok: false, error: `unknown template: ${template}`, permanent: true };
  }

  switch (name) {
    case 'enrolment_confirmed': {
      // The address is resolved by the worker; only display variables are needed here.
      const missing = required(payload, ['courseTitle', 'courseId']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const subject = payload.courseTitle ?? '';
      const courseTitle = escapeHtml(subject);
      const courseUrl = `${appUrl()}/learn/${encodeURIComponent(payload.courseId ?? '')}`;
      return {
        ok: true,
        subject: `You are enrolled in ${subject}`,
        text: [
          `You are enrolled in ${subject}.`,
          '',
          `Start learning: ${courseUrl}`,
          '',
          'Your progress is saved automatically, so you can pick up wherever you stop.',
          'SkillNation',
        ].join('\n'),
        html: [
          '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.6;color:#111">',
          `<h1 style="font-size:20px;margin:0 0 12px">You are enrolled in ${courseTitle}</h1>`,
          '<p style="margin:0 0 16px">Your progress is saved automatically, so you can pick up wherever you stop.</p>',
          `<p style="margin:0 0 24px"><a href="${escapeHtml(courseUrl)}" style="background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Start learning</a></p>`,
          '<p style="margin:0;color:#525252;font-size:13px">SkillNation</p>',
          '</div>',
        ].join(''),
      };
    }
  }
}
