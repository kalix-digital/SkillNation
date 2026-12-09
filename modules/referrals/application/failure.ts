import type { ReferralRefusal, ReferralRefusalCode } from '../ports/referral-repository';

/**
 * A use case's failure, in the shape the routes and the console already understand (the same
 * envelope `modules/withdrawals` and `modules/refunds` use): a code, a sentence for the user and,
 * where it applies, the field that was refused.
 */
export type ReferralFailure = {
  code: ReferralRefusalCode | 'feature_disabled' | 'hashing_unavailable';
  message: string;
  field?: string;
};

export type ReferralOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; failure: ReferralFailure };

const MESSAGES: Record<ReferralRefusalCode, string> = {
  unauthenticated: 'Sign in to continue.',
  forbidden: 'Staff access only.',
  not_found: 'That record does not exist.',
  invalid_state: 'That decision was already made.',
  invalid_threshold: 'Use a threshold between 1 and 1000.',
  invalid_reason: 'Give a reason between 3 and 500 characters.',
  invalid_limit: 'Use 1–100.',
  not_referral_course: 'That course does not use referral gating.',
  gating_one_way: 'Gating cannot be switched back on once it is off.',
};

export function failure(
  code: ReferralFailure['code'],
  message?: string,
  field?: string,
): ReferralOutcome<never> {
  return {
    ok: false,
    failure: { code, message: message ?? 'Please correct the request.', ...(field ? { field } : {}) },
  };
}

export function failureFrom(refusal: ReferralRefusal): ReferralOutcome<never> {
  return { ok: false, failure: { code: refusal.refused, message: MESSAGES[refusal.refused] } };
}
