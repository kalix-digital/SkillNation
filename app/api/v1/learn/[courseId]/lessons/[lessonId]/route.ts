import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { enforceRateLimit, LESSON_RULE } from '@/lib/rate-limit';
import { getLesson } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** GET /api/v1/learn/{courseId}/lessons/{lessonId} (SN-API-023). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
): Promise<Response> {
  const { courseId, lessonId } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    // PRD US-02: unverified accounts cannot reach protected learning content.
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to open lessons.');
    }

    // SN-API-001 s5: the lesson payload is 240 per minute per user (scraping resistance).
    const limited = await enforceRateLimit([{ namespace: 'lesson:payload', subject: actor.id }], LESSON_RULE);
    if (limited) return limited;

    const result = await getLesson(actor.id, courseId, lessonId);
    if (!result.ok) {
      switch (result.code) {
        case 'entitlement_required':
          return fail(403, 'entitlement_required', 'You do not have access to this lesson.');
        case 'preview_not_available':
          return fail(403, 'preview_not_available', 'This course is not open for preview.');
        default:
          return fail(404, 'lesson_not_found', 'That lesson does not exist.');
      }
    }

    return ok(result.payload);
  } catch {
    return serverError();
  }
}
