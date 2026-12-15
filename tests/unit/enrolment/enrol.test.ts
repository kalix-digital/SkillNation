import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/enrolment/adapters/postgres-enrolment-repository', () => ({
  postgresEnrolmentRepository: {
    enrol: vi.fn(),
    progressFor: vi.fn(),
    list: vi.fn(),
    detail: vi.fn(),
    exists: vi.fn(),
    entitled: vi.fn(),
    dailyActivity: vi.fn(),
  },
}));

const { postgresEnrolmentRepository } = await import(
  '@/modules/enrolment/adapters/postgres-enrolment-repository'
);
const { enrolInCourse } = await import('@/modules/enrolment/application/enrol');
const { listMyEnrolments, getMyEnrolment, hasEntitlement, getDailyActivity } = await import(
  '@/modules/enrolment/application/list-enrolments'
);

const enrol = vi.mocked(postgresEnrolmentRepository.enrol);
const progressFor = vi.mocked(postgresEnrolmentRepository.progressFor);
const list = vi.mocked(postgresEnrolmentRepository.list);
const detail = vi.mocked(postgresEnrolmentRepository.detail);
const entitled = vi.mocked(postgresEnrolmentRepository.entitled);
const dailyActivity = vi.mocked(postgresEnrolmentRepository.dailyActivity);

const ACCOUNT = 'account-1';
const COURSE = '33333333-3333-3333-3333-333333333333';
const PROGRESS = { completedLessons: 2, totalLessons: 8, percent: 25 };

describe('enrolment refusals (SN-API-020, SN-FS-SM-F02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    [{ status: 'missing' }, 'course_not_found'],
    [{ status: 'unpublished', courseId: COURSE }, 'course_not_published'],
    [{ status: 'inactive_account' }, 'account_inactive'],
    [{ status: 'email_unverified' }, 'email_unverified'],
    [{ status: 'not_free', courseId: COURSE }, 'entitlement_required'],
  ] as const)('maps %j to %s', async (lookup, code) => {
    enrol.mockResolvedValue(lookup);
    await expect(enrolInCourse(ACCOUNT, 'learning-typescript')).resolves.toEqual({ ok: false, code });
    expect(progressFor).not.toHaveBeenCalled();
  });
});

describe('successful enrolment (SN-FS-SM s7 idempotency)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    progressFor.mockResolvedValue(PROGRESS);
  });

  it('returns the free entitlement and current progress', async () => {
    enrol.mockResolvedValue({
      status: 'ok',
      courseId: COURSE,
      enrolmentId: 'enrolment-1',
      entitlementId: 'entitlement-1',
      source: 'free',
      alreadyEnrolled: false,
    });

    await expect(enrolInCourse(ACCOUNT, 'learning-typescript')).resolves.toEqual({
      ok: true,
      enrolmentId: 'enrolment-1',
      courseId: COURSE,
      entitlement: { id: 'entitlement-1', source: 'free', revokedAt: null },
      progress: PROGRESS,
      alreadyEnrolled: false,
    });
    expect(progressFor).toHaveBeenCalledWith(ACCOUNT, COURSE);
  });

  it('returns the existing enrolment instead of a conflict on a second call', async () => {
    enrol.mockResolvedValue({
      status: 'ok',
      courseId: COURSE,
      enrolmentId: 'enrolment-1',
      entitlementId: 'entitlement-1',
      source: 'free',
      alreadyEnrolled: true,
    });

    const result = await enrolInCourse(ACCOUNT, 'learning-typescript');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.alreadyEnrolled).toBe(true);
  });

  it('uses the injected repository rather than the default adapter', async () => {
    const injected = {
      enrol: vi.fn().mockResolvedValue({
        status: 'ok',
        courseId: COURSE,
        enrolmentId: 'e',
        entitlementId: 't',
        source: 'free',
        alreadyEnrolled: false,
      }),
      progressFor: vi.fn().mockResolvedValue(PROGRESS),
      list: vi.fn(),
      detail: vi.fn(),
      exists: vi.fn(),
      entitled: vi.fn(),
      dailyActivity: vi.fn(),
    };

    await enrolInCourse(ACCOUNT, 'learning-typescript', injected);
    expect(injected.enrol).toHaveBeenCalledWith(ACCOUNT, 'learning-typescript');
    expect(enrol).not.toHaveBeenCalled();
  });
});

describe('a paid entitlement opens the paid course (P11-1 slice E)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    progressFor.mockResolvedValue(PROGRESS);
  });

  it('keeps the purchase source on the entitlement the enrolment opens with', async () => {
    enrol.mockResolvedValue({
      status: 'ok',
      courseId: COURSE,
      enrolmentId: 'enrolment-1',
      entitlementId: 'entitlement-1',
      source: 'purchase',
      alreadyEnrolled: false,
    });

    await expect(enrolInCourse(ACCOUNT, 'paid-course')).resolves.toMatchObject({
      ok: true,
      entitlement: { id: 'entitlement-1', source: 'purchase' },
    });
  });

  it('reads whether a live entitlement unlocks the course', async () => {
    entitled.mockResolvedValue(true);

    await expect(hasEntitlement(ACCOUNT, COURSE)).resolves.toBe(true);
    expect(entitled).toHaveBeenCalledWith(ACCOUNT, COURSE);
  });
});

describe('enrolment lists (SN-API-021, SN-API-022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.mockResolvedValue({ items: [], nextCursor: null });
  });

  it('defaults to 20 per page', async () => {
    await listMyEnrolments(ACCOUNT);
    expect(list).toHaveBeenCalledWith(ACCOUNT, 20, null);
  });

  it.each(['0', '51', '-2', '1.5', 'lots'])('refuses limit %j', async (limit) => {
    await expect(listMyEnrolments(ACCOUNT, { limit })).resolves.toEqual({
      result: { items: [], nextCursor: null },
      error: { field: 'limit', message: 'Use 1–50.' },
    });
    expect(list).not.toHaveBeenCalled();
  });

  it('passes a page size and cursor through', async () => {
    await listMyEnrolments(ACCOUNT, { limit: '50', cursor: 'abc' });
    expect(list).toHaveBeenCalledWith(ACCOUNT, 50, 'abc');
  });

  it('returns the detail for one course', async () => {
    detail.mockResolvedValue(null);
    await expect(getMyEnrolment(ACCOUNT, COURSE)).resolves.toBeNull();
    expect(detail).toHaveBeenCalledWith(ACCOUNT, COURSE);
  });

  it('clamps the daily activity window to 7..366 days (P8-46)', async () => {
    dailyActivity.mockResolvedValue([{ day: '2026-12-16', completedLessons: 2 }]);
    await expect(getDailyActivity(ACCOUNT, 30)).resolves.toEqual([
      { day: '2026-12-16', completedLessons: 2 },
    ]);
    expect(dailyActivity).toHaveBeenCalledWith(ACCOUNT, 30);

    await getDailyActivity(ACCOUNT, 1);
    expect(dailyActivity).toHaveBeenLastCalledWith(ACCOUNT, 7);

    await getDailyActivity(ACCOUNT, 9999);
    expect(dailyActivity).toHaveBeenLastCalledWith(ACCOUNT, 366);
  });
});
