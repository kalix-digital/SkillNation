import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { signProctorPhoto } from '@/lib/quiz/proctor-storage';
import { getProctorPhotoPath } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/proctoring-photos/{photoId} (SN-QZ-001 Phase 4 s8): a short-lived signed URL for one
 * private proctoring photo. Only the quiz author can open it.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ photoId: string }> },
): Promise<Response> {
  const { photoId } = await params;
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }
    const result = await getProctorPhotoPath(actor.id, photoId);
    if (!result.ok) return quizFailureResponse(result);
    if (!result.value) return fail(404, 'not_found', 'That photo was not found.');
    const url = await signProctorPhoto(result.value.storagePath);
    if (!url) return fail(503, 'internal_error', 'Photo storage is not available.');
    return ok({ url: url.url, expiresAt: url.expiresAt, kind: result.value.kind });
  } catch {
    return serverError();
  }
}
