import { randomUUID } from 'node:crypto';
import type { CreateOrderResult } from '../domain/order';
import { failure, failureFrom } from './failure';
import { isRefusal, type OrderRepository } from '../ports/order-repository';
import { postgresOrderRepository } from '../adapters/postgres-order-repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CreateQuizOrderInput = { linkId: string; idempotencyKey?: string };

/**
 * Creates or returns the live order for one paid stand-alone quiz link (SN-QZ-001 Phase 2 s6).
 * The guarded database function reads the link price and commission itself; the body carries only
 * the link id and an optional idempotency key.
 */
export function readCreateQuizOrderInput(
  body: unknown,
): { ok: true; value: { linkId: string; idempotencyKey: string } } | { ok: false; fields: Record<string, string> } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Send a JSON object.' } };
  }
  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const linkId = typeof input.linkId === 'string' ? input.linkId.trim() : '';
  if (!UUID.test(linkId)) fields.linkId = 'Send the quiz link id.';

  let idempotencyKey: string = randomUUID();
  if (input.idempotencyKey !== undefined && input.idempotencyKey !== null) {
    const raw = typeof input.idempotencyKey === 'string' ? input.idempotencyKey.trim() : '';
    if (raw.length < 8 || raw.length > 200) {
      fields.idempotencyKey = 'Send a key of 8–200 characters.';
    } else {
      idempotencyKey = raw;
    }
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { linkId, idempotencyKey } };
}

export async function createQuizOrder(
  accountId: string,
  body: unknown,
  repository: OrderRepository = postgresOrderRepository,
): Promise<CreateOrderResult> {
  const input = readCreateQuizOrderInput(body);
  if (!input.ok) {
    return failure('invalid_input', { message: 'Please correct the request.', fields: input.fields });
  }
  const result = await repository.createQuizOrder(
    accountId,
    input.value.linkId,
    input.value.idempotencyKey,
    randomUUID(),
  );
  if (isRefusal(result)) return failureFrom(result);
  return { ok: true, order: result.order, reused: result.reused };
}
