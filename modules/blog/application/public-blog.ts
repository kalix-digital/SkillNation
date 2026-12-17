import { postgresBlogRepository } from '../adapters/postgres-blog-repository';
import { supabaseBlogStorage } from '../adapters/supabase-blog-storage';
import type { BlogPost, BlogSummary } from '../domain/blog';
import { COVER_TTL_SECONDS } from './rules';

export type PublicBlogInput = {
  q?: string | null;
  search?: string | null;
  category?: string | null;
  tag?: string | null;
  page?: string | number | null;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function text(value: unknown): string {
  if (Array.isArray(value)) return text(value[0]);
  return typeof value === 'string' ? value.trim() : '';
}

export function parsePublicBlogInput(
  raw: PublicBlogInput,
): { ok: true; query: { search: string | null; category: string | null; tag: string | null; page: number; pageSize: number } } | { ok: false; field: string; message: string } {
  const search = text(raw.q ?? raw.search);
  if (search.length > 100) {
    return { ok: false, field: 'q', message: 'Search must be at most 100 characters.' };
  }
  const category = text(raw.category).toLowerCase();
  const tag = text(raw.tag).toLowerCase();
  for (const [field, value] of [
    ['category', category],
    ['tag', tag],
  ] as const) {
    if (value !== '' && (!SLUG.test(value) || value.length > 60)) {
      return { ok: false, field, message: `Choose a valid ${field}.` };
    }
  }
  const pageRaw = text(raw.page);
  const page = pageRaw === '' ? 1 : Number(pageRaw);
  if (!Number.isInteger(page) || page < 1 || page > 10_000) {
    return { ok: false, field: 'page', message: 'Page must be a whole number of one or more.' };
  }
  return {
    ok: true,
    query: {
      search: search || null,
      category: category || null,
      tag: tag || null,
      page,
      pageSize: 9,
    },
  };
}

export async function listPublicBlogPosts(query: {
  search?: string | null;
  category?: string | null;
  tag?: string | null;
  page?: number;
  pageSize?: number;
}) {
  return postgresBlogRepository.listPublicPosts(query);
}

export async function findPublicBlogPost(slug: string): Promise<BlogPost | null> {
  if (!SLUG.test(slug) || slug.length > 100) return null;
  return postgresBlogRepository.findPublicPostBySlug(slug);
}

export async function listRelatedBlogPosts(post: BlogPost, limit = 3): Promise<BlogSummary[]> {
  return postgresBlogRepository.relatedPublicPosts(post, limit);
}

export async function listPublishedBlogSitemap() {
  return postgresBlogRepository.listPublishedForSitemap();
}

export async function publicBlogSlugExists(slug: string): Promise<boolean> {
  if (!SLUG.test(slug) || slug.length > 100) return false;
  return postgresBlogRepository.publicSlugExists(slug);
}

export async function signBlogCover(path: string | null): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith('/')) return path;
  const signed = await supabaseBlogStorage.signedUrl(path, COVER_TTL_SECONDS);
  return signed?.url ?? null;
}

export type BlogCard = BlogSummary & { coverUrl: string | null };

export async function withCoverUrls<T extends BlogSummary>(posts: T[]): Promise<(T & { coverUrl: string | null })[]> {
  return Promise.all(posts.map(async (post) => ({ ...post, coverUrl: await signBlogCover(post.coverImagePath) })));
}

export async function getLatestBlogPosts(limit = 3): Promise<BlogCard[]> {
  const result = await postgresBlogRepository.listPublicPosts({ page: 1, pageSize: limit });
  return withCoverUrls(result.items);
}

export async function listRelatedBlogCards(post: BlogPost, limit = 3): Promise<BlogCard[]> {
  return withCoverUrls(await postgresBlogRepository.relatedPublicPosts(post, limit));
}

export async function listRelatedBlogCardsByTaxonomy(
  categorySlug: string | null,
  tagSlugs: string[],
  limit = 3,
): Promise<BlogCard[]> {
  return withCoverUrls(
    await postgresBlogRepository.relatedPublicPostsByTaxonomy({ categorySlug, tagSlugs, limit }),
  );
}
