import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { authoringFailure, canAuthorCourses } from '@/lib/instructor/guard';
import { createInstructorCourse } from '@/modules/authoring';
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

/** POST /api/v1/instructor/courses (SN-API-043, SN-FS-CM-F01's R2 half). */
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

    const result = await createInstructorCourse(actor.id, body);
    if (!result.ok) return authoringFailure(result);

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
