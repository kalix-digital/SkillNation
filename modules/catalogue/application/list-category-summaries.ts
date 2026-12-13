import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { Category } from '../domain/course';

export type CategorySummary = Category & { courseCount: number };

/**
 * The category index (Product Owner's Course Categories page, 12 December 2026).
 *
 * Each tile shows how many published courses the category holds. The count comes from the same
 * public catalogue the course list reads, so a draft, unapproved or deleted course is not counted.
 */
export async function listCategorySummaries(): Promise<CategorySummary[]> {
  const [categories, counts] = await Promise.all([
    postgresCatalogueRepository.listCategories(),
    postgresCatalogueRepository.listCategoryCounts(),
  ]);

  return categories.map((category) => ({
    ...category,
    courseCount: counts[category.slug] ?? 0,
  }));
}
