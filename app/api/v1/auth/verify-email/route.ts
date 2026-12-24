import { NextResponse } from 'next/server';
import { verifyTokenHash, signOut } from '@/lib/auth/supabase';
import { setSessionCookies } from '@/lib/auth/session';
import { readAccountDateOfBirth, readAccountRegion } from '@/lib/auth/account-status';
import { requestDeviceHash, requestUserAgent } from '@/lib/auth/device';
import { readAs } from '@/lib/db';
import { fail, serverError } from '@/lib/http/response';
import { setTimezoneCookie } from '@/lib/time/server';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/verify-email (SN-API-002). Consumes a single-use token and starts a session. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { tokenHash } = (body ?? {}) as Record<string, unknown>;
  if (typeof tokenHash !== 'string' || tokenHash.length < 10) {
    return fail(422, 'validation_failed', 'The verification link is invalid.', {
      tokenHash: 'Missing or malformed token.',
    });
  }

  try {
    const result = await verifyTokenHash(tokenHash, 'signup');
    if (!result.ok) {
      return fail(422, 'validation_failed', 'This verification link has expired. Request a new one.');
    }

    // SN-DEC-057: verifying an account also binds it to the device. A device already bound to
    // another account cannot verify a second account.
    const deviceHash = requestDeviceHash(request);
    if (!deviceHash) {
      await signOut(result.value.accessToken).catch(() => undefined);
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
        result.value.userId,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      await signOut(result.value.accessToken).catch(() => undefined);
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

    const dateOfBirth = await readAccountDateOfBirth(result.value.userId);
    const region = await readAccountRegion(result.value.userId);
    const profileComplete = Boolean(dateOfBirth && region.countryCode && region.timezone);
    const response = NextResponse.json({
      data: { verified: true, redirectTo: profileComplete ? '/' : '/onboarding' },
    });
    setSessionCookies(response, result.value);
    if (region.timezone) setTimezoneCookie(response, region.timezone);
    return response;
  } catch {
    return serverError();
  }
}
