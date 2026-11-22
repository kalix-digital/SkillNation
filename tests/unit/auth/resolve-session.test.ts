import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/supabase', () => ({ refreshSession: vi.fn() }));

const { refreshSession } = await import('@/lib/auth/supabase');
const {
  ACCESS_COOKIE,
  SESSION_COOKIE,
  clearSessionCookies,
  readAccessToken,
  setAccessTokenCookie,
  setSessionCookies,
} = await import('@/lib/auth/session');
const { accessTokenExpiry, refreshResolvedSession, resolveSession, sessionRefreshSkew } =
  await import('@/lib/auth/resolve-session');

const refresh = vi.mocked(refreshSession);

/** Fixed clock so the skew boundary is exact. */
const NOW_MS = 1_800_000_000_000;
const NOW_S = NOW_MS / 1000;

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function jwt(claims: Record<string, unknown>): string {
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

function sessionRequest(cookies: Record<string, string>): Request {
  const header = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
  return new Request('https://app.test/api/v1/learn/course/lesson', {
    headers: { cookie: header },
  });
}

function providerSession(overrides: Record<string, unknown> = {}) {
  return {
    ok: true as const,
    value: {
      accessToken: 'provider-access-token',
      refreshToken: 'provider-refresh-token',
      expiresIn: 900,
      userId: 'account-1',
      email: 'learner@example.test',
      ...overrides,
    },
  };
}

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const joined = response.headers.get('set-cookie');
  return joined ? [joined] : [];
}

beforeEach(() => {
  vi.clearAllMocks();
  refresh.mockResolvedValue(providerSession());
});

afterEach(() => {
  delete process.env.SN_SESSION_REFRESH_SKEW;
});

