import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getMyReferralSummary, listMyUnlocks } from '@/modules/referrals';
import { referralsEnabled } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/me/referral (SN-API-070, F09): the caller's code and their four counts, with the
 * per-course progress the dashboard shows. The first call issues the code (F01).
 */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await referralsEnabled())) {
      return fail(403, 'feature_disabled', 'Referrals are not available yet.');
    }

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const [summary, unlocks] = await Promise.all([
      getMyReferralSummary(actor.id),
      listMyUnlocks(actor.id),
    ]);

    if (!summary.ok) return fail(403, 'forbidden', summary.failure.message);
    if (!unlocks.ok) return fail(403, 'forbidden', unlocks.failure.message);

    return ok({
      code: summary.value.code,
      link: `/?ref=${summary.value.code}`,
      clickCount: summary.value.clickCount,
      registrationCount: summary.value.registrationCount,
      qualifiedCount: summary.value.qualifiedCount,
      unlockCount: summary.value.unlockCount,
      courses: unlocks.value,
    });
  } catch {
    return serverError();
  }
}
