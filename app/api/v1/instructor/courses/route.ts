import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getOwnedCourses } from '@/modules/instructor';

export const dynamic = 'force-dynamic';

/** GET /api/v1/instructor/courses (SN-API-042, SN-FS-IM-F09). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const outcome = await getOwnedCourses(actor.id);
    if (!outcome.ok) {
      if (outcome.code === 'unauthenticated') {
        return fail(401, 'unauthenticated', 'Sign in to continue.');
      }
      if (outcome.code === 'not_approved') {
        return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
      }
      return fail(422, 'validation_failed', outcome.message ?? 'Please correct the request.');
    }

    return ok({ courses: outcome.value });
  } catch {
    return serverError();
  }
}
