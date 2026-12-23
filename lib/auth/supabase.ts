/**
 * Supabase Auth adapter (SN-ADR-013).
 *
 * The browser never talks to this module: the app exchanges credentials server-side and keeps only
 * an HttpOnly refresh-token cookie (SN-API-001 s2). Tokens never reach client JavaScript.
 */

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  userId: string;
  email: string;
};

export type AuthFailure = { status: number; code: string; message: string };

export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthFailure };

function config(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Supabase auth is not configured');
  }
  return { url: url.replace(/\/$/, ''), anonKey };
}

type SupabasePayload = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string; email?: string };
  /** GET /auth/v1/user returns the record at the top level, not wrapped in `user`. */
  id?: string;
  email?: string;
  error_code?: string;
  error?: string;
  msg?: string;
  message?: string;
};

function failure(status: number, payload: SupabasePayload): AuthFailure {
  const raw = payload.error_code ?? payload.error ?? payload.msg ?? payload.message ?? 'auth_failed';
  const map: Record<string, { status: number; code: string; message: string }> = {
    invalid_credentials: {
      status: 401,
      code: 'unauthenticated',
      message: 'Email or password is incorrect.',
    },
    email_not_confirmed: {
      status: 403,
      code: 'email_unverified',
      message: 'Verify your email address before signing in.',
    },
    user_already_exists: {
      status: 409,
      code: 'conflict',
      message: 'An account already exists for this email.',
    },
    over_email_send_rate_limit: {
      status: 429,
      code: 'rate_limited',
      message: 'Too many attempts. Try again shortly.',
    },
    over_request_rate_limit: {
      status: 429,
      code: 'rate_limited',
      message: 'Too many attempts. Try again shortly.',
    },
  };
  const known = map[raw];
  return known ?? { status, code: 'provider_error', message: 'Authentication is unavailable.' };
}

async function post(path: string, body: unknown, accessToken?: string): Promise<AuthResult<SupabasePayload>> {
  const { url, anonKey } = config();
  const doFetch = async (): Promise<AuthResult<SupabasePayload>> => {
    const response = await fetch(`${url}/auth/v1/${path}`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken ?? anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    const payload = (await response.json().catch(() => ({}))) as SupabasePayload;
    if (!response.ok) {
      return { ok: false, error: failure(response.status, payload) };
    }
    return { ok: true, value: payload };
  };

  // A thrown fetch is a transport failure (provider dropped the connection under load), not an
  // authentication refusal. Retry once so a single dropped connection does not become a 500;
  // a non-2xx response is returned as-is and is not retried.
  try {
    return await doFetch();
  } catch (error) {
    try {
      return await doFetch();
    } catch (retryError) {
      return {
        ok: false,
        error: { status: 503, code: 'provider_error', message: 'Authentication is unavailable.' },
      };
    }
  }
}

function toSession(payload: SupabasePayload): AuthSession | null {
  if (!payload.access_token || !payload.refresh_token || !payload.user?.id) return null;
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresIn: payload.expires_in ?? 3600,
    userId: payload.user.id,
    email: payload.user.email ?? '',
  };
}

/** SN-API-001: create the auth user; a verification email is sent by the provider. */
export async function signUp(email: string, password: string, displayName: string): Promise<AuthResult<{ userId: string; needsVerification: boolean }>> {
  const result = await post('signup', { email, password, data: { display_name: displayName } });
  if (!result.ok) return result;
  return {
    ok: true,
    value: {
      userId: result.value.user?.id ?? '',
      needsVerification: !result.value.access_token,
    },
  };
}

/** SN-API-004: password grant. */
export async function signIn(email: string, password: string): Promise<AuthResult<AuthSession>> {
  const result = await post('token?grant_type=password', { email, password });
  if (!result.ok) return result;
  const session = toSession(result.value);
  if (!session) {
    return { ok: false, error: { status: 403, code: 'email_unverified', message: 'Verify your email address before signing in.' } };
  }
  return { ok: true, value: session };
}

/** Exchanges a refresh token for a fresh access token (used by every authenticated request). */
export async function refreshSession(refreshToken: string): Promise<AuthResult<AuthSession>> {
  const result = await post('token?grant_type=refresh_token', { refresh_token: refreshToken });
  if (!result.ok) return result;
  const session = toSession(result.value);
  if (!session) {
    return { ok: false, error: { status: 401, code: 'unauthenticated', message: 'Session expired.' } };
  }
  return { ok: true, value: session };
}

export async function getUser(accessToken: string): Promise<AuthResult<{ id: string; email: string }>> {
  const { url, anonKey } = config();
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  const payload = (await response.json().catch(() => ({}))) as SupabasePayload;
  const id = payload.user?.id ?? payload.id;
  const email = payload.user?.email ?? payload.email ?? '';
  if (!response.ok || !id) {
    return { ok: false, error: failure(response.status, payload) };
  }
  return { ok: true, value: { id, email } };
}

/** SN-API-002: consume an email verification or recovery token. */
export async function verifyTokenHash(tokenHash: string, type: 'signup' | 'recovery' | 'email'): Promise<AuthResult<AuthSession>> {
  const result = await post('verify', { token_hash: tokenHash, type });
  if (!result.ok) return result;
  const session = toSession(result.value);
  if (!session) {
    return { ok: false, error: { status: 400, code: 'validation_failed', message: 'This link is no longer valid.' } };
  }
  return { ok: true, value: session };
}

export async function resendVerification(email: string): Promise<AuthResult<true>> {
  const result = await post('resend', { type: 'signup', email });
  return result.ok ? { ok: true, value: true } : result;
}

/** SN-API-006: neutral response regardless of whether the address exists. */
export async function requestPasswordReset(email: string): Promise<void> {
  await post('recover', { email });
}

/** SN-API-010: change the password for the authenticated user. */
export async function updatePassword(accessToken: string, password: string): Promise<AuthResult<true>> {
  const { url, anonKey } = config();
  const response = await fetch(`${url}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
    cache: 'no-store',
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as SupabasePayload;
    return { ok: false, error: failure(response.status, payload) };
  }
  return { ok: true, value: true };
}

/** SN-API-005: revoke the session at the provider. */
export async function signOut(accessToken: string): Promise<void> {
  const { url, anonKey } = config();
  await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  }).catch(() => undefined);
}
