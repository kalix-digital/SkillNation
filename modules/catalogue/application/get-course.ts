import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { CourseDetail } from '../domain/course';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** GET /api/v1/courses/{slug} (SN-API-012). Returns null when the course is absent or not public. */
export async function getCourseBySlug(slug: string): Promise<CourseDetail | null> {
  if (!SLUG.test(slug) || slug.length > 120) return null;
  return postgresCatalogueRepository.findCourseBySlug(slug);
}
