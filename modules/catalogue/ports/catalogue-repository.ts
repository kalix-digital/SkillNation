import type { Academy, AcademyDetail, Category, CourseDetail, CourseSummary, ReferralRequirement } from '../domain/course';

export type CourseSort = 'newest' | 'popular' | 'price_asc' | 'price_desc';
export type PriceFilter = 'all' | 'free' | 'paid';

export type ListCoursesQuery = {
  search?: string;
  categorySlug?: string;
  academySlug?: string;
  price?: PriceFilter;
  sort?: CourseSort;
  limit: number;
  cursor?: string | null;
};

export type ListCoursesResult = {
  items: CourseSummary[];
  nextCursor: string | null;
};

export type SearchCoursesQuery = {
  search: string;
  price: PriceFilter;
  page: number;
  pageSize: number;
};

export type SearchCoursesResult = {
  items: CourseSummary[];
  total: number;
};

/** Persistence port (SN-SDD-001 s4). Adapters supply the SQL; use cases stay storage-agnostic. */
export interface CatalogueRepository {
  listCourses(query: ListCoursesQuery): Promise<ListCoursesResult>;
  /** Offset page plus true matching count for unified search (P14-6, SN-FS-CH-F26). */
  searchCourses(query: SearchCoursesQuery): Promise<SearchCoursesResult>;
  findCourseBySlug(slug: string): Promise<CourseDetail | null>;
  referralRequirement(courseId: string, accountId: string | null): Promise<ReferralRequirement | null>;
  listCategories(): Promise<Category[]>;
  /** Active academies with real category and published-course counts (SN-FS-ACA-001 F05). */
  listAcademies(): Promise<Academy[]>;
  /** One active academy with its active categories and their published-course counts; null if hidden/unknown. */
  findAcademyBySlug(slug: string): Promise<AcademyDetail | null>;
  /** Published, approved courses per category slug. A category with no course is present with 0. */
  listCategoryCounts(): Promise<Record<string, number>>;
}
