import {
  ProviderUnavailableError,
  type InitialiseInput,
  type InitialiseResult,
  type LookupResult,
  type PaymentProvider,
  type ProviderStatus,
} from '../ports/payment-provider';

/**
 * Paystack adapter (SN-ORD-001 §4.4, SN-DEC-REG-001 D1: Paystack is the primary provider).
 *
 * A `fetch` client, like the Supabase and Resend adapters: no SDK, no network call in unit tests.
 * Amounts are already minor units on both sides (kobo), and the reference we send is our own order
 * reference, so the verification lookup needs no second identifier.
 */

const DEFAULT_BASE_URL = 'https://api.paystack.co';

type PaystackEnvelope<T> = { status: boolean; message?: string; data?: T };

type PaystackInitialiseData = {
  authorization_url: string;
  access_code: string;
  reference: string;
};

type PaystackVerifyData = {
  status: string;
  amount: number;
  currency: string;
  channel?: string | null;
  paid_at?: string | null;
  reference: string;
};

/** Paystack's own words into §10's states; anything unrecognised stays `unknown`. */
const STATUSES: Record<string, ProviderStatus> = {
  success: 'success',
  failed: 'failed',
  abandoned: 'abandoned',
  reversed: 'failed',
  pending: 'pending',
  ongoing: 'pending',
  processing: 'pending',
  queued: 'pending',
  pay_offline: 'pending',
  send_otp: 'pending',
};

export type PaystackOptions = {
  /** Read at call time, so the route can answer 502 rather than the process crashing at import. */
  secretKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export function createPaystackPaymentProvider(options: PaystackOptions = {}): PaymentProvider {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
  const request = options.fetchImpl ?? fetch;

  async function call<T>(path: string, init?: RequestInit): Promise<T> {
    const secret = options.secretKey ?? process.env.PAYSTACK_SECRET_KEY ?? '';
    if (!secret) throw new ProviderUnavailableError('PAYSTACK_SECRET_KEY is not set');

    let response: Response;
    try {
      response = await request(`${baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
        cache: 'no-store',
      });
    } catch (error) {
      throw new ProviderUnavailableError(
        error instanceof Error ? error.message : 'Paystack could not be reached',
      );
    }

    if (!response.ok) {
      throw new ProviderUnavailableError(`Paystack answered ${response.status}`);
    }

    let body: PaystackEnvelope<T>;
    try {
      body = (await response.json()) as PaystackEnvelope<T>;
    } catch {
      throw new ProviderUnavailableError('Paystack returned a body that is not JSON');
    }

    if (!body.status || !body.data) {
      throw new ProviderUnavailableError(body.message ?? 'Paystack refused the request');
    }

    return body.data;
  }

  return {
    async initialise(input: InitialiseInput): Promise<InitialiseResult> {
      const data = await call<PaystackInitialiseData>('/transaction/initialize', {
        method: 'POST',
        body: JSON.stringify({
          email: input.email,
          amount: input.amountMinor,
          currency: input.currency,
          reference: input.reference,
          callback_url: input.callbackUrl,
          metadata: { courseTitle: input.courseTitle },
        }),
      });

      if (!data.authorization_url || !data.reference) {
        throw new ProviderUnavailableError('Paystack returned no checkout page');
      }

      return { checkoutUrl: data.authorization_url, providerReference: data.reference };
    },

    async lookup(reference: string): Promise<LookupResult> {
      const data = await call<PaystackVerifyData>(
        `/transaction/verify/${encodeURIComponent(reference)}`,
      );

      return {
        status: STATUSES[data.status] ?? 'unknown',
        amountMinor: typeof data.amount === 'number' ? data.amount : null,
        currency: data.currency ?? null,
        method: data.channel ?? null,
        paidAt: data.paid_at ?? null,
      };
    },
  };
}

/** The adapter the routes use. A missing key refuses the call instead of pretending to succeed. */
export const paystackPaymentProvider: PaymentProvider = createPaystackPaymentProvider();
