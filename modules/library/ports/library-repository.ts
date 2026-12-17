import type {
  AccessTarget,
  AdminResource,
  LibraryCategory,
  LibraryFacets,
  LibraryTag,
  ResourceDetail,
  ResourceSort,
  ResourceSummary,
  ResourceType,
  RightsBasis,
} from '../domain/library';

export type ListPublicQuery = {
  search?: string | null;
  category?: string | null;
  tag?: string | null;
  type?: string | null;
  academy?: string | null;
  sort?: ResourceSort;
  page?: number;
  pageSize?: number;
};

export type ListPublicResult = {
  items: ResourceSummary[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export type CreateResourceRecord = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  categoryId: string;
  academyId: string | null;
  resourceType: ResourceType;
  filePath: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  mimeType: string | null;
  externalUrl: string | null;
  coverImagePath: string | null;
  authorName: string;
  sourceName: string;
  licenceName: string;
  licenceUrl: string | null;
  rightsBasis: RightsBasis;
  rightsNote: string | null;
  tags: string[];
};

export type UpdateResourceRecord = Omit<CreateResourceRecord, 'slug'> & {
  confirmRights?: boolean;
};

export type SitemapResource = { slug: string; publishedAt: string | null };

export interface LibraryRepository {
  listPublicResources(query: ListPublicQuery): Promise<ListPublicResult>;
  findPublicResourceBySlug(slug: string): Promise<ResourceDetail | null>;
  /** Published resources sharing a category or tag with a blog post (P14-6, F09/F14). */
  findRelatedPublicResources(input: {
    categorySlug: string | null;
    tagSlugs: string[];
    limit: number;
  }): Promise<ResourceSummary[]>;
  listPublicFacets(): Promise<LibraryFacets>;
  recordAccess(slug: string): Promise<AccessTarget | null>;
  listPublishedForSitemap(): Promise<SitemapResource[]>;

  listAdminResources(actorId: string): Promise<AdminResource[]>;
  getAdminResource(actorId: string, id: string): Promise<AdminResource | null>;
  createResource(actorId: string, input: CreateResourceRecord): Promise<{ id: string }>;
  updateResource(actorId: string, id: string, input: UpdateResourceRecord): Promise<{ id: string } | null>;
  setResourceStatus(
    actorId: string,
    id: string,
    action: 'publish' | 'archive' | 'restore' | 'takedown',
    reason: string | null,
    confirmRights: boolean,
  ): Promise<void>;

  listAdminCategories(actorId: string): Promise<LibraryCategory[]>;
  createCategory(actorId: string, input: { slug: string; name: string; description: string | null }): Promise<{ id: string }>;
  updateCategory(
    actorId: string,
    id: string,
    input: { name: string; description: string | null; position: number; isActive: boolean },
  ): Promise<void>;

  listAdminTags(actorId: string): Promise<LibraryTag[]>;
  createTag(actorId: string, input: { slug: string; name: string }): Promise<{ id: string }>;
  updateTag(actorId: string, id: string, input: { name: string; isActive: boolean }): Promise<void>;

  setVisibility(actorId: string, enabled: boolean): Promise<void>;
}
