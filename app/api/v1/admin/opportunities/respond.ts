import { fail } from '@/lib/http/response';
import type { OpportunityResult } from '@/modules/opportunity';

/**
 * Failure mapping for the Admin Opportunities routes (SN-API-206…210, SN-FS-OPP-001 §2, §3).
 * The database holds the real role, verification, expiry and moderation rules; this shapes the
 * answer only.
 */
export function adminOpportunityFailure<T>(result: OpportunityResult<T>): Response | null {
  if (result.ok) return null;
  const message = result.message ?? 'The request could not be completed.';
  switch (result.code) {
    case 'not_found':
      return fail(404, 'not_found', message);
    case 'unauthenticated':
      return fail(401, 'unauthenticated', message);
    case 'forbidden':
      return fail(403, 'forbidden', 'Administrator access only.');
    case 'conflict':
      return fail(409, 'conflict', message);
    case 'invalid_state':
      return fail(409, 'invalid_state', message);
    case 'verification_required':
    case 'organisation_under_review':
      return fail(409, result.code, message);
    case 'rate_limited':
      return fail(429, 'rate_limited', message);
    case 'validation_failed':
    default:
      return fail(422, 'validation_failed', message, result.field ? { [result.field]: message } : {});
  }
}
