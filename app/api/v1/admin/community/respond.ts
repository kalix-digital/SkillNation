import { fail } from '@/lib/http/response';
import type { CommunityResult } from '@/modules/community';

/**
 * Failure mapping for the Admin Community routes (SN-API-198…201, SN-FS-COM-001 §7.1). The
 * database holds the real role, self-moderation and second-review rules; this only shapes the answer.
 */
export function adminCommunityFailure<T>(result: CommunityResult<T>): Response | null {
  if (result.ok) return null;
  const message = result.message ?? 'The request could not be completed.';
  switch (result.code) {
    case 'not_found':
      return fail(404, 'not_found', message);
    case 'unauthenticated':
      return fail(401, 'unauthenticated', message);
    case 'forbidden':
      return fail(403, 'forbidden', 'Community moderator or Administrator access only.');
    case 'self_moderation':
    case 'different_admin_required':
      return fail(403, result.code === 'self_moderation' ? 'self_moderation' : 'different_admin_required', message);
    case 'conflict':
      return fail(409, 'conflict', message);
    case 'invalid_state':
      return fail(409, 'invalid_state', message);
    case 'second_review_required':
      return fail(409, 'second_review_required', message);
    case 'rate_limited':
      return fail(429, 'rate_limited', message);
    case 'validation_failed':
    default:
      return fail(422, 'validation_failed', message, result.field ? { [result.field]: message } : {});
  }
}
