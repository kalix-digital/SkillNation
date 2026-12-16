import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { AcademyDetail } from '../domain/course';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Public academy detail (SN-API-121, SN-FS-ACA-001 F06). Returns null for hidden or unknown slugs. */
export async function getAcademyBySlug(slug: string): Promise<AcademyDetail | null> {
  if (!SLUG.test(slug) || slug.length > 60) return null;
  return postgresCatalogueRepository.findAcademyBySlug(slug);
}
