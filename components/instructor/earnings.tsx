import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import type { EarningLine, InstructorBalance } from '@/modules/ledger';

/**
 * Instructor earnings (SN-UIS-001 §7, SN-FS-PAY-001 F23/F24).
 *
 * The figures are the database's own derivation — available and pending are what
 * `ledger.instructor_balance()` answers, and the table is the statement ordered by the entry's
 * sequence. Nothing here decides what an instructor may see, and a sale that has not settled is a
 * row in the table rather than money in the available tile (SN-BR-601/607).
 */
const STATE_LABEL: Record<EarningLine['state'], string> = {
  pending: 'Pending',
  available: 'Available',
  withdrawn: 'Withdrawn',
  reversed: 'Reversed',
};

function day(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
}

function money(amountMinor: number, currency: string): string {
  return formatMoney({ amount: amountMinor, currency });
}

export function InstructorEarnings({
  balance,
  lines,
  nextCursor,
  paged,
  unavailable,
}: {
  /** The first payable account's figures, or null when the caller has no sale yet. */
  balance: InstructorBalance | null;
  lines: EarningLine[];
  nextCursor: string | null;
  /** True when this page was reached with a cursor, so there is a first page to return to. */
  paged: boolean;
  unavailable: boolean;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-muted">Instructor</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Earnings</h1>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link className="text-ink-secondary hover:text-ink-primary" href="/instructor">
            Back to overview
          </Link>
          <Link className="text-ink-secondary hover:text-ink-primary" href="/instructor/students">
            Students
          </Link>
        </div>
      </div>

      {unavailable && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">
          Your earnings could not be loaded just now. Try again in a moment.
        </p>
      )}

      {balance ? (
        <>
          <section aria-label="Your balance" className="mt-6 grid gap-4 min-[480px]:grid-cols-2">
            <div className="rounded-card border border-surface-line bg-surface-raised p-5">
              <p className="text-xs uppercase tracking-wide text-ink-muted">Available</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight">
                {money(balance.availableMinor, balance.currency)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Settled money you can withdraw.{' '}
                <Link className="underline" href="/instructor/withdrawals">
                  Withdraw
                </Link>
              </p>
            </div>
            <div className="rounded-card border border-surface-line bg-surface-raised p-5">
              <p className="text-xs uppercase tracking-wide text-ink-muted">Pending</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight">
                {money(balance.pendingMinor, balance.currency)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Paid by learners, not settled yet, so it is not spendable.
              </p>
            </div>
          </section>

          <p className="mt-3 text-sm text-ink-secondary">
            {money(balance.postedMinor, balance.currency)} has been recorded in total. Commission is
            already deducted from every figure.
          </p>
        </>
      ) : (
        !unavailable && (
          <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
            <p className="font-medium">No earnings yet</p>
            <p className="mt-1 text-sm text-ink-secondary">
              No sale has settled yet. A sale appears here once a learner pays for one of your paid
              courses, and it becomes available after the platform settles it.
            </p>
          </section>
        )
      )}

      {balance && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight">Your sales</h2>

          <div
            role="region"
            aria-label="Earnings table"
            tabIndex={0}
            className="mt-4 overflow-x-auto rounded-card border border-surface-line"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Every sale of yours, with the gross, the commission, your share and its settlement
                date
              </caption>
              <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Course</th>
                  <th scope="col" className="px-4 py-3">Gross</th>
                  <th scope="col" className="px-4 py-3">Commission</th>
                  <th scope="col" className="px-4 py-3">Your share</th>
                  <th scope="col" className="px-4 py-3">Settlement date</th>
                  <th scope="col" className="px-4 py-3">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-line">
                {lines.map((line) => (
                  <tr key={line.sequence}>
                    <td className="px-4 py-3">{day(line.earnedAt)}</td>
                    <td className="px-4 py-3 font-medium">{line.courseTitle}</td>
                    <td className="px-4 py-3">{money(line.grossMinor, line.currency)}</td>
                    <td className="px-4 py-3">
                      {money(line.commissionMinor, line.currency)}
                      <span className="ml-2 text-xs text-ink-muted">
                        {(line.commissionRateBps / 100).toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3">{money(line.netMinor, line.currency)}</td>
                    <td className="px-4 py-3">
                      {line.availableAt ? day(line.availableAt) : '—'}
                    </td>
                    <td className="px-4 py-3">{STATE_LABEL[line.state]}</td>
                  </tr>
                ))}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-ink-secondary">
                      No sale has settled yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {(paged || nextCursor) && (
            <nav aria-label="Statement pages" className="mt-4 flex flex-wrap gap-4 text-sm">
              {paged && (
                <Link className="btn-ghost !py-2 text-sm" href="/instructor/earnings">
                  Back to the first page
                </Link>
              )}
              {nextCursor && (
                <Link
                  className="btn-ghost !py-2 text-sm"
                  href={`/instructor/earnings?cursor=${encodeURIComponent(nextCursor)}`}
                >
                  Next page
                </Link>
              )}
            </nav>
          )}
        </section>
      )}

      <p className="mt-10 text-xs text-ink-muted">
        Reconciliation and period reporting are the rest of the finance work (R3). Every figure here
        is derived from the ledger and cannot be edited.
      </p>
    </div>
  );
}
