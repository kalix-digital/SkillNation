/** Account data export (SN-FS-SM-F13). Machine-readable, owned by the requesting learner. */

export type ExportedLesson = {
  lessonId: string;
  title: string;
  completedAt: string | null;
  positionSeconds: number;
};

export type ExportedEnrolment = {
  courseId: string;
  slug: string;
  title: string;
  status: string;
  source: string;
  enrolledAt: string;
  lastActivityAt: string | null;
  completedAt: string | null;
  progress: { completedLessons: number; totalLessons: number; percent: number };
  lessons: ExportedLesson[];
};

export type AccountExport = {
  exportedAt: string;
  account: {
    id: string;
    email: string;
    status: string;
    createdAt: string;
    emailVerifiedAt: string | null;
  };
  profile: {
    displayName: string | null;
    bio: string | null;
    locale: string | null;
    countryCode: string | null;
  };
  enrolments: ExportedEnrolment[];
  /** Empty until payments lands in R3; the export shape is fixed by SN-FS-SM-F13. */
  orders: unknown[];
};
