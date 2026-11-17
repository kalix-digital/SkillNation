import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { enforceRateLimit, LESSON_RULE } from '@/lib/rate-limit';
import { saveLessonPosition } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** POST /api/v1/learn/{courseId}/lessons/{lessonId}/position (SN-API-025). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
): Promise<Response> {
  const { courseId, lessonId } = await params;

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

    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to open lessons.');
    }

    const limited = await enforceRateLimit([{ namespace: 'lesson:progress', subject: actor.id }], LESSON_RULE);
    if (limited) return limited;

    const result = await saveLessonPosition(actor.id, courseId, lessonId, body);
    if (!result.ok) {
      if ('field' in result) {
        return fail(422, 'validation_failed', 'Please correct the highlighted fields.', {
          [result.field]: 'Position must be a number of seconds.',
        });
      }
      switch (result.code) {
        case 'entitlement_required':
          return fail(403, 'entitlement_required', 'You do not have access to this lesson.');
        case 'preview_not_available':
          return fail(403, 'preview_not_available', 'This course is not open for preview.');
        default:
          return fail(404, 'lesson_not_found', 'That lesson does not exist.');
      }
    }

    return ok({ positionSeconds: result.positionSeconds });
  } catch {
    return serverError();
  }
}
