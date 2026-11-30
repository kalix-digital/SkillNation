import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/moderation/adapters/postgres-moderation-repository', () => ({
  postgresModerationRepository: {
    submit: vi.fn(),
    decide: vi.fn(),
    review: vi.fn(),
    queue: vi.fn(),
    history: vi.fn(),
  },
}));

const { postgresModerationRepository } = await import(
  '@/modules/moderation/adapters/postgres-moderation-repository'
);
const { submitCourse } = await import('@/modules/moderation/application/submit-course');
const { decideCourse } = await import('@/modules/moderation/application/decide-course');
const { getCourseReview, getModerationHistory, listCourseReviewQueue } = await import(
  '@/modules/moderation/application/review'
);

const submit = vi.mocked(postgresModerationRepository.submit);
const decide = vi.mocked(postgresModerationRepository.decide);
const review = vi.mocked(postgresModerationRepository.review);
const queue = vi.mocked(postgresModerationRepository.queue);
const history = vi.mocked(postgresModerationRepository.history);

const ACTOR = '11111111-1111-4111-8111-111111111111';
const COURSE = '22222222-2222-4222-8222-222222222222';

const STATE = {
  id: COURSE,
  lifecycle: 'submitted',
  moderation: 'pending',
  submittedAt: '2026-11-30T09:00:00.000Z',
};

describe('submission (SN-API-049, SN-FS-CM-F13)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers not_found for a malformed id without asking the database', async () => {
    await expect(submitCourse(ACTOR, 'not-a-uuid')).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That course does not exist.',
    });
    expect(submit).not.toHaveBeenCalled();
  });

  it('returns the review state the function wrote', async () => {
    submit.mockResolvedValue({ status: 'ok', course: STATE });
    await expect(submitCourse(ACTOR, COURSE)).resolves.toEqual({ ok: true, course: STATE });
    expect(submit).toHaveBeenCalledWith(ACTOR, COURSE);
  });

  it('names the checklist item that blocked the submission', async () => {
    submit.mockResolvedValue({ status: 'not_ready', field: 'thumbnail' });
    const outcome = await submitCourse(ACTOR, COURSE);
    expect(outcome).toMatchObject({ ok: false, code: 'not_ready' });
    if (!outcome.ok && outcome.code === 'not_ready') {
      expect(outcome.fields).toHaveProperty('thumbnail');
    }
  });

  it.each([
    ['forbidden', 'forbidden', 'You cannot submit this course.'],
    ['not_found', 'not_found', 'That course does not exist.'],
    ['invalid_state', 'invalid_state', 'Only a draft course can be submitted.'],
    ['unauthenticated', 'unauthenticated', 'Sign in to continue.'],
  ] as const)('maps %s', async (status, code, message) => {
    submit.mockResolvedValue({ status } as never);
    await expect(submitCourse(ACTOR, COURSE)).resolves.toEqual({ ok: false, code, message });
  });
});

