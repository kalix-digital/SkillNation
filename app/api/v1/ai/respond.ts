import { getActor, type Actor } from '@/lib/auth/actor';
import { fail, failWithRetry, type ApiErrorCode } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import type { AiResult } from '@/modules/ai';

/**
 * Shared guards and failure mapping for the learner AI routes (SN-API-001 §3.11, §4.10).
 * All routes answer 404 while `feature_ai` is off; signed-in routes need a verified account.
 */

export async function requireAiUser(
  request: Request,
): Promise<{ actor: Actor } | { response: Response }> {
  if (!(await aiEnabled())) return { response: fail(404, 'not_found', 'Not available.') };
  const actor = await getActor(request);
  if (!actor) return { response: fail(401, 'unauthenticated', 'Sign in to continue.') };
  if (!actor.emailVerified) {
    return { response: fail(401, 'email_verification_required', 'Verify your email before using AI.') };
  }
  return { actor };
}

export function aiRouteFailure(result: AiResult<unknown>): Response | null {
  if (result.ok) return null;
  const message = result.message ?? 'The request could not be completed.';
  switch (result.code) {
    case 'feature_disabled':
    case 'preset_disabled':
    case 'not_found':
    case 'forbidden':
      return fail(404, 'not_found', result.code === 'preset_disabled' ? 'This assistant is not available.' : message);
    case 'unauthenticated':
    case 'email_verification_required':
      return fail(401, 'unauthenticated', message);
    case 'account_inactive':
    case 'under_age':
    case 'guardian_consent_required':
    case 'age_verification_required':
    case 'under18_restricted':
      return fail(403, result.code as ApiErrorCode, message);
    case 'rate_limited':
      return failWithRetry(429, 'rate_limited', message, 60, { limit: 'account' });
    case 'concurrency_limit':
      return failWithRetry(429, 'concurrency_limit', message, 5, { limit: 'active_stream' });
    case 'under18_ceiling':
      return failWithRetry(429, 'under18_ceiling', message, 3600, { limit: 'under18_ceiling' });
    case 'insufficient_credits':
      return failWithRetry(402, 'insufficient_credits', message, 1, { packages: '/ai/credits' });
    case 'spend_cap_reached':
      return fail(503, 'spend_cap_reached', message);
    case 'model_unavailable':
    case 'provider_unavailable':
    case 'provider_error':
      return fail(503, 'provider_error', message);
    case 'safety_refused':
      return fail(422, 'safety_refused', message);
    default:
      return fail(422, 'validation_failed', message);
  }
}
