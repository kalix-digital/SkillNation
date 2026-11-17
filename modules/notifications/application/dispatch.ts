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
 * it is dead-lettered immediately rather than burning four pointless attempts. Suppressed or missing
 * recipients are dead-lettered without sending (SN-MOD-015 bounce/complaint handling).
 */
export async function dispatchDue(limit = 25, provider: EmailProvider = emailProvider()): Promise<DispatchSummary> {
  const claimed = await claimDue(limit);
  const summary: DispatchSummary = { claimed: claimed.length, sent: 0, failed: 0, deadLettered: 0 };

  for (const email of claimed) {
    if (!email.accountId) {
      await deadLetter(email.id, 'recipient account is missing or deleted');
      summary.deadLettered += 1;
      continue;
    }

    const recipient = await resolveRecipient(email.accountId);
    if (!recipient.ok) {
      await deadLetter(email.id, recipient.reason);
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
      to: recipient.email,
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
