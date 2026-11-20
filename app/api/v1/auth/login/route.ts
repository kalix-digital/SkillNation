import { NextResponse } from 'next/server';
import { readAccountStatus } from '@/lib/auth/account-status';
import { signIn, signOut } from '@/lib/auth/supabase';
import { setSessionCookie } from '@/lib/auth/session';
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
      return fail(result.error.status, 'unauthenticated', result.error.message);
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

    const response = NextResponse.json({
      data: { actor: { id: result.value.userId, email: normalisedEmail } },
    });
    return setSessionCookie(response, result.value.refreshToken);
  } catch (error) {
    console.error('[login] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    const response = serverError();
    let hp = 'no-url';
    try { const u = new URL(process.env.DATABASE_URL || process.env.POSTGRES_URL || ''); hp = u.hostname + ':' + u.port; } catch {}
    response.headers.set('X-Diag-Err', encodeURIComponent((error instanceof Error ? `${error.name}:${(error as {code?:string}).code ?? ''}:${error.message.slice(0,120)}` : String(error).slice(0,120)) + ' | url=' + hp));
    return response;
  }
}
