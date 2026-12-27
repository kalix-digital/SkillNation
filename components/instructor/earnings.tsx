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

const STATE_BADGE: Record<EarningLine['state'], string> = {
  pending: 'bg-[#38C6F4]/20 text-[#7DD3FC]',
  available: 'bg-[#34D399]/20 text-[#6EE7B7]',
  withdrawn: 'bg-white/10 text-ink-secondary',
  reversed: 'bg-red-500/20 text-red-300',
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
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Instructor</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Earnings</h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
              Every figure is derived from the ledger. Commission is already deducted.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link
              href="/instructor"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Overview
            </Link>
            <Link
              href="/instructor/students"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Students
            </Link>
            <Link
              href="/instructor/withdrawals"
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
            >
              Withdraw <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {unavailable && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          Your earnings could not be loaded just now. Try again in a moment.
        </p>
      )}

      {balance ? (
        <>
          <section aria-label="Your balance" className="mt-6 grid gap-4 min-[480px]:grid-cols-2">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#12331F_0%,#12121A_70%)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-muted">Available</p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight">
                    {money(balance.availableMinor, balance.currency)}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Settled money you can withdraw.{' '}
                    <Link className="font-semibold text-[#6EE7B7] underline" href="/instructor/withdrawals">
                      Withdraw
                    </Link>
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)] text-white">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="6.5" width="18" height="11" rx="2" />
                    <path strokeLinecap="round" d="M3 10h18M16 14h2" />
                  </svg>
                </span>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#3A2410_0%,#12121A_70%)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-muted">Pending</p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight">
                    {money(balance.pendingMinor, balance.currency)}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Paid by learners, not settled yet, so it is not spendable.
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)] text-white">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="8" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
                  </svg>
                </span>
              </div>
            </div>
          </section>

          <p className="mt-3 rounded-2xl border border-white/10 bg-surface-raised/80 px-4 py-3 text-sm text-ink-secondary">
            {money(balance.postedMinor, balance.currency)} has been recorded in total. Commission is
            already deducted from every figure.
          </p>
        </>
      ) : (
        !unavailable && (
          <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
            <p className="text-lg font-bold">No earnings yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
              No sale has settled yet. A sale appears here once a learner pays for one of your paid
              courses, and it becomes available after the platform settles it.
            </p>
          </section>
        )
      )}

      {balance && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            Your sales
          </h2>

          <div
            role="region"
            aria-label="Earnings table"
            tabIndex={0}
            className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Every sale of yours, with the gross, the commission, your share and its settlement
                date
              </caption>
              <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-ink-muted">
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
              <tbody className="divide-y divide-white/5">
                {lines.map((line) => (
                  <tr key={line.sequence} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-ink-secondary">{day(line.earnedAt)}</td>
                    <td className="px-4 py-3 font-medium">{line.courseTitle}</td>
                    <td className="px-4 py-3">{money(line.grossMinor, line.currency)}</td>
                    <td className="px-4 py-3">
                      {money(line.commissionMinor, line.currency)}
                      <span className="ml-2 text-xs text-ink-muted">
                        {(line.commissionRateBps / 100).toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#6EE7B7]">
                      {money(line.netMinor, line.currency)}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {line.availableAt ? day(line.availableAt) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${STATE_BADGE[line.state]}`}>
                        {STATE_LABEL[line.state]}
                      </span>
                    </td>
                  </tr>
                ))}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-ink-secondary">
                      No sale has settled yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {(paged || nextCursor) && (
            <nav aria-label="Statement pages" className="mt-4 flex flex-wrap gap-3 text-sm">
              {paged && (
                <Link
                  className="rounded-full border border-white/15 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
                  href="/instructor/earnings"
                >
                  Back to the first page
                </Link>
              )}
              {nextCursor && (
                <Link
                  className="rounded-full border border-white/15 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
                  href={`/instructor/earnings?cursor=${encodeURIComponent(nextCursor)}`}
                >
                  Next page
                </Link>
              )}
            </nav>
          )}
        </section>
      )}

      <p className="mt-8 text-xs text-ink-muted">
        Every figure here is derived from the ledger and cannot be edited.
      </p>
    </div>
  );
}
