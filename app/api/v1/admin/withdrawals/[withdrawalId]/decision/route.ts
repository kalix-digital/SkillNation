import { getActor } from '@/lib/auth/actor';
import { canFinanceWithdrawals } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { withdrawalFailure } from '@/lib/http/withdrawal-failure';
import { decideWithdrawal } from '@/modules/withdrawals';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/withdrawals/{withdrawalId}/decision (SN-API-108, F33).
 *
 * Approve or reject, once, with a reason on a rejection. The payout and failure recordings are
 * server actions beside this route (slice F): this one only decides.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ withdrawalId: string }> },
): Promise<Response> {
  const { withdrawalId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canFinanceWithdrawals(actor)) return fail(403, 'forbidden', 'Staff access only.');

    const outcome = await decideWithdrawal(actor.id, withdrawalId, body);
    if (!outcome.ok) return withdrawalFailure(outcome);

    return ok(outcome.value);
  } catch {
    return serverError();
  }
}
