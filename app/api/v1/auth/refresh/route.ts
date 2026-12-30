import { readAccountStatus } from '@/lib/auth/account-status';
import { signOut, refreshSession } from '@/lib/auth/supabase';
import { fail, ok, serverError } from '@/lib/http/response';
import { AUTH_RULE, clientAddress, enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/auth/refresh (SN-MOB-001 §6). Mobile token session refresh.
 *
 * The mobile client sends its stored refresh token in the body and receives a new pair in the
 * body. A browser uses the cookie pair and does not call this route.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { refreshToken } = (body ?? {}) as Record<string, unknown>;
  if (typeof refreshToken !== 'string' || refreshToken.length < 10) {
    return fail(422, 'validation_failed', 'A refresh token is required.', {
      refreshToken: 'Required.',
    });
  }

  const limited = await enforceRateLimit(
    [{ namespace: 'refresh:ip', subject: clientAddress(request) }],
    AUTH_RULE,
  );
  if (limited) return limited;

  try {
    const refreshed = await refreshSession(refreshToken);
    if (!refreshed.ok) {
      return fail(401, 'unauthenticated', 'Session expired.');
    }

    // Suspended and deactivated accounts are refused everywhere, including a fresh token.
    const status = await readAccountStatus(refreshed.value.userId);
    if (status !== 'active') {
      await signOut(refreshed.value.accessToken).catch(() => undefined);
      return fail(
        403,
        'account_inactive',
        'This account cannot sign in. Contact support if you believe this is a mistake.',
      );
    }

    return ok({
      accessToken: refreshed.value.accessToken,
      refreshToken: refreshed.value.refreshToken,
      expiresIn: refreshed.value.expiresIn,
    });
  } catch {
    return serverError();
  }
}
