import type { RefundState } from '../domain/refunds';
import {
  isRefundRefusal,
  type RefundRepository,
} from '../ports/refund-repository';
import { postgresRefundRepository } from '../adapters/postgres-refund-repository';
import { failure, failureFrom, type RefundOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REASON = 1000;
const MAX_REFERENCE = 120;

/**
 * F10/D8: finance records the reference the provider's refund produced. The processing is
 * **recorded, not initiated** — no provider call exists here — and the guarded function writes the
 * reversal, the earning state, the order state and the entitlement revocation in the same
 * transaction (SN-REF-001 slice D). Approved only; a replay changes nothing.
 */
export async function processRefund(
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
  const providerReference =
    typeof input.providerReference === 'string' ? input.providerReference.trim() : '';

  if (providerReference === '' || providerReference.length > MAX_REFERENCE) {
    return failure('validation_failed', {
      message: 'Send the provider reference.',
      fields: { providerReference: `Send the provider reference, up to ${MAX_REFERENCE} characters.` },
    });
  }

  const result = await repository.process(actorId, refundId, providerReference);
  if (isRefundRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/**
 * D9/D15: the provider failed the refund. The approval stands, the reason is recorded and no
 * notice is written, so the same row can be processed once the provider succeeds.
 */
export async function failRefund(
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

  const reason =
    typeof body === 'object' && body !== null && typeof (body as Record<string, unknown>).reason === 'string'
      ? ((body as Record<string, unknown>).reason as string).trim()
      : '';

  if (reason === '') return failure('reason_required', { fields: { reason: 'Give a reason.' } });
  if (reason.length > MAX_REASON) {
    return failure('validation_failed', {
      message: `Keep the reason under ${MAX_REASON} characters.`,
      fields: { reason: `Keep the reason under ${MAX_REASON} characters.` },
    });
  }

  const result = await repository.fail(actorId, refundId, reason);
  if (isRefundRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
