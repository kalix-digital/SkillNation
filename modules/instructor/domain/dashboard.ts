/**
 * Instructor dashboard types (SN-FS-IM-001 F09/F10, SN-API-042/051).
 *
 * Declarations only: the figures are computed by `instructor.my_courses`, `instructor.my_analytics`
 * and `instructor.my_students`, each of which filters `owner_account_id = auth.uid()` inside the
 * database (SN-BR-203). Revenue and ratings are R3/R4 data and are deliberately absent.
 */

export type DashboardCourse = {
  id: string;
  slug: string;
  title: string;
  lifecycle: string;
  moderation: string;
  publishedAt: string | null;
  updatedAt: string;
  lessons: number;
  learners: number;
  completions: number;
  averagePercent: number;
};

/** GET /api/v1/instructor/analytics (SN-API-051, SN-FR-057). */
export type DashboardAnalytics = {
  courses: number;
  published: number;
  /** Distinct learners across the owned courses; a learner in two owned courses counts once. */
  learners: number;
  completions: number;
  averagePercent: number;
};

/** One row of SN-FS-IM-F10's student list: progress and nothing contactable. */
export type DashboardStudent = {
  courseId: string;
  courseTitle: string;
  learner: string;
  percent: number;
  enrolledAt: string;
  completedAt: string | null;
};
