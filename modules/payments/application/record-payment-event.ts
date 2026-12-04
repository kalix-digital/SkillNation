import { createHash } from 'node:crypto';
import type { RecordPaymentEventResult } from '../domain/provider-event';
import type { PaymentEventRepository } from '../ports/payment-event-repository';
import { postgresPaymentEventRepository } from '../adapters/postgres-payment-event-repository';

/**
 * POST /api/v1/webhooks/payments (SN-API-037, SN-FS-PAY-001 F04).
 *
 * The signature is verified by the route before this runs, so an event stored here is one whose
 * signature was valid. The hash is the replay key: the second delivery of the same body with the same
 * event name is answered as a duplicate rather than stored twice (SN-SEC-003 §7, S4).
 *
 * Nothing here fulfils an order: marking the order paid, granting the entitlement and appending the
 * ledger set is slice C's transaction (SN-BR-604). A charge event for an order that exists is stored
 * `received` and waits for it.
 */

/** Paystack names charge events `charge.success` / `charge.failed`; anything else is not a charge. */
const CHARGE_EVENT = /^charge\./i;

export function hashPayload(rawBody: string): string {
  return createHash('sha256').update(rawBody).digest('hex');
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function readEvent(body: unknown): { eventType: string; providerReference: string | null } {
  const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const data = (payload.data && typeof payload.data === 'object' ? payload.data : {}) as Record<
    string,
    unknown
  >;

  return {
    eventType: text(payload.event) ?? text(payload.type) ?? 'unknown',
    providerReference: text(data.reference) ?? text(data.transaction_reference) ?? null,
  };
}

export async function recordPaymentEvent(
  input: { rawBody: string; body: unknown },
  repository: PaymentEventRepository = postgresPaymentEventRepository,
): Promise<RecordPaymentEventResult> {
  const event = readEvent(input.body);

  const recorded = await repository.record({
    provider: 'paystack',
    eventType: event.eventType,
    providerReference: event.providerReference,
    payload: input.body ?? null,
    payloadHash: hashPayload(input.rawBody),
    signatureValid: true,
  });

  if (recorded.duplicate) {
    return { outcome: 'duplicate', duplicate: true, eventId: recorded.id };
  }

  // A delivery that names no charge we can act on is kept for the timeline and ignored (D10).
  if (!CHARGE_EVENT.test(event.eventType) || event.providerReference === null) {
    await repository.markOutcome(recorded.id, 'ignored');
    return { outcome: 'ignored', duplicate: false, eventId: recorded.id };
  }

  if (!(await repository.orderExists(event.providerReference))) {
    await repository.markOutcome(recorded.id, 'unknown_reference');
    return { outcome: 'unknown_reference', duplicate: false, eventId: recorded.id };
  }

  return { outcome: 'received', duplicate: false, eventId: recorded.id };
}
