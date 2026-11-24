import { getActor } from '@/lib/auth/actor';
import { clearAccessTokenCookie, setSessionCookies } from '@/lib/auth/session';
import { fail, ok, rateLimited, serverError } from '@/lib/http/response';
import { enforceRateLimit, LESSON_RULE } from '@/lib/rate-limit';
import { getLesson } from '@/modules/learning';
import { signedImageUrl } from '@/modules/learning/adapters/signed-image';
import {
  readLessonStateless,
  statelessReadEnabled,
} from '@/modules/learning/adapters/postgrest-lesson-read';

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
    // Prototype read path (SN-QG-001 s3.4a cont.): identity, the lesson limit, the gate and the
    // payload are one stateless HTTP call instead of four pooled connections. Off unless opted in.
    if (statelessReadEnabled()) {
      const read = await readLessonStateless(request, courseId, lessonId);

      // SN-ADR-026 s3/s4: a refresh replaces both cookies on this response, and a cached token the
      // function rejected is dropped so the next request starts from the refresh cookie.
      const withSession = (response: Response): Response => {
        if (read.session?.action === 'refresh') setSessionCookies(response, read.session.value);
        else if (read.session?.action === 'clear-access') clearAccessTokenCookie(response);
        return timed(response);
      };

      switch (read.result.status) {
        case 200: {
          // The private-bucket image is signed on this path too, so an uploaded lesson image works
          // whichever read path the deployment selects (SN-BR-308).
          const payload = read.result.payload;
          const signed = await signedImageUrl(payload.lesson.imageUrl);
          return withSession(ok({ ...payload, lesson: { ...payload.lesson, imageUrl: signed } }));
        }
        case 401:
          return withSession(fail(401, 'unauthenticated', 'Sign in to continue.'));
        case 429:
          return withSession(rateLimited(read.result.retryAfter));
        case 403:
          if (read.result.code === 'email_verification_required') {
            return withSession(
              fail(403, 'email_verification_required', 'Verify your email address to open lessons.'),
            );
          }
          if (read.result.code === 'entitlement_required') {
            return withSession(
              fail(403, 'entitlement_required', 'You do not have access to this lesson.'),
            );
          }
          return withSession(
            fail(403, 'preview_not_available', 'This course is not open for preview.'),
          );
        default:
          return withSession(fail(404, 'lesson_not_found', 'That lesson does not exist.'));
      }
    }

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
    return timed(serverError());
  }
}
