import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { getCourseBySlug } from '@/modules/catalogue';
import { getCourseReviews, saveMyReview } from '@/modules/reviews';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/courses/{slug}/reviews (SN-API-014): published reviews and the aggregate for one
 * public course. The viewer's own flags come from the optional session.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    const actor = await getActor(request).catch(() => null);
    const course = await getCourseBySlug(slug);
    if (!course) return fail(404, 'not_found', 'This course is not available.');

    return ok(await getCourseReviews(course.id, actor?.id ?? null));
  } catch {
    return serverError();
  }
}

/** POST /api/v1/courses/{courseId}/reviews (SN-API-080): submit or update the caller's review. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug: courseId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to review a course.');

    const input = (body ?? {}) as Record<string, unknown>;
    const result = await saveMyReview(actor.id, {
      courseId,
      rating: input.rating,
      body: input.body,
    });
    if (!result.ok) {
      switch (result.code) {
        case 'not_found':
          return fail(404, 'not_found', result.message);
        case 'not_eligible':
          return fail(403, 'entitlement_required', result.message);
        default:
          return fail(422, 'validation_failed', result.message);
      }
    }

    return ok({ id: result.id }, undefined, { status: 201 });
  } catch {
    return serverError();
  }
}
