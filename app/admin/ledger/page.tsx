import { redirect } from 'next/navigation';
import { LedgerReport } from '@/components/admin/ledger';
import { canFinanceLedger } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { getLedgerSummary, type LedgerSummary } from '@/modules/reconciliation';

export const metadata = { title: 'Ledger · Admin' };

/**
 * `/admin/ledger` (SN-UIS-001 §8, SN-FS-PAY-001 F27/§13, SN-FS-ADM-F44).
 *
 * Finance only, matching the guarded reads and the route's own guard (P11-7 D3). The period defaults to
 * this month in UTC — the same day arithmetic the reconciliation job uses — and any other period comes
 * from the selector's query, so the screen and SN-API-109 read the same use case.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStart(): string {
  const now = new Date();
  return `${now.toISOString().slice(0, 8)}01`;
}

export default async function AdminLedgerPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/ledger');
  if (!canFinanceLedger(actor)) redirect('/admin?error=forbidden');

  const outcome = await getLedgerSummary(actor.id, {
    from: first(params.from) ?? monthStart(),
    to: first(params.to) ?? today(),
    currency: first(params.currency) || undefined,
  });

  const summary: LedgerSummary | null = outcome.ok
    ? outcome.value
    : {
        window: {
          from: first(params.from) ?? monthStart(),
          to: first(params.to) ?? today(),
          currency: first(params.currency) || null,
        },
        totals: [],
        references: [],
        snapshots: [],
        balanced: true,
      };

  return (
    <LedgerReport
      summary={summary}
      error={outcome.ok ? undefined : outcome.message}
    />
  );
}