describe('decisions (SN-API-104, SN-FS-CM-F14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers not_found for a malformed id without asking the database', async () => {
    await expect(decideCourse(ACTOR, 'x', { decision: 'approve' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That course does not exist.',
    });
    expect(decide).not.toHaveBeenCalled();
  });

  it('refuses an unknown decision', async () => {
    const outcome = await decideCourse(ACTOR, COURSE, { decision: 'maybe' });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('decision');
    }
    expect(decide).not.toHaveBeenCalled();
  });

  it.each([
    ['reject', 'too short'],
    ['request_changes', '   '],
    ['reject', 'x'.repeat(1001)],
  ] as const)('requires a 10–1000 character reason for %s', async (decision, reason) => {
    const outcome = await decideCourse(ACTOR, COURSE, { decision, reason });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('reason');
    }
    expect(decide).not.toHaveBeenCalled();
  });

  it('refuses a reason on approval (D6)', async () => {
    const outcome = await decideCourse(ACTOR, COURSE, { decision: 'approve', reason: 'Looks good to me' });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(decide).not.toHaveBeenCalled();
  });

  it('approves without a reason and passes a correlation id into the audit path', async () => {
    decide.mockResolvedValue({ status: 'ok', course: { ...STATE, moderation: 'approved' } });
    const outcome = await decideCourse(ACTOR, COURSE, { decision: 'approve' });
    expect(outcome).toMatchObject({ ok: true, decision: 'approve', reason: null });
    const [, id, decision, reason, correlation] = decide.mock.calls[0]!;
    expect([id, decision, reason]).toEqual([COURSE, 'approve', null]);
    expect(correlation).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('trims the reason it sends and returns it with the outcome', async () => {
    decide.mockResolvedValue({ status: 'ok', course: { ...STATE, lifecycle: 'draft', moderation: 'rejected' } });
    const outcome = await decideCourse(ACTOR, COURSE, {
      decision: 'reject',
      reason: '  The curriculum has no assessments.  ',
    });
    expect(decide.mock.calls[0]![3]).toBe('The curriculum has no assessments.');
    expect(outcome).toMatchObject({ ok: true, reason: 'The curriculum has no assessments.' });
  });

  it.each([
    ['forbidden', 'forbidden'],
    ['not_found', 'not_found'],
    ['invalid_state', 'invalid_state'],
    ['unauthenticated', 'unauthenticated'],
  ] as const)('maps %s', async (status, code) => {
    decide.mockResolvedValue({ status } as never);
    await expect(decideCourse(ACTOR, COURSE, { decision: 'approve' })).resolves.toMatchObject({
      ok: false,
      code,
    });
  });

  it('carries a field the function rejected', async () => {
    decide.mockResolvedValue({ status: 'validation_failed', field: 'reason' });
    const outcome = await decideCourse(ACTOR, COURSE, { decision: 'approve' });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('reason');
    }
  });
});

describe('review reads (SN-FS-ADM-F30, SN-CMS-001 §5.6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers null for a malformed course id without asking the database', async () => {
    await expect(getCourseReview(ACTOR, 'nope')).resolves.toBeNull();
    expect(review).not.toHaveBeenCalled();
  });

  it('returns the review state with the last decision', async () => {
    const state = {
      ...STATE,
      lifecycle: 'draft',
      moderation: 'changes_requested',
      submittedAt: null,
      lastDecision: {
        decision: 'request_changes' as const,
        reason: 'The curriculum needs an assessment.',
        decidedAt: '2026-11-30T10:00:00.000Z',
      },
    };
    review.mockResolvedValue(state);
    await expect(getCourseReview(ACTOR, COURSE)).resolves.toEqual(state);
    expect(review).toHaveBeenCalledWith(ACTOR, COURSE);
  });

  it('answers null when the course is not visible to the caller', async () => {
    review.mockResolvedValue(null);
    await expect(getCourseReview(ACTOR, COURSE)).resolves.toBeNull();
  });

  it('answers an empty history for a malformed course id without asking the database', async () => {
    await expect(getModerationHistory(ACTOR, 'not-a-uuid')).resolves.toEqual([]);
    expect(history).not.toHaveBeenCalled();
  });

  it('returns every decision on the course, newest first', async () => {
    const entries = [
      {
        decision: 'approve' as const,
        reason: null,
        decidedAt: '2026-11-30T12:00:00.000Z',
      },
      {
        decision: 'request_changes' as const,
        reason: 'Add an assessment to chapter two.',
        decidedAt: '2026-11-29T09:00:00.000Z',
      },
    ];
    history.mockResolvedValue(entries);
    await expect(getModerationHistory(ACTOR, COURSE)).resolves.toEqual(entries);
    expect(history).toHaveBeenCalledWith(ACTOR, COURSE);
  });

  it('returns the queue for the reviewer', async () => {
    const rows = [
      {
        id: COURSE,
        slug: 'a-course',
        title: 'A Course',
        owner: 'Instructor Two',
        submittedAt: '2026-11-30T09:00:00.000Z',
        ageHours: 4,
        chapters: [{ title: 'Start', lessons: 3 }],
        priorDecisions: [],
      },
    ];
    queue.mockResolvedValue(rows);
    await expect(listCourseReviewQueue(ACTOR)).resolves.toEqual(rows);
    expect(queue).toHaveBeenCalledWith(ACTOR);
  });
});
