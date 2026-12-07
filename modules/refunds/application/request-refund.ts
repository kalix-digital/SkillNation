import type { RefundEligibility } from '../domain/refunds';
import {
  isRefundRefusal,
  type RefundRepository,
} from '../ports/refund-repository';
import { postgresRefundRepository } from '../adapters/postgres-refund-repository';
import { failure, failureFrom, type RefundOutcome } from './failure';

const MAX_REASON = 1000;

/**
 * SN-API-036's body: `{ reason }`. No amount is read — the refund is the order's own paid figure
 * (SN-BR-602, D2) and the database copies it.
 */
export function readRefundRequestInput(
  body: unknown,
): { ok: true; reason: string } | { ok: false; fields: Record<string, string> } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Send a JSON object.' } };
  }

  const input = body as Record<string, unknown>;
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';

  if (reason === '') return { ok: false, fields: { reason: 'Give a reason.' } };
  if (reason.length > MAX_REASON) {
    return { ok: false, fields: { reason: `Keep the reason under ${MAX_REASON} characters.` } };
  }

  return { ok: true, reason };
}

/**
 * POST /api/v1/orders/{reference}/refund-request (SN-API-036, SN-FS-PAY-001 F10).
 *
 * The row is written by the guarded function, which re-derives the policy inside its transaction
 * and copies the order's amount; the answer is read back through `refund_eligibility`, so the
 * route returns the database's own state and policy facts rather than the caller's.
 */
export async function requestRefund(
  actorId: string,
  reference: string,
  body: unknown,
  repository: RefundRepository = postgresRefundRepository,
): Promise<RefundOutcome<RefundEligibility>> {
  const trimmed = reference.trim();
  if (trimmed === '') {
    return failure('validation_failed', {
      message: 'Choose an order.',
      fields: { reference: 'Choose an order.' },
    });
  }

  const input = readRefundRequestInput(body);
  if (!input.ok) {
    return failure('validation_failed', {
      message: 'Please correct the request.',
      fields: input.fields,
    });
  }

  const result = await repository.request(actorId, trimmed, input.reason);
  if (isRefundRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
