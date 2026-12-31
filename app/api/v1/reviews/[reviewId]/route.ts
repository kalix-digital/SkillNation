import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyReviews, saveMyReview } from '@/modules/reviews';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/v1/reviews/{reviewId} (SN-API-081): update the caller's own review. The review's
 * course is looked up from the caller's own rows, so another learner's review is never touched.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reviewId: string }> },
): Promise<Response> {
  const { reviewId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to update a review.');

    const mine = await listMyReviews(actor.id);
    const existing = mine.reviews.find((review) => review.id === reviewId);
    if (!existing) return fail(404, 'not_found', 'That review does not exist.');

    const input = (body ?? {}) as Record<string, unknown>;
    const result = await saveMyReview(actor.id, {
      courseId: existing.courseId,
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

    return ok({ id: result.id });
  } catch {
    return serverError();
  }
}
