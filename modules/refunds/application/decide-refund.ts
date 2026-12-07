import type { RefundState } from '../domain/refunds';
import {
  isRefundRefusal,
  type RefundRepository,
} from '../ports/refund-repository';
import { postgresRefundRepository } from '../adapters/postgres-refund-repository';
import { failure, failureFrom, type RefundOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REASON = 1000;

/**
 * F10: finance approves or rejects, once. A rejection needs the reason the learner is shown; a
 * second decision is `409 already_decided`, never an overwrite, and the person who asked cannot
 * decide their own request (`403 self_decision`).
 */
export async function decideRefund(
  actorId: string,
  refundId: string,
  body: unknown,
  repository: RefundRepository = postgresRefundRepository,
): Promise<RefundOutcome<{ id: string; state: RefundState }>> {
  if (!UUID.test(refundId)) {
    return failure('validation_failed', {
      message: 'Choose a refund.',
      fields: { id: 'Choose a refund.' },
    });
  }

  if (typeof body !== 'object' || body === null) {
    return failure('validation_failed', {
      message: 'Send a JSON object.',
      fields: { body: 'Send a JSON object.' },
    });
  }

  const input = body as Record<string, unknown>;
  if (typeof input.approve !== 'boolean') {
    return failure('validation_failed', {
      message: 'Send approve: true or false.',
      fields: { approve: 'Send approve: true or false.' },
    });
  }

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > MAX_REASON) {
    return failure('validation_failed', {
      message: `Keep the reason under ${MAX_REASON} characters.`,
      fields: { reason: `Keep the reason under ${MAX_REASON} characters.` },
    });
  }

  if (!input.approve && reason === '') {
    return failure('reason_required', { fields: { reason: 'Give a reason.' } });
  }

  const result = await repository.decide(
    actorId,
    refundId,
    input.approve,
    reason === '' ? null : reason,
  );
  if (isRefundRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
