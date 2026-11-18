import { emailProvider, type EmailProvider, type OutboundEmail } from '@/modules/notifications';

/**
 * Contact-form routing to the shared support inbox (SN-MOD-020, P2-5).
 *
 * The submission is sent as a notification email with the `SUP-` reference in the subject, so the
 * inbox thread, the learner's confirmation screen and the server log all name the same ticket. The
 * learner's address becomes Reply-To, so support can answer directly instead of copying it across.
 *
 * Delivery is best effort: the API has already accepted and referenced the message, so a provider
 * failure is logged rather than shown to the sender, who has no way to fix it. Nothing is queued,
 * because the outbox is keyed by account and a stranger filling in the form has no account.
 */

export type SupportRequest = {
  reference: string;
  name: string;
  email: string;
  subject: string;
  message: string;
};

export type SupportRequestResult =
  | { ok: true; messageId: string | null }
  | { ok: false; reason: string };

/** Header-injection guard: a subject is a single line, whatever the sender pasted. */
function oneLine(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (char) => entities[char] ?? char);
}

export function supportEmail(request: SupportRequest, inbox: string): OutboundEmail {
  const subject = oneLine(request.subject);
  const text = [
    `Reference: ${request.reference}`,
    `Name: ${request.name}`,
    `Email: ${request.email}`,
    `Subject: ${subject}`,
    '',
    request.message,
  ].join('\n');

  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#57606a;vertical-align:top">${label}</td>` +
    `<td style="padding:4px 0">${escapeHtml(value)}</td></tr>`;

  const html = [
    '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:14px;line-height:1.6;color:#1f2328">',
    `<h1 style="font-size:16px;margin:0 0 12px">${escapeHtml(request.reference)} — contact form</h1>`,
    '<table style="border-collapse:collapse">',
    row('Name', request.name),
    row('Email', request.email),
    row('Subject', subject),
    '</table>',
    `<p style="white-space:pre-wrap;margin:16px 0 0">${escapeHtml(request.message)}</p>`,
    '</div>',
  ].join('');

  return {
    to: inbox,
    subject: `[${request.reference}] ${subject}`,
    text,
    html,
    replyTo: request.email,
  };
}

export async function sendSupportRequest(
  request: SupportRequest,
  options: { inbox?: string | null; provider?: EmailProvider } = {},
): Promise<SupportRequestResult> {
  const inbox = options.inbox?.trim();
  if (!inbox) return { ok: false, reason: 'support inbox is not configured (SUPPORT_EMAIL)' };

  const provider = options.provider ?? emailProvider();
  const result = await provider.send(supportEmail(request, inbox));
  return result.ok ? { ok: true, messageId: result.messageId } : { ok: false, reason: result.error };
}
