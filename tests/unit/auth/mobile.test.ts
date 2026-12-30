import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/supabase', () => ({ refreshSession: vi.fn() }));

const { isMobileClient } = await import('@/lib/auth/mobile');
const { readBearerToken } = await import('@/lib/auth/session');
const { resolveSession } = await import('@/lib/auth/resolve-session');

const NOW_MS = 1_800_000_000_000;
const NOW_S = NOW_MS / 1000;

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function jwt(claims: Record<string, unknown>): string {
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

function request(headers: Record<string, string>): Request {
  return new Request('https://app.test/api/v1/me', { headers });
}

describe('mobile client detection (SN-MOB-001 §6)', () => {
  it('detects x-sn-client: mobile, in any letter case and with spaces', () => {
    expect(isMobileClient(request({ 'x-sn-client': 'mobile' }))).toBe(true);
    expect(isMobileClient(request({ 'x-sn-client': ' Mobile ' }))).toBe(true);
  });

  it('does not detect a missing or other client header', () => {
    expect(isMobileClient(request({}))).toBe(false);
    expect(isMobileClient(request({ 'x-sn-client': 'web' }))).toBe(false);
  });

  it('reads a Bearer token and refuses malformed headers', () => {
    expect(readBearerToken(request({ authorization: 'Bearer abc.def.ghi' }))).toBe('abc.def.ghi');
    expect(readBearerToken(request({ authorization: 'bearer token' }))).toBe('token');
    expect(readBearerToken(request({ authorization: 'Bearer   ' }))).toBeNull();
    expect(readBearerToken(request({ authorization: 'Basic abc' }))).toBeNull();
    expect(readBearerToken(request({}))).toBeNull();
  });
});

describe('resolveSession with a Bearer token (SN-MOB-001 §6)', () => {
  it('uses the Bearer token when there is no refresh cookie and makes no provider call', async () => {
    const token = jwt({ exp: NOW_S + 120 });

    const result = await resolveSession(request({ authorization: `Bearer ${token}` }), NOW_MS);

    expect(result).toEqual({
      ok: true,
      value: {
        accessToken: token,
        refreshToken: '',
        expiresIn: 120,
        refreshed: false,
        identity: null,
      },
    });
  });

  it('still refuses a request with neither a cookie nor a Bearer token', async () => {
    const result = await resolveSession(request({}), NOW_MS);
    expect(result).toEqual({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });
  });
});
