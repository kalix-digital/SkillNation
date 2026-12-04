import {
  ProviderUnavailableError,
  type InitialiseInput,
  type InitialiseResult,
  type LookupResult,
  type PaymentProvider,
} from '../ports/payment-provider';

/**
 * The fake adapter SN-ORD-001 §4.4 names for the unit tests: every refusal and every state is
 * exercised here, so slice C is verified without a network call and without claiming a live charge.
 */
export type FakePaymentProvider = PaymentProvider & {
  initialiseCalls: InitialiseInput[];
  lookupCalls: string[];
  /** Replaces what `initialise` answers, or makes it throw `ProviderUnavailableError`. */
  queueInitialise(result: InitialiseResult | ProviderUnavailableError): void;
  /** Replaces what `lookup` answers, or makes it throw `ProviderUnavailableError`. */
  queueLookup(result: LookupResult | ProviderUnavailableError): void;
};

export function createFakePaymentProvider(
  defaults: { initialise?: InitialiseResult; lookup?: LookupResult } = {},
): FakePaymentProvider {
  const initialiseCalls: InitialiseInput[] = [];
  const lookupCalls: string[] = [];

  let initialise: InitialiseResult | ProviderUnavailableError =
    defaults.initialise ?? {
      checkoutUrl: 'https://checkout.paystack.test/pending',
      providerReference: 'test-provider-reference',
    };
  let lookup: LookupResult | ProviderUnavailableError =
    defaults.lookup ?? {
      status: 'pending',
      amountMinor: null,
      currency: null,
      method: null,
      paidAt: null,
    };

  return {
    initialiseCalls,
    lookupCalls,

    queueInitialise(result) {
      initialise = result;
    },

    queueLookup(result) {
      lookup = result;
    },

    async initialise(input: InitialiseInput): Promise<InitialiseResult> {
      initialiseCalls.push(input);
      if (initialise instanceof ProviderUnavailableError) throw initialise;
      return initialise;
    },

    async lookup(reference: string): Promise<LookupResult> {
      lookupCalls.push(reference);
      if (lookup instanceof ProviderUnavailableError) throw lookup;
      return lookup;
    },
  };
}
