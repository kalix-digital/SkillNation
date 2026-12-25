import { randomUUID } from 'node:crypto';

/** Response envelopes defined in SN-API-001 s1 and s2.1. */

export type PageInfo = { nextCursor: string | null; hasMore: boolean };

export type ApiErrorCode =
  | 'invalid_json'
  | 'validation_failed'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'forbidden'
  | 'unauthenticated'
  | 'email_unverified'
  | 'internal_error'
  // Domain codes named in SN-API-001 s2.1 and SN-FS-SM s7.
  | 'course_not_found'
  | 'course_not_published'
  | 'entitlement_required'
  | 'preview_not_available'
  | 'lesson_not_found'
  | 'account_inactive'
  // SN-API-103: a decision that cannot follow the one already recorded.
  | 'invalid_state'
  // PRD US-02 / SN-MOD-002 s2: protected actions need a verified address.
  | 'email_verification_required'
  // Instructor applications (SN-API-001 s2.1 family, SN-API-040/041): each narrows 403/409 the way
  // `entitlement_required` does, so the client can act on the code rather than the prose.
  | 'application_open'
  | 'already_instructor'
  | 'instructor_revoked'
  | 'cooling_period'
  // P10-2: the dashboard reads are for an approved instructor only (SN-FS-IM-F09/F10).
  | 'instructor_not_approved'
  // P10-4: an upload or download could not be signed, and a lesson has no resource (SN-UPL-001).
  | 'media_unavailable'
  | 'resource_not_found'
  // P11-1: the order's own refusals (SN-ORD-001 §4.6), each a code the client can act on.
  | 'already_entitled'
  | 'course_is_free'
  | 'not_purchasable'
  | 'self_purchase'
  | 'order_expired'
  | 'order_not_payable'
  | 'amount_mismatch'
  | 'provider_unavailable'
  // P11-5: a withdrawal's refusals (SN-WDR-001 §4.4), each carrying the number that blocked it.
  | 'invalid_amount'
  | 'amount_below_minimum'
  | 'insufficient_balance'
  | 'bank_account_unverified'
  | 'currency_required'
  | 'invalid_currency'
  | 'self_decision'
  | 'already_decided'
  | 'reason_required'
  | 'approval_required'
  | 'not_payable'
  | 'invalid_reference'
  | 'invalid_method'
  // P11-7 D4: the reconciliation report's period rules.
  | 'invalid_period'
  | 'bank_encryption_unavailable'
  // P11-6: a refund's refusals (SN-REF-001 §4.2/§4.6), each carrying §12's policy reason.
  | 'order_not_refundable'
  | 'already_requested'
  | 'refund_not_eligible'
  | 'already_processed'
  // P12-1: the referral engine's refusals (SN-RFL-001 D4/D13).
  | 'feature_disabled'
  | 'hashing_unavailable'
  // P15-3: AI Assistant stream and workspace refusals (SN-API-001 §4.10).
  | 'safety_refused'
  | 'insufficient_credits'
  | 'spend_cap_reached'
  | 'concurrency_limit'
  | 'under18_ceiling'
  | 'age_verification_required'
  | 'guardian_consent_required'
  | 'under_age'
  | 'under18_restricted'
  | 'preset_disabled'
  | 'provider_error'
  | 'cancelled'
  // P20-1: one account on one device (SN-DEC-057).
  | 'device_required'
  | 'device_in_use'
  | 'device_mismatch'
  | 'invalid_country'
  | 'invalid_timezone'
  // P17-3: Community refusals (SN-FS-COM-001 §5, §9).
  | 'community_adults_only'
  | 'community_restricted'
  | 'guidelines_acceptance_required'
  | 'group_not_published'
  | 'duplicate_post'
  | 'edit_window_closed'
  | 'self_reaction'
  | 'self_moderation'
  | 'second_review_required'
  | 'different_admin_required'
  | 'appeal_window_closed'
  | 'guideline_version_mismatch'
  // P17-4: Opportunities refusals (SN-FS-OPP-001 §3, §4, §6).
  | 'verification_required'
  | 'organisation_under_review';

export function ok<T>(data: T, page?: PageInfo, init?: ResponseInit): Response {
  const body = page ? { data, page } : { data };
  return Response.json(body, { status: 200, ...init });
}

export function fail(
  status: number,
  code: ApiErrorCode,
  message: string,
  fields: Record<string, string> = {},
): Response {
  return Response.json(
    { error: { code, message, fields, correlationId: randomUUID() } },
    { status },
  );
}

/** Failure with Retry-After (429) or another explicit header (SN-API-001 §4.10). */
export function failWithRetry(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryAfterSeconds: number,
  fields: Record<string, string> = {},
): Response {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  return Response.json(
    { error: { code, message, fields, correlationId: randomUUID() } },
    { status, headers: { 'Retry-After': String(seconds) } },
  );
}

export function serverError(): Response {
  // Never leak internals (SN-SEC-API-06).
  return fail(500, 'internal_error', 'Something went wrong. Please try again.');
}

/** 429 with a Retry-After header (SN-API-001 s5). */
export function rateLimited(retryAfterSeconds: number): Response {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  return Response.json(
    {
      error: {
        code: 'rate_limited',
        message:
          seconds >= 3600
            ? `Too many requests. Try again in ${Math.ceil(seconds / 3600)} hour(s).`
            : `Too many requests. Try again in ${Math.max(1, Math.ceil(seconds / 60))} minute(s).`,
        fields: {},
        correlationId: randomUUID(),
      },
    },
    { status: 429, headers: { 'Retry-After': String(seconds) } },
  );
}

/**
 * Maps a use-case failure onto the shared envelope (SN-API-001 s2.1). Domain refusals that are
 * really about the resource's state — a published course whose curriculum is frozen, a page whose
 * slug is not one of the six — answer 409, because the request was well formed and the caller
 * cannot fix it by editing the body. A `field` becomes the envelope's `fields` map, so a client can
 * point at the input the database refused.
 */
export function failFor(failure: {
  code: string;
  message?: string;
  field?: string;
  fields?: Record<string, string>;
}): Response {
  const message = failure.message ?? 'Please correct the request.';
  const fields = failure.fields ?? (failure.field ? { [failure.field]: message } : {});
  switch (failure.code) {
    case 'not_found':
      return fail(404, 'not_found', message);
    case 'conflict':
    case 'not_editable':
      return fail(409, 'conflict', message);
    case 'invalid_state':
      return fail(409, 'invalid_state', message);
    case 'forbidden':
      return fail(403, 'forbidden', message);
    case 'unauthenticated':
      return fail(401, 'unauthenticated', message);
    default:
      return fail(422, 'validation_failed', message, fields);
  }
}
