import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HubTabs, REWARDS_TABS } from '@/components/learner/hub-tabs';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { listMyOrderViews, type OrderState, type OrderView } from '@/modules/orders';

export const metadata = { title: 'Purchases' };

/**
 * `/dashboard/purchases` (SN-ORD-001 §4.7, SN-FS-PAY-001 F11 / SN-API-033, SN-FS-AIC-001 F15).
 *
 * Chronological orders, newest first, with the status, the amount, the date and a link to each
 * receipt. Course orders and AI credit orders are listed in separate tables so they are separated
 * in reporting and never mixed into one course total. Pending and failed orders are listed too:
 * the history is where a learner resumes a checkout that did not finish.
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

function day(instant: string, timeZone: string | null): string {
  return formatInstant(instant, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
}

function itemLabel({ order, courseTitle }: OrderView): string {
  if (order.quizLinkId) return 'Online quiz entry';
  if (order.creditPackageId) {
    const credits =
      order.creditCredits === null
        ? ''
        : ` — ${order.creditCredits.toLocaleString('en-NG')} credits`;
    return `${order.creditPackageName ?? 'AI credits'}${credits}`;
  }
  return courseTitle ?? 'Course';
}

function PurchaseTable({
  rows,
  label,
  itemHeading,
  timeZone,
}: {
  rows: OrderView[];
  label: string;
  itemHeading: string;
  timeZone: string | null;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="mt-6 overflow-x-auto rounded-card border border-surface-line"
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-3">{itemHeading}</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3">Amount</th>
            <th scope="col" className="px-4 py-3">Ordered</th>
            <th scope="col" className="px-4 py-3">Receipt</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-line">
          {rows.map((view) => {
            const { order } = view;
            return (
              <tr key={order.reference}>
                <td className="px-4 py-3">
                  <span className="font-medium">{itemLabel(view)}</span>
                  <p className="font-mono text-xs text-ink-muted">{order.reference}</p>
                </td>
                <td className="px-4 py-3">{STATE_LABEL[order.state]}</td>
                <td className="px-4 py-3">
                  {formatMoney({ amount: order.amountMinor, currency: order.currency })}
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">{day(order.createdAt, timeZone)}</td>
                <td className="px-4 py-3">
                  <Link
                    className="text-ink-secondary hover:text-ink-primary"
                    href={`/dashboard/purchases/${encodeURIComponent(order.reference)}`}
                  >
                    View
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function PurchasesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/dashboard/purchases');
  const timeZone = await pageTimeZone();

  const views = await listMyOrderViews(actor.id);
  const creditViews = views.filter(({ order }) => order.creditPackageId !== null);
  const courseViews = views.filter(({ order }) => order.creditPackageId === null);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <HubTabs label="Rewards" tabs={REWARDS_TABS} />
      <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">Purchases</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Course purchases and AI credit purchases, newest first, with status and receipt. AI credits
        are usage credits and cannot be transferred or withdrawn.
      </p>

      {views.length === 0 ? (
        <section className="mt-8 rounded-card border border-surface-line bg-surface-raised p-10 text-center">
          <p className="text-lg font-semibold">You have not ordered anything yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            A paid course or an AI credit package appears here as soon as you start its checkout.
          </p>
          <Link className="btn-primary mt-5" href="/courses">
            Browse courses
          </Link>
        </section>
      ) : (
        <>
          {courseViews.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">Course purchases</h2>
              <PurchaseTable
                rows={courseViews}
                label="Course purchase history with course, status, amount and date"
                itemHeading="Course"
                timeZone={timeZone}
              />
            </section>
          )}

          {creditViews.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">AI credit purchases</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Receipts are kept here and separated from course orders. Credits expire 12 months
                after payment.
              </p>
              <PurchaseTable
                rows={creditViews}
                label="AI credit purchase history with package, status, amount and date"
                itemHeading="Package"
                timeZone={timeZone}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
