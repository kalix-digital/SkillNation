import { randomUUID } from 'node:crypto';
import type { CreateOrderResult } from '../domain/order';
import { failure, failureFrom } from './failure';
import { isRefusal, type OrderRepository } from '../ports/order-repository';
import { postgresOrderRepository } from '../adapters/postgres-order-repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CreateOrderInput = { courseId: string; idempotencyKey: string };

/**
 * POST /api/v1/orders (SN-API-030, SN-FS-PAY-001 F01).
 *
 * The body carries a course id and an idempotency key, never an amount, a currency or a commission
 * rate (SN-BR-602): the function reads the price from the course row itself, so there is no field a
 * caller could set. The route answers 201 for a new order and 200 for the existing one, which is what
 * makes a double click harmless (SN-ORD-001 §4.2).
 */
export function readCreateOrderInput(
  body: unknown,
): { ok: true; value: CreateOrderInput } | { ok: false; fields: Record<string, string> } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Send a JSON object.' } };
  }

  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const courseId = typeof input.courseId === 'string' ? input.courseId.trim() : '';
  if (!UUID.test(courseId)) fields.courseId = 'Send the course id.';

  const idempotencyKey =
    typeof input.idempotencyKey === 'string' ? input.idempotencyKey.trim() : '';
  if (idempotencyKey.length < 8 || idempotencyKey.length > 200) {
    fields.idempotencyKey = 'Send a key of 8–200 characters.';
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { courseId, idempotencyKey } };
}

export async function createOrder(
  accountId: string,
  body: unknown,
  repository: OrderRepository = postgresOrderRepository,
): Promise<CreateOrderResult> {
  const input = readCreateOrderInput(body);
  if (!input.ok) {
    return failure('invalid_input', {
      message: 'Please correct the request.',
      fields: input.fields,
    });
  }

  const result = await repository.create(
    accountId,
    input.value.courseId,
    input.value.idempotencyKey,
    // S12: the correlation id ties the audit row to this request (SN-ORD-001 §7).
    randomUUID(),
  );

  if (isRefusal(result)) return failureFrom(result);
  return { ok: true, order: result.order, reused: result.reused };
}
