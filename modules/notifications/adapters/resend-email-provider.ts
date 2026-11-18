import type { EmailProvider, OutboundEmail, SendResult } from '../ports/email-provider';

/**
 * Resend adapter (SN-ADR-010 vendor neutrality: only this file knows the provider).
 *
 * The HTTP API is used rather than SMTP so the application needs no mail library; the same account's
 * SMTP credentials separately configure Supabase's own auth mailer.
 */

const ENDPOINT = 'https://api.resend.com/emails';

export function resendEmailProvider(): EmailProvider {
  return {
    name: 'resend',
    async send(email: OutboundEmail): Promise<SendResult> {
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.EMAIL_FROM;
      if (!apiKey || !from) {
        return { ok: false, error: 'email provider is not configured (RESEND_API_KEY, EMAIL_FROM)' };
      }

      try {
        const response = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [email.to],
            subject: email.subject,
            text: email.text,
            html: email.html,
            ...(email.replyTo ? { reply_to: email.replyTo } : {}),
          }),
          signal: AbortSignal.timeout(15_000),
        });

        if (!response.ok) {
          const body = await response.text().catch(() => '');
          // A 4xx other than rate limiting will not succeed on retry, but the outbox decides that.
          return { ok: false, error: `provider ${response.status}: ${body.slice(0, 300)}` };
        }

        const data = (await response.json().catch(() => ({}))) as { id?: string };
        return { ok: true, messageId: data.id ?? null };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : 'send failed' };
      }
    },
  };
}

/** The configured provider. Swapping vendors means adding an adapter here, nothing else. */
export function emailProvider(): EmailProvider {
  return resendEmailProvider();
}
