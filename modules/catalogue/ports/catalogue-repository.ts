import type { Category, CourseDetail, CourseSummary, ReferralRequirement } from '../domain/course';

export type CourseSort = 'newest' | 'popular' | 'price_asc' | 'price_desc';
export type PriceFilter = 'all' | 'free' | 'paid';

export type ListCoursesQuery = {
  search?: string;
  categorySlug?: string;
  price?: PriceFilter;
  sort?: CourseSort;
  limit: number;
  cursor?: string | null;
};

export type ListCoursesResult = {
  items: CourseSummary[];
  nextCursor: string | null;
};

/** Persistence port (SN-SDD-001 s4). Adapters supply the SQL; use cases stay storage-agnostic. */
export interface CatalogueRepository {
  listCourses(query: ListCoursesQuery): Promise<ListCoursesResult>;
  findCourseBySlug(slug: string): Promise<CourseDetail | null>;
  referralRequirement(courseId: string, accountId: string | null): Promise<ReferralRequirement | null>;
  listCategories(): Promise<Category[]>;
  /** Published, approved courses per category slug. A category with no course is present with 0. */
  listCategoryCounts(): Promise<Record<string, number>>;
}
