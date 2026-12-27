import { AdminPageHeader } from '@/components/admin/admin-ui';
import { formatMoney } from '@/lib/money';
import type { LedgerSummary, ReconciliationReferenceKind } from '@/modules/reconciliation';

/**
 * The financial report (SN-UIS-001 §8 `/admin/ledger`, SN-FS-PAY-001 F27 and §13, SN-FS-ADM-F44).
 *
 * Four parts, in the order finance reads them: the period selector, the totals per currency, the
 * variance with the references behind it, and the snapshots the daily job recorded. A period with no
 * activity says so rather than showing zeros as if they were a result.
 */
const KIND_LABEL: Record<ReconciliationReferenceKind, string> = {
  order: 'Order',
  refund: 'Refund',
  payout: 'Payout',
  entry: 'Ledger entry',
};

const CURRENCIES = ['', 'NGN', 'USD', 'GBP', 'EUR'];

function money(amountMinor: number, currency: string): string {
  try {
    return formatMoney({ amount: amountMinor, currency });
  } catch {
    return `${amountMinor} ${currency} minor`;
  }
}

function day(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${iso}T00:00:00.000Z`));
}

function stamp(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function LedgerReport({
  summary,
  error,
}: {
  summary: LedgerSummary | null;
  error?: string;
}) {
  const from = summary?.window.from ?? '';
  const to = summary?.window.to ?? '';
  const currency = summary?.window.currency ?? '';

  return (
    <>
      <AdminPageHeader
        title="Ledger"
        description="What the provider confirmed, what the ledger wrote and what was paid out, for a period. A non-zero variance means the ledger and the money disagree; the references below say where."
      />

      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <form className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-4" action="/admin/ledger">
        <label className="text-xs text-ink-secondary">
          <span className="mb-1 block">From</span>
          <input className="input" type="date" name="from" defaultValue={from} required />
        </label>
        <label className="text-xs text-ink-secondary">
          <span className="mb-1 block">To</span>
          <input className="input" type="date" name="to" defaultValue={to} required />
        </label>
        <label className="text-xs text-ink-secondary">
          <span className="mb-1 block">Currency</span>
          <select className="input" name="currency" defaultValue={currency}>
            {CURRENCIES.map((code) => (
              <option key={code || 'all'} value={code}>
                {code || 'All'}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primary" type="submit">
          Show period
        </button>
      </form>

      {!summary ? null : summary.totals.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 px-4 py-6 text-sm text-ink-secondary">
          No settlement in this period — no order was confirmed paid, no refund was processed and no
          payout was made, so there is nothing to reconcile.
        </p>
      ) : (
        <>
          <p
            role="status"
            className={`mt-6 rounded-2xl border px-4 py-3 text-sm ${
              summary.balanced
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/40 bg-red-500/10 text-red-200'
            }`}
          >
            {summary.balanced
              ? `This period reconciles: zero variance from ${day(from)} to ${day(to)}.`
              : `This period does not reconcile: ${summary.references.length} reference(s) disagree. Nothing was corrected automatically.`}
          </p>

          <div
            role="region"
            aria-label="Period totals"
            tabIndex={0}
            className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Period totals per currency: provider paid and refunded, ledger sales, commission,
                instructor share, reversals, payouts and variance
              </caption>
              <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Currency</th>
                  <th scope="col" className="px-4 py-3">Provider paid</th>
                  <th scope="col" className="px-4 py-3">Refunded</th>
                  <th scope="col" className="px-4 py-3">Ledger sales</th>
                  <th scope="col" className="px-4 py-3">Commission</th>
                  <th scope="col" className="px-4 py-3">Instructor share</th>
                  <th scope="col" className="px-4 py-3">Reversals</th>
                  <th scope="col" className="px-4 py-3">Payouts</th>
                  <th scope="col" className="px-4 py-3">Payout debits</th>
                  <th scope="col" className="px-4 py-3">Adjustments</th>
                  <th scope="col" className="px-4 py-3">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {summary.totals.map((row) => (
                  <tr key={row.currency} className="align-top">
                    <th scope="row" className="px-4 py-3 text-left font-semibold">{row.currency}</th>
                    <td className="px-4 py-3">{money(row.providerPaidMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.providerRefundedMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.ledgerSaleMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.commissionMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.earningMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.ledgerReversalMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.payoutMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.payoutLedgerMinor, row.currency)}</td>
                    <td className="px-4 py-3">{money(row.adjustmentMinor, row.currency)}</td>
                    <td
                      className={`px-4 py-3 font-semibold ${
                        row.varianceMinor === 0 ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {money(row.varianceMinor, row.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            Variance detail
          </h2>
          {summary.references.length === 0 ? (
            <p className="mt-2 text-sm text-ink-secondary">
              Every reference in this period matches what the ledger wrote for it.
            </p>
          ) : (
            <div
              role="region"
              aria-label="Variance detail"
              tabIndex={0}
              className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
            >
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  References that disagree with the ledger, with the figure expected and the figure found
                </caption>
                <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">Kind</th>
                    <th scope="col" className="px-4 py-3">Reference</th>
                    <th scope="col" className="px-4 py-3">What disagrees</th>
                    <th scope="col" className="px-4 py-3">Expected</th>
                    <th scope="col" className="px-4 py-3">Found</th>
                    <th scope="col" className="px-4 py-3">Difference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {summary.references.map((reference) => (
                    <tr
                      key={`${reference.kind}:${reference.reference}:${reference.expectedMinor}`}
                      className="align-top"
                    >
                      <td className="px-4 py-3">{KIND_LABEL[reference.kind]}</td>
                      <td className="px-4 py-3 font-semibold">{reference.reference}</td>
                      <td className="px-4 py-3 text-ink-secondary">{reference.detail}</td>
                      <td className="px-4 py-3">
                        {money(reference.expectedMinor, summary.totals[0]?.currency ?? 'NGN')}
                      </td>
                      <td className="px-4 py-3">
                        {money(reference.actualMinor, summary.totals[0]?.currency ?? 'NGN')}
                      </td>
                      <td className="px-4 py-3 text-red-300">
                        {money(
                          reference.actualMinor - reference.expectedMinor,
                          summary.totals[0]?.currency ?? 'NGN',
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <h2 className="mt-8 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
        Snapshots
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">
        What the daily job recorded for these days. The figures above are what the ledger says now; a
        difference between the two is a correction made after the snapshot was taken.
      </p>
      {!summary || summary.snapshots.length === 0 ? (
        <p className="mt-3 text-sm text-ink-secondary">
          The job has not recorded a snapshot for this period yet.
        </p>
      ) : (
        <div
          role="region"
          aria-label="Reconciliation snapshots"
          tabIndex={0}
          className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Snapshots the reconciliation job recorded, newest first</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Day</th>
                <th scope="col" className="px-4 py-3">Currency</th>
                <th scope="col" className="px-4 py-3">Variance</th>
                <th scope="col" className="px-4 py-3">References</th>
                <th scope="col" className="px-4 py-3">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {summary.snapshots.map((snapshot) => (
                <tr key={`${snapshot.day}:${snapshot.currency}`} className="align-top">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">{day(snapshot.day)}</th>
                  <td className="px-4 py-3">{snapshot.currency}</td>
                  <td className={`px-4 py-3 ${snapshot.varianceMinor === 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                    {money(snapshot.varianceMinor, snapshot.currency)}
                  </td>
                  <td className="px-4 py-3">{snapshot.referenceCount}</td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{stamp(snapshot.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
