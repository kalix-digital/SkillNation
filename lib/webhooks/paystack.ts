import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Paystack webhook signature verification (P11-2, SN-FS-PAY-001 F04, SN-SEC-003 §7).
 *
 * Paystack signs the delivery with `x-paystack-signature`: a hex HMAC-SHA512 of the **raw body**
 * keyed by the account's secret key. The signature covers the bytes, so a caller must verify before
 * (or while) parsing JSON — a re-serialised body will never match.
 *
 * Two differences from the email intake (`lib/webhooks/svix.ts`) are deliberate:
 * - this route moves money, so it has **no bearer escape hatch**;
 * - Paystack sends no signed timestamp, so there is no replay window to compare here. Replay is
 *   defeated by the payload hash in `payments.provider_events` and by the authoritative lookup
 *   before fulfilment (SN-ORD-002 D6).
 */

export type PaystackFailure = 'missing_signature' | 'invalid_signature';

export type PaystackResult = { ok: true } | { ok: false; reason: PaystackFailure };

export type PaystackInput = {
  rawBody: string;
  /** The `x-paystack-signature` header, or null when the delivery carried none. */
  signature: string | null;
  secret: string;
};

const HEX = /^[0-9a-f]{128}$/i;

export function verifyPaystackSignature(input: PaystackInput): PaystackResult {
  const signature = input.signature?.trim() ?? '';
  if (signature.length === 0) return { ok: false, reason: 'missing_signature' };
  if (!HEX.test(signature)) return { ok: false, reason: 'invalid_signature' };

  const expected = createHmac('sha512', input.secret).update(input.rawBody).digest();
  const provided = Buffer.from(signature, 'hex');

  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return { ok: false, reason: 'invalid_signature' };
  }

  return { ok: true };
}

export type PaystackSecret = {
  secret: string;
  /** False when the intake is signing with the account secret key instead of its own secret. */
  dedicated: boolean;
};

/**
 * SN-SEC-003 §7 asks for the webhook secret to be separate from the provider secret.
 * `PAYSTACK_WEBHOOK_SECRET` is preferred; Paystack's dashboard signs with the account secret key,
 * so `PAYSTACK_SECRET_KEY` is accepted rather than refusing every delivery, and the caller warns.
 * Read at call time, so a missing value answers `503` instead of failing at import.
 */
export function paystackWebhookSecret(): PaystackSecret | null {
  const dedicated = process.env.PAYSTACK_WEBHOOK_SECRET?.trim();
  if (dedicated) return { secret: dedicated, dedicated: true };

  const fallback = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (fallback) return { secret: fallback, dedicated: false };

  return null;
}
