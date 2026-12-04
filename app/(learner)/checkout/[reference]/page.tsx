import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { orderMessage } from '@/lib/orders/messages';
import { getOrderView } from '@/modules/orders';
import { payOrder, startNewOrder, verifyOrder } from './actions';

/**
 * `/checkout/{reference}` (SN-ORD-001 §4.7): the handoff and status page.
 *
 * It shows the amount and the course, **Pay now** (the provider's own page), the pending state with
 * **Check again**, the failed state with its reason and **Retry**, and the expired state with
 * **Start a new order**. The state comes from the order's own row, with the lazy expiry applied by the
 * read — the page never infers a status from the query string.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const VERIFIED: Record<string, string> = {
  success: 'The provider confirmed this payment. Your access appears here as soon as it is applied.',
  failed: 'The provider reports that this payment did not go through. You can retry before the checkout expires.',
  pending: 'The provider says the payment is still being confirmed. Check again in a moment.',
  abandoned: 'The provider reports that this payment was abandoned. You can try again.',
  unknown: 'The provider could not say what happened to this payment. Try checking again.',
};

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: SearchParams;
}) {
  const { reference } = await params;
  const query = await searchParams;
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? '';

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(`/checkout/${reference}`)}`);

  const outcome = await getOrderView(actor.id, reference);
  if (!outcome.ok) {
    if (outcome.code === 'not_found') notFound();
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">Checkout</h1>
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {outcome.message}
        </p>
        <Link className="btn-ghost mt-6 !py-2.5" href="/courses">
          Browse courses
        </Link>
      </main>
    );
  }

  const { order, courseTitle } = outcome.view;
  const error = orderMessage(query.error);
  const answer = first(query.verified);
  const verified = VERIFIED[answer] ?? null;
  // F09: a failed answer offers the retry on the same order until it expires.
  const failed = answer === 'failed' || answer === 'abandoned';
  const settled = order.state === 'paid' || order.state === 'fulfilled';
  const payAgain = order.state === 'created' || order.state === 'pending';

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/dashboard">
        ← Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Checkout</h1>

      <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
        <p className="text-xs uppercase tracking-wide text-ink-muted">Course</p>
        <p className="mt-1 text-lg font-semibold">{courseTitle ?? 'This course'}</p>
        <p className="mt-3 text-2xl font-semibold">
          {formatMoney({ amount: order.amountMinor, currency: order.currency })}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Reference <span className="font-mono">{order.reference}</span>
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm text-ink-secondary">
            {error}
          </p>
        )}

        {verified && (
          <p role="status" className="mt-4 text-sm text-ink-secondary">
            {verified}
          </p>
        )}

        {order.state === 'expired' && (
          <div className="mt-5">
            <p className="text-sm text-ink-secondary">
              This checkout expired before the payment completed. Start a new one for the same course.
            </p>
            <form action={startNewOrder} className="mt-4">
              <input type="hidden" name="reference" value={order.reference} />
              <input type="hidden" name="courseId" value={order.courseId} />
              <button type="submit" className="btn-primary w-full sm:w-auto">
                Start a new order
              </button>
            </form>
          </div>
        )}

        {settled && (
          <div className="mt-5">
            <p className="text-sm text-ink-secondary">
              {order.state === 'fulfilled'
                ? 'This payment is complete.'
                : 'The provider has taken this payment.'}
            </p>
            <Link
              className="btn-primary mt-4 inline-block"
              href={`/dashboard/purchases/${encodeURIComponent(order.reference)}`}
            >
              View receipt
            </Link>
          </div>
        )}

        {order.state === 'refunded' && (
          <p className="mt-5 text-sm text-ink-secondary">
            This order was refunded. The refund appears on its receipt.
          </p>
        )}

        {order.state === 'abandoned' && (
          <p className="mt-5 text-sm text-ink-secondary">
            This checkout was abandoned before it was paid.
          </p>
        )}

        {payAgain && (
          <div className="mt-5 space-y-3">
            <form action={payOrder}>
              <input type="hidden" name="reference" value={order.reference} />
              <button type="submit" className="btn-primary w-full sm:w-auto">
                {order.state === 'pending' ? 'Continue to payment' : 'Pay now'}
              </button>
            </form>

            <form action={verifyOrder}>
              <input type="hidden" name="reference" value={order.reference} />
              <button type="submit" className="btn-ghost w-full !py-2.5 sm:w-auto">
                {failed ? 'Retry' : 'Check again'}
              </button>
            </form>
          </div>
        )}

        <p className="mt-5 text-xs text-ink-muted">
          {order.state === 'pending'
            ? `We are waiting for the provider to confirm this payment. The checkout stays open until ${when(order.expiresAt)}.`
            : `Complete the payment on the provider's page before ${when(order.expiresAt)}.`}
        </p>
      </section>
    </div>
  );
}

/** The expiry instant, so the learner knows how long the checkout stays open. */
function when(instant: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant));
}
