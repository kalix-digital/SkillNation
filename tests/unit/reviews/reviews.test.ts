import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/reviews/adapters/postgres-review-repository', () => ({
  postgresReviewRepository: {
    coursePage: vi.fn(),
    myReviews: vi.fn(),
    reviewableCourses: vi.fn(),
    saveReview: vi.fn(),
    deleteReview: vi.fn(),
    toggleHelpful: vi.fn(),
  },
}));

const { postgresReviewRepository: repo } = await import('@/modules/reviews/adapters/postgres-review-repository');
const {
  deleteMyReview,
  getCourseReviews,
  listMyReviews,
  listReviewableCourses,
  saveMyReview,
  toggleReviewHelpful,
} = await import('@/modules/reviews/application/reviews');

const mock = repo as unknown as { [K in keyof typeof repo]: ReturnType<typeof vi.fn> };
const ACCOUNT = '00000000-0000-0000-0000-000000000001';
const COURSE = '11111111-1111-4111-8111-111111111111';
const REVIEW = '22222222-2222-4222-8222-222222222222';

describe('course reviews use cases (SN-FR-110…113)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns an empty aggregate when the course id is malformed', async () => {
    await expect(getCourseReviews('bad-id', null)).resolves.toEqual({
      summary: { average: 0, reviewCount: 0, stars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
      reviews: [],
    });
    expect(mock.coursePage).not.toHaveBeenCalled();
  });

  it('delegates a valid course page with the viewer id', async () => {
    const page = { summary: { average: 4, reviewCount: 1, stars: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 } }, reviews: [] };
    mock.coursePage.mockResolvedValue(page);
    await expect(getCourseReviews(COURSE, ACCOUNT)).resolves.toBe(page);
    expect(mock.coursePage).toHaveBeenCalledWith(COURSE, ACCOUNT);
  });

  it('computes the learner review stats for no reviews and mixed ratings', async () => {
    mock.myReviews.mockResolvedValueOnce([]);
    await expect(listMyReviews(ACCOUNT)).resolves.toEqual({
      reviews: [],
      stats: { total: 0, average: 0, fiveStar: 0, helpfulReviews: 0, totalLikes: 0 },
    });

    mock.myReviews.mockResolvedValueOnce([
      { id: 'a', rating: 5, helpfulCount: 2 },
      { id: 'b', rating: 4, helpfulCount: 0 },
      { id: 'c', rating: 5, helpfulCount: 1 },
    ]);
    const result = await listMyReviews(ACCOUNT);
    expect(result.stats).toEqual({
      total: 3,
      average: 14 / 3,
      fiveStar: 2,
      helpfulReviews: 2,
      totalLikes: 3,
    });
  });

  it('delegates the reviewable course list', async () => {
    mock.reviewableCourses.mockResolvedValue([{ courseId: COURSE }]);
    await expect(listReviewableCourses(ACCOUNT)).resolves.toEqual([{ courseId: COURSE }]);
  });

  it('refuses a review with a bad course, rating or body length', async () => {
    await expect(saveMyReview(ACCOUNT, { courseId: 'bad', rating: 5 })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That course does not exist.',
    });
    for (const rating of [0, 6, 4.5, 'five', null]) {
      await expect(saveMyReview(ACCOUNT, { courseId: COURSE, rating })).resolves.toEqual({
        ok: false,
        code: 'validation_failed',
        message: 'Choose a rating from 1 to 5 stars.',
      });
    }
    await expect(saveMyReview(ACCOUNT, { courseId: COURSE, rating: 5, body: 'x'.repeat(2001) })).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      message: 'Keep your review to 2000 characters or fewer.',
    });
    expect(mock.saveReview).not.toHaveBeenCalled();
  });

  it('saves a trimmed review and turns an empty comment into null', async () => {
    mock.saveReview.mockResolvedValue({ ok: true, id: REVIEW });
    await expect(saveMyReview(ACCOUNT, { courseId: COURSE, rating: 5, body: '   ' })).resolves.toEqual({
      ok: true,
      id: REVIEW,
    });
    expect(mock.saveReview).toHaveBeenCalledWith(ACCOUNT, { courseId: COURSE, rating: 5, body: null });
    await saveMyReview(ACCOUNT, { courseId: COURSE, rating: 4, body: '  Great course  ' });
    expect(mock.saveReview).toHaveBeenLastCalledWith(ACCOUNT, {
      courseId: COURSE,
      rating: 4,
      body: 'Great course',
    });
  });

  it('maps database refusal codes and rethrows unknown errors', async () => {
    mock.saveReview.mockRejectedValueOnce(Object.assign(new Error('denied'), { code: '42501' }));
    await expect(saveMyReview(ACCOUNT, { courseId: COURSE, rating: 5 })).resolves.toMatchObject({
      ok: false,
      code: 'not_eligible',
    });
    mock.saveReview.mockRejectedValueOnce(Object.assign(new Error('missing'), { code: '23503' }));
    await expect(saveMyReview(ACCOUNT, { courseId: COURSE, rating: 5 })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That course does not exist.',
    });
    mock.saveReview.mockRejectedValueOnce(new Error('connection lost'));
    await expect(saveMyReview(ACCOUNT, { courseId: COURSE, rating: 5 })).rejects.toThrow('connection lost');
  });

  it('validates the review id before deleting or toggling helpful', async () => {
    await expect(deleteMyReview(ACCOUNT, 'bad')).resolves.toEqual({
      ok: false,
      message: 'That review does not exist.',
    });
    await expect(toggleReviewHelpful(ACCOUNT, null)).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That review does not exist.',
    });
    expect(mock.deleteReview).not.toHaveBeenCalled();
    expect(mock.toggleHelpful).not.toHaveBeenCalled();
  });

  it('delegates delete and helpful toggles for valid ids', async () => {
    mock.deleteReview.mockResolvedValue({ ok: true });
    await expect(deleteMyReview(ACCOUNT, REVIEW)).resolves.toEqual({ ok: true });
    expect(mock.deleteReview).toHaveBeenCalledWith(ACCOUNT, REVIEW);

    mock.toggleHelpful.mockResolvedValue({ ok: true, helpful: true, count: 3 });
    await expect(toggleReviewHelpful(ACCOUNT, REVIEW)).resolves.toEqual({ ok: true, helpful: true, count: 3 });
    expect(mock.toggleHelpful).toHaveBeenCalledWith(ACCOUNT, REVIEW);
  });
});
