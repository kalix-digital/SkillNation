import { getPublicProfile } from './public-profile';
import { listCourses } from '@/modules/catalogue';

/**
 * The public instructor directory (Product Owner's mock, 13 December 2026).
 *
 * The database has a public projection for one profile (`instructor.public_profile`), which answers
 * only for an approved, unrevoked instructor and is granted to anonymous callers. There is no
 * directory function yet, so this use case lists the instructors who own a published course and
 * reads each one's public profile. An instructor with no published course is therefore not listed
 * here; the profile page itself still answers for them.
 */
export type InstructorSummary = {
  slug: string;
  displayName: string;
  headline: string | null;
  expertise: string[];
  courseCount: number;
  learnerCount: number;
};

const PAGE_LIMIT = '50';

export async function listPublicInstructors(): Promise<InstructorSummary[]> {
  const courses = await listCourses({ limit: PAGE_LIMIT, sort: 'newest' });
  const slugs = [
    ...new Set(
      courses.result.items.map((course) => course.instructor?.slug).filter((slug): slug is string => Boolean(slug)),
    ),
  ];

  const profiles = await Promise.all(
    slugs.map(async (slug) => {
      try {
        const result = await getPublicProfile(slug);
        return result.ok ? result.profile : null;
      } catch (error) {
        // One unreachable profile must not hide the rest of the directory.
        console.error(
          '[instructor] directory profile read failed:',
          error instanceof Error ? error.message : 'unknown error',
        );
        return null;
      }
    }),
  );

  return profiles
    .filter((profile): profile is NonNullable<typeof profile> => profile !== null)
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
