import { MOBILE_CLIENT_HEADER, isMobileClientValue } from '@ednori/shared';

/**
 * Mobile client detection (SN-MOB-001 §6).
 *
 * A request that sends `x-sn-client: mobile` takes the token session path: login and refresh
 * return the access and refresh tokens in the JSON body instead of setting cookies. Browser
 * requests are unchanged and keep the HttpOnly cookie session.
 */
export function isMobileClient(request: Request): boolean {
  return isMobileClientValue(request.headers.get(MOBILE_CLIENT_HEADER));
}
