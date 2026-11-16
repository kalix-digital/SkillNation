/**
 * CSRF guard for cookie-authenticated mutations (SN-API-001 s2: "Same-site cookie plus origin
 * check on mutations"). SameSite=Lax already blocks cross-site POSTs in current browsers; this is
 * the second layer, and it also covers clients that ignore the cookie attribute.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  // No Origin header means a non-browser client; the session cookie rule still applies.
  if (!origin) return true;

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return false;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
