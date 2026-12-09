import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyReferrals } from '@/modules/referrals';
import { referralsEnabled } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/me/referrals (SN-API-072): the caller's attributions, newest first. `limit` is 1–100
 * and `cursor` is the previous page's last id; both are refused rather than corrected, because the
 * database refuses them too.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await referralsEnabled())) {
      return fail(403, 'feature_disabled', 'Referrals are not available yet.');
    }

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const url = new URL(request.url);
    const rawLimit = url.searchParams.get('limit');
    const limit = rawLimit === null ? null : Number(rawLimit);

    const outcome = await listMyReferrals(actor.id, {
      limit,
      cursor: url.searchParams.get('cursor'),
    });
    if (!outcome.ok) {
      return fail(422, 'validation_failed', outcome.failure.message, {
        [outcome.failure.field ?? 'limit']: outcome.failure.message,
      });
    }

    return ok(outcome.value.referrals, {
      nextCursor: outcome.value.nextCursor,
      hasMore: outcome.value.nextCursor !== null,
    });
  } catch {
    return serverError();
  }
}
