import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';

/**
 * The public instructor directory (Product Owner's mock, 13 December 2026).
 *
 * It lists every approved profile — an instructor with no published course is still an instructor,
 * and the profile page already answers for them. The course and learner counts come from the same
 * public projection the profile page reads, so a draft, unapproved or deleted course is not counted.
 */
export type InstructorSummary = {
  slug: string;
  displayName: string;
  headline: string | null;
  expertise: string[];
  courseCount: number;
  learnerCount: number;
};

export async function listPublicInstructors(): Promise<InstructorSummary[]> {
  const profiles = await postgresInstructorRepository.publicProfiles();

  return profiles
    .map((profile) => ({
      slug: profile.slug,
      displayName: profile.displayName,
      headline: profile.headline,
      expertise: profile.expertise,
      courseCount: profile.courses.length,
      learnerCount: profile.learners,
    }))
    .sort((a, b) => b.courseCount - a.courseCount || a.displayName.localeCompare(b.displayName));
}
