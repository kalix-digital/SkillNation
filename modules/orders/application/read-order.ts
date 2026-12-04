import type { Order, ReadOrderResult } from '../domain/order';
import { failureFrom } from './failure';
import { isRefusal, type OrderRepository } from '../ports/order-repository';
import { postgresOrderRepository } from '../adapters/postgres-order-repository';

/**
 * GET /api/v1/orders/{reference} (SN-API-032) and GET /api/v1/me/orders (SN-API-033,
 * SN-FS-PAY-001 F11: chronological orders with their status).
 *
 * The read stores the lazy expiry, so an order past `expires_at` answers `expired` without a
 * scheduler (D5).
 */
export async function getOrder(
  accountId: string,
  reference: string,
  repository: OrderRepository = postgresOrderRepository,
): Promise<ReadOrderResult> {
  const order = await repository.read(accountId, reference);
  if (isRefusal(order)) return failureFrom(order);
  return { ok: true, order };
}

export async function listMyOrders(
  accountId: string,
  repository: OrderRepository = postgresOrderRepository,
): Promise<Order[]> {
  return repository.list(accountId);
}
