import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyEarnings } from '@/modules/ledger';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/instructor/earnings?cursor=&limit= (SN-API-052, SN-FS-PAY-001 F24).
 *
 * The page key is the entry's sequence, so a cursor is that sequence and nothing else; the route
 * refuses a limit outside 1–100 or a cursor that is not one with `422` before the database is asked
 * (D14), and it pages by `nextCursor` rather than an offset.
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.instructorStatus) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const rawLimit = params.get('limit');
    const outcome = await listMyEarnings(actor.id, {
      limit: rawLimit === null || rawLimit.trim() === '' ? null : Number(rawLimit),
      cursor: params.get('cursor'),
    });

    if (!outcome.ok) {
      if (outcome.code === 'unauthenticated') {
        return fail(401, 'unauthenticated', 'Sign in to continue.');
      }
      return fail(422, 'validation_failed', outcome.message ?? 'Please correct the request.', {
        [outcome.field ?? 'limit']: outcome.message ?? 'Please correct the request.',
      });
    }

    const { lines, nextCursor } = outcome.value;
    return ok(lines, { nextCursor, hasMore: nextCursor !== null });
  } catch {
    return serverError();
  }
}
