import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { Category } from '../domain/course';

/** GET /api/v1/categories (SN-API-013). */
export function listCategories(): Promise<Category[]> {
  return postgresCatalogueRepository.listCategories();
}
