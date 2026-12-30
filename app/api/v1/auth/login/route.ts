import { NextResponse } from 'next/server';
import {
  readAccountDateOfBirth,
  readAccountEmailVerified,
  readAccountRegion,
  readAccountStatus,
} from '@/lib/auth/account-status';
import { requestDeviceHash, requestUserAgent } from '@/lib/auth/device';
import { isMobileClient } from '@/lib/auth/mobile';
import { readAs } from '@/lib/db';
import { signIn, signOut } from '@/lib/auth/supabase';
import { setSessionCookies } from '@/lib/auth/session';
import { setTimezoneCookie } from '@/lib/time/server';
import { fail, serverError } from '@/lib/http/response';
import { AUTH_RULE, clientAddress, enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/login (SN-API-004). Rate limited per IP and per account (SN-API-001 s5). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { email, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return fail(422, 'validation_failed', 'Email and password are required.', {
      ...(typeof email !== 'string' || !email ? { email: 'Required.' } : {}),
      ...(typeof password !== 'string' || !password ? { password: 'Required.' } : {}),
    });
  }

  const normalisedEmail = email.trim().toLowerCase();

  // Counted before the password is checked, so repeated guesses are limited whether or not they hit
  // an existing account (SN-SEC-005).
  const limited = await enforceRateLimit(
    [
      { namespace: 'login:ip', subject: clientAddress(request) },
      { namespace: 'login:account', subject: normalisedEmail },
    ],
    AUTH_RULE,
  );
  if (limited) return limited;

  try {
    const result = await signIn(normalisedEmail, password);
    if (!result.ok) {
      const code =
        result.error.code === 'email_unverified' ? 'email_unverified' : 'unauthenticated';
      return fail(result.error.status, code, result.error.message);
    }

    // Supabase issues a session for any valid credential, so the account state is checked before the
    // cookie is set. A refused sign-in also revokes the session Supabase just created (SN-TEST-012).
    const status = await readAccountStatus(result.value.userId);
    if (status !== 'active') {
      await signOut(result.value.accessToken).catch(() => {
        // Revocation failure must not turn a refusal into a success.
      });
      return fail(
        403,
        'account_inactive',
        'This account cannot sign in. Contact support if you believe this is a mistake.',
      );
    }

    // SN-DEC-057: one account uses one device and one device holds one account. The browser sends
    // a stable fingerprint in `x-sn-device`; the database stores only its SHA-256 digest. A refusal
    // revokes the provider session Supabase just created.
    const deviceHash = requestDeviceHash(request);
    if (!deviceHash) {
      await signOut(result.value.accessToken).catch(() => {
        // Revocation failure must not turn a refusal into a success.
      });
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
      await signOut(result.value.accessToken).catch(() => {
        // Revocation failure must not turn a refusal into a success.
      });
      if (message.includes('device_mismatch')) {
        return fail(
          403,
          'device_mismatch',
          'This account is already used on another device. Use that device, or contact support to move it.',
        );
      }
      if (message.includes('email_unverified')) {
        return fail(403, 'email_unverified', 'Verify your email address before signing in.');
      }
      throw error;
    }

    const emailVerified = await readAccountEmailVerified(result.value.userId);
    const dateOfBirth = emailVerified ? await readAccountDateOfBirth(result.value.userId) : null;
    const region = emailVerified ? await readAccountRegion(result.value.userId) : null;
    const profileComplete = Boolean(dateOfBirth && region?.countryCode && region?.timezone);
    const redirectTo = !emailVerified
      ? '/confirm-email'
      : profileComplete
        ? null
        : '/onboarding';

    // SN-MOB-001 §6: a mobile client (`x-sn-client: mobile`) receives the token pair in the JSON
    // body for `expo-secure-store` and gets no cookies. The browser path below is unchanged.
    const mobile = isMobileClient(request);
    const response = NextResponse.json({
      data: {
        actor: { id: result.value.userId, email: normalisedEmail },
        redirectTo,
        ...(mobile
          ? {
              accessToken: result.value.accessToken,
              refreshToken: result.value.refreshToken,
              expiresIn: result.value.expiresIn,
            }
          : {}),
      },
    });
    if (mobile) return response;
    // SN-ADR-026 s1/s3: the session is a pair, so the access token is written beside the refresh
    // token and the next request spends no provider call.
    setSessionCookies(response, result.value);
    if (region?.timezone) setTimezoneCookie(response, region.timezone);
    return response;
  } catch (error) {
    console.error('[login] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    return serverError();
  }
}
