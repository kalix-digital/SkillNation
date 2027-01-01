import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getCourseQuiz } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** GET /api/v1/learn/{courseId}/quiz (SN-QZ-001 Phase 1): the published course quiz for an enrolled learner. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
): Promise<Response> {
  const { courseId } = await params;
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }
    const quiz = await getCourseQuiz(actor.id, courseId);
    return ok({ quiz });
  } catch {
    return serverError();
  }
}
