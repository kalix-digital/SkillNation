/**
 * Public instructor profile (SN-FS-IM-F07, SN-API-015).
 *
 * Declarations only: the projection is `instructor.public_profile` in the database, which returns
 * nothing unless the profile is approved and not revoked. The learner count is an aggregate over
 * enrolments, which anonymous callers may not read, so it exists only inside that definer function.
 */

export type PublicProfileCourse = {
  title: string;
  slug: string;
  lessonCount: number;
};

export type PublicInstructorProfile = {
  slug: string;
  displayName: string;
  headline: string | null;
  biography: string | null;
  expertise: string[];
  /** Published, approved courses owned by the instructor, newest first. */
  courses: PublicProfileCourse[];
  /** Distinct learners enrolled in any of those courses, cancelled enrolments excluded. */
  learners: number;
};
