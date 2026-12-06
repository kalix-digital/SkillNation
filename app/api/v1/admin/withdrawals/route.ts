import { getActor } from '@/lib/auth/actor';
import { canFinanceWithdrawals } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { withdrawalFailure } from '@/lib/http/withdrawal-failure';
import { listFinanceWithdrawals, readQueueQuery } from '@/modules/withdrawals';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/withdrawals?state=&limit= (SN-API-107, F32).
 *
 * The queue is finance-only: `ledger.finance_withdrawals` checks the same three roles the guard
 * names, so a widening of either is refused twice. Each row carries the instructor, the account's
 * name and last four, and the instructor's current available balance — never the account number,
 * which is not in the function's return type (D18).
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canFinanceWithdrawals(actor)) return fail(403, 'forbidden', 'Staff access only.');

    const outcome = await listFinanceWithdrawals(actor.id, readQueueQuery(params));
    if (!outcome.ok) return withdrawalFailure(outcome);

    return ok({ withdrawals: outcome.value });
  } catch {
    return serverError();
  }
}
