import type { Order, OrderView, ReadOrderResult } from '../domain/order';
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

/**
 * The same read for a surface (SN-ORD-001 §4.7): the order and the course title beside it, so a
 * history row or a receipt names the course instead of a UUID. The title is a catalogue read of the
 * course's own row — the order stays the only source of the amount, the status and the reference.
 */
export function titles(orders: Order[], repository: OrderRepository): Promise<OrderView[]> {
  const courseIds = [
    ...new Set(orders.map((order) => order.courseId).filter((id): id is string => id !== null)),
  ];

  return Promise.all(
    courseIds.map(async (courseId) => [courseId, await repository.courseTitle(courseId)] as const),
  ).then((entries) => {
    const byCourse = new Map(entries);
    return orders.map((order) => ({
      order,
      courseTitle: order.courseId ? (byCourse.get(order.courseId) ?? null) : null,
    }));
  });
}

export async function getOrderView(
  accountId: string,
  reference: string,
  repository: OrderRepository = postgresOrderRepository,
): Promise<{ ok: true; view: OrderView } | Extract<ReadOrderResult, { ok: false }>> {
  const outcome = await getOrder(accountId, reference, repository);
  if (!outcome.ok) return outcome;
  const [view] = await titles([outcome.order], repository);
  return { ok: true, view: view ?? { order: outcome.order, courseTitle: null } };
}

/** F11 at `/dashboard/purchases`: the caller's orders with their course titles, newest first. */
export async function listMyOrderViews(
  accountId: string,
  repository: OrderRepository = postgresOrderRepository,
): Promise<OrderView[]> {
  return titles(await repository.list(accountId), repository);
}

/**
 * SN-FS-ADM-F41 at `/admin/orders/{reference}`: the console's one order, through `orders.admin_read`
 * (the staff read), with the course title beside it so the page names the course.
 */
export async function getAnyOrderView(
  accountId: string,
  reference: string,
  repository: OrderRepository = postgresOrderRepository,
): Promise<{ ok: true; view: OrderView } | Extract<ReadOrderResult, { ok: false }>> {
  const order = await repository.readAny(accountId, reference);
  if (isRefusal(order)) return failureFrom(order);
  const [view] = await titles([order], repository);
  return { ok: true, view: view ?? { order, courseTitle: null } };
}

/** §4.7 at `/admin/orders`: the staff read, scoped by `orders_staff_read` rather than by this code. */
export async function listAllOrderViews(
  accountId: string,
  repository: OrderRepository = postgresOrderRepository,
): Promise<OrderView[]> {
  return titles(await repository.listAll(accountId), repository);
}
