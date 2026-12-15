/**
 * Learner bookmarks (P8-48, Product Owner's `My_bookmarks_page.png`).
 *
 * One row saves a course, an instructor or an article (blog post). This module resolves each
 * saved target into the display fields the page needs.
 */

export type BookmarkKind = 'course' | 'instructor' | 'article';

export type CourseBookmark = {
  id: string;
  kind: 'course';
  targetId: string;
  createdAt: string;
  courseId: string;
  courseSlug: string;
  title: string;
  thumbnailPath: string | null;
  categorySlug: string;
  categoryName: string;
  instructorName: string | null;
  ratingAverage: number | null;
  reviewCount: number;
  progressPercent: number | null;
  enrolmentStatus: string | null;
};

export type InstructorBookmark = {
  id: string;
  kind: 'instructor';
  targetId: string;
  createdAt: string;
  title: string;
  headline: string | null;
};

export type ArticleBookmark = {
  id: string;
  kind: 'article';
  targetId: string;
  createdAt: string;
  title: string;
  excerpt: string;
  image: string;
  date: string;
};

export type BookmarkItem = CourseBookmark | InstructorBookmark | ArticleBookmark;

export type ToggleBookmarkResult =
  | { ok: true; bookmarked: boolean }
  | { ok: false; code: 'validation_failed' | 'not_found'; message: string };
