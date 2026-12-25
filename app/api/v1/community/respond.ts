import { getActor, type Actor } from '@/lib/auth/actor';
import { fail, failWithRetry, type ApiErrorCode } from '@/lib/http/response';
import { communityEnabled } from '@/lib/settings';
import type { CommunityResult } from '@/modules/community';

/**
 * Shared guards and failure mapping for the Community routes (SN-API-001 §3.13, SN-FS-COM-001
 * §2, §5, §9). Every route answers 404 while `feature_community` is off. Public reads need no
 * account; every write needs a signed-in, email-verified account, and the database decides age,
 * restriction state, guideline acceptance and rate limits.
 */

export async function requireCommunityFlag(): Promise<Response | null> {
  if (!(await communityEnabled())) return fail(404, 'not_found', 'Not available.');
  return null;
}

export async function requireCommunityUser(
  request: Request,
): Promise<{ actor: Actor } | { response: Response }> {
  const off = await requireCommunityFlag();
  if (off) return { response: off };
  const actor = await getActor(request);
  if (!actor) return { response: fail(401, 'unauthenticated', 'Sign in to continue.') };
  if (!actor.emailVerified) {
    return {
      response: fail(401, 'email_verification_required', 'Verify your email before using Community.'),
    };
  }
  return { actor };
}

export function communityRouteFailure(result: CommunityResult<unknown>): Response | null {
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
    case 'community_adults_only':
    case 'community_restricted':
    case 'guidelines_acceptance_required':
    case 'self_moderation':
    case 'different_admin_required':
      return fail(403, result.code as ApiErrorCode, message);
    case 'rate_limited':
      return failWithRetry(429, 'rate_limited', message, result.retryAfterSeconds ?? 60);
    case 'conflict':
    case 'duplicate_post':
    case 'edit_window_closed':
    case 'group_not_published':
    case 'second_review_required':
    case 'appeal_window_closed':
      return fail(409, result.code as ApiErrorCode, message);
    case 'invalid_state':
      return fail(409, 'invalid_state', message);
    case 'age_verification_required':
    case 'guidelines_unavailable':
    case 'guideline_version_mismatch':
    case 'self_reaction':
      return fail(422, result.code as ApiErrorCode, message);
    case 'validation_failed':
    default:
      return fail(422, 'validation_failed', message, result.field ? { [result.field]: message } : {});
  }
}
