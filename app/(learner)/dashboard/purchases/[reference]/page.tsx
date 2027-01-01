import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { RefundBlock } from '@/components/learning/refund-block';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getOrderView, type OrderState } from '@/modules/orders';
import { getRefundEligibility } from '@/modules/refunds';

export const metadata = { title: 'Receipt' };

/**
 * `/dashboard/purchases/{reference}` — the receipt (SN-FS-PAY-001 F08, SN-ORD-001 §4.7).
 *
 * `orders.read_order` scopes the read to `auth.uid()`, so another learner's reference answers
 * `not_found` rather than the row: the receipt is reachable only by its owner (S6). It is a page
 * rather than a PDF asset (D8).
 *
 * The refund block (SN-REF-001 §4.8) is read through `payments.refund_eligibility`, the guarded
 * read that also answers a staff member holding finance, so the same facts the console sees are
 * the ones the learner is shown.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const STATE_LABEL: Record<OrderState, string> = {
  created: 'Not started',
  pending: 'Awaiting payment',
  paid: 'Paid',
  fulfilled: 'Complete',
  refunded: 'Refunded',
  expired: 'Expired',
  abandoned: 'Abandoned',
};

function stamp(instant: string, timeZone: string | null): string {
  return formatInstant(
    instant,
    { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: SearchParams;
}) {
  const { reference } = await params;
  const query = await searchParams;
  const ok = Array.isArray(query.ok) ? query.ok[0] : query.ok;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;

  const actor = await getPageActor();
  if (!actor) {
    redirect(`/login?next=${encodeURIComponent(`/dashboard/purchases/${reference}`)}`);
  }
  const timeZone = await pageTimeZone();

  const outcome = await getOrderView(actor.id, reference);
  if (!outcome.ok) {
    if (outcome.code === 'not_found') notFound();
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">Receipt</h1>
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {outcome.message}
        </p>
      </main>
    );
  }

  const { order, courseTitle } = outcome.view;
  const isCredit = order.creditPackageId !== null;
  const isQuiz = Boolean(order.quizLinkId);
  // A credit or quiz-link order carries no course refund flow; a legal refund is handled by staff
  // and appears on this receipt as a reversed purchase. No cash withdrawal or transfer exists.
  const refundable =
    !isCredit &&
    !isQuiz &&
    (order.state === 'paid' || order.state === 'fulfilled' || order.state === 'refunded');
  const refund = refundable ? await getRefundEligibility(actor.id, order.reference) : null;
  const productDetail = isQuiz
    ? 'Online quiz entry'
    : isCredit
    ? `${order.creditPackageName ?? 'AI credits'}${
        order.creditCredits === null
          ? ''
          : ` — ${order.creditCredits.toLocaleString('en-NG')} credits`
      }`
    : (courseTitle ?? 'Course');

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        className="text-sm text-ink-secondary hover:text-ink-primary"
        href="/dashboard/purchases"
      >
        ← Back to purchases
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Receipt</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Keep this page as the record of your purchase. It is only visible to you.
      </p>

      <dl className="mt-6 divide-y divide-surface-line rounded-card border border-surface-line bg-surface-raised px-6">
        {[
          { term: 'Reference', detail: <span className="font-mono">{order.reference}</span> },
          { term: isQuiz ? 'Item' : isCredit ? 'Package' : 'Course', detail: productDetail },
          {
            term: 'Amount',
            detail: formatMoney({ amount: order.amountMinor, currency: order.currency }),
          },
          { term: 'Status', detail: STATE_LABEL[order.state] },
          { term: 'Ordered', detail: stamp(order.createdAt, timeZone) },
          ...(order.method ? [{ term: 'Method', detail: order.method }] : []),
          ...(order.paidAt ? [{ term: 'Paid', detail: stamp(order.paidAt, timeZone) }] : []),
          ...(order.providerReference
            ? [
                {
                  term: 'Provider reference',
                  detail: <span className="font-mono">{order.providerReference}</span>,
                },
              ]
            : []),
        ].map((row) => (
          <div key={row.term} className="flex flex-wrap justify-between gap-3 py-4 text-sm">
            <dt className="text-ink-muted">{row.term}</dt>
            <dd className="text-right text-ink-primary">{row.detail}</dd>
          </div>
        ))}
      </dl>

      {!order.paidAt && (
        <p className="mt-4 text-xs text-ink-muted">
          The payment method and the paid time appear here once the provider confirms the payment.
        </p>
      )}

      {isCredit && (
        <p className="mt-4 rounded-card border border-surface-line bg-surface-raised p-4 text-xs text-ink-secondary">
          AI credits are prepaid usage credits. They expire 12 months after payment, cannot be
          transferred to another account and cannot be withdrawn as cash. A refund is handled under
          the law and reverses the unused credits on this receipt.
        </p>
      )}

      {refundable && (
        <RefundBlock
          reference={order.reference}
          eligibility={refund && refund.ok ? refund.value : null}
          unavailable={refund !== null && !refund.ok}
          ok={ok}
          error={error}
        />
      )}

      <p className="mt-6 text-sm text-ink-secondary">
        {order.state === 'paid' ||
        order.state === 'fulfilled' ||
        order.state === 'refunded' ? (
          <Link
            className="btn-primary inline-block"
            href={isQuiz ? '/dashboard/purchases' : isCredit ? '/ai/credits' : '/dashboard'}
          >
            {isQuiz ? 'Back to purchases' : isCredit ? 'View AI credits' : 'Go to my courses'}
          </Link>
        ) : (
          <Link className="btn-primary inline-block" href={`/checkout/${order.reference}`}>
            Continue this checkout
          </Link>
        )}
      </p>
    </div>
  );
}
