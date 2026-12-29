import { redirect } from 'next/navigation';
import { InstructorWithdrawals } from '@/components/instructor/withdrawals';
import { getPageActor } from '@/lib/auth/page-actor';
import { canUseInstructorDashboard } from '@/lib/instructor/guard';
import { getMyBalance } from '@/modules/ledger';
import { getWithdrawalPolicy, listMyBankAccounts, listMyWithdrawals } from '@/modules/withdrawals';

export const metadata = { title: 'Withdrawals' };

/**
 * `/instructor/withdrawals` (SN-UIS-001 §7, SN-FS-PAY-001 F30–F32).
 *
 * It reads the same use cases the API's routes read: the balance's own derivation, the caller's
 * withdrawals through the guarded read, their saved accounts (numbers never selected), and the
 * console's minimum through the policy read. The gate is the other instructor pages' gate.
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InstructorWithdrawalsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const cursor = Array.isArray(params.cursor) ? params.cursor[0] : params.cursor;
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/withdrawals');
  if (!canUseInstructorDashboard(actor)) redirect('/instructor/apply');

  const [balance, history, accounts, policy] = await Promise.all([
    getMyBalance(actor.id),
    listMyWithdrawals(actor.id, { limit: 20, cursor: cursor ?? null }),
    listMyBankAccounts(actor.id),
    getWithdrawalPolicy(actor.id),
  ]);

  return (
    <InstructorWithdrawals
      balance={balance.ok ? (balance.value[0] ?? null) : null}
      withdrawals={history.ok ? history.value.withdrawals : []}
      nextCursor={history.ok ? history.value.nextCursor : null}
      paged={Boolean(cursor)}
      accounts={accounts.ok ? accounts.value : []}
      minimumMinor={policy.ok ? policy.value : null}
      unavailable={!balance.ok || !history.ok || !accounts.ok || !policy.ok}
      ok={ok}
      error={error}
    />
  );
}
