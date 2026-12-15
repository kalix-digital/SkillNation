export type EnrolmentStatus = 'active' | 'completed' | 'cancelled';
export type EnrolmentSource = 'free' | 'purchase' | 'referral' | 'admin_grant';

/** SN-FS-SM s6.2: percent = floor(completed / total x 100), 0 when total is 0. */
export type Progress = {
  completedLessons: number;
  totalLessons: number;
  percent: number;
};

export type NextLesson = { id: string; title: string };

export type EnrolmentSummary = {
  courseId: string;
  slug: string;
  title: string;
  thumbnailUrl: string | null;
  /** The course category, so a card can reuse the catalogue stand-in photo (P8-32). */
  category: { slug: string; name: string };
  status: EnrolmentStatus;
  source: EnrolmentSource;
  enrolledAt: string;
  lastActivityAt: string | null;
  completedAt: string | null;
  progress: Progress;
  /** The published lessons' running time, so a card can show the course length (P8-29). */
  durationMinutes: number | null;
  /** Seconds learned: a finished lesson counts its full length, a started one its saved position (P8-32). */
  learnedSeconds: number;
  /** Resolved server-side so "Continue learning" never has to guess (SN-UIS-001 s5.1). */
  nextLesson: NextLesson | null;
  /** The course instructor's display name, when the course has an approved profile (P8-46). */
  instructorName: string | null;
};

/** One day of study: lessons finished that day, from the saved completion stamps (P8-46). */
export type DailyActivity = {
  day: string;
  completedLessons: number;
};

export type EnrolmentLesson = {
  id: string;
  title: string;
  type: string;
  position: number;
  durationSeconds: number | null;
  completed: boolean;
  positionSeconds: number;
};

export type EnrolmentDetail = {
  enrolmentId: string;
  courseId: string;
  slug: string;
  title: string;
  status: EnrolmentStatus;
  source: EnrolmentSource;
  enrolledAt: string;
  completedAt: string | null;
  lastActivityAt: string | null;
  progress: Progress;
  chapters: {
    id: string;
    title: string;
    position: number;
    lessons: EnrolmentLesson[];
  }[];
};

export type EnrolOutcome =
  | { ok: true; enrolmentId: string; courseId: string; entitlement: { id: string; source: EnrolmentSource; revokedAt: null }; progress: Progress; alreadyEnrolled: boolean }
  | {
      ok: false;
      code:
        | 'course_not_found'
        | 'course_not_published'
        | 'entitlement_required'
        | 'account_inactive'
        | 'email_unverified'
        | 'unauthenticated';
    };
