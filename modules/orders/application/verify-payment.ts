import { randomUUID } from 'node:crypto';
import type { VerifyResult } from '../domain/order';
import { failure, failureFrom } from './failure';
import { isRefusal } from '../ports/order-repository';
import { ProviderUnavailableError } from '../ports/payment-provider';
import { checkoutDependencies, type CheckoutDependencies } from './initialise-payment';

/**
 * POST /api/v1/orders/{reference}/verify (SN-API-034, SN-FS-PAY-001 F07, SN-FR-072).
 *
 * The provider is asked, server-side: a client's claim that it paid moves nothing (F07). The
 * provider's answer is recorded against the order with its amount and currency checked against the
 * order's own (SN-BR-601/602), and a mismatch is refused rather than stored. A `success` answer
 * leaves the order `pending` and says it is settling — the `paid` transition belongs to P11-2's
 * fulfilment transaction (D10/SN-BR-604).
 */
export async function verifyPayment(
  accountId: string,
  reference: string,
  dependencies: CheckoutDependencies = checkoutDependencies,
): Promise<VerifyResult> {
  const order = await dependencies.repository.readForVerify(accountId, reference);
  if (isRefusal(order)) return failureFrom(order);

  // A settled order is never re-asked: its state already says what happened.
  if (order.state === 'paid' || order.state === 'fulfilled' || order.state === 'refunded') {
    return {
      ok: true,
      reference: order.reference,
      state: order.state,
      providerStatus: 'success',
      amountMinor: order.amountMinor,
      currency: order.currency,
      method: null,
      paidAt: null,
      settling: false,
    };
  }

  try {
    const lookup = await dependencies.provider.lookup(order.providerReference ?? order.reference);

    const recorded = await dependencies.repository.recordVerification(accountId, reference, {
      providerReference: order.providerReference,
      providerStatus: lookup.status,
      amountMinor: lookup.amountMinor,
      currency: lookup.currency,
      method: lookup.method,
      paidAt: lookup.paidAt,
      // S12: the audit row is tied to this request.
      correlationId: randomUUID(),
    });
    if (isRefusal(recorded)) return failureFrom(recorded);

    return {
      ok: true,
      reference: recorded.reference,
      state: recorded.state,
      providerStatus: lookup.status,
      amountMinor: recorded.amountMinor,
      currency: recorded.currency,
      method: lookup.method,
      paidAt: lookup.paidAt,
      settling: lookup.status === 'success',
    };
  } catch (error) {
    if (error instanceof ProviderUnavailableError) return failure('provider_unavailable');
    throw error;
  }
}
