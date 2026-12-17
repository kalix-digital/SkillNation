import { postgresLibraryRepository } from '../adapters/postgres-library-repository';
import { supabaseLibraryStorage } from '../adapters/supabase-library-storage';
import type { LibraryFacets, LibraryResult, ResourceDetail, ResourceSort, ResourceSummary, ResourceType } from '../domain/library';
import {
  DOWNLOAD_TTL_SECONDS,
  RESOURCE_TYPES,
  isHttpsUrl,
} from '../domain/rules';
import type { ListPublicQuery, ListPublicResult, SitemapResource } from '../ports/library-repository';

export type PublicListInput = {
  search?: string | null;
  category?: string | null;
  tag?: string | null;
  type?: string | null;
  academy?: string | null;
  sort?: string | null;
  page?: string | number | null;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function text(value: unknown): string {
  if (Array.isArray(value)) return text(value[0]);
  return typeof value === 'string' ? value.trim() : '';
}

export function parsePublicListInput(
  raw: PublicListInput,
): { ok: true; query: ListPublicQuery } | { ok: false; field: string; message: string } {
  const search = text(raw.search);
  if (search.length > 100) {
    return { ok: false, field: 'q', message: 'Search must be at most 100 characters.' };
  }

  const category = text(raw.category).toLowerCase();
  const tag = text(raw.tag).toLowerCase();
  const academy = text(raw.academy).toLowerCase();
  for (const [field, value] of [
    ['category', category],
    ['tag', tag],
    ['academy', academy],
  ] as const) {
    if (value !== '' && (!SLUG.test(value) || value.length > 60)) {
      return { ok: false, field, message: `Choose a valid ${field}.` };
    }
  }

  const type = text(raw.type).toLowerCase();
  if (type !== '' && !RESOURCE_TYPES.includes(type as ResourceType)) {
    return { ok: false, field: 'type', message: 'Choose a valid resource type.' };
  }

  const sortRaw = text(raw.sort).toLowerCase();
  const sort: ResourceSort = sortRaw === 'downloads' ? 'downloads' : 'newest';

  const pageRaw = text(raw.page);
  const parsedPage = pageRaw === '' ? 1 : Number(pageRaw);
  if (!Number.isInteger(parsedPage) || parsedPage < 1 || parsedPage > 10_000) {
    return { ok: false, field: 'page', message: 'Page must be a whole number of one or more.' };
  }

  return {
    ok: true,
    query: {
      search: search || null,
      category: category || null,
      tag: tag || null,
      type: type || null,
      academy: academy || null,
      sort,
      page: parsedPage,
      pageSize: 12,
    },
  };
}

export async function listPublicResources(query: ListPublicQuery): Promise<ListPublicResult> {
  return postgresLibraryRepository.listPublicResources(query);
}

export async function getPublicResource(slug: string): Promise<ResourceDetail | null> {
  return postgresLibraryRepository.findPublicResourceBySlug(slug);
}

export async function getLibraryFacets(): Promise<LibraryFacets> {
  return postgresLibraryRepository.listPublicFacets();
}

export async function listPublishedLibrarySitemap(): Promise<SitemapResource[]> {
  return postgresLibraryRepository.listPublishedForSitemap();
}

export async function signLibraryCover(path: string | null): Promise<string | null> {
  if (!path) return null;
  const signed = await supabaseLibraryStorage.signedUrl(path, DOWNLOAD_TTL_SECONDS);
  return signed?.url ?? null;
}

export async function listRelatedResourcesForBlog(
  categorySlug: string | null,
  tagSlugs: string[],
  limit = 4,
): Promise<ResourceSummary[]> {
  return postgresLibraryRepository.findRelatedPublicResources({ categorySlug, tagSlugs, limit });
}

export async function listRelatedCache(): Promise<ResourceSummary[]> {
  const result = await postgresLibraryRepository.listPublicResources({ page: 1, pageSize: 3, sort: 'newest' });
  return result.items;
}

/**
 * Records one public access action and returns where the visitor should go next.
 * No account, email or identity is stored (SN-BR-426).
 */
export async function recordResourceAccess(
  slug: string,
): Promise<
  LibraryResult<
    | { type: 'download'; filePath: string; fileName: string | null }
    | { type: 'external'; url: string }
  >
> {
  if (!SLUG.test(slug) || slug.length > 100) {
    return { ok: false, code: 'not_found' };
  }
  const target = await postgresLibraryRepository.recordAccess(slug);
  if (!target) return { ok: false, code: 'not_found' };

  if (target.resourceType === 'external_link') {
    if (!target.externalUrl || !isHttpsUrl(target.externalUrl)) {
      return { ok: false, code: 'unavailable', message: 'This resource link is not available.' };
    }
    return { ok: true, value: { type: 'external', url: target.externalUrl } };
  }

  if (!target.filePath) {
    return { ok: false, code: 'unavailable', message: 'This file is not available right now.' };
  }
  return {
    ok: true,
    value: { type: 'download', filePath: target.filePath, fileName: target.fileName },
  };
}

export async function signLibraryFile(
  path: string,
  fileName: string | null,
): Promise<{ url: string; expiresAt: string } | null> {
  const signed = await supabaseLibraryStorage.signedUrl(path, DOWNLOAD_TTL_SECONDS);
  if (!signed) return null;
  const separator = signed.url.includes('?') ? '&' : '?';
  return {
    url: `${signed.url}${separator}download=${fileName ? encodeURIComponent(fileName) : ''}`,
    expiresAt: signed.expiresAt,
  };
}
