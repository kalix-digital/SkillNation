import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { createUploadIntent } from '@/modules/media';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/uploads/intent (SN-API-050, SN-FS-CM-F05/F06).
 *
 * The server validates the request and returns a signed upload URL; the browser PUTs the file
 * straight to private storage (SN-SDD-001 §10, SN-UPL-001 D2). Nothing is attached here — the
 * asset is confirmed when it is attached to a lesson (SN-UPL-001 D4).
 */
export async function POST(request: Request): Promise<Response> {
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
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const result = await createUploadIntent(actor.id, body);
    if (!result.ok) {
      if (result.code === 'unavailable') {
        return fail(503, 'media_unavailable', result.message);
      }
      return fail(422, 'validation_failed', result.message);
    }

    return ok(result.value);
  } catch (error) {
    console.error('[uploads] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    return serverError();
  }
}
