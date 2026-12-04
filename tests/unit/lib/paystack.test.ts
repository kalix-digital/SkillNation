import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  paystackWebhookSecret,
  verifyPaystackSignature,
} from '@/lib/webhooks/paystack';

const SECRET = 'sk_test_a-paystack-secret';
const BODY = JSON.stringify({
  event: 'charge.success',
  data: { reference: 'orders-reference-one', status: 'success', amount: 100000, currency: 'NGN' },
});

/** Independent of the helper: sign the way Paystack does, a hex HMAC-SHA512 of the raw body. */
function signed(body = BODY, secret = SECRET): string {
  return createHmac('sha512', secret).update(body).digest('hex');
}

describe('Paystack webhook signatures (P11-2, SN-SEC-003 §7)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('accepts a correctly signed delivery', () => {
    expect(
      verifyPaystackSignature({ rawBody: BODY, signature: signed(), secret: SECRET }),
    ).toEqual({ ok: true });
  });

  it('accepts the signature header with surrounding whitespace and any case', () => {
    expect(
      verifyPaystackSignature({
        rawBody: BODY,
        signature: ` ${signed().toUpperCase()} `,
        secret: SECRET,
      }),
    ).toEqual({ ok: true });
  });

  it('refuses a signature made with another secret', () => {
    expect(
      verifyPaystackSignature({
        rawBody: BODY,
        signature: signed(BODY, 'sk_test_another-account'),
        secret: SECRET,
      }),
    ).toEqual({ ok: false, reason: 'invalid_signature' });
  });

  it('refuses a delivery whose body was changed after signing', () => {
    const tampered = BODY.replace('100000', '1');
    expect(
      verifyPaystackSignature({ rawBody: tampered, signature: signed(), secret: SECRET }),
    ).toEqual({ ok: false, reason: 'invalid_signature' });
  });

  it('verifies the raw bytes, never a re-serialised body', () => {
    const spaced = JSON.stringify(JSON.parse(BODY), null, 2);
    expect(
      verifyPaystackSignature({ rawBody: spaced, signature: signed(), secret: SECRET }),
    ).toEqual({ ok: false, reason: 'invalid_signature' });
    expect(
      verifyPaystackSignature({ rawBody: spaced, signature: signed(spaced), secret: SECRET }),
    ).toEqual({ ok: true });
  });

  it('refuses a delivery with no signature header, and there is no bearer escape hatch', () => {
    expect(
      verifyPaystackSignature({ rawBody: BODY, signature: null, secret: SECRET }),
    ).toEqual({ ok: false, reason: 'missing_signature' });
    expect(
      verifyPaystackSignature({ rawBody: BODY, signature: '   ', secret: SECRET }),
    ).toEqual({ ok: false, reason: 'missing_signature' });
  });

  it('refuses a signature that is not 64 bytes of hex', () => {
    for (const signature of ['v1,abc', 'deadbeef', `${signed()}00`]) {
      expect(
        verifyPaystackSignature({ rawBody: BODY, signature, secret: SECRET }),
      ).toEqual({ ok: false, reason: 'invalid_signature' });
    }
  });

  it('prefers PAYSTACK_WEBHOOK_SECRET, the separate secret SN-SEC-003 asks for', () => {
    vi.stubEnv('PAYSTACK_WEBHOOK_SECRET', 'whsec_dedicated');
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_a-paystack-secret');

    expect(paystackWebhookSecret()).toEqual({ secret: 'whsec_dedicated', dedicated: true });
  });

  it('falls back from the secret key, marked as not dedicated', () => {
    vi.stubEnv('PAYSTACK_WEBHOOK_SECRET', '');
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_a-paystack-secret');

    expect(paystackWebhookSecret()).toEqual({
      secret: 'sk_test_a-paystack-secret',
      dedicated: false,
    });
  });

  it('answers nothing when neither is configured, so the route can answer 503', () => {
    vi.stubEnv('PAYSTACK_WEBHOOK_SECRET', '');
    vi.stubEnv('PAYSTACK_SECRET_KEY', '');

    expect(paystackWebhookSecret()).toBeNull();
  });
});
