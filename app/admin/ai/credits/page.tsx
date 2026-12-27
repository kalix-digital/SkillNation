import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canManageAi, canReadAiCredits } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import {
  listAiCostDaily,
  listAiCreditAccounts,
  listAiCreditEntriesAdmin,
  listAiCreditSales,
  listAiNegativeMarginRuns,
  listAiPackages,
  listAiUsageCost,
} from '@/modules/ai';

export const metadata = { title: 'AI credits · Admin' };

/**
 * `/admin/ai/credits` (SN-FS-AIC-001 F12, SN-UI-001 §8): Administrator and Finance read all credit
 * ledgers, package sales and provider cost rows. Administrator also manages packages, rate card and
 * adjustments on `/admin/ai`.
 *
 * Reads go through the guarded staff database functions for accounts, entries and usage, and
 * through the staff order policy for package sales. There is no cash-out or transfer control and no
 * credit-to-cash conversion.
 */
export const dynamic = 'force-dynamic';

const TH = 'px-3 py-2 text-left';
const TD = 'px-3 py-2';

function dateTime(iso: string, timeZone: string | null): string {
  return formatInstant(
    iso,
    { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    'en-GB',
    timeZone,
  );
}

function credits(value: number): string {
  return new Intl.NumberFormat('en-NG').format(value);
}

/** Signed naira amount in kobo for a margin figure. */
function signedMoney(minor: number): string {
  const sign = minor < 0 ? '−' : '';
  return `${sign}${formatMoney({ amount: Math.abs(minor), currency: 'NGN' })}`;
}

function accountLabel(name: string | null, email: string | null): string {
  if (name && email) return `${name} (${email})`;
  return name ?? email ?? 'Account';
}

export default async function AdminAiCreditsPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/ai/credits');
  if (!canReadAiCredits(actor)) redirect('/admin?error=forbidden');
  const timeZone = await pageTimeZone();
  const manage = canManageAi(actor);

  const [packages, accounts, entries, sales, usage, costDaily, negativeMarginRuns] =
    await Promise.all([
      listAiPackages(actor.id),
      listAiCreditAccounts(actor.id),
      listAiCreditEntriesAdmin(actor.id),
      listAiCreditSales(actor.id),
      listAiUsageCost(actor.id),
      listAiCostDaily(actor.id),
      listAiNegativeMarginRuns(actor.id),
    ]);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/ai" className="text-sm text-ink-secondary hover:text-ink-primary">
          ← SkillNation AI console
        </Link>
        <div className="mt-4">
          <AdminPageHeader
            eyebrow="AI platform"
            title="AI credit ledger"
            description="All account balances and entries, package sales, and provider cost by day, model and preset. Credits are usage units only — there is no cash-out, transfer or cash conversion."
            actions={
              manage ? (
                <Link
                  href="/admin/ai"
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Manage packages, rate card and FX →
                </Link>
              ) : null
            }
          />
        </div>
      </div>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">Package sales</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Credit orders only, separated from course orders. Paid orders are paid or fulfilled;
          refunded orders are listed separately and excluded from revenue and credits sold.
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">AI credit package sales, revenue and credits sold</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>Package</th>
                <th scope="col" className={TH}>Paid orders</th>
                <th scope="col" className={TH}>Refunded</th>
                <th scope="col" className={TH}>Credits sold</th>
                <th scope="col" className={TH}>Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {sales.map((row) => (
                <tr key={`${row.packageId}-${row.packageName}`}>
                  <td className={TD}>{row.packageName}</td>
                  <td className={TD}>{row.paidOrders}</td>
                  <td className={TD}>{row.refundedOrders}</td>
                  <td className={TD}>{credits(row.creditsSold)}</td>
                  <td className={TD}>
                    {formatMoney({ amount: row.revenueMinor, currency: 'NGN' })}
                  </td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-ink-secondary">
                    No credit package orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">All account ledgers</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Balance after active holds. Every lot expires 12 months after grant.
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">Account credit balances, holds and live lots</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>Account</th>
                <th scope="col" className={TH}>Balance</th>
                <th scope="col" className={TH}>Held</th>
                <th scope="col" className={TH}>Live lots</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {accounts.map((account) => (
                <tr key={account.accountId}>
                  <td className={TD}>
                    {accountLabel(account.displayName, account.email)}
                    <p className="font-mono text-xs text-ink-muted">{account.accountId}</p>
                  </td>
                  <td className={TD}>{credits(account.balanceCredits)}</td>
                  <td className={TD}>{credits(account.heldCredits)}</td>
                  <td className={TD}>{account.liveLots}</td>
                </tr>
              ))}
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-ink-secondary">
                    No credit accounts yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">Recent credit entries</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Append-only ledger, newest first. Purchases link to their order; usage links to its run.
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">All credit entries with account, kind, credits and link</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>When</th>
                <th scope="col" className={TH}>Account</th>
                <th scope="col" className={TH}>Entry</th>
                <th scope="col" className={TH}>Credits</th>
                <th scope="col" className={TH}>Order / run</th>
                <th scope="col" className={TH}>Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className={`${TD} whitespace-nowrap text-xs text-ink-muted`}>
                    {dateTime(entry.createdAt, timeZone)}
                  </td>
                  <td className={TD}>{accountLabel(entry.displayName, entry.email)}</td>
                  <td className={`${TD} capitalize`}>{entry.kind.replace(/_/g, ' ')}</td>
                  <td className={TD}>{credits(entry.amountCredits)}</td>
                  <td className={`${TD} font-mono text-xs`}>
                    {entry.orderReference ? (
                      <Link
                        href={`/admin/orders/${entry.orderReference}`}
                        className="hover:text-ink-primary"
                      >
                        {entry.orderReference}
                      </Link>
                    ) : entry.runId ? (
                      entry.runId.slice(0, 8)
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={TD}>{entry.reason ?? '—'}</td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-ink-secondary">
                    No credit entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">Provider cost and usage</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Daily usage snapshots by model and preset: provider cost in USD and credits charged to
          learners. Cost is recorded from completed runs; it is not a cash-out figure.
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Provider usage and cost by day, model and preset
            </caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>Day</th>
                <th scope="col" className={TH}>Model</th>
                <th scope="col" className={TH}>Preset</th>
                <th scope="col" className={TH}>Runs</th>
                <th scope="col" className={TH}>Tokens in / out</th>
                <th scope="col" className={TH}>Provider cost</th>
                <th scope="col" className={TH}>Credits charged</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {usage.map((row) => (
                <tr key={`${row.day}-${row.modelName}-${row.presetKey}`}>
                  <td className={TD}>{row.day}</td>
                  <td className={TD}>{row.modelName}</td>
                  <td className={TD}>{row.presetKey}</td>
                  <td className={TD}>{row.runs}</td>
                  <td className={TD}>
                    {credits(row.inputTokens)} / {credits(row.outputTokens)}
                  </td>
                  <td className={TD}>
                    ${(row.providerCostUsdMicros / 1_000_000).toFixed(4)}
                  </td>
                  <td className={TD}>{credits(row.creditsCharged)}</td>
                </tr>
              ))}
              {usage.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-ink-secondary">
                    No AI usage has been recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">Daily cost, credit revenue and margin</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Completed runs grouped by UTC day. Provider cost is converted at each run&apos;s recorded FX
          rate; credit revenue values captured credits at ₦1.00 each (1 credit = ₦1.00 usage value).
          Margin is credit revenue minus provider cost. Days with negative-margin runs are listed
          below.
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">Daily AI provider cost, credit revenue and margin</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>Day</th>
                <th scope="col" className={TH}>Runs</th>
                <th scope="col" className={TH}>Provider cost</th>
                <th scope="col" className={TH}>Credits charged</th>
                <th scope="col" className={TH}>Credit revenue</th>
                <th scope="col" className={TH}>Margin</th>
                <th scope="col" className={TH}>Negative-margin runs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {costDaily.map((row) => (
                <tr key={row.day}>
                  <td className={TD}>{row.day}</td>
                  <td className={TD}>{credits(row.runs)}</td>
                  <td className={TD}>{signedMoney(row.providerCostMinor)}</td>
                  <td className={TD}>{credits(row.creditsCharged)}</td>
                  <td className={TD}>{signedMoney(row.creditRevenueMinor)}</td>
                  <td className={TD}>{signedMoney(row.marginMinor)}</td>
                  <td className={TD}>{row.negativeMarginRuns}</td>
                </tr>
              ))}
              {costDaily.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-ink-secondary">
                    No completed AI runs have been recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">Negative-margin runs</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Completed runs whose credit charge is below their provider cost in naira. Flagged for
          review; no message text or account contact details are shown.
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">Completed AI runs with negative margin</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>When</th>
                <th scope="col" className={TH}>Run</th>
                <th scope="col" className={TH}>Model</th>
                <th scope="col" className={TH}>Preset</th>
                <th scope="col" className={TH}>Credits charged</th>
                <th scope="col" className={TH}>Provider cost</th>
                <th scope="col" className={TH}>FX (₦/$)</th>
                <th scope="col" className={TH}>Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {negativeMarginRuns.map((run) => (
                <tr key={run.runId}>
                  <td className={`${TD} whitespace-nowrap text-xs text-ink-muted`}>
                    {dateTime(run.startedAt, timeZone)}
                  </td>
                  <td className={`${TD} font-mono text-xs`}>{run.runId.slice(0, 8)}</td>
                  <td className={TD}>{run.modelName}</td>
                  <td className={TD}>{run.presetKey}</td>
                  <td className={TD}>{credits(run.creditsCharged)}</td>
                  <td className={TD}>
                    ${(run.providerCostUsdMicros / 1_000_000).toFixed(4)}
                  </td>
                  <td className={TD}>{run.fxNgnPerUsd}</td>
                  <td className={TD}>{signedMoney(run.marginMinor)}</td>
                </tr>
              ))}
              {negativeMarginRuns.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-4 text-center text-ink-secondary">
                    No negative-margin runs recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">Packages</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80">
          <table className="w-full text-sm">
            <caption className="sr-only">Credit packages, prices and sale state</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className={TH}>Package</th>
                <th scope="col" className={TH}>Credits</th>
                <th scope="col" className={TH}>Price</th>
                <th scope="col" className={TH}>State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {packages.map((pkg) => (
                <tr key={pkg.id}>
                  <td className={TD}>{pkg.name}</td>
                  <td className={TD}>{credits(pkg.credits)}</td>
                  <td className={TD}>
                    {formatMoney({ amount: pkg.priceMinor, currency: pkg.currency })}
                  </td>
                  <td className={TD}>{pkg.isActive ? 'On sale' : 'Inactive'}</td>
                </tr>
              ))}
              {packages.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-ink-secondary">
                    No credit packages yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
