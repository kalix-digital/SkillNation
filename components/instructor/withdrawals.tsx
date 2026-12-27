import Link from 'next/link';
import { submitBankAccount, submitWithdrawalRequest } from '@/app/(learner)/instructor/withdrawals/actions';
import { formatMoney } from '@/lib/money';
import type { InstructorBalance } from '@/modules/ledger';
import type { BankAccount, Withdrawal, WithdrawalState } from '@/modules/withdrawals';

/**
 * Instructor withdrawals (SN-UIS-001 §7, SN-FS-PAY-001 F30–F32).
 *
 * The available figure is the database's derivation — `posted − pending − reserved` — so the form
 * cannot offer money a reservation has already claimed. The minimum comes from the console's
 * setting through its own guarded read (D5), and the history is the caller's own rows from the
 * guarded read that is the only window onto the closed table (S11).
 */
const STATE_LABEL: Record<WithdrawalState, string> = {
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  paid: 'Paid',
  failed: 'Failed',
};

const STATE_BADGE: Record<WithdrawalState, string> = {
  requested: 'bg-[#38C6F4]/20 text-[#7DD3FC]',
  approved: 'bg-[#A855F7]/20 text-[#C4B5FD]',
  paid: 'bg-[#34D399]/20 text-[#6EE7B7]',
  rejected: 'bg-red-500/20 text-red-300',
  failed: 'bg-red-500/20 text-red-300',
};

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';

