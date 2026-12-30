/**
 * Pure TypeScript shared by the ednori web and mobile apps (SN-MOB-001 §5).
 *
 * No database, Next.js or React code belongs here: only response types, error codes, header names,
 * constants and formatting rules that both clients use.
 */

/** Header a client sends to select the mobile token session path (SN-MOB-001 §6). */
export const MOBILE_CLIENT_HEADER = 'x-sn-client';
export const MOBILE_CLIENT_VALUE = 'mobile';

/** Device fingerprint header used by the one-account-one-device rule (SN-DEC-057). */
export const DEVICE_HEADER = 'x-sn-device';

export function isMobileClientValue(value: string | null | undefined): boolean {
  return (value ?? '').trim().toLowerCase() === MOBILE_CLIENT_VALUE;
}

/** Response envelope (SN-API-001 §1). */
export type PageInfo = { nextCursor: string | null; hasMore: boolean };

export type ApiSuccess<T> = { data: T; page?: PageInfo };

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
  | 'course_not_found'
  | 'course_not_published'
  | 'entitlement_required'
  | 'preview_not_available'
  | 'lesson_not_found'
  | 'account_inactive'
  | 'invalid_state'
  | 'email_verification_required'
  | 'feature_disabled'
  | 'provider_error'
  | 'device_required'
  | 'device_in_use'
  | 'device_mismatch';

export type ApiFailure = {
  error: {
    code: ApiErrorCode;
    message: string;
    fields: Record<string, string>;
    correlationId: string;
  };
};

export function isApiFailure(body: unknown): body is ApiFailure {
  return (
    typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof (body as ApiFailure).error?.code === 'string'
  );
}

/** Feature flags returned by `GET /api/v1/config` (SN-MOB-001 §7). */
export type FeatureFlags = {
  ai: boolean;
  studio: boolean;
  community: boolean;
  opportunities: boolean;
};

/** Token pair returned to a mobile client (SN-MOB-001 §6). */
export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export type LoginData = AuthTokens & {
  actor: { id: string; email: string };
  redirectTo: string | null;
};

export type RefreshedSessionData = AuthTokens;

/** Reasonable minimum for a device fingerprint, matching the server rule. */
export function isValidDeviceId(value: string | null | undefined): boolean {
  const raw = (value ?? '').trim();
  return raw.length >= 4 && raw.length <= 512;
}
