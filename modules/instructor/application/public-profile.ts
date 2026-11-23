import type { PublicInstructorProfile } from '../domain/public-profile';
import type { InstructorRepository } from '../ports/instructor-repository';
import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';

/**
 * GET /api/v1/instructors/{slug} (SN-API-015, SN-FS-IM-F07).
 *
 * The database function is the authority on who is public: it answers nothing for a profile that is
 * not approved, was revoked, or does not exist, so the use case only has to keep obviously malformed
 * slugs off the wire.
 */
export type PublicProfileOutcome =
  | { ok: true; profile: PublicInstructorProfile }
  | { ok: false; code: 'not_found' };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function getPublicProfile(
  slug: string,
  repository: InstructorRepository = postgresInstructorRepository,
): Promise<PublicProfileOutcome> {
  const candidate = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  if (!SLUG_PATTERN.test(candidate) || candidate.length > 80) {
    return { ok: false, code: 'not_found' };
  }

  const profile = await repository.publicProfile(candidate);
  if (!profile) return { ok: false, code: 'not_found' };
  return { ok: true, profile };
}
