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
      className={`mt-4 rounded-card border px-4 py-3 text-sm ${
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-muted">Instructor</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Withdrawals</h1>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link className="text-ink-secondary hover:text-ink-primary" href="/instructor">
            Back to overview
          </Link>
          <Link className="text-ink-secondary hover:text-ink-primary" href="/instructor/earnings">
            Earnings
          </Link>
        </div>
      </div>

      <Notice ok={ok} error={error} />

      {unavailable && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">
          Your withdrawals could not be loaded just now. Try again in a moment.
        </p>
      )}

      {balance ? (
        <section aria-label="Your balance" className="mt-6 grid gap-4 min-[480px]:grid-cols-2">
          <div className="rounded-card border border-surface-line bg-surface-raised p-5">
            <p className="text-xs uppercase tracking-wide text-ink-muted">Available to withdraw</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">
              {money(balance.availableMinor, balance.currency)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Settled money that no other request is holding.
            </p>
          </div>
          <div className="rounded-card border border-surface-line bg-surface-raised p-5">
            <p className="text-xs uppercase tracking-wide text-ink-muted">Reserved or pending</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">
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
          <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
            <p className="font-medium">Nothing to withdraw yet</p>
            <p className="mt-1 text-sm text-ink-secondary">
              A sale becomes available once the platform settles it. You can still save a bank
              account below, so it is verified before your first request.
            </p>
          </section>
        )
      )}

      {currency && minimumMinor !== null && (
        <section className="mt-10 rounded-card border border-surface-line bg-surface-raised p-6">
          <h2 className="text-xl font-semibold tracking-tight">Request a withdrawal</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            The smallest withdrawal is {money(minimumMinor, currency)}. The amount leaves your
            available balance as soon as you ask, and finance approves or rejects it.
          </p>

          {verified.length === 0 ? (
            <p className="mt-4 text-sm text-ink-secondary">
              A verified bank account is needed first. Save one below and finance verifies it.
            </p>
          ) : (
            <form action={submitWithdrawalRequest} className="mt-5 grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="currency" value={currency} />
              <label className="text-sm">
                <span className="font-medium">Amount ({currency})</span>
                <input
                  className="input mt-1 w-full"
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
                <span className="font-medium">Bank account</span>
                <select className="input mt-1 w-full" name="bankAccountId" required>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id} disabled={!account.verified}>
                      {account.bankName} · {account.last4}
                      {account.verified ? '' : ' (awaiting verification)'}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-2">
                <button className="btn-primary" type="submit">
                  Request withdrawal
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <details className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
        <summary className="cursor-pointer font-medium">Add a bank account</summary>
        <p className="mt-2 text-sm text-ink-secondary">
          The number is stored encrypted and only its last four are shown. A new account starts
          unverified; finance checks the name against your identity before a payout.
        </p>
        <form action={submitBankAccount} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className="font-medium">Bank name</span>
            <input className="input mt-1 w-full" name="bankName" required maxLength={80} />
          </label>
          <label className="text-sm">
            <span className="font-medium">Bank code</span>
            <input className="input mt-1 w-full" name="bankCode" required maxLength={20} />
          </label>
          <label className="text-sm">
            <span className="font-medium">Account name</span>
            <input className="input mt-1 w-full" name="accountName" required maxLength={80} />
          </label>
          <label className="text-sm">
            <span className="font-medium">Account number</span>
            <input
              className="input mt-1 w-full"
              name="accountNumber"
              required
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
            />
          </label>
          <div className="sm:col-span-2">
            <button className="btn-primary" type="submit">
              Save account
            </button>
          </div>
        </form>
      </details>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Your requests</h2>

        <div
          role="region"
          aria-label="Withdrawal history"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-card border border-surface-line"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Every withdrawal you have requested, with its amount, account, state and decision
            </caption>
            <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Requested</th>
                <th scope="col" className="px-4 py-3">Amount</th>
                <th scope="col" className="px-4 py-3">Account</th>
                <th scope="col" className="px-4 py-3">State</th>
                <th scope="col" className="px-4 py-3">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line">
              {withdrawals.map((withdrawal) => (
                <tr key={withdrawal.id}>
                  <td className="px-4 py-3">{day(withdrawal.requestedAt)}</td>
                  <td className="px-4 py-3 font-medium">
                    {money(withdrawal.amountMinor, withdrawal.currency)}
                  </td>
                  <td className="px-4 py-3">
                    {withdrawal.bank.bankName} · {withdrawal.bank.last4}
                  </td>
                  <td className="px-4 py-3">{STATE_LABEL[withdrawal.state]}</td>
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
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                    No withdrawal has been requested yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {(paged || nextCursor) && (
          <nav aria-label="Withdrawal pages" className="mt-4 flex flex-wrap gap-4 text-sm">
            {paged && (
              <Link className="btn-ghost !py-2 text-sm" href="/instructor/withdrawals">
                Back to the first page
              </Link>
            )}
            {nextCursor && (
              <Link
                className="btn-ghost !py-2 text-sm"
                href={`/instructor/withdrawals?cursor=${encodeURIComponent(nextCursor)}`}
              >
                Next page
              </Link>
            )}
          </nav>
        )}
      </section>

      {accounts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight">Saved accounts</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
            {accounts.map((account) => (
              <li key={account.id}>
                <span className="font-medium text-ink-primary">
                  {account.bankName} · {account.last4}
                </span>{' '}
                — {account.accountName}, {account.verified ? 'verified' : 'awaiting verification'}
                {account.isDefault ? ' · default' : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-xs text-ink-muted">
        A request reserves its amount immediately, so the same money cannot be requested twice. A
        payout is recorded by finance after the transfer is made.
      </p>
    </div>
  );
}
