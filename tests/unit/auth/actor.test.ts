import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ readAs: vi.fn() }));
vi.mock('@/lib/auth/supabase', () => ({ getUser: vi.fn() }));
vi.mock('@/lib/auth/resolve-session', () => ({ resolveSession: vi.fn() }));

const { readAs } = await import('@/lib/db');
const { getUser } = await import('@/lib/auth/supabase');
const { resolveSession } = await import('@/lib/auth/resolve-session');
const { getActor } = await import('@/lib/auth/actor');

const readAsMock = vi.mocked(readAs);
const getUserMock = vi.mocked(getUser);
const resolve = vi.mocked(resolveSession);

const activeRow = {
  display_name: 'Ada',
  bio: null,
  locale: 'en-NG',
  country_code: 'NG',
  timezone: 'Africa/Lagos',
  status: 'active',
  roles: ['moderator'],
  instructor_status: 'approved' as const,
  email_verified_at: new Date('2026-01-01T00:00:00Z'),
  date_of_birth: null,
};

let rows: (typeof activeRow)[];
let subjects: (string | undefined)[];

const query = vi.fn(async () => ({ rows }));

beforeEach(() => {
  vi.clearAllMocks();
  rows = [activeRow];
  subjects = [];
  readAsMock.mockImplementation(((_scope: string, run: (client: unknown) => Promise<unknown>, subject?: string) => {
    subjects.push(subject);
    return run({ query });
  }) as unknown as typeof readAs);
});

describe('getActor with the session helper (SN-ADR-026 s3, s5)', () => {
  it('returns null without touching the database when there is no session', async () => {
    resolve.mockResolvedValue({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });

    await expect(getActor(new Request('https://app.test/'))).resolves.toBeNull();
    expect(readAsMock).not.toHaveBeenCalled();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it('takes identity from a refresh without a second provider call', async () => {
    resolve.mockResolvedValue({
      ok: true,
      value: {
        accessToken: 'fresh-token',
        refreshToken: 'rotated-refresh-token',
        expiresIn: 900,
        refreshed: true,
        identity: { userId: 'account-1', email: 'ada@example.test' },
      },
    });

    const actor = await getActor(new Request('https://app.test/'));

    expect(getUserMock).not.toHaveBeenCalled();
    expect(subjects).toEqual(['account-1']);
    expect(actor).toMatchObject({
      id: 'account-1',
      email: 'ada@example.test',
      accessToken: 'fresh-token',
      roles: ['moderator'],
      instructorStatus: 'approved',
      countryCode: 'NG',
      timezone: 'Africa/Lagos',
      emailVerified: true,
    });
  });

  it('verifies a cached token before using its subject for row-level security', async () => {
    resolve.mockResolvedValue({
      ok: true,
      value: {
        accessToken: 'cached-token',
        refreshToken: 'refresh-token',
        expiresIn: 600,
        refreshed: false,
        identity: null,
      },
    });
    getUserMock.mockResolvedValue({
      ok: true,
      value: { id: 'account-2', email: 'cached@example.test' },
    });

    const actor = await getActor(new Request('https://app.test/'));

    expect(getUserMock).toHaveBeenCalledTimes(1);
    expect(getUserMock).toHaveBeenCalledWith('cached-token');
    expect(subjects).toEqual(['account-2']);
    expect(actor).toMatchObject({ id: 'account-2', email: 'cached@example.test' });
  });

  it('refuses a cached token the provider will not confirm', async () => {
    resolve.mockResolvedValue({
      ok: true,
      value: {
        accessToken: 'cached-token',
        refreshToken: 'refresh-token',
        expiresIn: 600,
        refreshed: false,
        identity: null,
      },
    });
    getUserMock.mockResolvedValue({
      ok: false,
      error: { status: 401, code: 'unauthenticated', message: 'Session expired.' },
    });

    await expect(getActor(new Request('https://app.test/'))).resolves.toBeNull();
    expect(readAsMock).not.toHaveBeenCalled();
  });

  it('refuses a cached token when the provider is unreachable', async () => {
    resolve.mockResolvedValue({
      ok: true,
      value: {
        accessToken: 'cached-token',
        refreshToken: 'refresh-token',
        expiresIn: 600,
        refreshed: false,
        identity: null,
      },
    });
    getUserMock.mockRejectedValue(new Error('socket hang up'));

    await expect(getActor(new Request('https://app.test/'))).resolves.toBeNull();
    expect(readAsMock).not.toHaveBeenCalled();
  });

  it('refuses a suspended account even with a valid token', async () => {
    resolve.mockResolvedValue({
      ok: true,
      value: {
        accessToken: 'fresh-token',
        refreshToken: 'refresh-token',
        expiresIn: 900,
        refreshed: true,
        identity: { userId: 'account-3', email: 'suspended@example.test' },
      },
    });
    rows = [{ ...activeRow, status: 'suspended' }];

    await expect(getActor(new Request('https://app.test/'))).resolves.toBeNull();
  });
});
