import { redirect } from 'next/navigation';
import { WithdrawalQueue } from '@/components/admin/withdrawals';
import { canFinanceWithdrawals } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listFinanceWithdrawals, type WithdrawalState } from '@/modules/withdrawals';

export const metadata = { title: 'Withdrawals · Admin' };

/**
 * `/admin/withdrawals` (SN-UIS-001 §8, SN-API-107). Finance only, matching the guarded read and the
 * decision function's own role check. The queue is the database's read, so the bank numbers never
 * reach the page (D18).
 */
export const dynamic = 'force-dynamic';

const STATES: WithdrawalState[] = ['requested', 'approved', 'rejected', 'paid', 'failed'];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminWithdrawalsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const rawState = Array.isArray(params.state) ? params.state[0] : params.state;
  const state: WithdrawalState | 'all' = STATES.includes(rawState as WithdrawalState)
    ? (rawState as WithdrawalState)
    : 'all';
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/withdrawals');
  if (!canFinanceWithdrawals(actor)) redirect('/admin?error=forbidden');

  const outcome = await listFinanceWithdrawals(actor.id, {
    state: state === 'all' ? null : state,
    limit: 100,
  });

  return (
    <WithdrawalQueue
      withdrawals={outcome.ok ? outcome.value : []}
      state={state}
      ok={ok}
      error={error ?? (outcome.ok ? undefined : outcome.message)}
    />
  );
}
