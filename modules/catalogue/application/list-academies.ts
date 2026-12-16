import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { Academy } from '../domain/course';

/** Public academy index (SN-API-120, SN-FS-ACA-001 F05). RLS hides inactive rows. */
export function listAcademies(): Promise<Academy[]> {
  return postgresCatalogueRepository.listAcademies();
}
