import type { OrderTimeline } from '../domain/provider-event';
import type { PaymentEventRepository } from '../ports/payment-event-repository';
import { postgresPaymentEventRepository } from '../adapters/postgres-payment-event-repository';

/**
 * F12 and SN-FS-ADM-F41 at `/admin/orders/{reference}`: the deliveries for one order with their
 * signature status and outcome, and the ledger set the fulfilment produced, in append order.
 *
 * Read only. The events and the entries are append-only, and the two SQL functions refuse a caller
 * who is not staff, so this surface never decides what it may see.
 */
export async function getOrderTimeline(
  accountId: string,
  reference: string,
  repository: PaymentEventRepository = postgresPaymentEventRepository,
): Promise<OrderTimeline> {
  return repository.timeline(accountId, reference);
}
