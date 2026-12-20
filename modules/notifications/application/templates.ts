import { formatMoney } from '@/lib/money';
import { getSiteUrl } from '@/lib/site-url';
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
  instructor_application_received: 1,
  instructor_changes_requested: 1,
  instructor_approved: 1,
  instructor_rejected: 1,
  instructor_revoked: 1,
  course_submitted: 1,
  course_approved: 1,
  course_rejected: 1,
  course_changes_requested: 1,
  reconciliation_variance: 1,
  ai_spend_alert: 1,
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * The origin every email link is built on.
 *
 * It reads the same helper as the canonical links and the sitemap, so a deployment that sets no
 * `APP_URL` still links to its own address: on Vercel the production URL is already in the
 * environment, and before this the links fell back to `http://localhost:3000` and opened nothing
 * for the recipient.
 */
function appUrl(): string {
  return getSiteUrl();
}

function required(payload: TemplateVariables, keys: string[]): string[] {
  return keys.filter((key) => !payload[key] || payload[key].trim().length === 0);
}

/**
 * Reads one payload value as text.
 *
 * The instructor templates are queued by `instructor.queue_notice`, which builds its payload with
 * `jsonb_build_object` — numbers arrive as numbers and absent values as `null`, so a plain
 * `payload[key].trim()` would throw on the first one.
 */
function field(payload: TemplateVariables, key: string): string | null {
  const raw = (payload as Record<string, unknown>)[key];
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  return text.length === 0 ? null : text;
}

function missingFields(payload: TemplateVariables, keys: string[]): string[] {
  return keys.filter((key) => field(payload, key) === null);
}

/**
 * One shape for the instructor notices: a heading, paragraphs, an optional call to action and the
 * signature. Every value is escaped here, so the copy above cannot inject markup.
 */
function layout(options: {
  subject: string;
  heading: string;
  paragraphs: string[];
  cta?: { label: string; path: string };
}): { ok: true } & RenderedEmail {
  const cta = options.cta;
  const url = cta ? `${appUrl()}${cta.path}` : null;

  const text = [
    options.heading,
    '',
    ...options.paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...(url && cta ? [`${cta.label}: ${url}`, ''] : []),
    'SkillNation',
  ].join('\n');

  const html = [
    '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.6;color:#111">',
    `<h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(options.heading)}</h1>`,
    ...options.paragraphs.map(
      (paragraph) => `<p style="margin:0 0 16px">${escapeHtml(paragraph)}</p>`,
    ),
    ...(url && cta
      ? [
          `<p style="margin:0 0 24px"><a href="${escapeHtml(url)}" style="background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">${escapeHtml(cta.label)}</a></p>`,
        ]
      : []),
    '<p style="margin:0;color:#525252;font-size:13px">SkillNation</p>',
    '</div>',
  ].join('');

  return { ok: true, subject: options.subject, text, html };
}

