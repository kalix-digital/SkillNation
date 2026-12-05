import {
  paystackPaymentProvider,
  type PaymentProvider,
} from '@/modules/orders';
import type { FulfilmentOutcome, ProviderAnswer } from '../domain/provider-event';
import type { PaymentEventRepository } from '../ports/payment-event-repository';
import { postgresPaymentEventRepository } from '../adapters/postgres-payment-event-repository';

/**
 * F05 then F06 (§8): the stored delivery names an order, and the provider is asked about that
 * order — never about the body, which only supplied the reference. `lookup` throwing means the
 * provider could not be reached; the order is untouched and the delivery stays `received`, so the
 * provider's retry can try again (the route answers 502, API §4.6).
 *
 * The fulfilment itself is one SQL transaction (`payments.fulfil_order`) because the order lock,
 * the amount check, the entitlement and the ledger set must commit or fail together (SN-BR-604).
 */
export async function fulfilPaymentEvent(
  eventId: string,
  repository: PaymentEventRepository = postgresPaymentEventRepository,
  provider: PaymentProvider = paystackPaymentProvider,
): Promise<FulfilmentOutcome> {
  const event = await repository.event(eventId);
  if (!event || event.providerReference === null) return 'not_success';

  const lookup = await provider.lookup(event.providerReference);

  const answer: ProviderAnswer = {
    status: lookup.status,
    amountMinor: lookup.amountMinor,
    currency: lookup.currency,
    method: lookup.method,
    paidAt: lookup.paidAt,
  };

  return repository.fulfil(eventId, answer);
}