describe('resolveSession (SN-ADR-026 s2)', () => {
  it('uses the cached token when it outlives the skew, without calling the provider', async () => {
    const cached = jwt({ exp: NOW_S + 61 });

    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token', [ACCESS_COOKIE]: cached }),
      NOW_MS,
    );

    expect(result).toEqual({
      ok: true,
      value: {
        accessToken: cached,
        refreshToken: 'refresh-token',
        expiresIn: 61,
        refreshed: false,
        // Nobody has verified a token taken from the cookie, so it carries no identity.
        identity: null,
      },
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refreshes at the skew boundary, where exactly 60 s remain', async () => {
    const cached = jwt({ exp: NOW_S + 60 });

    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token', [ACCESS_COOKIE]: cached }),
      NOW_MS,
    );

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith('refresh-token');
    expect(result).toEqual({
      ok: true,
      value: {
        accessToken: 'provider-access-token',
        refreshToken: 'provider-refresh-token',
        expiresIn: 900,
        refreshed: true,
        // The provider answered, so its identity is already verified.
        identity: { userId: 'account-1', email: 'learner@example.test' },
      },
    });
  });

  it('refreshes a token already inside the skew', async () => {
    const cached = jwt({ exp: NOW_S + 30 });

    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token', [ACCESS_COOKIE]: cached }),
      NOW_MS,
    );

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.ok && result.value.refreshed).toBe(true);
  });

  it('refreshes when sn_at is missing', async () => {
    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token' }),
      NOW_MS,
    );

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.ok && result.value.accessToken).toBe('provider-access-token');
  });

  it.each([
    ['not a jwt', 'not-a-jwt'],
    ['a payload that is not json', 'header.bm90LWpzb24.signature'],
    ['a payload without exp', jwt({ sub: 'account-1' })],
    ['an exp that is not a number', jwt({ exp: 'tomorrow' })],
    ['an empty value', ''],
  ])('refreshes a malformed sn_at (%s) instead of failing', async (_label, value) => {
    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token', [ACCESS_COOKIE]: value }),
      NOW_MS,
    );

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(true);
  });

  it('refuses a request with no refresh token and never calls the provider', async () => {
    const result = await resolveSession(
      sessionRequest({ [ACCESS_COOKIE]: jwt({ exp: NOW_S + 600 }) }),
      NOW_MS,
    );

    expect(result).toEqual({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('returns unauthenticated when the refresh itself fails', async () => {
    refresh.mockResolvedValue({
      ok: false,
      error: { status: 503, code: 'provider_error', message: 'Authentication is unavailable.' },
    });

    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token' }),
      NOW_MS,
    );

    expect(result).toEqual({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });
  });

  it('returns the rotated refresh token for write-back', async () => {
    refresh.mockResolvedValue(
      providerSession({ refreshToken: 'rotated-refresh-token', accessToken: 'rotated-access-token' }),
    );

    const result = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token' }),
      NOW_MS,
    );

    expect(result.ok && result.value.refreshToken).toBe('rotated-refresh-token');
    expect(result.ok && result.value.accessToken).toBe('rotated-access-token');
  });

  it('carries the provider identity only when the provider was asked', async () => {
    const cached = jwt({ exp: NOW_S + 600 });
    const cachedResult = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token', [ACCESS_COOKIE]: cached }),
      NOW_MS,
    );
    expect(cachedResult.ok && cachedResult.value.identity).toBeNull();

    const refreshedResult = await resolveSession(
      sessionRequest({ [SESSION_COOKIE]: 'refresh-token' }),
      NOW_MS,
    );
    expect(refreshedResult.ok && refreshedResult.value.identity).toEqual({
      userId: 'account-1',
      email: 'learner@example.test',
    });
  });

  it('honours SN_SESSION_REFRESH_SKEW', async () => {
    const cached = jwt({ exp: NOW_S + 100 });
    const request = sessionRequest({
      [SESSION_COOKIE]: 'refresh-token',
      [ACCESS_COOKIE]: cached,
    });

    process.env.SN_SESSION_REFRESH_SKEW = '30';
    const cachedResult = await resolveSession(request, NOW_MS);
    expect(cachedResult.ok && cachedResult.value.refreshed).toBe(false);
    expect(refresh).not.toHaveBeenCalled();

    process.env.SN_SESSION_REFRESH_SKEW = '120';
    const refreshedResult = await resolveSession(request, NOW_MS);
    expect(refreshedResult.ok && refreshedResult.value.refreshed).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('falls back to a 60 s skew for an unusable setting', () => {
    process.env.SN_SESSION_REFRESH_SKEW = 'soon';
    expect(sessionRefreshSkew()).toBe(60);
    process.env.SN_SESSION_REFRESH_SKEW = '-1';
    expect(sessionRefreshSkew()).toBe(60);
    delete process.env.SN_SESSION_REFRESH_SKEW;
    expect(sessionRefreshSkew()).toBe(60);
  });

  it('reads exp without verifying the signature and rejects unreadable tokens', () => {
    expect(accessTokenExpiry(jwt({ exp: 1_700_000_000 }))).toBe(1_700_000_000);
    expect(accessTokenExpiry('one.two')).toBeNull();
    expect(accessTokenExpiry('one.not-base64!.three')).toBeNull();
  });
});

describe('refreshResolvedSession (SN-ADR-026 s4)', () => {
  it('exchanges the refresh token and marks the result for write-back', async () => {
    refresh.mockResolvedValue(
      providerSession({ refreshToken: 'rotated-refresh-token', accessToken: 'retry-token' }),
    );

    const result = await refreshResolvedSession('refresh-token');

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith('refresh-token');
    expect(result).toEqual({
      ok: true,
      value: {
        accessToken: 'retry-token',
        refreshToken: 'rotated-refresh-token',
        expiresIn: 900,
        refreshed: true,
        identity: { userId: 'account-1', email: 'learner@example.test' },
      },
    });
  });

  it('normalises a failed exchange to unauthenticated', async () => {
    refresh.mockResolvedValue({
      ok: false,
      error: { status: 400, code: 'provider_error', message: 'Invalid refresh token.' },
    });

    await expect(refreshResolvedSession('refresh-token')).resolves.toEqual({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });
  });
});

describe('session cookies (SN-ADR-026 s1)', () => {
  it('reads both cookies from the request header', () => {
    const request = sessionRequest({
      [SESSION_COOKIE]: 'refresh-token',
      [ACCESS_COOKIE]: 'access-token',
    });
    expect(readAccessToken(request)).toBe('access-token');
    expect(readAccessToken(sessionRequest({}))).toBeNull();
  });

  it('gives sn_at the token lifetime as its Max-Age and the same flags as sn_session', () => {
    const response = setSessionCookies(NextResponse.json({}), {
      refreshToken: 'refresh-token',
      accessToken: 'access-token',
      expiresIn: 900,
    });

    const cookies = setCookies(response);
    const access = cookies.find((cookie) => cookie.startsWith(`${ACCESS_COOKIE}=`)) ?? '';
    const session = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`)) ?? '';

    expect(access).toContain('access-token');
    expect(access).toContain('Max-Age=900');
    expect(access).toContain('HttpOnly');
    expect(access).toContain('SameSite=lax');
    expect(access).toContain('Path=/');

    expect(session).toContain('refresh-token');
    expect(session).toContain('Max-Age=2592000');
    expect(session).toContain('HttpOnly');
  });

  it('clears sn_at when the lifetime is already over', () => {
    const response = setAccessTokenCookie(NextResponse.json({}), 'access-token', 0);
    const access = setCookies(response).find((cookie) => cookie.startsWith(`${ACCESS_COOKIE}=`)) ?? '';

    expect(access).toContain(`${ACCESS_COOKIE}=;`);
    expect(access).toContain('Max-Age=0');
  });

  it('clears both halves of the session together', () => {
    const cookies = setCookies(clearSessionCookies(NextResponse.json({})));

    expect(cookies.some((cookie) => cookie.startsWith(`${SESSION_COOKIE}=;`))).toBe(true);
    expect(cookies.some((cookie) => cookie.startsWith(`${ACCESS_COOKIE}=;`))).toBe(true);
  });
});
