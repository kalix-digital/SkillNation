import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The catalogue search limit at the route boundary (P3-4, SN-API-001 s5).
 *
 * `tests/unit/lib/rate-limit.test.ts` proves the fixed-window counter; this proves that
 * `GET /api/v1/courses` applies it under the `course-search` namespace and answers the documented
 * 429 with `Retry-After` before it touches the catalogue.
 */

const query = vi.fn();

vi.mock('@/lib/db', () => ({
  getPool: () => ({ query }),
}));

vi.mock('@/modules/catalogue', () => ({
  listCourses: vi.fn(),
}));

const { listCourses } = await import('@/modules/catalogue');
const { GET } = await import('@/app/api/v1/courses/route');

const listCoursesMock = vi.mocked(listCourses);

function request(path = '/api/v1/courses?search=typescript'): Request {
  return new Request(`https://skillnation.test${path}`, {
    headers: { 'x-forwarded-for': '203.0.113.7' },
  });
}

describe('course search rate limit (P3-4, SN-API-001 s5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listCoursesMock.mockResolvedValue({ result: { items: [], nextCursor: null } });
  });

  it('answers 429 with Retry-After once the window is over 120 requests', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ hits: 121 }] });

    const response = await GET(request());

    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('rate_limited');
  });

  it('counts the caller under the course-search namespace without storing the address', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ hits: 1 }] });

    await GET(request());

    const bucket = query.mock.calls[1]?.[1]?.[0] as string;
    expect(bucket.startsWith('course-search:')).toBe(true);
    expect(bucket).not.toContain('203.0.113.7');
  });

  it('does not reach the catalogue when the limit refuses the request', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ hits: 500 }] });

    await GET(request());

    expect(listCoursesMock).not.toHaveBeenCalled();
  });

  it('lists courses while the caller is inside the limit', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ hits: 120 }] });

    const response = await GET(request());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: [],
      page: { nextCursor: null, hasMore: false },
    });
    expect(listCoursesMock).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'typescript' }),
    );
  });
});
