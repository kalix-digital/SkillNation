import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { enforceRateLimit, RESOURCE_RULE } from '@/lib/rate-limit';
import { getLessonResource, isUuid } from '@/modules/learning';
import { RESOURCE_TTL_SECONDS, signedDownload } from '@/modules/media';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/learn/{courseId}/resources/{lessonId} (SN-API-026, SN-FS-CM-F24).
 *
 * The entitlement is checked before anything is signed, and the URL lives for at most 5 minutes
 * (SN-FS-CM-001 F06, SN-SDD-001 §10). Preview access never grants resources (SN-FS-CM-001 §8), so a preview-only
 * reader is refused here even though the lesson page opens for them.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
): Promise<Response> {
  const { courseId, lessonId } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to download resources.');
    }

    const limited = await enforceRateLimit([{ namespace: 'lesson:resource', subject: actor.id }], RESOURCE_RULE);
    if (limited) return limited;

    if (!isUuid(courseId) || !isUuid(lessonId)) {
      return fail(404, 'lesson_not_found', 'That lesson does not exist.');
    }

    const result = await getLessonResource(actor.id, courseId, lessonId);
    if (!result.ok) {
      switch (result.code) {
        case 'entitlement_required':
          return fail(403, 'entitlement_required', 'You do not have access to this resource.');
        case 'preview_not_available':
          return fail(403, 'preview_not_available', 'This course is not open for preview.');
        case 'resource_not_found':
          return fail(404, 'resource_not_found', 'This lesson has no downloadable resource.');
        default:
          return fail(404, 'lesson_not_found', 'That lesson does not exist.');
      }
    }

    if (!result.file.path) {
      return fail(404, 'resource_not_found', 'This lesson has no downloadable resource.');
    }

    const signed = await signedDownload(result.file.path, RESOURCE_TTL_SECONDS);
    if (!signed) {
      return fail(503, 'media_unavailable', 'The download is unavailable right now.');
    }

    return ok({ url: signed.url, name: result.file.name, expiresAt: signed.expiresAt });
  } catch (error) {
    console.error('[resource] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    return serverError();
  }
}
