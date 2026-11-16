import type { NextResponse } from 'next/server';

/** Session cookie rules (SN-API-001 s2): HttpOnly, Secure, SameSite=Lax, absolute 30-day expiry. */
export const SESSION_COOKIE = 'sn_session';
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export function readRefreshToken(request: Request): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export function setSessionCookie(response: NextResponse, refreshToken: string): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: refreshToken,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: THIRTY_DAYS,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
