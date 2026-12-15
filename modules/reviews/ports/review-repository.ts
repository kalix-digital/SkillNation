import type {
  CourseReviewPage,
  HelpfulResult,
  MyReview,
  ReviewableCourse,
  ReviewWriteResult,
} from '../domain/review';

export interface ReviewRepository {
  /** Published reviews and their aggregate for one course; the viewer's own flags when signed in. */
  coursePage(courseId: string, viewerId: string | null): Promise<CourseReviewPage>;
  /** The account's own reviews with their course details. */
  myReviews(accountId: string): Promise<MyReview[]>;
  /** Courses the account may review, with the existing review when there is one. */
  reviewableCourses(accountId: string): Promise<ReviewableCourse[]>;
  /** Creates or updates the account's review for a course. May throw a policy error (42501). */
  saveReview(
    accountId: string,
    input: { courseId: string; rating: number; body: string | null },
  ): Promise<ReviewWriteResult>;
  deleteReview(accountId: string, reviewId: string): Promise<{ ok: true } | { ok: false; message: string }>;
  toggleHelpful(accountId: string, reviewId: string): Promise<HelpfulResult>;
}
