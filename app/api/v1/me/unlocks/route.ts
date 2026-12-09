import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyUnlocks } from '@/modules/referrals';
import { referralsEnabled } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/me/unlocks (SN-API-073): every published `free_referral` course with its threshold,
 * the caller's qualified count, what is left and whether it is unlocked. The figures are the
 * caller's own; the database never returns another learner's count.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await referralsEnabled())) {
      return fail(403, 'feature_disabled', 'Referrals are not available yet.');
    }

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const outcome = await listMyUnlocks(actor.id);
    if (!outcome.ok) return fail(403, 'forbidden', outcome.failure.message);

    return ok(outcome.value);
  } catch {
    return serverError();
  }
}
