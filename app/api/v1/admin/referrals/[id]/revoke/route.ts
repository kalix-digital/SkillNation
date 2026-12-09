import { getActor } from '@/lib/auth/actor';
import { canConfigureReferrals } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { revokeReferralUnlock } from '@/modules/referrals';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/referrals/{id}/revoke (SN-API-114): revoke a fraudulent unlock.
 *
 * `id` is the unlock row's id, as SN-API-114 names it. The entitlement is revoked with the fixed
 * reason `referral_revoked`, the admin's reason is stored on the unlock and in the audit log, and
 * the referrer receives an in-app notice. Admin and super_admin only, matching the function.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;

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
    if (!canConfigureReferrals(actor)) return fail(403, 'forbidden', 'Staff access only.');

    const { reason } = (body ?? {}) as Record<string, unknown>;
    const outcome = await revokeReferralUnlock(
      actor.id,
      id,
      typeof reason === 'string' ? reason : null,
    );

    if (!outcome.ok) {
      const status =
        outcome.failure.code === 'not_found'
          ? 404
          : outcome.failure.code === 'invalid_state'
            ? 409
            : 422;
      return fail(
        status,
        outcome.failure.code === 'not_found' ? 'not_found' : outcome.failure.code === 'invalid_state' ? 'invalid_state' : 'validation_failed',
        outcome.failure.message,
        outcome.failure.field ? { [outcome.failure.field]: outcome.failure.message } : {},
      );
    }

    return ok({ unlockId: outcome.value.unlockId, revoked: true });
  } catch {
    return serverError();
  }
}
