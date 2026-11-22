import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedSession } from '@/lib/auth/resolve-session';

vi.mock('@/lib/auth/resolve-session', () => ({
  resolveSession: vi.fn(),
  refreshResolvedSession: vi.fn(),
}));

const { resolveSession, refreshResolvedSession } = await import('@/lib/auth/resolve-session');
const { readLessonStateless, statelessReadEnabled } = await import(
  '@/modules/learning/adapters/postgrest-lesson-read'
);

const resolve = vi.mocked(resolveSession);
const refreshResolved = vi.mocked(refreshResolvedSession);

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

function cached(overrides: Partial<ResolvedSession> = {}): ResolvedSession {
  return {
    accessToken: 'cached-token',
    refreshToken: 'refresh-token',
    expiresIn: 600,
    refreshed: false,
    identity: null,
    ...overrides,
  };
}

function refreshed(overrides: Partial<ResolvedSession> = {}): ResolvedSession {
  return {
    accessToken: 'fresh-token',
    refreshToken: 'rotated-refresh-token',
    expiresIn: 900,
    refreshed: true,
    identity: { userId: 'account-1', email: 'learner@example.test' },
    ...overrides,
  };
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co/';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  vi.stubGlobal('fetch', fetchMock);
  resolve.mockResolvedValue({ ok: true, value: cached() });
  refreshResolved.mockResolvedValue({ ok: true, value: refreshed() });
});

describe('stateless lesson read (SN-QG-001 s3.4a cont.)', () => {
  it('is off unless the flag selects it', () => {
    delete process.env.LESSON_READ_PATH;
    expect(statelessReadEnabled()).toBe(false);
    process.env.LESSON_READ_PATH = 'postgrest';
    expect(statelessReadEnabled()).toBe(true);
    delete process.env.LESSON_READ_PATH;
  });

  it('refuses a request with no session without calling anything', async () => {
    resolve.mockResolvedValue({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });

    await expect(
      readLessonStateless(new Request('https://app.test/'), COURSE, LESSON),
    ).resolves.toEqual({
      result: { status: 401, code: 'unauthenticated' },
      session: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refreshResolved).not.toHaveBeenCalled();
  });

  it('spends no provider call on a cached token the function accepts', async () => {
    fetchMock.mockResolvedValue(
      reply({ status: 200, entitled: true, row, progress: { completed: false } }),
    );

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(refreshResolved).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer cached-token');
    // Nothing to write back: the cookies the browser sent are the ones still in use.
    expect(read.session).toBeNull();
    expect(read.result.status).toBe(200);
  });

  it('writes both cookies back after a refresh', async () => {
    resolve.mockResolvedValue({ ok: true, value: refreshed() });
    fetchMock.mockResolvedValue(
      reply({ status: 200, entitled: false, row, progress: {} }),
    );

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer fresh-token');
    expect(read.session).toEqual({ action: 'refresh', value: refreshed() });
  });

  it('refreshes once and retries once when a cached token is refused', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({ status: 401, code: 'unauthenticated' }, 401))
      .mockResolvedValueOnce(
        reply({
          status: 200,
          entitled: true,
          row,
          navigation: { previousLessonId: null, nextLessonId: 'lesson-2' },
          progress: { completed: true, positionSeconds: 42 },
        }),
      );

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(refreshResolved).toHaveBeenCalledTimes(1);
    expect(refreshResolved).toHaveBeenCalledWith('refresh-token');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [, first] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, second] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((first.headers as Record<string, string>).Authorization).toBe('Bearer cached-token');
    expect((second.headers as Record<string, string>).Authorization).toBe('Bearer fresh-token');

    expect(read.result).toEqual({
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
    expect(read.session).toEqual({ action: 'refresh', value: refreshed() });
  });

  it('drops sn_at when the retry is refused too', async () => {
    // A factory, not one Response: a body can only be read once, and this test answers twice.
    fetchMock.mockImplementation(async () => reply({ status: 401, code: 'unauthenticated' }, 401));

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(refreshResolved).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(read.result).toEqual({ status: 401, code: 'unauthenticated' });
    expect(read.session).toEqual({ action: 'clear-access' });
  });

  it('does not refresh a token the provider has just issued', async () => {
    resolve.mockResolvedValue({ ok: true, value: refreshed() });
    fetchMock.mockResolvedValue(reply({ status: 401, code: 'unauthenticated' }, 401));

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(refreshResolved).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(read.result).toEqual({ status: 401, code: 'unauthenticated' });
    expect(read.session).toEqual({ action: 'refresh', value: refreshed() });
  });

  it('drops sn_at when the refresh itself fails', async () => {
    fetchMock.mockResolvedValue(reply({ status: 401, code: 'unauthenticated' }, 401));
    refreshResolved.mockResolvedValue({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(read.result).toEqual({ status: 401, code: 'unauthenticated' });
    expect(read.session).toEqual({ action: 'clear-access' });
  });

  it('keeps a refusal code distinct from a missing lesson', async () => {
    fetchMock.mockResolvedValueOnce(reply({ status: 403, code: 'entitlement_required' }));
    await expect(
      readLessonStateless(new Request('https://app.test/'), COURSE, LESSON),
    ).resolves.toEqual({
      result: { status: 403, code: 'entitlement_required' },
      session: null,
    });

    fetchMock.mockResolvedValueOnce(reply({ status: 404, code: 'lesson_not_found' }));
    await expect(
      readLessonStateless(new Request('https://app.test/'), COURSE, LESSON),
    ).resolves.toEqual({
      result: { status: 404, code: 'lesson_not_found' },
      session: null,
    });
  });

  it('passes the rate limit through with its retry window', async () => {
    fetchMock.mockResolvedValue(reply({ status: 429, code: 'rate_limited', retryAfter: 37 }));
    await expect(
      readLessonStateless(new Request('https://app.test/'), COURSE, LESSON),
    ).resolves.toEqual({
      result: { status: 429, code: 'rate_limited', retryAfter: 37 },
      session: null,
    });
  });

  it('retries a saturated PostgREST instead of failing the request', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({ message: 'pool exhausted' }, 503))
      .mockResolvedValueOnce(reply({ status: 200, entitled: false, row, progress: {} }));

    const read = await readLessonStateless(new Request('https://app.test/'), COURSE, LESSON);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(read.result.status).toBe(200);
  });
});
