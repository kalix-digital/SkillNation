import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AdminPageHeader, badgeFor } from '@/components/admin/admin-ui';
import { AdminRefundPanel } from '@/components/admin/refund-panel';
import { canAccess, canFinanceRefunds } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getAnyOrderView } from '@/modules/orders';
import { getOrderTimeline } from '@/modules/payments';
import { getRefundEligibility, listFinanceRefunds } from '@/modules/refunds';

export const metadata = { title: 'Order · Admin' };

/**
 * `/admin/orders/{reference}` (SN-FS-ADM-F41, P11-2 slice D): one order, its provider event timeline
 * and the ledger set the fulfilment appended.
 *
 * All three reads are staff-guarded SQL functions rather than table reads, because the tables are closed
 * to every browser role. Nothing here writes: the events and the entries are append-only.
 *
 * The refund panel (SN-REF-001 §4.8) is finance's: a course manager reads orders but never moves a
 * refund, and `payments.refund_eligibility` refuses every role but finance, admin and super_admin.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function stamp(instant: string, timeZone: string | null): string {
  return formatInstant(
    instant,
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

export default async function AdminOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: SearchParams;
}) {
  const [{ reference }, query] = await Promise.all([params, searchParams]);
  const ok = Array.isArray(query.ok) ? query.ok[0] : query.ok;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/admin/orders/${reference}`);
  if (!canAccess(actor, 'orders')) redirect('/admin?error=forbidden');
  const timeZone = await pageTimeZone();

  const outcome = await getAnyOrderView(actor.id, reference);
  if (!outcome.ok) {
    if (outcome.code === 'not_found') notFound();
    redirect('/admin/orders?error=forbidden');
  }

  const { order, courseTitle } = outcome.view;
  const productLabel = order.creditPackageId
    ? `${order.creditPackageName ?? 'AI credits'}${
        order.creditCredits === null
          ? ''
          : ` — ${order.creditCredits.toLocaleString('en-NG')} credits`
      } (AI credits)`
    : (courseTitle ?? 'Course');
  const timeline = await getOrderTimeline(actor.id, reference);

  // Finance's refund read beside the order it belongs to. The eligibility read carries the policy,
  // the state and the decision; the queue is the only guarded read that carries the learner's own
  // reason, so the row is matched by order id and the panel still renders from the first read when
  // the queue window does not hold it.
  const finance = canFinanceRefunds(actor);
  const [eligibility, queue] = finance
    ? await Promise.all([
        getRefundEligibility(actor.id, reference),
        listFinanceRefunds(actor.id, { state: null, limit: 200 }),
      ])
    : [null, null];
  const refundEligibility = eligibility && eligibility.ok ? eligibility.value : null;
  const refunds = queue && queue.ok ? queue.value : [];
  const refundRequest = refundEligibility
    ? (refunds.find((row) => row.orderId === refundEligibility.orderId) ?? null)
    : null;

  return (
    <>
      <Link href="/admin/orders" className="text-sm text-ink-secondary hover:text-ink-primary">
        ← Orders
      </Link>

      <div className="mt-4">
        <AdminPageHeader
          eyebrow="Order"
          title={order.reference}
          description={
            <>
              {productLabel} · {formatMoney({ amount: order.amountMinor, currency: order.currency })}
            </>
          }
          actions={
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${badgeFor(order.state)}`}>
              {order.state}
            </span>
          }
        />
      </div>

      <dl className="mt-5 grid gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-ink-muted">Provider reference</dt>
          <dd className="font-mono text-xs">{order.providerReference ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-ink-muted">Provider status</dt>
          <dd>{order.providerStatus ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-ink-muted">Method</dt>
          <dd>{order.method ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-ink-muted">Paid</dt>
          <dd>{order.paidAt ? stamp(order.paidAt, timeZone) : '—'}</dd>
        </div>
      </dl>

      {finance && (
        <AdminRefundPanel
          reference={order.reference}
          eligibility={refundEligibility}
          request={refundRequest}
          unavailable={eligibility !== null && !eligibility.ok}
          ok={ok}
          error={error ?? (eligibility && !eligibility.ok ? eligibility.message : undefined)}
        />
      )}

      <h2 className="mt-8 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
        Provider events
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">
        Every delivery for this order, newest first, with its signature validity and what the intake did
        with it.
      </p>

      <div
        role="region"
        aria-label="Provider events table"
        tabIndex={0}
        className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Provider events with received time, type, signature, outcome and processed time
          </caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Received</th>
              <th scope="col" className="px-4 py-3">Type</th>
              <th scope="col" className="px-4 py-3">Signature</th>
              <th scope="col" className="px-4 py-3">Outcome</th>
              <th scope="col" className="px-4 py-3">Processed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {timeline.events.map((event, index) => (
              <tr key={`${event.receivedAt}-${index}`}>
                <td className="px-4 py-3 text-xs text-ink-muted">{stamp(event.receivedAt, timeZone)}</td>
                <td className="px-4 py-3 font-mono text-xs">{event.eventType}</td>
                <td className="px-4 py-3">{event.signatureValid ? 'valid' : 'invalid'}</td>
                <td className="px-4 py-3 capitalize">{event.outcome.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {event.processedAt ? stamp(event.processedAt, timeZone) : 'not processed'}
                </td>
              </tr>
            ))}
            {timeline.events.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No provider events have reached this order.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
        Ledger entries
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">
        The set the fulfilment appended, in append order. Entries cannot be edited or removed.
      </p>

      <div
        role="region"
        aria-label="Ledger entries table"
        tabIndex={0}
        className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Ledger entries with account, type, direction, amount and append order
          </caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Account</th>
              <th scope="col" className="px-4 py-3">Entry</th>
              <th scope="col" className="px-4 py-3">Amount</th>
              <th scope="col" className="px-4 py-3">Appended</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {timeline.entries.map((entry) => (
              <tr key={entry.sequence}>
                <td className="px-4 py-3 capitalize">
                  {entry.accountKind.replace(/_/g, ' ')}
                </td>
                <td className="px-4 py-3 capitalize">
                  {entry.entryType} · {entry.direction}
                </td>
                <td className="px-4 py-3">
                  {formatMoney({ amount: entry.amountMinor, currency: entry.currency })}
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">{stamp(entry.createdAt, timeZone)}</td>
              </tr>
            ))}
            {timeline.entries.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink-secondary">
                  This order has written no ledger entries.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
