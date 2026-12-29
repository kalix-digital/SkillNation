import { redirect } from 'next/navigation';
import { InstructorEarnings } from '@/components/instructor/earnings';
import { getPageActor } from '@/lib/auth/page-actor';
import { canUseInstructorDashboard } from '@/lib/instructor/guard';
import { getMyBalance, listMyEarnings } from '@/modules/ledger';

export const metadata = { title: 'Earnings' };

/**
 * Instructor earnings (SN-UIS-001 §7, SN-FS-PAY-001 F23/F24).
 *
 * The page reads the same two use cases the API's routes read, so the tiles, the statement and the
 * cursor are the database's own derivation rather than a second query. The accountant gate is the
 * one the other instructor pages use: an account that is not approved keeps the status page.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InstructorEarningsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const cursor = Array.isArray(params.cursor) ? params.cursor[0] : params.cursor;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/earnings');
  if (!canUseInstructorDashboard(actor)) redirect('/instructor/apply');

  const [balance, statement] = await Promise.all([
    getMyBalance(actor.id),
    listMyEarnings(actor.id, { cursor: cursor ?? null }),
  ]);

  return (
    <InstructorEarnings
      balance={balance.ok ? (balance.value[0] ?? null) : null}
      lines={statement.ok ? statement.value.lines : []}
      nextCursor={statement.ok ? statement.value.nextCursor : null}
      paged={Boolean(cursor)}
      unavailable={!balance.ok || !statement.ok}
    />
  );
}
