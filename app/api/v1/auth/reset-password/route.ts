import { NextResponse } from 'next/server';
import { updatePassword, verifyTokenHash, signOut } from '@/lib/auth/supabase';
import { setSessionCookies } from '@/lib/auth/session';
import { requestDeviceHash, requestUserAgent } from '@/lib/auth/device';
import { readAs } from '@/lib/db';
import { fail, serverError } from '@/lib/http/response';
import { AUTH_RULE, clientAddress, enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/reset-password (SN-API-007). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { tokenHash, password } = (body ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  if (typeof tokenHash !== 'string' || tokenHash.length < 10) {
    fields.tokenHash = 'This reset link is invalid.';
  }
  if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    fields.password = 'Use at least 8 characters with a letter and a number.';
  }
  if (Object.keys(fields).length > 0) {
    return fail(422, 'validation_failed', 'Please correct the highlighted fields.', fields);
  }

  // The account is unknown until the token is verified, so this route is limited per IP
  // (SN-API-001 s5 groups password reset with the 5 / 15 min rule).
  const limited = await enforceRateLimit(
    [{ namespace: 'reset:ip', subject: clientAddress(request) }],
    AUTH_RULE,
  );
  if (limited) return limited;

  try {
    const verified = await verifyTokenHash(tokenHash as string, 'recovery');
    if (!verified.ok) {
      return fail(422, 'validation_failed', 'This reset link has expired. Request a new one.');
    }

    // SN-DEC-057: a reset also starts a session, so it follows the same one-device rule as login.
    const deviceHash = requestDeviceHash(request);
    if (!deviceHash) {
      await signOut(verified.value.accessToken).catch(() => undefined);
      return fail(
        422,
        'validation_failed',
        'This browser could not be identified. Enable JavaScript and try again.',
      );
    }
    try {
      await readAs(
        'authenticated',
        async (client) => {
          await client.query('select identity.bind_device($1::text, $2::text)', [
            deviceHash,
            requestUserAgent(request),
          ]);
        },
        verified.value.userId,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      await signOut(verified.value.accessToken).catch(() => undefined);
      if (message.includes('device_in_use')) {
        return fail(403, 'device_in_use', 'This device is already used by another account.');
      }
      if (message.includes('device_mismatch')) {
        return fail(
          403,
          'device_mismatch',
          'This account is already used on another device. Use that device, or contact support to move it.',
        );
      }
      throw error;
    }

    const updated = await updatePassword(verified.value.accessToken, password as string);
    if (!updated.ok) {
      return fail(updated.error.status, 'validation_failed', updated.error.message);
    }

    const response = NextResponse.json({ data: { reset: true } });
    return setSessionCookies(response, verified.value);
  } catch {
    return serverError();
  }
}
