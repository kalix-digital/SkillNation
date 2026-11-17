import { afterEach, describe, expect, it } from 'vitest';
import { isSameOrigin } from '@/lib/http/origin';
import { getSiteUrl } from '@/lib/site-url';

describe('same-origin guard for cookie mutations (SN-API-001 s2)', () => {
  function request(headers: Record<string, string>): Request {
    return new Request('https://skillnation.test/api/v1/me', { method: 'POST', headers });
  }

  it('allows a request with no Origin header (non-browser client)', () => {
    expect(isSameOrigin(request({ host: 'skillnation.test' }))).toBe(true);
  });

  it('allows a matching origin', () => {
    expect(
      isSameOrigin(request({ origin: 'https://skillnation.test', host: 'skillnation.test' })),
    ).toBe(true);
  });

  it('prefers the forwarded host behind a proxy', () => {
    expect(
      isSameOrigin(
        request({
          origin: 'https://skillnation.test',
          host: 'internal:3000',
          'x-forwarded-host': 'skillnation.test',
        }),
      ),
    ).toBe(true);
  });

  it('refuses a foreign origin', () => {
    expect(
      isSameOrigin(request({ origin: 'https://evil.test', host: 'skillnation.test' })),
    ).toBe(false);
  });

  it('refuses when no host header is present', () => {
    expect(isSameOrigin(request({ origin: 'https://skillnation.test' }))).toBe(false);
  });

  it('refuses an unparseable origin instead of throwing', () => {
    expect(isSameOrigin(request({ origin: 'not a url', host: 'skillnation.test' }))).toBe(false);
  });
});

describe('site URL resolution (SN-MOD-001 SEO)', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it('prefers the public app URL and strips a trailing slash', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://skillnation.test/';
    process.env.APP_URL = 'https://other.test';
    expect(getSiteUrl()).toBe('https://skillnation.test');
  });

  it('falls back to APP_URL', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    process.env.APP_URL = 'https://app.test';
    expect(getSiteUrl()).toBe('https://app.test');
  });

  it('adds a scheme to a bare Vercel hostname', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'skillnation.vercel.app';
    expect(getSiteUrl()).toBe('https://skillnation.vercel.app');
  });

  it('defaults to localhost when nothing is configured', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    expect(getSiteUrl()).toBe('http://localhost:3000');
  });
});
