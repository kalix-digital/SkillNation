import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { listMyOrderViews, type OrderState } from '@/modules/orders';

export const metadata = { title: 'Purchases' };

/**
 * `/dashboard/purchases` (SN-ORD-001 §4.7, SN-FS-PAY-001 F11 / SN-API-033).
 *
 * Chronological orders, newest first, with the status, the amount, the date and a link to each
 * receipt. Pending and failed orders are listed too, with their status: the history is where a
 * learner resumes a checkout that did not finish.
 */
export const dynamic = 'force-dynamic';

const STATE_LABEL: Record<OrderState, string> = {
  created: 'Not started',
  pending: 'Awaiting payment',
  paid: 'Paid',
  fulfilled: 'Complete',
  refunded: 'Refunded',
  expired: 'Expired',
  abandoned: 'Abandoned',
};

function day(instant: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(instant));
}

export default async function PurchasesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/dashboard/purchases');

  const views = await listMyOrderViews(actor.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Link className="text-sm text-ink-secondary hover:text-ink-primary" href="/dashboard">
        ← Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Purchases</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Every course you have started buying, newest first, with its status and receipt.
      </p>

      {views.length === 0 ? (
        <section className="mt-8 rounded-card border border-surface-line bg-surface-raised p-10 text-center">
          <p className="text-lg font-semibold">You have not ordered a course yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            A paid course appears here as soon as you start its checkout.
          </p>
          <Link className="btn-primary mt-5" href="/courses">
            Browse courses
          </Link>
        </section>
      ) : (
        <div
          role="region"
          aria-label="Purchase history table"
          tabIndex={0}
          className="mt-6 overflow-x-auto rounded-card border border-surface-line"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Purchases with course, status, amount and date</caption>
            <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Course</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Amount</th>
                <th scope="col" className="px-4 py-3">Ordered</th>
                <th scope="col" className="px-4 py-3">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line">
              {views.map(({ order, courseTitle }) => (
                <tr key={order.reference}>
                  <td className="px-4 py-3">
                    <span className="font-medium">{courseTitle ?? 'Course'}</span>
                    <p className="font-mono text-xs text-ink-muted">{order.reference}</p>
                  </td>
                  <td className="px-4 py-3">{STATE_LABEL[order.state]}</td>
                  <td className="px-4 py-3">
                    {formatMoney({ amount: order.amountMinor, currency: order.currency })}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{day(order.createdAt)}</td>
                  <td className="px-4 py-3">
                    <Link
                      className="text-ink-secondary hover:text-ink-primary"
                      href={`/dashboard/purchases/${encodeURIComponent(order.reference)}`}
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
