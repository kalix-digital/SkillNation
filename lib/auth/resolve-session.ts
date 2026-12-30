import { refreshSession, type AuthFailure } from './supabase';
import { readAccessToken, readBearerToken, readRefreshToken } from './session';

/**
 * SN-ADR-026: one place decides which access token a request uses.
 *
 * The session carries its access token in `sn_at`, so a request whose token still has more than the
 * refresh skew left spends no provider call at all. Only a token inside the skew — or a missing,
 * malformed or unreadable one — is exchanged, and the caller writes both cookies back from the
 * result. `getActor` and `readLessonStateless` both call this and neither calls `refreshSession`
 * directly.
 *
 * `exp` is decoded without verifying the signature: it only decides whether to spend a refresh, and
 * the provider verifies every token it is given. A forged value can therefore only make its own
 * holder refresh (or fail), never grant anything.
 */

export type SessionIdentity = { userId: string; email: string };

export type ResolvedSession = {
  accessToken: string;
  /** The token to keep; rotated when the provider returned a new one. */
  refreshToken: string;
  /** Remaining lifetime in seconds — the token's own `exp`, or the provider's `expires_in`. */
  expiresIn: number;
  /** True when the provider was called, so the caller must write both cookies back. */
  refreshed: boolean;
  /**
   * The provider's own answer, so already verified — and `null` for a token taken from the cookie,
   * which nobody has verified. Anything that needs the caller's subject must verify that case.
   */
  identity: SessionIdentity | null;
};

export type ResolveSessionResult =
  | { ok: true; value: ResolvedSession }
  | { ok: false; error: AuthFailure };

const DEFAULT_REFRESH_SKEW_SECONDS = 60;

/** SN-ADR-026 s2: `SN_SESSION_REFRESH_SKEW`, in seconds. */
export function sessionRefreshSkew(): number {
  const raw = process.env.SN_SESSION_REFRESH_SKEW;
  if (raw === undefined || raw.trim() === '') return DEFAULT_REFRESH_SKEW_SECONDS;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_REFRESH_SKEW_SECONDS;
}

/** Reads `exp` (seconds) from a JWT payload, or null when the value is not a readable JWT. */
export function accessTokenExpiry(token: string): number | null {
  const [header, body, signature] = token.split('.');
  if (!header || !body || !signature) return null;
  const payload = body.replace(/-/g, '+').replace(/_/g, '/');
  const padded = payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), '=');
  try {
    const claims = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof claims.exp === 'number' && Number.isFinite(claims.exp) ? claims.exp : null;
  } catch {
    return null;
  }
}

/** Remaining seconds when the token outlives the skew, otherwise null. */
function usableFor(token: string, nowMs: number, skewSeconds: number): number | null {
  const exp = accessTokenExpiry(token);
  if (exp === null) return null;
  const remaining = exp - nowMs / 1000;
  return remaining > skewSeconds ? remaining : null;
}

/**
 * A refresh that fails is unauthenticated, whatever the provider said. Both callers already answer
 * `401` in that case, and a transient provider failure must not turn every route into a `503`.
 */
function unauthenticated(): ResolveSessionResult {
  return {
    ok: false,
    error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
  };
}

/**
 * SN-ADR-026 s4: exchanges the refresh token for a new pair — the one retry a rejected cached
 * token is allowed. The caller bounds how often it calls this; the provider still does the
 * verifying.
 */
export async function refreshResolvedSession(refreshToken: string): Promise<ResolveSessionResult> {
  const refreshed = await refreshSession(refreshToken);
  if (!refreshed.ok) return unauthenticated();

  return {
    ok: true,
    value: {
      accessToken: refreshed.value.accessToken,
      refreshToken: refreshed.value.refreshToken,
      expiresIn: refreshed.value.expiresIn,
      refreshed: true,
      identity: { userId: refreshed.value.userId, email: refreshed.value.email },
    },
  };
}

export async function resolveSession(
  request: Request,
  nowMs: number = Date.now(),
): Promise<ResolveSessionResult> {
  const refreshToken = readRefreshToken(request);
  if (!refreshToken) {
    // SN-MOB-001 §6: a mobile client sends its access token as `Authorization: Bearer <token>`.
    // No provider call is made here; `getActor` confirms the token with the provider before it
    // uses its subject, the same way it does for a cached cookie token.
    const bearer = readBearerToken(request);
    if (bearer) {
      const exp = accessTokenExpiry(bearer);
      const remaining = exp === null ? 0 : Math.max(1, Math.floor(exp - nowMs / 1000));
      return {
        ok: true,
        value: {
          accessToken: bearer,
          refreshToken: '',
          expiresIn: remaining,
          refreshed: false,
          identity: null,
        },
      };
    }
    // No refresh token means the 30-day session is over, whatever `sn_at` still holds.
    return unauthenticated();
  }

  const cached = readAccessToken(request);
  if (cached) {
    const remaining = usableFor(cached, nowMs, sessionRefreshSkew());
    if (remaining !== null) {
      return {
        ok: true,
        value: {
          accessToken: cached,
          refreshToken,
          expiresIn: Math.max(1, Math.floor(remaining)),
          refreshed: false,
          identity: null,
        },
      };
    }
  }

  return refreshResolvedSession(refreshToken);
}
