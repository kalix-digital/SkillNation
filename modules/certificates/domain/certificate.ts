/**
 * Certificate system (SN-MOD-014, SN-FR-120…124, P8-47).
 *
 * A certificate is issued once per (learner, course) when the course's completion policy is met.
 * Its display facts are frozen at issue time (snapshot semantics), so a later rename of the
 * learner, the course or the instructor does not alter an issued certificate.
 */

export type IssuedCertificate = {
  id: string;
  reference: string;
  courseId: string;
  courseSlug: string;
  /** The course title frozen at issue time. */
  courseTitle: string;
  thumbnailPath: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  courseLevel: string | null;
  instructorName: string | null;
  /** The learner name frozen at issue time. */
  learnerName: string;
  issuedAt: string;
  revokedAt: string | null;
  /** Total length of the course's lessons in seconds; null when no lesson has a length. */
  durationSeconds: number | null;
};

/** The public facts SN-MOD-014 allows a verification page to show. */
export type CertificateFacts = {
  reference: string;
  learnerName: string;
  courseTitle: string;
  issuedAt: string;
  issuerName: string;
  revokedAt: string | null;
};
