import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/session', () => ({ readRefreshToken: vi.fn() }));
vi.mock('@/lib/auth/supabase', () => ({ refreshSession: vi.fn() }));

const { readRefreshToken } = await import('@/lib/auth/session');
const { refreshSession } = await import('@/lib/auth/supabase');
const { readLessonStateless, statelessReadEnabled } = await import(
  '@/modules/learning/adapters/postgrest-lesson-read'
);

const readToken = vi.mocked(readRefreshToken);
const refresh = vi.mocked(refreshSession);

const COURSE = '33333333-3333-3333-3333-333333333333';
const LESSON = '55555555-5555-5555-5555-555555555555';

const row = {
  id: LESSON,
  title: 'Welcome',
  lesson_type: 'video',
  duration_seconds: 90,
  body_markdown: null,
  media_asset_id: 'asset-1',
  media_source: 'youtube',
  image_path: null,
  resource_name: null,
  position: 1,
  chapter_position: 2,
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co/';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  vi.stubGlobal('fetch', fetchMock);
  readToken.mockReturnValue('refresh-token');
  refresh.mockResolvedValue({
    ok: true,
    value: {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresIn: 3600,
      userId: 'account-1',
      email: 'learner@example.test',
    },
  });
});

describe('stateless lesson read (SN-QG-001 s3.4a cont.)', () => {
  it('is off unless the flag selects it', () => {
    delete process.env.LESSON_READ_PATH;
    expect(statelessReadEnabled()).toBe(false);
    process.env.LESSON_READ_PATH = 'postgrest';
    expect(statelessReadEnabled()).toBe(true);
    delete process.env.LESSON_READ_PATH;
  });

  it('refuses a request with no session cookie without calling the provider', async () => {
    readToken.mockReturnValue(null);
    await expect(readLessonStateless(new Request('https://app.test/'), COURSE, LESSON)).resolves.toEqual({
      status: 401,
      code: 'unauthenticated',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats a failed refresh as unauthenticated', async () => {
    refresh.mockResolvedValue({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });
    await expect(readLessonStateless(new Request('https://app.test/'), COURSE, LESSON)).resolves.toEqual({
      status: 401,
      code: 'unauthenticated',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the function with the session token and maps the payload', async () => {
    fetchMock.mockResolvedValue(
      reply({
        status: 200,
        entitled: true,
        row,
        navigation: { previousLessonId: null, nextLessonId: 'lesson-2' },
        progress: { completed: true, positionSeconds: 42 },
      }),
    );

    const result = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://project.supabase.co/rest/v1/rpc/lesson_read');
    expect(JSON.parse(String(init.body))).toEqual({ p_course: COURSE, p_lesson: LESSON });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-token');
    expect(init.cache).toBe('no-store');

    expect(result).toEqual({
      status: 200,
      entitled: true,
      payload: {
        lesson: {
          id: LESSON,
          title: 'Welcome',
          type: 'video',
          durationSeconds: 90,
          body: null,
          imageUrl: null,
          media: {
            provider: 'youtube',
            playbackUrl:
              'https://www.youtube-nocookie.com/embed/asset-1?rel=0&modestbranding=1&enablejsapi=1',
            expiresAt: null,
          },
          resources: [],
        },
        navigation: { previousLessonId: null, nextLessonId: 'lesson-2' },
        progress: { completed: true, positionSeconds: 42 },
      },
    });
  });

  it('keeps a refusal code distinct from a missing lesson', async () => {
    fetchMock.mockResolvedValueOnce(reply({ status: 403, code: 'entitlement_required' }));
    await expect(readLessonStateless(new Request('https://app.test/'), COURSE, LESSON)).resolves.toEqual({
      status: 403,
      code: 'entitlement_required',
    });

    fetchMock.mockResolvedValueOnce(reply({ status: 404, code: 'lesson_not_found' }));
    await expect(readLessonStateless(new Request('https://app.test/'), COURSE, LESSON)).resolves.toEqual({
      status: 404,
      code: 'lesson_not_found',
    });
  });

  it('passes the rate limit through with its retry window', async () => {
    fetchMock.mockResolvedValue(reply({ status: 429, code: 'rate_limited', retryAfter: 37 }));
    await expect(readLessonStateless(new Request('https://app.test/'), COURSE, LESSON)).resolves.toEqual({
      status: 429,
      code: 'rate_limited',
      retryAfter: 37,
    });
  });

  it('retries a saturated PostgREST instead of failing the request', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({ message: 'pool exhausted' }, 503))
      .mockResolvedValueOnce(reply({ status: 200, entitled: false, row, progress: {} }));

    const result = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.status).toBe(200);
  });
});
