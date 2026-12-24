import { cookies } from 'next/headers';
import { validTimeZone } from './format';

/** Cookie that carries the learner's profile time zone for server-rendered dates (SN-DEC-057). */
export const TIMEZONE_COOKIE = 'sn_tz';

export async function pageTimeZone(): Promise<string | null> {
  const store = await cookies();
  return validTimeZone(store.get(TIMEZONE_COOKIE)?.value ?? null);
}

/** Writes the learner's time zone onto a response; an invalid value clears the cookie. */
export function setTimezoneCookie(response: Response, timezone: string | null): Response {
  const zone = validTimeZone(timezone);
  const attributes = [
    `${TIMEZONE_COOKIE}=${zone ? encodeURIComponent(zone) : ''}`,
    `Max-Age=${zone ? 60 * 60 * 24 * 365 : 0}`,
    'Path=/',
    'HttpOnly',
    'SameSite=lax',
  ];
  if (process.env.NODE_ENV === 'production') attributes.push('Secure');
  response.headers.append('Set-Cookie', attributes.join('; '));
  return response;
}
