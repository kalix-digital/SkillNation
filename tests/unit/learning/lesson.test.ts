import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/learning/adapters/postgres-learning-repository', () => ({
  postgresLearningRepository: {
    checkAccess: vi.fn(),
    lesson: vi.fn(),
    resourceFile: vi.fn(),
    complete: vi.fn(),
    savePosition: vi.fn(),
  },
}));

const { postgresLearningRepository } = await import(
  '@/modules/learning/adapters/postgres-learning-repository'
);
const { completeLesson, getLesson, isUuid, saveLessonPosition } = await import(
  '@/modules/learning/application/lesson'
);

const checkAccess = vi.mocked(postgresLearningRepository.checkAccess);
const lessonPayload = vi.mocked(postgresLearningRepository.lesson);
const complete = vi.mocked(postgresLearningRepository.complete);
const savePosition = vi.mocked(postgresLearningRepository.savePosition);

const ACCOUNT = 'account-1';
const COURSE = '33333333-3333-3333-3333-333333333333';
const LESSON = '55555555-5555-5555-5555-555555555555';

const payload = {
  lesson: {
    id: LESSON,
    title: 'Welcome',
    type: 'video',
    durationSeconds: 90,
    body: null,
    imageUrl: null,
    media: null,
    resources: [],
  },
  navigation: { previousLessonId: null, nextLessonId: null },
  progress: { completed: false, positionSeconds: 0 },
};

const update = {
  lessonId: LESSON,
  completedAt: '2026-11-17T10:00:00.000Z',
  progress: { completedLessons: 1, totalLessons: 4, percent: 25 },
};

describe('uuid guard', () => {
  it('accepts a canonical uuid in either case', () => {
    expect(isUuid(COURSE)).toBe(true);
    expect(isUuid(COURSE.toUpperCase())).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isUuid('course-1')).toBe(false);
    expect(isUuid('')).toBe(false);
    expect(isUuid(`${COURSE}0`)).toBe(false);
  });
});

describe('lesson access gating (SN-API-023, SN-API-001 s4.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lessonPayload.mockResolvedValue(payload);
  });

  it('refuses malformed ids without touching the database', async () => {
    await expect(getLesson(ACCOUNT, 'course-1', LESSON)).resolves.toEqual({
      ok: false,
      code: 'lesson_not_found',
    });
    await expect(getLesson(ACCOUNT, COURSE, 'lesson-1')).resolves.toEqual({
      ok: false,
      code: 'lesson_not_found',
    });
    expect(checkAccess).not.toHaveBeenCalled();
  });

  it.each(['lesson_not_found', 'preview_not_available', 'entitlement_required'] as const)(
    'passes the %s refusal through so 403 is never reported as 404',
    async (code) => {
      checkAccess.mockResolvedValue({ allowed: false, code });
      await expect(getLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({ ok: false, code });
      expect(lessonPayload).not.toHaveBeenCalled();
    },
  );

  it('returns the payload for an entitled learner', async () => {
    checkAccess.mockResolvedValue({ allowed: true, entitled: true });
    await expect(getLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({ ok: true, payload });
    expect(checkAccess).toHaveBeenCalledWith(ACCOUNT, COURSE, LESSON);
  });

  it('returns preview access for a learner without an entitlement', async () => {
    checkAccess.mockResolvedValue({ allowed: true, entitled: false });
    await expect(getLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({ ok: true, payload });
  });

  it('answers lesson_not_found when the payload is gone between check and read', async () => {
    checkAccess.mockResolvedValue({ allowed: true, entitled: true });
    lessonPayload.mockResolvedValue(null);
    await expect(getLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({
      ok: false,
      code: 'lesson_not_found',
    });
  });
});

describe('completing a lesson (SN-API-024)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    complete.mockResolvedValue(update);
  });

  it('requires an entitlement: preview access cannot record progress (SN-SEC-003 s6.3)', async () => {
    checkAccess.mockResolvedValue({ allowed: true, entitled: false });
    await expect(completeLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({
      ok: false,
      code: 'entitlement_required',
    });
    expect(complete).not.toHaveBeenCalled();
  });

  it('records completion for an entitled learner', async () => {
    checkAccess.mockResolvedValue({ allowed: true, entitled: true });
    await expect(completeLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({ ok: true, update });
    expect(complete).toHaveBeenCalledWith(ACCOUNT, COURSE, LESSON);
  });

  it('refuses malformed ids', async () => {
    await expect(completeLesson(ACCOUNT, COURSE, 'nope')).resolves.toEqual({
      ok: false,
      code: 'lesson_not_found',
    });
    expect(checkAccess).not.toHaveBeenCalled();
  });

  it('passes an access refusal through', async () => {
    checkAccess.mockResolvedValue({ allowed: false, code: 'preview_not_available' });
    await expect(completeLesson(ACCOUNT, COURSE, LESSON)).resolves.toEqual({
      ok: false,
      code: 'preview_not_available',
    });
  });
});

describe('saving playback position (SN-API-025)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkAccess.mockResolvedValue({ allowed: true, entitled: true });
    savePosition.mockResolvedValue({ positionSeconds: 42 });
  });

  it.each([-1, 86_401, Number.NaN, Number.POSITIVE_INFINITY, '42', null, undefined])(
    'refuses position %j before any lookup',
    async (value) => {
      await expect(
        saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: value }),
      ).resolves.toEqual({ ok: false, field: 'positionSeconds', code: 'validation_failed' });
      expect(checkAccess).not.toHaveBeenCalled();
    },
  );

  it('accepts the boundary values and floors fractions', async () => {
    await saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: 0 });
    await saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: 86_400 });
    await saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: 41.9 });

    expect(savePosition).toHaveBeenNthCalledWith(1, ACCOUNT, COURSE, LESSON, 0);
    expect(savePosition).toHaveBeenNthCalledWith(2, ACCOUNT, COURSE, LESSON, 86_400);
    expect(savePosition).toHaveBeenNthCalledWith(3, ACCOUNT, COURSE, LESSON, 41);
  });

  it('returns the stored position', async () => {
    await expect(
      saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: 42 }),
    ).resolves.toEqual({ ok: true, positionSeconds: 42 });
  });

  it('requires an entitlement, like completion', async () => {
    checkAccess.mockResolvedValue({ allowed: true, entitled: false });
    await expect(
      saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: 10 }),
    ).resolves.toEqual({ ok: false, code: 'entitlement_required' });
    expect(savePosition).not.toHaveBeenCalled();
  });

  it('refuses malformed ids after validating the body', async () => {
    await expect(
      saveLessonPosition(ACCOUNT, 'course-1', LESSON, { positionSeconds: 10 }),
    ).resolves.toEqual({ ok: false, code: 'lesson_not_found' });
    expect(checkAccess).not.toHaveBeenCalled();
  });

  it('passes an access refusal through', async () => {
    checkAccess.mockResolvedValue({ allowed: false, code: 'lesson_not_found' });
    await expect(
      saveLessonPosition(ACCOUNT, COURSE, LESSON, { positionSeconds: 10 }),
    ).resolves.toEqual({ ok: false, code: 'lesson_not_found' });
  });
});
