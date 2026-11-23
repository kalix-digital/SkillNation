import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getOwnedCourses, getMyAnalytics, listOwnStudents } = await import(
  '@/modules/instructor/application/dashboard'
);

const ACTOR = 'account-2';

const COURSE = {
  id: '00000000-0000-0000-0000-0000000000c1',
  slug: 'paid-course',
  title: 'Paid Course',
  lifecycle: 'published',
  moderation: 'approved',
  publishedAt: '2026-11-20T09:00:00.000Z',
  updatedAt: '2026-11-22T09:00:00.000Z',
  lessons: 2,
  learners: 1,
  completions: 0,
  averagePercent: 50,
};

const ANALYTICS = {
  courses: 2,
  published: 1,
  learners: 1,
  completions: 0,
  averagePercent: 50,
};

const STUDENT = {
  courseId: COURSE.id,
  courseTitle: COURSE.title,
  learner: 'Learner One',
  percent: 50,
  enrolledAt: '2026-11-20T09:00:00.000Z',
  completedAt: null,
};

function repository() {
  return {
    myCourses: vi.fn().mockResolvedValue([COURSE]),
    myAnalytics: vi.fn().mockResolvedValue(ANALYTICS),
    myStudents: vi.fn().mockResolvedValue([STUDENT]),
  };
}

describe('instructor dashboard reads (SN-API-042, SN-API-051, SN-FS-IM-F10)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('returns the owned courses for the caller', async () => {
    await expect(getOwnedCourses(ACTOR, repo)).resolves.toEqual({ ok: true, value: [COURSE] });
    expect(repo.myCourses).toHaveBeenCalledWith(ACTOR);
  });

  it('maps a forbidden read to not_approved', async () => {
    repo.myCourses.mockResolvedValue({ status: 'forbidden' });
    await expect(getOwnedCourses(ACTOR, repo)).resolves.toEqual({ ok: false, code: 'not_approved' });
  });

  it('maps a missing session to unauthenticated', async () => {
    repo.myCourses.mockResolvedValue({ status: 'unauthenticated' });
    await expect(getOwnedCourses(ACTOR, repo)).resolves.toEqual({
      ok: false,
      code: 'unauthenticated',
    });
  });

  it('returns the analytics object unchanged', async () => {
    await expect(getMyAnalytics(ACTOR, repo)).resolves.toEqual({ ok: true, value: ANALYTICS });
    expect(repo.myAnalytics).toHaveBeenCalledWith(ACTOR);
  });

  it('refuses a non-instructor analytics read', async () => {
    repo.myAnalytics.mockResolvedValue({ status: 'forbidden' });
    await expect(getMyAnalytics(ACTOR, repo)).resolves.toEqual({ ok: false, code: 'not_approved' });
  });

  it('defaults the student list to 200 rows and no course filter', async () => {
    await expect(listOwnStudents(ACTOR, {}, repo)).resolves.toEqual({
      ok: true,
      value: [STUDENT],
    });
    expect(repo.myStudents).toHaveBeenCalledWith(ACTOR, { courseId: null, limit: 200 });
  });

  it('trims a course filter and passes the limit through', async () => {
    await listOwnStudents(ACTOR, { courseId: ` ${COURSE.id} `, limit: 25 }, repo);
    expect(repo.myStudents).toHaveBeenCalledWith(ACTOR, { courseId: COURSE.id, limit: 25 });
  });

  it('treats a blank course filter as none', async () => {
    await listOwnStudents(ACTOR, { courseId: '   ' }, repo);
    expect(repo.myStudents).toHaveBeenCalledWith(ACTOR, { courseId: null, limit: 200 });
  });

  it('refuses a malformed course id without querying', async () => {
    await expect(
      listOwnStudents(ACTOR, { courseId: 'not-a-uuid' }, repo),
    ).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      field: 'courseId',
      message: 'Choose one of your courses.',
    });
    expect(repo.myStudents).not.toHaveBeenCalled();
  });

  it.each([0, 501, 1.5])('refuses a limit of %s', async (limit) => {
    await expect(listOwnStudents(ACTOR, { limit }, repo)).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      field: 'limit',
      message: 'Use 1–500.',
    });
    expect(repo.myStudents).not.toHaveBeenCalled();
  });

  it('maps a forbidden student list to not_approved', async () => {
    repo.myStudents.mockResolvedValue({ status: 'forbidden' });
    await expect(listOwnStudents(ACTOR, {}, repo)).resolves.toEqual({
      ok: false,
      code: 'not_approved',
    });
  });

  it('passes an empty list through rather than inventing rows', async () => {
    repo.myCourses.mockResolvedValue([]);
    repo.myStudents.mockResolvedValue([]);
    await expect(getOwnedCourses(ACTOR, repo)).resolves.toEqual({ ok: true, value: [] });
    await expect(listOwnStudents(ACTOR, {}, repo)).resolves.toEqual({ ok: true, value: [] });
  });
});
