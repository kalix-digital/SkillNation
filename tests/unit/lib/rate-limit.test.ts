import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.fn();

vi.mock('@/lib/db', () => ({
  getPool: () => ({ query }),
}));

const { clientAddress, consumeRateLimit, enforceRateLimit, limitBucket } = await import('@/lib/rate-limit');

describe('rate-limit buckets (SN-API-001 s5, SN-SEC-003)', () => {
  it('never stores the raw subject', () => {
    const bucket = limitBucket('auth:ip', '203.0.113.7');
    expect(bucket.startsWith('auth:ip:')).toBe(true);
    expect(bucket).not.toContain('203.0.113.7');
    expect(bucket.split(':')[2]).toHaveLength(64);
  });

  it('normalises case and whitespace so one subject shares one bucket', () => {
    expect(limitBucket('login', ' Learner@Example.com ')).toBe(limitBucket('login', 'learner@example.com'));
  });

  it('separates namespaces', () => {
    expect(limitBucket('login', 'x')).not.toBe(limitBucket('register', 'x'));
  });
});

describe('client address extraction', () => {
  function request(headers: Record<string, string>): Request {
    return new Request('https://skillnation.test/api/v1/auth/login', { headers });
  }

  it('takes the first hop of x-forwarded-for', () => {
    expect(clientAddress(request({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
  });

  it('falls back to x-real-ip', () => {
    expect(clientAddress(request({ 'x-real-ip': '198.51.100.4' }))).toBe('198.51.100.4');
  });

  it('reports unknown when neither header is present', () => {
    expect(clientAddress(request({}))).toBe('unknown');
  });
});

describe('fixed-window counter', () => {
  beforeEach(() => {
    query.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows a request under the limit and prunes old windows', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ hits: 3 }] });

    const result = await consumeRateLimit('login:abc', { limit: 5, windowSeconds: 60 });

    expect(result).toEqual({ allowed: true });
    expect(query).toHaveBeenCalledTimes(2);
    expect(String(query.mock.calls[0]?.[0])).toContain('delete from ops.rate_limit_counters');
  });

  it('refuses once the window is over the limit and reports the wait', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ hits: 6 }] });

    const result = await consumeRateLimit('login:abc', { limit: 5, windowSeconds: 60 });

    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.retryAfterSeconds).toBeGreaterThanOrEqual(1);
      expect(result.retryAfterSeconds).toBeLessThanOrEqual(60);
    }
  });

  it('fails open when the counter store is unreachable', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    query.mockRejectedValueOnce(new Error('connection refused'));

    const result = await consumeRateLimit('login:abc', { limit: 5, windowSeconds: 60 });

    expect(result).toEqual({ allowed: true });
    expect(logged).toHaveBeenCalled();
  });

  it('answers the first refusal across subjects with 429 and Retry-After', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ hits: 1 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ hits: 99 }] });

    const response = await enforceRateLimit(
      [
        { namespace: 'login:ip', subject: '203.0.113.7' },
        { namespace: 'login:account', subject: 'learner@example.com' },
      ],
      { limit: 5, windowSeconds: 900 },
    );

    expect(response?.status).toBe(429);
    expect(response?.headers.get('Retry-After')).toBeTruthy();
  });

  it('returns null when every subject may proceed', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ hits: 1 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ hits: 2 }] });

    const response = await enforceRateLimit([{ namespace: 'lesson', subject: 'a' }, { namespace: 'lesson', subject: 'b' }], {
      limit: 240,
      windowSeconds: 60,
    });

    expect(response).toBeNull();
  });
});
