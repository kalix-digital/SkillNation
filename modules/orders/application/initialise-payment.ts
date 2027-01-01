import type { HandoffResult } from '../domain/order';
import { failure, failureFrom } from './failure';
import { isRefusal, type OrderRepository } from '../ports/order-repository';
import {
  ProviderUnavailableError,
  type PaymentProvider,
} from '../ports/payment-provider';
import { postgresOrderRepository } from '../adapters/postgres-order-repository';
import { paystackPaymentProvider } from '../adapters/paystack-payment-provider';

export type HandoffContext = {
  /** The learner's verified address; the provider sends its receipt here. */
  email: string;
  /** The app's own origin, so the callback is `/checkout/{reference}` on this site. */
  siteUrl: string;
};

export type CheckoutDependencies = {
  repository: OrderRepository;
  provider: PaymentProvider;
};

export const checkoutDependencies: CheckoutDependencies = {
  repository: postgresOrderRepository,
  provider: paystackPaymentProvider,
};

/**
 * POST /api/v1/orders/{reference}/pay (SN-API-031, SN-FS-PAY-001 F02/F03).
 *
 * The provider's hosted page is returned, not reproduced, and the order keeps its own record of the
 * transaction. A second call for an order that already has a checkout page returns it rather than opening
 * a second provider transaction, so a refresh is harmless.
 */
export async function initialisePayment(
  accountId: string,
  reference: string,
  context: HandoffContext,
  dependencies: CheckoutDependencies = checkoutDependencies,
): Promise<HandoffResult> {
  const order = await dependencies.repository.read(accountId, reference);
  if (isRefusal(order)) return failureFrom(order);

  if (order.state === 'expired') {
    return failure('order_expired', { expiresAt: order.expiresAt });
  }

  if (order.state !== 'created' && order.state !== 'pending') {
    return failure('order_not_payable');
  }

  if (order.checkoutUrl) {
    return {
      ok: true,
      reference: order.reference,
      checkoutUrl: order.checkoutUrl,
      amountMinor: order.amountMinor,
      currency: order.currency,
      state: order.state,
      expiresAt: order.expiresAt,
      reused: true,
    };
  }

  const productTitle = order.quizLinkId
    ? 'Online quiz entry'
    : order.creditPackageId
      ? `${order.creditPackageName ?? 'AI credits'} — AI credits`
      : ((await dependencies.repository.courseTitle(order.courseId)) ?? 'Course');

  try {
    const initialised = await dependencies.provider.initialise({
      reference: order.reference,
      amountMinor: order.amountMinor,
      currency: order.currency,
      email: context.email,
      courseTitle: productTitle,
      // §4.5: the callback returns the learner to the app's own status page, never to a raw
      // provider confirmation (Q5).
      callbackUrl: `${context.siteUrl}/checkout/${order.reference}`,
    });

    const recorded = await dependencies.repository.recordInitialised(
      accountId,
      reference,
      initialised.providerReference,
      initialised.checkoutUrl,
    );
    if (isRefusal(recorded)) return failureFrom(recorded);

    return {
      ok: true,
      reference: recorded.reference,
      checkoutUrl: recorded.checkoutUrl ?? initialised.checkoutUrl,
      amountMinor: recorded.amountMinor,
      currency: recorded.currency,
      state: recorded.state,
      expiresAt: recorded.expiresAt,
      reused: false,
    };
  } catch (error) {
    // §4.6: the order stays as it was and the same idempotency key can retry, so nothing is lost.
    if (error instanceof ProviderUnavailableError) return failure('provider_unavailable');
    throw error;
  }
}
