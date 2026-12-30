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

/**
 * Writes one cookie onto a response. Route handlers answer with a plain `Response`
 * (`lib/http/response.ts`), so the header is appended here rather than set through
 * `NextResponse.cookies`; one `Set-Cookie` header per cookie is what the browser receives either way.
 */
function writeCookie(response: Response, name: string, value: string, maxAge: number): Response {
  const attributes = [
    `${name}=${encodeURIComponent(value)}`,
    `Max-Age=${maxAge}`,
    'Path=/',
    'HttpOnly',
    'SameSite=lax',
  ];
  if (process.env.NODE_ENV === 'production') attributes.push('Secure');
  response.headers.append('Set-Cookie', attributes.join('; '));
  return response;
}

export function readRefreshToken(request: Request): string | null {
  return readCookie(request, SESSION_COOKIE);
}

/** The cached access token, if the browser still holds one (SN-ADR-026 s1). */
export function readAccessToken(request: Request): string | null {
  return readCookie(request, ACCESS_COOKIE);
}

/**
 * `Authorization: Bearer <token>` for mobile token sessions (SN-MOB-001 §6). The cookie pair is
 * still checked first, so a browser request never changes behaviour.
 */
export function readBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token && token.length > 0 ? token : null;
}

export function setSessionCookie(response: Response, refreshToken: string): Response {
  return writeCookie(response, SESSION_COOKIE, refreshToken, THIRTY_DAYS);
}

export function clearSessionCookie(response: Response): Response {
  return writeCookie(response, SESSION_COOKIE, '', 0);
}

/**
 * SN-ADR-026 s1: `Max-Age` is the token's remaining lifetime, so the cookie dies with the token.
 * A lifetime that is already over clears the cookie rather than leaving a dead value in place.
 */
export function setAccessTokenCookie(
  response: Response,
  accessToken: string,
  maxAgeSeconds: number,
): Response {
  const maxAge = Math.floor(maxAgeSeconds);
  if (!Number.isFinite(maxAge) || maxAge <= 0) return clearAccessTokenCookie(response);
  return writeCookie(response, ACCESS_COOKIE, accessToken, maxAge);
}

export function clearAccessTokenCookie(response: Response): Response {
  return writeCookie(response, ACCESS_COOKIE, '', 0);
}

/** Writes both halves of the session, including a rotated refresh token (SN-ADR-026 s3). */
export function setSessionCookies(
  response: Response,
  session: { refreshToken: string; accessToken: string; expiresIn: number },
): Response {
  setSessionCookie(response, session.refreshToken);
  return setAccessTokenCookie(response, session.accessToken, session.expiresIn);
}

export function clearSessionCookies(response: Response): Response {
  clearSessionCookie(response);
  return clearAccessTokenCookie(response);
}
