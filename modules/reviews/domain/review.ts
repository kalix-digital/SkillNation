/**
 * Course reviews (P8-48; SN-MOD-016, SN-FR-110…113, SN-DBD-001 §10.5).
 *
 * One review per learner per course: a 1–5 rating and an optional comment of at most 2000
 * characters. An aggregate (average, count, star distribution) comes from the published reviews.
 */

export type ReviewDistribution = { 1: number; 2: number; 3: number; 4: number; 5: number };

export type CourseReviewSummary = {
  average: number;
  reviewCount: number;
  stars: ReviewDistribution;
};

export type CourseReview = {
  id: string;
  rating: number;
  body: string | null;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  helpfulCount: number;
  helpfulByMe: boolean;
  isMine: boolean;
};

export type CourseReviewPage = {
  summary: CourseReviewSummary;
  reviews: CourseReview[];
};

export type MyReview = {
  id: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  thumbnailPath: string | null;
  categorySlug: string;
  instructorName: string | null;
  rating: number;
  body: string | null;
  state: string;
  createdAt: string;
  updatedAt: string;
  helpfulCount: number;
};

export type MyReviewStats = {
  total: number;
  average: number;
  fiveStar: number;
  helpfulReviews: number;
  totalLikes: number;
};

export type MyReviewsView = {
  reviews: MyReview[];
  stats: MyReviewStats;
};

export type ReviewableCourse = {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  thumbnailPath: string | null;
  categorySlug: string;
  reviewId: string | null;
  rating: number | null;
  body: string | null;
};

export type ReviewWriteFailure = 'validation_failed' | 'not_found' | 'not_eligible';

export type ReviewWriteResult =
  | { ok: true; id: string }
  | { ok: false; code: ReviewWriteFailure; message: string };

export type HelpfulResult =
  | { ok: true; helpful: boolean; count: number }
  | { ok: false; code: 'not_found' | 'not_allowed'; message: string };
