import { getActor, type Actor } from '@/lib/auth/actor';
import { fail, failWithRetry, type ApiErrorCode } from '@/lib/http/response';
import { studioEnabled } from '@/lib/settings';
import type { StudioResult } from '@/modules/studio';

/**
 * Shared guards and failure mapping for the Studio routes (SN-API-001 §3.12, SN-FS-STU-001 §2).
 * Every route answers 404 while `feature_studio` is off; anonymous and unverified callers are
 * refused; the database functions answer 403 for under-18, suspended and forbidden accounts.
 */

export async function requireStudioUser(
  request: Request,
): Promise<{ actor: Actor } | { response: Response }> {
  if (!(await studioEnabled())) return { response: fail(404, 'not_found', 'Not available.') };
  const actor = await getActor(request);
  if (!actor) return { response: fail(401, 'unauthenticated', 'Sign in to continue.') };
  if (!actor.emailVerified) {
    return { response: fail(401, 'email_verification_required', 'Verify your email before using Design Studio.') };
  }
  return { actor };
}

export function studioRouteFailure(result: StudioResult<unknown>): Response | null {
  if (result.ok) return null;
  const message = result.message ?? 'The request could not be completed.';
  const code = result.code;
  switch (code) {
    case 'feature_disabled':
    case 'not_found':
      return fail(404, 'not_found', message);
    case 'unauthenticated':
      return fail(401, 'unauthenticated', message);
    case 'email_verification_required':
      return fail(401, 'email_verification_required', message);
    case 'account_inactive':
    case 'forbidden':
    case 'under_age':
    case 'age_verification_required':
      return fail(403, code as ApiErrorCode, message);
    case 'rate_limited':
    case 'concurrency_limit':
    case 'job_rate_limited':
      return failWithRetry(429, 'rate_limited', message, 60, { limit: 'studio' });
    case 'insufficient_credits':
      return failWithRetry(402, 'insufficient_credits', message, 1, { packages: '/ai/credits' });
    case 'upload_too_large':
      return fail(413, 'validation_failed', message);
    case 'storage_unavailable':
      return fail(503, 'provider_unavailable', message);
    case 'provider_unavailable':
    case 'provider_error':
    case 'model_unavailable':
    case 'invalid_output':
      return fail(503, 'provider_error', message);
    case 'refused':
      return fail(422, 'safety_refused', message);
    case 'conflict':
      return fail(409, 'conflict', message);
    case 'quality_failed':
    case 'flattened_image_unsupported':
      return fail(422, 'validation_failed', message);
    case 'rights_required':
    case 'upload_type_not_allowed':
    case 'image_too_large':
    case 'quota_exceeded':
    case 'pricing_unavailable':
    case 'validation_failed':
    default:
      return fail(422, 'validation_failed', message);
  }
}
