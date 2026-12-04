import type { ProviderStatus } from '../domain/order';

export type { ProviderStatus };

/**
 * SN-ORD-001 §4.4: the provider sits behind this port, which has two operations in slice C —
 * `initialise` and `lookup`. The Paystack adapter is a `fetch` client; a fake adapter backs the
 * unit tests, so every refusal and every state is exercised without a network call. Nothing in the
 * application imports the adapter directly, which is what lets the step be verified before the
 * provider onboarding is complete.
 */

export type InitialiseInput = {
  reference: string;
  amountMinor: number;
  currency: string;
  email: string;
  courseTitle: string;
  callbackUrl: string;
};

export type InitialiseResult = { checkoutUrl: string; providerReference: string };

export type LookupResult = {
  status: ProviderStatus;
  amountMinor: number | null;
  currency: string | null;
  method: string | null;
  paidAt: string | null;
};

/** Raised when the provider cannot be reached or refuses the call; the route answers 502. */
export class ProviderUnavailableError extends Error {
  constructor(message = 'provider unavailable') {
    super(message);
    this.name = 'ProviderUnavailableError';
  }
}

export interface PaymentProvider {
  /** F02/F03: opens a provider transaction and returns its hosted checkout page. */
  initialise(input: InitialiseInput): Promise<InitialiseResult>;
  /** F07: asks the provider for the authoritative answer, never trusting the client. */
  lookup(reference: string): Promise<LookupResult>;
}
