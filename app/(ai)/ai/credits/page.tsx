import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { BuyCreditPackage } from '@/components/ai/buy-credit-package';
import { formatCreditTime } from '@/lib/ai/credit-time';
import { getPageActor } from '@/lib/auth/page-actor';
import { aiEnabled } from '@/lib/settings';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import {
  getMyAiCredits,
  listActiveAiPackages,
  listMyAiCreditEntries,
  type AiCreditEntry,
  type AiCreditPackage,
  type AiCreditSummary,
} from '@/modules/ai';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'AI Credits',
};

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

function naira(minor: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

function dateText(iso: string, timeZone: string | null): string {
  return formatInstant(iso, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
}

function daysUntil(iso: string): number {
  return Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
}

/**
 * `/ai/credits` (SN-UIS-001 §5.3, SN-FS-AIC-001 §8, SN-API-161/162/164).
 *
 * Balance, live lots with expiry and 30/7-day notices, active holds, the caller's own append-only
 * ledger and the active packages. Buy sends the package id to the purchase route and lands on the
 * existing checkout page (P15-5). There is no transfer or cash-out control and no cash value is
 * shown.
 */
export default async function AiCreditsPage() {
  if (!(await aiEnabled())) notFound();
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/ai/credits');
  const timeZone = await pageTimeZone();
  if (!actor.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">AI Credits</h1>
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          Verify your email address before viewing AI credits. Open the link in your verification
          email, then return to this page.
        </p>
      </div>
    );
  }

  let summary: AiCreditSummary = { balance: 0, dailyFreeCredits: 0, lots: [], holds: [] };
  let entries: AiCreditEntry[] = [];
  let packages: AiCreditPackage[] = [];
  try {
    [summary, entries, packages] = await Promise.all([
      getMyAiCredits(actor.id),
      listMyAiCreditEntries(actor.id, 50),
      listActiveAiPackages(),
    ]);
  } catch {
    /* the page still renders honest empty states */
  }

  const liveLots = summary.lots.filter((lot) => lot.status === 'active' && lot.remainingCredits > 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
        <Link href="/ai" className="hover:text-ink-primary">
          AI Assistant
        </Link>{' '}
        <span aria-hidden="true">›</span> AI Credits
      </nav>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">AI Credits</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        AI credits are prepaid time credits: 1 credit = 1 second of AI answer time and 1 credit is
        ₦1.00 of AI usage value. They are not cash, cannot be transferred to another account and
        cannot be withdrawn.
      </p>
      {summary.dailyFreeCredits > 0 && (
        <p className="mt-2 text-sm text-ink-secondary">
          Daily free credits: every account gets {credits(summary.dailyFreeCredits)} (
          {formatCreditTime(summary.dailyFreeCredits)}) each day (UTC).
          Free credits expire at the end of that day and renew the next day.
        </p>
      )}

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
          <p className="text-xs uppercase tracking-wide text-ink-muted">Balance</p>
          <p className="mt-1 text-2xl font-bold text-ink-primary">{credits(summary.balance)}</p>
          <p className="text-xs text-ink-muted">{formatCreditTime(summary.balance)} of AI time after active holds</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
          <p className="text-xs uppercase tracking-wide text-ink-muted">Live lots</p>
          <p className="mt-1 text-2xl font-bold text-ink-primary">{liveLots.length}</p>
          <p className="text-xs text-ink-muted">Purchased lots last 12 months; daily free lots expire at the end of the day</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
          <p className="text-xs uppercase tracking-wide text-ink-muted">Active holds</p>
          <p className="mt-1 text-2xl font-bold text-ink-primary">{summary.holds.length}</p>
          <p className="text-xs text-ink-muted">Held while an answer is being generated</p>
        </div>
      </section>

      {liveLots.some((lot) => daysUntil(lot.expiresAt) <= 30) && (
        <div role="status" className="mt-4 space-y-1 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          {liveLots
            .filter((lot) => daysUntil(lot.expiresAt) <= 30)
            .map((lot) => (
              <p key={lot.id}>
                {credits(lot.remainingCredits)} expire on {dateText(lot.expiresAt, timeZone)} (
                {Math.max(0, daysUntil(lot.expiresAt))} day(s)). Use them before they expire.
              </p>
            ))}
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-bold text-ink-primary">Credit lots</h2>
        {summary.lots.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-white/10 bg-surface-raised/60 p-4 text-sm text-ink-secondary">
            You have no credit lots yet. Credits appear here after a daily free credit, a purchase or a
            promotional grant.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Your credit lots with source, grant date, expiry and remaining credits</caption>
              <thead className="bg-surface-base/70 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-3 py-2">Source</th>
                  <th scope="col" className="px-3 py-2">Granted</th>
                  <th scope="col" className="px-3 py-2">Expires</th>
                  <th scope="col" className="px-3 py-2">Remaining</th>
                  <th scope="col" className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {summary.lots.map((lot) => (
                  <tr key={lot.id} className="border-t border-white/5 text-ink-secondary">
                    <td className="px-3 py-2 capitalize">{lot.source === 'daily_free' ? 'Daily free' : lot.source}</td>
                    <td className="px-3 py-2">{dateText(lot.grantedAt, timeZone)}</td>
                    <td className="px-3 py-2">{dateText(lot.expiresAt, timeZone)}</td>
                    <td className="px-3 py-2 text-ink-primary">
                      {credits(lot.remainingCredits)} of {credits(lot.grantedCredits)}
                    </td>
                    <td className="px-3 py-2 capitalize">{lot.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {summary.holds.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-ink-primary">Active holds</h2>
          <ul className="mt-2 space-y-1 rounded-2xl border border-white/10 bg-surface-raised/60 p-4 text-sm text-ink-secondary">
            {summary.holds.map((hold) => (
              <li key={hold.runId}>
                {credits(hold.amountCredits)} held since {dateText(hold.createdAt, timeZone)} for a run in progress.
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-bold text-ink-primary">Packages</h2>
        {packages.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-white/10 bg-surface-raised/60 p-4 text-sm text-ink-secondary">
            No credit package is on sale at the moment.
          </p>
        ) : (
          <>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {packages.map((item) => (
                <div key={item.id} className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
                  <p className="text-sm font-bold text-ink-primary">{item.name}</p>
                  <p className="mt-1 text-xl font-extrabold text-ink-primary">{credits(item.credits)}</p>
                  <p className="text-xs text-ink-muted">{formatCreditTime(item.credits)} of AI time</p>
                  <p className="text-xs text-ink-secondary">{naira(item.priceMinor)} · expires 12 months after purchase</p>
                  <BuyCreditPackage
                    packageId={item.id}
                    creditsLabel={credits(item.credits)}
                    priceLabel={naira(item.priceMinor)}
                  />
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Buying opens the normal checkout in Naira. Your purchase appears in Purchases and on its
              own receipt. Credits cannot be transferred or withdrawn.
            </p>
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-ink-primary">Your credit ledger</h2>
        {entries.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-white/10 bg-surface-raised/60 p-4 text-sm text-ink-secondary">
            No credit entries yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Your append-only credit entries, newest first</caption>
              <thead className="bg-surface-base/70 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-3 py-2">Date</th>
                  <th scope="col" className="px-3 py-2">Entry</th>
                  <th scope="col" className="px-3 py-2">Credits</th>
                  <th scope="col" className="px-3 py-2">Reason</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-t border-white/5 text-ink-secondary">
                    <td className="px-3 py-2">{dateText(entry.createdAt, timeZone)}</td>
                    <td className="px-3 py-2">{KIND_LABEL[entry.kind] ?? entry.kind}</td>
                    <td className="px-3 py-2 text-ink-primary">{credits(entry.amountCredits)}</td>
                    <td className="px-3 py-2">{entry.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-8">
        <Link
          href="/ai"
          className="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
        >
          Back to AI Assistant
        </Link>
      </div>
    </div>
  );
}
