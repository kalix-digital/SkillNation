import { fulfilPaymentEvent, recordPaymentEvent } from '@/modules/payments';
import { ProviderUnavailableError } from '@/modules/orders';
import { paystackWebhookSecret, verifyPaystackSignature } from '@/lib/webhooks/paystack';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/webhooks/payments (SN-API-037, SN-FS-PAY-001 F04).
 *
 * A provider's signed delivery, so there is no session and no same-origin check. The body is read
 * once as bytes because the signature covers the exact bytes: parsing first and re-serialising would
 * never match.
 *
 * Answers follow API §4.6: `200` for a delivery we took, including a duplicate and one we ignore,
 * `401` for a signature we could not accept, `400` for a body that is not JSON, `404` for a charge
 * event whose order we do not know, and `503` when no secret is configured so a misconfiguration is
 * visible rather than looking like an empty queue.
 */
export async function POST(request: Request): Promise<Response> {
  const configured = paystackWebhookSecret();
  if (!configured) {
    return Response.json({ error: 'webhook secret not configured' }, { status: 503 });
  }
  if (!configured.dedicated) {
    console.warn(
      '[webhooks/payments] PAYSTACK_WEBHOOK_SECRET is not set; verifying with PAYSTACK_SECRET_KEY',
    );
  }

  const rawBody = await request.text();

  const verified = verifyPaystackSignature({
    rawBody,
    signature: request.headers.get('x-paystack-signature'),
    secret: configured.secret,
  });
  if (!verified.ok) {
    // The attempt is logged, never stored: an unsigned body is not trusted with a table row, which is
    // what keeps an attacker from filling the event store (S1). The body itself is never logged.
    console.warn('[webhooks/payments] delivery rejected:', verified.reason);
    return Response.json({ error: 'unauthorised' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }

  try {
    const outcome = await recordPaymentEvent({ rawBody, body });

    if (outcome.outcome === 'duplicate') {
      return Response.json({ received: true, status: 'duplicate', duplicate: true });
    }
    if (outcome.outcome === 'ignored') {
      return Response.json({ received: true, status: 'ignored' });
    }
    if (outcome.outcome === 'unknown_reference') {
      return Response.json({ received: true, status: 'unknown_reference' }, { status: 404 });
    }

    if (outcome.eventId === null) {
      return Response.json({ received: true, status: 'received' });
    }

    // F05 then F06 (§8): the provider is asked and the order is fulfilled in one transaction.
    // A provider that cannot be reached leaves the delivery `received` and the order payable, so
    // answering 502 asks the provider to retry rather than losing the payment.
    const fulfilment = await fulfilPaymentEvent(outcome.eventId);

    if (fulfilment === 'unknown_reference') {
      return Response.json({ received: true, status: 'unknown_reference' }, { status: 404 });
    }

    return Response.json({ received: true, status: fulfilment });
  } catch (error) {
    if (error instanceof ProviderUnavailableError) {
      console.warn('[webhooks/payments] provider lookup failed:', error.message);
      return Response.json({ received: false, error: 'provider_unavailable' }, { status: 502 });
    }

    console.error(
      '[webhooks/payments] failed to process a delivery:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return Response.json({ received: false, error: 'record_failed' }, { status: 500 });
  }
}
