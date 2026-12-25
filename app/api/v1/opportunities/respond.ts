import { getActor, type Actor } from '@/lib/auth/actor';
import { fail, failWithRetry, type ApiErrorCode } from '@/lib/http/response';
import { opportunitiesEnabled } from '@/lib/settings';
import type { OpportunityResult } from '@/modules/opportunity';

/**
 * Shared guards and failure mapping for the Opportunities routes (SN-API-001 §3.13,
 * SN-FS-OPP-001 §2, §8, §9). Every route answers 404 while `feature_opportunities` is off.
 * Public reads and the click counter need no account; reporting needs a signed-in,
 * email-verified account of any age.
 */

export async function requireOpportunityFlag(): Promise<Response | null> {
  if (!(await opportunitiesEnabled())) return fail(404, 'not_found', 'Not available.');
  return null;
}

export async function requireOpportunityUser(
  request: Request,
): Promise<{ actor: Actor } | { response: Response }> {
  const off = await requireOpportunityFlag();
  if (off) return { response: off };
  const actor = await getActor(request);
  if (!actor) return { response: fail(401, 'unauthenticated', 'Sign in to continue.') };
  if (!actor.emailVerified) {
    return {
      response: fail(401, 'email_verification_required', 'Verify your email before reporting a listing.'),
    };
  }
  return { actor };
}

export function opportunityRouteFailure(result: OpportunityResult<unknown>): Response | null {
  if (result.ok) return null;
  const message = result.message ?? 'The request could not be completed.';
  switch (result.code) {
    case 'feature_disabled':
    case 'not_found':
      return fail(404, 'not_found', message);
    case 'unauthenticated':
      return fail(401, 'unauthenticated', message);
    case 'email_verification_required':
      return fail(401, 'email_verification_required', message);
    case 'account_inactive':
    case 'forbidden':
      return fail(403, 'forbidden', message);
    case 'rate_limited':
      return failWithRetry(429, 'rate_limited', message, result.retryAfterSeconds ?? 60);
    case 'conflict':
    case 'invalid_state':
    case 'verification_required':
    case 'organisation_under_review':
      return fail(409, result.code as ApiErrorCode, message);
    case 'validation_failed':
    default:
      return fail(422, 'validation_failed', message, result.field ? { [result.field]: message } : {});
  }
}
