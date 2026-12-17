import type {
  AdminBlogPost,
  BlogPost,
  BlogSummary,
  BlogVersion,
} from '../domain/blog';
import type { BlogFields } from '../domain/blog-rules';

export type ListPublicBlogQuery = {
  search?: string | null;
  category?: string | null;
  tag?: string | null;
  page?: number;
  pageSize?: number;
};

export type ListPublicBlogResult = {
  items: BlogSummary[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export type SitemapPost = { slug: string; publishedAt: string | null };

export interface BlogRepository {
  listPublicPosts(query: ListPublicBlogQuery): Promise<ListPublicBlogResult>;
  findPublicPostBySlug(slug: string): Promise<BlogPost | null>;
  relatedPublicPosts(post: BlogPost, limit: number): Promise<BlogSummary[]>;
  relatedPublicPostsByTaxonomy(input: {
    categorySlug: string | null;
    tagSlugs: string[];
    limit: number;
  }): Promise<BlogSummary[]>;
  listPublishedForSitemap(): Promise<SitemapPost[]>;
  publicSlugExists(slug: string): Promise<boolean>;
  listAdminPosts(actorId: string): Promise<AdminBlogPost[]>;
  getAdminPost(actorId: string, id: string): Promise<AdminBlogPost | null>;
  createPost(actorId: string, input: BlogFields): Promise<{ id: string }>;
  updatePost(actorId: string, id: string, input: BlogFields): Promise<void>;
  setStatus(
    actorId: string,
    id: string,
    action: string,
    publishAt: string | null,
  ): Promise<void>;
  rollback(actorId: string, id: string, version: number): Promise<void>;
  listVersions(actorId: string, id: string): Promise<BlogVersion[]>;
}
