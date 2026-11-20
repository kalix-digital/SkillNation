import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { enforceRateLimit, LESSON_RULE } from '@/lib/rate-limit';
import { getLesson } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/learn/{courseId}/lessons/{lessonId} (SN-API-023).
 *
 * The handler reports its own duration in `Server-Timing` because the §3.4 payload target
 * (≤ 300 ms) is a server figure: a client-side round trip measures the caller's transport as well,
 * which at 1.3 s of latency swamps the answer. The timer covers identity, the rate limit and the
 * lesson read — everything the response waits on — and excludes transport by construction.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
): Promise<Response> {
  const startedAt = performance.now();
  const timed = (response: Response): Response => {
    response.headers.set('Server-Timing', `lesson;dur=${(performance.now() - startedAt).toFixed(1)}`);
    return response;
  };

  const { courseId, lessonId } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return timed(fail(401, 'unauthenticated', 'Sign in to continue.'));

    // PRD US-02: unverified accounts cannot reach protected learning content.
    if (!actor.emailVerified) {
      return timed(
        fail(403, 'email_verification_required', 'Verify your email address to open lessons.'),
      );
    }

    // SN-API-001 s5: the lesson payload is 240 per minute per user (scraping resistance).
    const limited = await enforceRateLimit(
      [{ namespace: 'lesson:payload', subject: actor.id }],
      LESSON_RULE,
    );
    if (limited) return timed(limited);

    const result = await getLesson(actor.id, courseId, lessonId);
    if (!result.ok) {
      switch (result.code) {
        case 'entitlement_required':
          return timed(fail(403, 'entitlement_required', 'You do not have access to this lesson.'));
        case 'preview_not_available':
          return timed(fail(403, 'preview_not_available', 'This course is not open for preview.'));
        default:
          return timed(fail(404, 'lesson_not_found', 'That lesson does not exist.'));
      }
    }

    return timed(ok(result.payload));
  } catch (error) {
    console.error('[lesson] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    const response = timed(serverError());
    let hp = 'no-url';
    try { const u = new URL(process.env.DATABASE_URL || process.env.POSTGRES_URL || ''); hp = u.hostname + ':' + u.port; } catch {}
    response.headers.set('X-Diag-Err', encodeURIComponent((error instanceof Error ? `${error.name}:${(error as {code?:string}).code ?? ''}:${error.message.slice(0,120)}` : String(error).slice(0,120)) + ' | url=' + hp));
    return response;
  }
}
