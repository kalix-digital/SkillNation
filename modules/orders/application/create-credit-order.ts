import { randomUUID } from 'node:crypto';
import type { CreateOrderResult } from '../domain/order';
import { failure, failureFrom } from './failure';
import { isRefusal, type OrderRepository } from '../ports/order-repository';
import { postgresOrderRepository } from '../adapters/postgres-order-repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CreateCreditOrderInput = { packageId: string; idempotencyKey: string };

/**
 * POST /api/v1/ai/credits/purchase (SN-API-163, SN-FS-AIC-001 F02).
 *
 * The body carries a package id and, optionally, an idempotency key, never an amount, a currency
 * or a credit count. The guarded function reads the package row itself and snapshots it onto the
 * order. When no key is sent one is generated here, so a retry is idempotent only when the caller
 * sends the same key back.
 */
export function readCreateCreditOrderInput(
  body: unknown,
): { ok: true; value: CreateCreditOrderInput } | { ok: false; fields: Record<string, string> } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Send a JSON object.' } };
  }

  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const packageId = typeof input.packageId === 'string' ? input.packageId.trim() : '';
  if (!UUID.test(packageId)) fields.packageId = 'Send the credit package id.';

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
  return { ok: true, value: { packageId, idempotencyKey } };
}

export async function createCreditOrder(
  accountId: string,
  body: unknown,
  repository: OrderRepository = postgresOrderRepository,
): Promise<CreateOrderResult> {
  const input = readCreateCreditOrderInput(body);
  if (!input.ok) {
    return failure('invalid_input', {
      message: 'Please correct the request.',
      fields: input.fields,
    });
  }

  const result = await repository.createCreditOrder(
    accountId,
    input.value.packageId,
    input.value.idempotencyKey,
    randomUUID(),
  );

  if (isRefusal(result)) return failureFrom(result);
  return { ok: true, order: result.order, reused: result.reused };
}
