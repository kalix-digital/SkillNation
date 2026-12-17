/** Unified search declarations (P14-6, SN-FS-CH-001 §5.2). No runtime code here. */

export type SearchType = 'all' | 'courses' | 'tools' | 'library' | 'articles';

export type SearchCounts = Record<Exclude<SearchType, 'all'>, number>;

export type CourseSearchItem = {
  kind: 'course';
  slug: string;
  title: string;
  summary: string | null;
  categoryName: string | null;
  accessType: 'free' | 'free_referral' | 'paid';
  price: { amount: number; currency: string };
};

export type ToolSearchItem = {
  kind: 'tool';
  slug: string;
  title: string;
  summary: string;
  category: string;
};

export type LibrarySearchItem = {
  kind: 'library';
  slug: string;
  title: string;
  summary: string;
  resourceType: string;
  authorName: string;
};

export type ArticleSearchItem = {
  kind: 'article';
  slug: string;
  title: string;
  summary: string;
  publishedAt: string | null;
};

export type SearchItem = CourseSearchItem | ToolSearchItem | LibrarySearchItem | ArticleSearchItem;

export type SearchOutput = {
  q: string;
  type: SearchType;
  page: number;
  pageSize: number;
  counts: SearchCounts;
  courses: CourseSearchItem[];
  tools: ToolSearchItem[];
  library: LibrarySearchItem[];
  articles: ArticleSearchItem[];
  hasMore: boolean;
  live: { courses: boolean; tools: boolean; library: boolean; articles: boolean };
};
