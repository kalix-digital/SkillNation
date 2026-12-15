import { postgresReviewRepository } from '../adapters/postgres-review-repository';
import type {
  CourseReviewPage,
  HelpfulResult,
  MyReviewStats,
  MyReviewsView,
  ReviewableCourse,
  ReviewWriteResult,
} from '../domain/review';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 2000;

function statsFor(reviews: { rating: number; helpfulCount: number }[]): MyReviewStats {
  const total = reviews.length;
  return {
    total,
    average: total > 0 ? reviews.reduce((sum, review) => sum + review.rating, 0) / total : 0,
    fiveStar: reviews.filter((review) => review.rating === 5).length,
    helpfulReviews: reviews.filter((review) => review.helpfulCount > 0).length,
    totalLikes: reviews.reduce((sum, review) => sum + review.helpfulCount, 0),
  };
}

/** Reviews and aggregate for the course page (SN-FR-111). */
export async function getCourseReviews(
  courseId: string,
  viewerId: string | null,
): Promise<CourseReviewPage> {
  if (!UUID.test(courseId)) {
    return {
      summary: { average: 0, reviewCount: 0, stars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
      reviews: [],
    };
  }
  return postgresReviewRepository.coursePage(courseId, viewerId);
}

/** The learner's own reviews and their summary stats (My Reviews page). */
export async function listMyReviews(accountId: string): Promise<MyReviewsView> {
  const reviews = await postgresReviewRepository.myReviews(accountId);
  return { reviews, stats: statsFor(reviews) };
}

/** Courses the account may review, with an existing review for editing. */
export async function listReviewableCourses(accountId: string): Promise<ReviewableCourse[]> {
  return postgresReviewRepository.reviewableCourses(accountId);
}

/** Creates or updates a review (SN-FR-112). The database refuses a review without entitlement. */
export async function saveMyReview(accountId: string, body: unknown): Promise<ReviewWriteResult> {
  const input = (body ?? {}) as Record<string, unknown>;
  const courseId = typeof input.courseId === 'string' ? input.courseId.trim() : '';
  if (!UUID.test(courseId)) {
    return { ok: false, code: 'not_found', message: 'That course does not exist.' };
  }

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, code: 'validation_failed', message: 'Choose a rating from 1 to 5 stars.' };
  }

  const comment = typeof input.body === 'string' ? input.body.trim() : '';
  if (comment.length > MAX_BODY) {
    return { ok: false, code: 'validation_failed', message: `Keep your review to ${MAX_BODY} characters or fewer.` };
  }

  try {
    return await postgresReviewRepository.saveReview(accountId, {
      courseId,
      rating,
      body: comment === '' ? null : comment,
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === '42501') {
      return {
        ok: false,
        code: 'not_eligible',
        message: 'You can review a course only while you have access to it. Enrol first, or check your enrolment.',
      };
    }
    if (code === '23503') {
      return { ok: false, code: 'not_found', message: 'That course does not exist.' };
    }
    throw error;
  }
}

export async function deleteMyReview(
  accountId: string,
  reviewIdInput: unknown,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const reviewId = typeof reviewIdInput === 'string' ? reviewIdInput.trim() : '';
  if (!UUID.test(reviewId)) return { ok: false, message: 'That review does not exist.' };
  return postgresReviewRepository.deleteReview(accountId, reviewId);
}

export async function toggleReviewHelpful(
  accountId: string,
  reviewIdInput: unknown,
): Promise<HelpfulResult> {
  const reviewId = typeof reviewIdInput === 'string' ? reviewIdInput.trim() : '';
  if (!UUID.test(reviewId)) {
    return { ok: false, code: 'not_found', message: 'That review does not exist.' };
  }
  return postgresReviewRepository.toggleHelpful(accountId, reviewId);
}
