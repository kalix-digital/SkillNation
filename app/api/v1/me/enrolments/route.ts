import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyEnrolments } from '@/modules/enrolment';

export const dynamic = 'force-dynamic';

/** GET /api/v1/me/enrolments (SN-API-021). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const { result, error } = await listMyEnrolments(actor.id, {
      limit: params.get('limit'),
      cursor: params.get('cursor'),
    });

    if (error) {
      return fail(422, 'validation_failed', 'Invalid query parameters.', {
        [error.field]: error.message,
      });
    }

    return ok(result.items, {
      nextCursor: result.nextCursor,
      hasMore: result.nextCursor !== null,
    });
  } catch {
    return serverError();
  }
}
