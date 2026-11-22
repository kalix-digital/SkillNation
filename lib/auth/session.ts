import type { NextResponse } from 'next/server';

/**
 * Session cookie rules (SN-API-001 s2, SN-ADR-026): HttpOnly, Secure, SameSite=Lax, path `/`.
 *
 * The session is a pair. `sn_session` holds the refresh token with the 30-day absolute expiry;
 * `sn_at` holds the current access token and expires with the token itself, so the browser drops it
 * on its own. Both cookies are written together whenever a session is established or refreshed.
 */
export const SESSION_COOKIE = 'sn_session';
export const ACCESS_COOKIE = 'sn_at';
const THIRTY_DAYS = 60 * 60 * 24 * 30;

/**
 * A malformed percent escape in a cookie value is not a reason to fail the request: the value is
 * returned as-is and the caller's expiry check or the provider's verification rejects it.
 */
function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [cookieName, ...rest] = part.trim().split('=');
    if (cookieName === name) {
      const raw = rest.join('=');
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return null;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function readRefreshToken(request: Request): string | null {
  return readCookie(request, SESSION_COOKIE);
}

/** The cached access token, if the browser still holds one (SN-ADR-026 s1). */
export function readAccessToken(request: Request): string | null {
  return readCookie(request, ACCESS_COOKIE);
}

export function setSessionCookie(response: NextResponse, refreshToken: string): NextResponse {
  response.cookies.set({ name: SESSION_COOKIE, value: refreshToken, ...cookieOptions(THIRTY_DAYS) });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set({ name: SESSION_COOKIE, value: '', ...cookieOptions(0) });
  return response;
}

/**
 * SN-ADR-026 s1: `Max-Age` is the token's remaining lifetime, so the cookie dies with the token.
 * A lifetime that is already over clears the cookie rather than leaving a dead value in place.
 */
export function setAccessTokenCookie(
  response: NextResponse,
  accessToken: string,
  maxAgeSeconds: number,
): NextResponse {
  const maxAge = Math.floor(maxAgeSeconds);
  if (!Number.isFinite(maxAge) || maxAge <= 0) return clearAccessTokenCookie(response);
  response.cookies.set({ name: ACCESS_COOKIE, value: accessToken, ...cookieOptions(maxAge) });
  return response;
}

export function clearAccessTokenCookie(response: NextResponse): NextResponse {
  response.cookies.set({ name: ACCESS_COOKIE, value: '', ...cookieOptions(0) });
  return response;
}

/** Writes both halves of the session, including a rotated refresh token (SN-ADR-026 s3). */
export function setSessionCookies(
  response: NextResponse,
  session: { refreshToken: string; accessToken: string; expiresIn: number },
): NextResponse {
  setSessionCookie(response, session.refreshToken);
  return setAccessTokenCookie(response, session.accessToken, session.expiresIn);
}

export function clearSessionCookies(response: NextResponse): NextResponse {
  clearSessionCookie(response);
  return clearAccessTokenCookie(response);
}
