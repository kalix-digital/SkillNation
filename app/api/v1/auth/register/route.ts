import { NextResponse } from 'next/server';
import { readDeviceBindingAccount } from '@/lib/auth/account-status';
import { requestDeviceHash } from '@/lib/auth/device';
import { signUp } from '@/lib/auth/supabase';
import { fail, serverError, type ApiErrorCode } from '@/lib/http/response';
import { AUTH_RULE, clientAddress, enforceRateLimit } from '@/lib/rate-limit';
import { attributeRegistration } from '@/modules/referrals';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/v1/auth/register (SN-API-001). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { email, password, displayName, ref, courseId } = (body ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};

  if (typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.trim().length > 80) {
    fields.displayName = 'Enter your name (2–80 characters).';
  }
  if (typeof email !== 'string' || !EMAIL.test(email.trim())) {
    fields.email = 'Enter a valid email address.';
  }
  if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    fields.password = 'Use at least 8 characters with a letter and a number.';
  }

  if (Object.keys(fields).length > 0) {
    return fail(422, 'validation_failed', 'Please correct the highlighted fields.', fields);
  }

  const limited = await enforceRateLimit(
    [
      { namespace: 'register:ip', subject: clientAddress(request) },
      { namespace: 'register:account', subject: (email as string).trim().toLowerCase() },
    ],
    AUTH_RULE,
  );
  if (limited) return limited;

  // SN-DEC-057: a device that is already bound to an account cannot be used to register another.
  const deviceHash = requestDeviceHash(request);
  if (!deviceHash) {
    return fail(
      422,
      'validation_failed',
      'This browser could not be identified. Enable JavaScript and try again.',
    );
  }
  try {
    const boundAccount = await readDeviceBindingAccount(deviceHash);
    if (boundAccount) {
      return fail(403, 'device_in_use', 'This device is already used by another account.');
    }
  } catch (error) {
    console.error('[register] device check failed:', error instanceof Error ? error.message : error);
    return serverError();
  }

  try {
    const result = await signUp(
      (email as string).trim().toLowerCase(),
      password as string,
      (displayName as string).trim(),
    );
    if (!result.ok) {
      // Preserve the provider's classification: a rate limit must not be reported as a conflict.
      const known: ApiErrorCode[] = ['conflict', 'rate_limited', 'forbidden', 'validation_failed', 'unauthenticated'];
      const code = known.includes(result.error.code as ApiErrorCode)
        ? (result.error.code as ApiErrorCode)
        : 'internal_error';
      return fail(result.error.status, code, result.error.message, { email: 'This email cannot be registered.' });
    }
    // F04/D5: attribution is a second call and never fails the registration. The account exists
    // already, so a code that cannot be written must not cost the learner their account.
    if (result.value.userId) {
      await attributeRegistration(
        result.value.userId,
        typeof ref === 'string' ? ref : null,
        typeof courseId === 'string' ? courseId : null,
      );
    }

    return NextResponse.json(
      { data: { status: result.value.needsVerification ? 'verification_sent' : 'registered' } },
      { status: 201 },
    );
  } catch {
    return serverError();
  }
}
