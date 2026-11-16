import type { DispatchSummary } from '../domain/notification';
import { emailProvider } from '../adapters/resend-email-provider';
import {
  claimDue,
  deadLetter,
  markFailed,
  markSent,
  resolveRecipient,
} from '../adapters/postgres-notification-repository';
import { renderEmail } from './templates';
import type { EmailProvider } from '../ports/email-provider';

/**
 * One worker run (SN-ADR-010).
 *
 * Rows are claimed before delivery, so a crash after claiming delays the message instead of losing
 * it. Transient failures are retried with backoff; a template that cannot render can never succeed, so
 * it is dead-lettered immediately rather than burning four pointless attempts.
 */
export async function dispatchDue(limit = 25, provider: EmailProvider = emailProvider()): Promise<DispatchSummary> {
  const claimed = await claimDue(limit);
  const summary: DispatchSummary = { claimed: claimed.length, sent: 0, failed: 0, deadLettered: 0 };

  for (const email of claimed) {
    const recipient = email.accountId ? await resolveRecipient(email.accountId) : null;
    if (!recipient) {
      await deadLetter(email.id, 'recipient account is missing or deleted');
      summary.deadLettered += 1;
      continue;
    }

    const rendered = renderEmail(email.template, email.payload);
    if (!rendered.ok) {
      await deadLetter(email.id, rendered.error);
      summary.deadLettered += 1;
      continue;
    }

    const result = await provider.send({
      to: recipient,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    });

    if (result.ok) {
      await markSent(email.id, result.messageId);
      summary.sent += 1;
      continue;
    }

    const outcome = await markFailed(email.id, email.attempts, result.error);
    if (outcome === 'dead_letter') summary.deadLettered += 1;
    else summary.failed += 1;
  }

  return summary;
}