export /** The owner's editor for the course a decision notice is about. */
function coursePath(payload: TemplateVariables): string {
  const id = field(payload, 'courseId');
  return id ? `/instructor/courses/${encodeURIComponent(id)}` : '/instructor/courses';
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

    case 'instructor_application_received': {
      const missing = missingFields(payload, ['displayName', 'expectedResponseDays']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const name = field(payload, 'displayName') ?? '';
      const days = field(payload, 'expectedResponseDays') ?? '';
      const revision = field(payload, 'revision');

      return layout({
        subject: 'We have your instructor application',
        heading: 'We have your instructor application',
        paragraphs: [
          `Hi ${name}, thank you for applying to teach on SkillNation.`,
          revision
            ? `Your application is with our review team (revision ${revision}). We aim to answer within ${days} days.`
            : `Your application is with our review team. We aim to answer within ${days} days.`,
          'You can follow its status at any time from your instructor page.',
        ],
        cta: { label: 'View your application', path: '/instructor' },
      });
    }

    case 'instructor_changes_requested': {
      const missing = missingFields(payload, ['displayName', 'reason']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const name = field(payload, 'displayName') ?? '';
      const reason = field(payload, 'reason') ?? '';

      return layout({
        subject: 'We have asked for changes to your application',
        heading: 'We have asked for changes to your application',
        paragraphs: [
          `Hi ${name}, our review team needs a little more before deciding.`,
          `Their note: ${reason}`,
          'Update the form and resubmit and your application goes back into the queue.',
        ],
        cta: { label: 'Update your application', path: '/instructor/apply' },
      });
    }

    case 'instructor_approved': {
      const missing = missingFields(payload, ['displayName', 'profileUrl']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const name = field(payload, 'displayName') ?? '';
      const path = field(payload, 'profileUrl') ?? '/instructor';

      return layout({
        subject: 'You are now an instructor on SkillNation',
        heading: 'You are now an instructor on SkillNation',
        paragraphs: [
          `Hi ${name}, your application has been approved and your instructor profile is live.`,
          'Your next step is to create your first course in the instructor area and publish it when it is ready for review.',
          'Commission terms: the rates in effect when a sale is made apply to that sale, so the terms shown at approval govern future sales and earlier sales keep the rate recorded for them.',
          `Your public profile: ${appUrl()}${path}`,
        ],
        cta: { label: 'Go to your instructor area', path: '/instructor' },
      });
    }

    case 'instructor_rejected': {
      const missing = missingFields(payload, ['displayName', 'reason', 'coolingDays']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const name = field(payload, 'displayName') ?? '';
      const reason = field(payload, 'reason') ?? '';
      const days = field(payload, 'coolingDays') ?? '';

      return layout({
        subject: 'Your instructor application was not approved',
        heading: 'Your instructor application was not approved',
        paragraphs: [
          `Hi ${name}, our review team has decided not to approve this application.`,
          `Their reason: ${reason}`,
          `You may apply again after ${days} days. Nothing else about your account changes, and any course you have taken stays available to you.`,
        ],
        cta: { label: 'See your application status', path: '/instructor' },
      });
    }

    case 'instructor_revoked': {
      const missing = missingFields(payload, ['displayName', 'reason']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const name = field(payload, 'displayName') ?? '';
      const reason = field(payload, 'reason') ?? '';
      const unlisted = field(payload, 'coursesUnlisted');

      return layout({
        subject: 'Your instructor access has been revoked',
        heading: 'Your instructor access has been revoked',
        paragraphs: [
          `Hi ${name}, your instructor access has been revoked.`,
          `Their reason: ${reason}`,
          unlisted
            ? `${unlisted} of your published course(s) have been removed from the catalogue. Learners who already enrolled keep access to the lessons they hold an entitlement for.`
            : 'Your courses have been removed from the catalogue. Learners who already enrolled keep access to the lessons they hold an entitlement for.',
        ],
        cta: { label: 'Open your instructor page', path: '/instructor' },
      });
    }

    case 'course_submitted': {
      const missing = missingFields(payload, ['courseTitle']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const title = field(payload, 'courseTitle') ?? '';
      const owner = field(payload, 'ownerName') ?? 'An instructor';
      const chapters = field(payload, 'chapterCount');
      const lessons = field(payload, 'lessonCount');
      const queuePath = field(payload, 'queueUrl') ?? '/admin/courses?lifecycle=submitted';
      const curriculum =
        chapters && lessons
          ? `It has ${chapters} chapter${chapters === '1' ? '' : 's'} and ${lessons} lesson${
              lessons === '1' ? '' : 's'
            }.`
          : null;

      return layout({
        subject: `Review needed: ${title}`,
        heading: 'A course is waiting for review',
        paragraphs: [
          `${owner} submitted “${title}” for review.`,
          ...(curriculum ? [curriculum] : []),
          'Open the queue to read the curriculum and record a decision.',
        ],
        cta: { label: 'Open the review queue', path: queuePath },
      });
    }

    case 'course_approved': {
      const missing = missingFields(payload, ['courseTitle']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const title = field(payload, 'courseTitle') ?? '';
      const reviewer = field(payload, 'reviewerName');

      return layout({
        subject: `Your course “${title}” has been approved`,
        heading: 'Your course has been approved',
        paragraphs: [
          `Your course “${title}” passed review.`,
          reviewer ? `${reviewer} approved it.` : 'A moderator approved it.',
          'Publishing is a separate staff step: the course goes live once it is published, and its status shows on your course page.',
        ],
        cta: { label: 'Open your course', path: coursePath(payload) },
      });
    }

    case 'course_rejected': {
      const missing = missingFields(payload, ['courseTitle', 'reason']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const title = field(payload, 'courseTitle') ?? '';
      const reason = field(payload, 'reason') ?? '';

      return layout({
        subject: `Your course “${title}” was not approved`,
        heading: 'Your course was not approved',
        paragraphs: [
          `Your course “${title}” was not approved.`,
          `The reviewer's reason: ${reason}`,
          'It stays a draft, and you can edit it and submit it again when you are ready.',
        ],
        cta: { label: 'Open your course', path: coursePath(payload) },
      });
    }

    case 'reconciliation_variance': {
      const missing = missingFields(payload, ['day', 'currency', 'varianceMinor']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const day = field(payload, 'day') ?? '';
      const currency = field(payload, 'currency') ?? '';
      const minor = Number(field(payload, 'varianceMinor') ?? '0');
      const references = field(payload, 'references') ?? 'none recorded';
      const count = field(payload, 'referenceCount') ?? '0';

      // `Intl` refuses a currency code it does not know, and a mail that cannot render is a permanent
      // delivery failure, so an unknown code falls back to the raw figure rather than throwing.
      let figure: string;
      try {
        figure = formatMoney({ amount: minor, currency });
      } catch {
        figure = `${field(payload, 'varianceMinor')} ${currency} minor units`;
      }

      return layout({
        subject: `Reconciliation variance on ${day} (${currency})`,
        heading: 'Reconciliation variance detected',
        paragraphs: [
          `The ${day} ${currency} reconciliation does not balance: the variance is ${figure} across ${count} reference(s).`,
          `Affected references: ${references}`,
          'The snapshot and the affected rows are on the ledger screen. Nothing was corrected automatically: the report names what disagrees and leaves the ledger as it is.',
        ],
        cta: { label: 'Open the ledger report', path: '/admin/ledger' },
      });
    }

    case 'ai_spend_alert': {
      const missing = missingFields(payload, ['day', 'thresholdPercent', 'spendUsdMicros', 'capUsdMicros']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const day = field(payload, 'day') ?? '';
      const threshold = field(payload, 'thresholdPercent') ?? '';
      const spendMicros = Number(field(payload, 'spendUsdMicros') ?? '0');
      const capMicros = Number(field(payload, 'capUsdMicros') ?? '0');
      const spend = Number.isFinite(spendMicros) ? `$${(spendMicros / 1_000_000).toFixed(2)}` : 'unknown';
      const cap = Number.isFinite(capMicros) ? `$${(capMicros / 1_000_000).toFixed(2)}` : 'unknown';

      return layout({
        subject: `AI daily spend reached ${threshold}% of the cap on ${day}`,
        heading: 'AI daily spend alert',
        paragraphs: [
          `Provider spend on ${day} reached ${threshold}% of the daily cap: ${spend} of ${cap}.`,
          'New AI calls stop when the daily cap is reached. Raise the cap or review usage on the AI cost screen.',
        ],
        cta: { label: 'Open the AI cost screen', path: '/admin/ai/credits' },
      });
    }

    case 'course_changes_requested': {
      const missing = missingFields(payload, ['courseTitle', 'reason']);
      if (missing.length > 0) {
        return { ok: false, error: `missing variables: ${missing.join(', ')}`, permanent: true };
      }

      const title = field(payload, 'courseTitle') ?? '';
      const reason = field(payload, 'reason') ?? '';

      return layout({
        subject: `We have asked for changes to “${title}”`,
        heading: 'We have asked for changes to your course',
        paragraphs: [
          `Your course “${title}” needs a little more before it can be approved.`,
          `The reviewer's note: ${reason}`,
          'Make the changes and submit it again; it goes back into the review queue.',
        ],
        cta: { label: 'Open your course', path: coursePath(payload) },
      });
    }
  }
}
