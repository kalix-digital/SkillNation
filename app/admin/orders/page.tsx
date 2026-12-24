import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { listAllOrderViews, type OrderState } from '@/modules/orders';

export const metadata = { title: 'Orders · Admin' };

/**
 * `/admin/orders` (SN-ORD-001 §4.7): orders by state, with their references, for staff.
 *
 * The read is `orders.listAll`, scoped by the `orders_staff_read` policy rather than by this page,
 * and the entry that guards it names the same roles. Each reference opens the order's detail page,
 * where P11-2's provider event timeline (F12) and the ledger set sit beside it.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FILTERS: Array<OrderState | 'all'> = [
  'all',
  'created',
  'pending',
  'paid',
  'fulfilled',
  'refunded',
  'expired',
  'abandoned',
];

function stamp(instant: string, timeZone: string | null): string {
  return formatInstant(
    instant,
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const state = (Array.isArray(params.state) ? params.state[0] : params.state) ?? 'all';

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/orders');
  if (!canAccess(actor, 'orders')) redirect('/admin?error=forbidden');
  const timeZone = await pageTimeZone();

  const views = await listAllOrderViews(actor.id);
  const orders = state === 'all' ? views : views.filter(({ order }) => order.state === state);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Purchases across the platform, newest first, each opening its provider events and its ledger
        entries.
      </p>

      <nav aria-label="Filter by state" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            href={`/admin/orders?state=${filter}`}
            aria-current={state === filter ? 'true' : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize ${
              state === filter
                ? 'border-ember-from text-ink-primary'
                : 'border-surface-line text-ink-secondary'
            }`}
          >
            {filter}
          </Link>
        ))}
      </nav>

      <div
        role="region"
        aria-label="Orders table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Orders with reference, item, state and amount</caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Reference</th>
              <th scope="col" className="px-4 py-3">Item</th>
              <th scope="col" className="px-4 py-3">State</th>
              <th scope="col" className="px-4 py-3">Amount</th>
              <th scope="col" className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {orders.map(({ order, courseTitle }) => (
              <tr key={order.reference}>
                <td className="px-4 py-3 font-mono text-xs">
                  <Link href={`/admin/orders/${order.reference}`} className="hover:text-ink-primary">
                    {order.reference}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {order.creditPackageId
                    ? `${order.creditPackageName ?? 'AI credits'}${
                        order.creditCredits === null
                          ? ''
                          : ` — ${order.creditCredits.toLocaleString('en-NG')} credits`
                      }`
                    : (courseTitle ?? 'Course')}
                </td>
                <td className="px-4 py-3 capitalize">{order.state}</td>
                <td className="px-4 py-3">
                  {formatMoney({ amount: order.amountMinor, currency: order.currency })}
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">{stamp(order.createdAt, timeZone)}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No orders in this state.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
