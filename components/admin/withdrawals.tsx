import Link from 'next/link';
import {
  decideWithdrawalRequest,
  failWithdrawalPayout,
  recordWithdrawalPayout,
} from '@/app/admin/actions';
import { AdminPageHeader, badgeFor, filterPill } from '@/components/admin/admin-ui';
import { formatMoney } from '@/lib/money';
import type { FinanceWithdrawal, WithdrawalState } from '@/modules/withdrawals';

/**
 * The payout queue (SN-UIS-001 §8, SN-FS-PAY-001 F32–F35).
 *
 * Each row carries what finance needs to decide: the instructor, the account's name and last four
 * with its verification state (**never** its number, D18), and the instructor's current available
 * balance derived the same way their own page derives it. The decision, the payout recording and
 * the failure recording are server actions over the same use cases the API calls, so the reason
 * rules and the state machine cannot drift between the console and the routes.
 */
const STATE_LABEL: Record<WithdrawalState, string> = {
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  paid: 'Paid',
  failed: 'Failed',
};

export const FILTERS: Array<WithdrawalState | 'all'> = [
  'all',
  'requested',
  'approved',
  'rejected',
  'paid',
  'failed',
];

function stamp(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function money(amountMinor: number, currency: string): string {
  return formatMoney({ amount: amountMinor, currency });
}

export function WithdrawalQueue({
  withdrawals,
  state,
  ok,
  error,
}: {
  withdrawals: FinanceWithdrawal[];
  state: WithdrawalState | 'all';
  ok?: string;
  error?: string;
}) {
  return (
    <>
      <AdminPageHeader
        title="Withdrawals"
        description="Every request, newest first. Approve one to release it for payout, record the provider’s reference once the transfer is made, or record a failure and release the reservation."
      />

      {(ok || error) && (
        <p
          role={error ? 'alert' : 'status'}
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
            error
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {error ?? ok}
        </p>
      )}

      <nav aria-label="Filter by state" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            href={`/admin/withdrawals?state=${filter}`}
            aria-current={state === filter ? 'true' : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize transition-colors ${filterPill(state === filter)}`}
          >
            {filter}
          </Link>
        ))}
      </nav>

      <div
        role="region"
        aria-label="Withdrawal queue"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Withdrawals with instructor, amount, bank verification state, balance and decision
          </caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Requested</th>
              <th scope="col" className="px-4 py-3">Instructor</th>
              <th scope="col" className="px-4 py-3">Amount</th>
              <th scope="col" className="px-4 py-3">Account</th>
              <th scope="col" className="px-4 py-3">Available</th>
              <th scope="col" className="px-4 py-3">State</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {withdrawals.map((withdrawal) => (
              <tr key={withdrawal.id} className="align-top">
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {stamp(withdrawal.requestedAt)}
                </td>
                <td className="px-4 py-3">
                  <Link
                    className="font-semibold hover:text-ember-from"
                    href={`/instructors/${withdrawal.instructorSlug}`}
                  >
                    {withdrawal.instructorDisplayName}
                  </Link>
                  <p className="text-xs text-ink-muted">{withdrawal.instructorSlug}</p>
                </td>
                <td className="px-4 py-3 font-semibold">
                  {money(withdrawal.amountMinor, withdrawal.currency)}
                </td>
                <td className="px-4 py-3">
                  <p>
                    {withdrawal.bank.bankName} · {withdrawal.bank.last4}
                  </p>
                  <p className="text-xs text-ink-muted">{withdrawal.bank.accountName}</p>
                  <p className="text-xs">
                    {withdrawal.bank.verified ? (
                      <span className="text-emerald-300">Verified</span>
                    ) : (
                      <span className="text-amber-300">Awaiting verification</span>
                    )}
                  </p>
                </td>
                <td className="px-4 py-3">
                  {money(withdrawal.availableMinor, withdrawal.currency)}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${badgeFor(withdrawal.state)}`}>
                    {STATE_LABEL[withdrawal.state]}
                  </span>
                  {withdrawal.decisionReason && (
                    <p className="mt-1 text-xs text-ink-muted">{withdrawal.decisionReason}</p>
                  )}
                  {withdrawal.payoutReference && (
                    <p className="text-xs text-ink-muted">
                      {withdrawal.payoutReference} · {withdrawal.payoutMethod}
                    </p>
                  )}
                  {withdrawal.failureReason && (
                    <p className="text-xs text-ink-muted">{withdrawal.failureReason}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  {withdrawal.state === 'requested' && (
                    <div className="flex flex-col gap-3">
                      <form action={decideWithdrawalRequest}>
                        <input type="hidden" name="withdrawalId" value={withdrawal.id} />
                        <input type="hidden" name="approve" value="true" />
                        <button className="btn-primary !py-1.5 text-xs" type="submit">
                          Approve
                        </button>
                      </form>
                      <form action={decideWithdrawalRequest} className="flex flex-col gap-2">
                        <input type="hidden" name="withdrawalId" value={withdrawal.id} />
                        <input type="hidden" name="approve" value="false" />
                        <label className="text-xs">
                          <span className="sr-only">Reason for rejection</span>
                          <input
                            className="input w-full !py-1.5"
                            name="reason"
                            required
                            maxLength={500}
                            placeholder="Reason for rejection"
                          />
                        </label>
                        <button className="btn-ghost !py-1.5 text-xs" type="submit">
                          Reject
                        </button>
                      </form>
                    </div>
                  )}

                  {withdrawal.state === 'approved' && (
                    <div className="flex flex-col gap-2">
                      <details>
                        <summary className="cursor-pointer text-xs font-medium">
                          Record payout
                        </summary>
                        <form action={recordWithdrawalPayout} className="mt-2 flex flex-col gap-2">
                          <input type="hidden" name="withdrawalId" value={withdrawal.id} />
                          <label className="text-xs">
                            <span className="sr-only">Provider reference</span>
                            <input
                              className="input w-full !py-1.5"
                              name="reference"
                              required
                              maxLength={120}
                              placeholder="Transfer reference"
                            />
                          </label>
                          <label className="text-xs">
                            <span className="sr-only">Payout method</span>
                            <input
                              className="input w-full !py-1.5"
                              name="method"
                              required
                              maxLength={40}
                              defaultValue="bank_transfer"
                            />
                          </label>
                          <button className="btn-primary !py-1.5 text-xs" type="submit">
                            Save payout
                          </button>
                        </form>
                      </details>

                      <details>
                        <summary className="cursor-pointer text-xs font-medium">
                          Record failure
                        </summary>
                        <form action={failWithdrawalPayout} className="mt-2 flex flex-col gap-2">
                          <input type="hidden" name="withdrawalId" value={withdrawal.id} />
                          <label className="text-xs">
                            <span className="sr-only">Reason the payout failed</span>
                            <input
                              className="input w-full !py-1.5"
                              name="reason"
                              required
                              maxLength={500}
                              placeholder="Why the payout failed"
                            />
                          </label>
                          <button className="btn-ghost !py-1.5 text-xs" type="submit">
                            Mark failed
                          </button>
                        </form>
                      </details>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {withdrawals.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-ink-secondary">
                  No withdrawals in this state.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-6 text-xs text-ink-muted">
        A payout is recorded, not initiated: the platform does not call the provider here. The
        reference is what reconciliation reads later.
      </p>
    </>
  );
}