function day(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

function money(amountMinor: number, currency: string): string {
  return formatMoney({ amount: amountMinor, currency });
}

function Notice({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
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
  );
}

export function InstructorWithdrawals({
  balance,
  accounts,
  withdrawals,
  nextCursor,
  paged,
  minimumMinor,
  unavailable,
  ok,
  error,
}: {
  balance: InstructorBalance | null;
  accounts: BankAccount[];
  withdrawals: Withdrawal[];
  nextCursor: string | null;
  paged: boolean;
  /** The console's smallest withdrawal, or null when the policy read failed. */
  minimumMinor: number | null;
  unavailable: boolean;
  ok?: string;
  error?: string;
}) {
  const currency = balance?.currency ?? null;
  const verified = accounts.filter((account) => account.verified);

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
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Withdrawals</h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
              Move your settled earnings to your bank. Finance checks and approves every request.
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
              href="/instructor/earnings"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Earnings
            </Link>
          </div>
        </div>
      </section>

      <Notice ok={ok} error={error} />

      {unavailable && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          Your withdrawals could not be loaded just now. Try again in a moment.
        </p>
      )}

      {balance ? (
        <section aria-label="Your balance" className="mt-6 grid gap-4 min-[480px]:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#12331F_0%,#12121A_70%)] p-5 sm:p-6">
            <p className="text-xs uppercase tracking-wide text-ink-muted">Available to withdraw</p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight">
              {money(balance.availableMinor, balance.currency)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Settled money that no other request is holding.
            </p>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#3A2410_0%,#12121A_70%)] p-5 sm:p-6">
            <p className="text-xs uppercase tracking-wide text-ink-muted">Reserved or pending</p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight">
              {money(balance.reservedMinor + balance.pendingMinor, balance.currency)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {money(balance.reservedMinor, balance.currency)} is held by open requests and{' '}
              {money(balance.pendingMinor, balance.currency)} has not settled.
            </p>
          </div>
        </section>
      ) : (
        !unavailable && (
          <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
            <p className="text-lg font-bold">Nothing to withdraw yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
              A sale becomes available once the platform settles it. You can still save a bank
              account below, so it is verified before your first request.
            </p>
          </section>
        )
      )}

      {currency && minimumMinor !== null && (
        <section className="mt-8 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-7 rounded-full bg-ember-gradient" />
            Request a withdrawal
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            The smallest withdrawal is {money(minimumMinor, currency)}. The amount leaves your
            available balance as soon as you ask, and finance approves or rejects it.
          </p>

          {verified.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/10 bg-surface-base/60 px-4 py-3 text-sm text-ink-secondary">
              A verified bank account is needed first. Save one below and finance verifies it.
            </p>
          ) : (
            <form action={submitWithdrawalRequest} className="mt-5 grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="currency" value={currency} />
              <label className="text-sm">
                <span className={LABEL}>Amount ({currency})</span>
                <input
                  className={FIELD}
                  type="number"
                  name="amount"
                  min="0"
                  step="0.01"
                  required
                  inputMode="decimal"
                  placeholder={(minimumMinor / 100).toFixed(2)}
                />
              </label>
              <label className="text-sm">
                <span className={LABEL}>Bank account</span>
                <select className={FIELD} name="bankAccountId" required>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id} disabled={!account.verified}>
                      {account.bankName} · {account.last4}
                      {account.verified ? '' : ' (awaiting verification)'}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-2">
                <button
                  className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
                  type="submit"
                >
                  Request withdrawal
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <details className="group mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6">
        <summary className="flex cursor-pointer items-center justify-between gap-3 font-bold">
          <span>Add a bank account</span>
          <span aria-hidden="true" className="text-ink-muted transition-transform group-open:rotate-180">
            ▾
          </span>
        </summary>
        <p className="mt-2 text-sm text-ink-secondary">
          The number is stored encrypted and only its last four are shown. A new account starts
          unverified; finance checks the name against your identity before a payout.
        </p>
        <form action={submitBankAccount} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className={LABEL}>Bank name</span>
            <input className={FIELD} name="bankName" required maxLength={80} />
          </label>
          <label className="text-sm">
            <span className={LABEL}>Bank code</span>
            <input className={FIELD} name="bankCode" required maxLength={20} />
          </label>
          <label className="text-sm">
            <span className={LABEL}>Account name</span>
            <input className={FIELD} name="accountName" required maxLength={80} />
          </label>
          <label className="text-sm">
            <span className={LABEL}>Account number</span>
            <input
              className={FIELD}
              name="accountNumber"
              required
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
            />
          </label>
          <div className="sm:col-span-2">
            <button
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-surface-raised px-6 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
              type="submit"
            >
              Save account
            </button>
          </div>
        </form>
      </details>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Your requests
        </h2>

        <div
          role="region"
          aria-label="Withdrawal history"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Every withdrawal you have requested, with its amount, account, state and decision
            </caption>
            <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Requested</th>
                <th scope="col" className="px-4 py-3">Amount</th>
                <th scope="col" className="px-4 py-3">Account</th>
                <th scope="col" className="px-4 py-3">State</th>
                <th scope="col" className="px-4 py-3">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {withdrawals.map((withdrawal) => (
                <tr key={withdrawal.id} className="transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3 text-ink-secondary">{day(withdrawal.requestedAt)}</td>
                  <td className="px-4 py-3 font-semibold">
                    {money(withdrawal.amountMinor, withdrawal.currency)}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">
                    {withdrawal.bank.bankName} · {withdrawal.bank.last4}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${STATE_BADGE[withdrawal.state]}`}>
                      {STATE_LABEL[withdrawal.state]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {withdrawal.decisionReason ??
                      (withdrawal.payoutReference
                        ? `Reference ${withdrawal.payoutReference}`
                        : withdrawal.failureReason ?? '—')}
                  </td>
                </tr>
              ))}
              {withdrawals.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-ink-secondary">
                    No withdrawal has been requested yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {(paged || nextCursor) && (
          <nav aria-label="Withdrawal pages" className="mt-4 flex flex-wrap gap-3 text-sm">
            {paged && (
              <Link
                className="rounded-full border border-white/15 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
                href="/instructor/withdrawals"
              >
                Back to the first page
              </Link>
            )}
            {nextCursor && (
              <Link
                className="rounded-full border border-white/15 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
                href={`/instructor/withdrawals?cursor=${encodeURIComponent(nextCursor)}`}
              >
                Next page
              </Link>
            )}
          </nav>
        )}
      </section>

      {accounts.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            Saved accounts
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-4 text-sm"
              >
                <span>
                  <span className="block font-bold text-ink-primary">
                    {account.bankName} · {account.last4}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-secondary">
                    {account.accountName}
                    {account.isDefault ? ' · default' : ''}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    account.verified
                      ? 'bg-[#34D399]/20 text-[#6EE7B7]'
                      : 'bg-[#FBBF24]/20 text-[#FCD34D]'
                  }`}
                >
                  {account.verified ? 'Verified' : 'Awaiting verification'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-xs text-ink-muted">
        A request reserves its amount immediately, so the same money cannot be requested twice. A
        payout is recorded by finance after the transfer is made.
      </p>
    </div>
  );
}
