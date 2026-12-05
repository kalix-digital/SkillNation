import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getMyBalance } from '@/modules/ledger';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/instructor/balance (SN-API-060, SN-FS-PAY-001 F23).
 *
 * One entry per payable account, so an instructor who has not sold anything answers an empty list
 * rather than a currency that has no money in it. A revoked instructor still reads, because the money
 * owed is theirs and revocation does not delete it (§6 D8); only an account with no instructor
 * profile at all is refused.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.instructorStatus) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const outcome = await getMyBalance(actor.id);
    if (!outcome.ok) {
      if (outcome.code === 'unauthenticated') {
        return fail(401, 'unauthenticated', 'Sign in to continue.');
      }
      return fail(422, 'validation_failed', outcome.message ?? 'Please correct the request.');
    }

    return ok({ balances: outcome.value });
  } catch {
    return serverError();
  }
}
