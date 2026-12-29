import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HubTabs, REWARDS_TABS } from '@/components/learner/hub-tabs';
import { formatCreditTime } from '@/lib/ai/credit-time';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getMyAiCredits, listMyAiCreditEntries, type AiCreditEntry, type AiCreditSummary } from '@/modules/ai';

export const metadata = { title: 'My Wallet' };
export const dynamic = 'force-dynamic';

const KIND_LABEL: Record<string, string> = {
  purchase: 'Purchase',
  promotional: 'Promotional credit',
  adjustment_credit: 'Adjustment credit',
  daily_free: 'Daily free credit',
  hold: 'Hold',
  capture: 'Usage',
  release: 'Hold released',
  expiry: 'Expired',
  refund_reversal: 'Reversal',
};

function credits(value: number): string {
  return `${new Intl.NumberFormat('en-NG').format(value)} credits`;
}

function dateText(iso: string, timeZone: string | null): string {
  return formatInstant(iso, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
}

/**
 * `/my-wallet` (SN-DEC-022, SN-FS-AIC-001). Shows AI credits and receipts only, never a cash
 * balance. Credits are prepaid usage credits: not cash, not transferable and not withdrawable.
 */
export default async function MyWalletPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-wallet');
  const timeZone = await pageTimeZone();

  let summary: AiCreditSummary = { balance: 0, dailyFreeCredits: 0, lots: [], holds: [] };
  let entries: AiCreditEntry[] = [];
  let unavailable = false;
  try {
    [summary, entries] = await Promise.all([getMyAiCredits(actor.id), listMyAiCreditEntries(actor.id, 20)]);
  } catch {
    unavailable = true;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <HubTabs label="Rewards" tabs={REWARDS_TABS} />
      <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">My Wallet</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Real receipts and AI credits only. AI credits are prepaid usage credits: they are not cash,
        cannot be transferred to another account and cannot be withdrawn.
      </p>

      {unavailable ? (
        <p className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          Your wallet figures could not be read right now. Reload the page to try again.
        </p>
      ) : (
        <>
          <section className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
              <p className="text-xs uppercase tracking-wide text-ink-muted">AI credit balance</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight text-ink-primary">{credits(summary.balance)}</p>
              <p className="mt-1 text-xs text-ink-muted">{formatCreditTime(summary.balance)} of AI time after active holds</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
              <p className="text-xs uppercase tracking-wide text-ink-muted">Receipts</p>
              <p className="mt-1 text-sm text-ink-secondary">
                Course and AI credit purchases are listed in your purchase history.
              </p>
              <Link href="/dashboard/purchases" className="mt-3 inline-flex text-sm font-semibold text-violet-accent hover:underline">
                View purchase history →
              </Link>
            </div>
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-bold text-ink-primary">Recent credit activity</h2>
            {entries.length === 0 ? (
              <p className="mt-2 rounded-2xl border border-white/10 bg-surface-raised/70 p-4 text-sm text-ink-secondary">
                No credit activity yet. A daily free credit, a purchase, a promotional grant or AI usage
                appears here.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5 rounded-2xl border border-white/10 bg-surface-raised/70">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="text-ink-primary">
                      {KIND_LABEL[entry.kind] ?? entry.kind}
                      <span className="ml-2 text-xs text-ink-muted">{dateText(entry.createdAt, timeZone)}</span>
                    </span>
                    <span className="text-ink-secondary">{credits(entry.amountCredits)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
