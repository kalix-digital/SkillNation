import { readAs } from '@/lib/db';
import type {
  AccessTarget,
  AdminResource,
  LibraryCategory,
  LibraryFacets,
  LibraryTag,
  ResourceDetail,
  ResourceSummary,
  ResourceTag,
  ResourceType,
  RightsBasis,
  ResourceStatus,
} from '../domain/library';
import type {
  CreateResourceRecord,
  LibraryRepository,
  ListPublicQuery,
  ListPublicResult,
  SitemapResource,
  UpdateResourceRecord,
} from '../ports/library-repository';

type ResourceRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description?: string;
  category_id?: string;
  category_slug: string;
  category_name: string;
  academy_id: string | null;
  academy_slug: string | null;
  academy_name: string | null;
  resource_type: ResourceType;
  file_path?: string | null;
  file_name?: string | null;
  file_size_bytes?: string | number | null;
  mime_type?: string | null;
  external_url?: string | null;
  cover_image_path: string | null;
  author_name: string;
  source_name?: string;
  licence_name?: string;
  licence_url?: string | null;
  rights_basis?: RightsBasis;
  rights_note?: string | null;
  status?: ResourceStatus;
  published_at: Date | null;
  download_count: string | number;
  rights_confirmed_by?: string | null;
  rights_confirmed_at?: Date | null;
  created_by?: string | null;
  updated_by?: string | null;
  created_at?: Date;
  updated_at?: Date;
  tags: ResourceTag[] | null;
};

const PUBLIC_COLUMNS = `r.id, r.slug, r.title, r.summary, r.resource_type, r.author_name,
  r.cover_image_path, r.published_at, r.download_count,
  c.id as category_id, c.slug as category_slug, c.name as category_name,
  a.id as academy_id, a.slug as academy_slug, a.name as academy_name,
  coalesce((
    select json_agg(json_build_object('slug', t.slug, 'name', t.name) order by t.name)
    from library.resource_tags rt
    join library.tags t on t.id = rt.tag_id and t.is_active
    where rt.resource_id = r.id
  ), '[]'::json) as tags`;

const PUBLIC_FROM = `from library.resources r
  join library.categories c on c.id = r.category_id
  left join catalogue.academies a on a.id = r.academy_id and a.is_active`;

const ADMIN_COLUMNS = `${PUBLIC_COLUMNS},
  r.description, r.category_id, r.academy_id, r.file_path, r.file_name, r.file_size_bytes,
  r.mime_type, r.external_url, r.source_name, r.licence_name, r.licence_url, r.rights_basis,
  r.rights_note, r.status, r.rights_confirmed_by, r.rights_confirmed_at, r.created_by,
  r.updated_by, r.created_at, r.updated_at`;

function numberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toSummary(row: ResourceRow): ResourceSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    category: { id: row.category_id ?? '', slug: row.category_slug, name: row.category_name },
    academy:
      row.academy_id && row.academy_slug && row.academy_name
        ? { id: row.academy_id, slug: row.academy_slug, name: row.academy_name }
        : null,
    resourceType: row.resource_type,
    authorName: row.author_name,
    coverImagePath: row.cover_image_path,
    downloadCount: Number(row.download_count ?? 0),
    publishedAt: row.published_at ? row.published_at.toISOString() : null,
    tags: Array.isArray(row.tags) ? row.tags : [],
  };
}

function toDetail(row: ResourceRow): ResourceDetail {
  return {
    ...toSummary(row),
    description: row.description ?? '',
    sourceName: row.source_name ?? '',
    licenceName: row.licence_name ?? '',
    licenceUrl: row.licence_url ?? null,
    rightsBasis: (row.rights_basis ?? 'platform_authored') as RightsBasis,
    rightsNote: row.rights_note ?? null,
    fileName: row.file_name ?? null,
    fileSizeBytes: numberOrNull(row.file_size_bytes),
    mimeType: row.mime_type ?? null,
  };
}

function toAdminResource(row: ResourceRow): AdminResource {
  return {
    ...toDetail(row),
    categoryId: row.category_id ?? '',
    academyId: row.academy_id ?? null,
    filePath: row.file_path ?? null,
    externalUrl: row.external_url ?? null,
    coverImagePath: row.cover_image_path ?? null,
    status: (row.status ?? 'draft') as ResourceStatus,
    rightsConfirmedBy: row.rights_confirmed_by ?? null,
    rightsConfirmedAt: row.rights_confirmed_at ? row.rights_confirmed_at.toISOString() : null,
    createdBy: row.created_by ?? null,
    updatedBy: row.updated_by ?? null,
    createdAt: (row.created_at ?? new Date(0)).toISOString(),
    updatedAt: (row.updated_at ?? new Date(0)).toISOString(),
  };
}

function sqlErrorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

function mapDbError(error: unknown): never {
  const code = sqlErrorCode(error);
  const message = error instanceof Error ? error.message : '';
  if (code === 'P0002' || message.includes('not_found')) {
    throw Object.assign(new Error('not_found'), { code: 'P0002' });
  }
  if (code === '23505' || message.includes('duplicate key')) {
    throw Object.assign(new Error('duplicate key'), { code: '23505' });
  }
  throw error;
}

export const postgresLibraryRepository: LibraryRepository = {
  async listPublicResources(query: ListPublicQuery): Promise<ListPublicResult> {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? Math.min(Math.floor(query.pageSize), 50) : 12;

    return readAs('anon', async (client) => {
      const params: unknown[] = [];
      const where = [`r.status = 'published'`, `r.deleted_at is null`, `c.is_active`];

      if (query.search) {
        params.push(`%${query.search}%`);
        const i = params.length;
        where.push(`(
          r.title ilike $${i} or r.summary ilike $${i} or r.author_name ilike $${i}
          or exists (
            select 1 from library.resource_tags rt
            join library.tags t on t.id = rt.tag_id
            where rt.resource_id = r.id and t.is_active and t.name ilike $${i}
          )
        )`);
      }
      if (query.category) {
        params.push(query.category);
        where.push(`c.slug = $${params.length}`);
      }
      if (query.tag) {
        params.push(query.tag);
        const i = params.length;
        where.push(`exists (
          select 1 from library.resource_tags rt
          join library.tags t on t.id = rt.tag_id
          where rt.resource_id = r.id and t.is_active and t.slug = $${i}
        )`);
      }
      if (query.type) {
        params.push(query.type);
        where.push(`r.resource_type = $${params.length}`);
      }
      if (query.academy) {
        params.push(query.academy);
        where.push(`a.slug = $${params.length}`);
      }

      const order =
        query.sort === 'downloads'
          ? `order by r.download_count desc, r.published_at desc nulls last, r.id desc`
          : `order by r.published_at desc nulls last, r.id desc`;

      const countResult = await client.query<{ total: number }>(
        `select count(*)::int as total ${PUBLIC_FROM} where ${where.join(' and ')}`,
        params,
      );
      const total = countResult.rows[0]?.total ?? 0;

      params.push(pageSize, (page - 1) * pageSize);
      const rows = await client.query<ResourceRow>(
        `select ${PUBLIC_COLUMNS} ${PUBLIC_FROM}
         where ${where.join(' and ')}
         ${order}
         limit $${params.length - 1} offset $${params.length}`,
        params,
      );

      const items = rows.rows.map(toSummary);
      return { items, total, page, pageSize, hasMore: page * pageSize < total };
    });
  },

  async findPublicResourceBySlug(slug: string): Promise<ResourceDetail | null> {
    return readAs('anon', async (client) => {
      const result = await client.query<ResourceRow>(
        `select ${PUBLIC_COLUMNS}, r.description, r.file_name, r.file_size_bytes, r.mime_type,
                r.source_name, r.licence_name, r.licence_url, r.rights_basis, r.rights_note
         ${PUBLIC_FROM}
         where r.slug = $1 and r.status = 'published' and r.deleted_at is null and c.is_active`,
        [slug],
      );
      const row = result.rows[0];
      return row ? toDetail(row) : null;
    });
  },

  async findRelatedPublicResources(input): Promise<ResourceSummary[]> {
    if (!input.categorySlug && input.tagSlugs.length === 0) return [];
    return readAs('anon', async (client) => {
      const params: unknown[] = [input.categorySlug, input.tagSlugs, Math.min(6, Math.max(1, input.limit))];
      const result = await client.query<ResourceRow>(
        `select ${PUBLIC_COLUMNS} ${PUBLIC_FROM}
         where r.status = 'published' and r.deleted_at is null and c.is_active
           and (
             ($1::text is not null and c.slug = $1)
             or exists (
               select 1 from library.resource_tags rt
               join library.tags t on t.id = rt.tag_id and t.is_active
               where rt.resource_id = r.id and t.slug = any($2::text[])
             )
           )
         order by r.published_at desc nulls last, r.id desc
         limit $3`,
        params,
      );
      return result.rows.map(toSummary);
    });
  },

  async listPublicFacets(): Promise<LibraryFacets> {
    return readAs('anon', async (client) => {
      const [categories, tags, academies] = await Promise.all([
        client.query<{
          id: string;
          slug: string;
          name: string;
          description: string | null;
          position: number;
          is_active: boolean;
        }>(
          `select id, slug, name, description, position, is_active
           from library.categories where is_active order by position asc, name asc`,
        ),
        client.query<{ id: string; slug: string; name: string; is_active: boolean }>(
          `select id, slug, name, is_active from library.tags where is_active order by name asc`,
        ),
        client.query<{ id: string; slug: string; name: string }>(
          `select id, slug, name from catalogue.academies where is_active order by position asc, name asc`,
        ),
      ]);

      return {
        categories: categories.rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          description: row.description,
          position: row.position,
          isActive: row.is_active,
        })),
        tags: tags.rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          isActive: row.is_active,
        })),
        academies: academies.rows,
      };
    });
  },

  async recordAccess(slug: string): Promise<AccessTarget | null> {
    return readAs('anon', async (client) => {
      const result = await client.query<{
        resource_type: ResourceType;
        file_path: string | null;
        external_url: string | null;
        file_name: string | null;
        mime_type: string | null;
      }>('select resource_type, file_path, external_url, file_name, mime_type from library.record_access($1)', [
        slug,
      ]);
      const row = result.rows[0];
      if (!row) return null;
      return {
        resourceType: row.resource_type,
        filePath: row.file_path,
        externalUrl: row.external_url,
        fileName: row.file_name,
        mimeType: row.mime_type,
      };
    });
  },

  async listPublishedForSitemap(): Promise<SitemapResource[]> {
    return readAs('anon', async (client) => {
      const result = await client.query<{ slug: string; published_at: Date | null }>(
        `select r.slug, r.published_at
         from library.resources r
         join library.categories c on c.id = r.category_id and c.is_active
         where r.status = 'published' and r.deleted_at is null
         order by r.published_at desc nulls last, r.id desc`,
      );
      return result.rows.map((row) => ({
        slug: row.slug,
        publishedAt: row.published_at ? row.published_at.toISOString() : null,
      }));
    });
  },

  async listAdminResources(actorId: string): Promise<AdminResource[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<ResourceRow>(
          `select ${ADMIN_COLUMNS} ${PUBLIC_FROM}
           order by r.updated_at desc, r.id desc`,
        );
        return result.rows.map(toAdminResource);
      },
      actorId,
    );
  },

  async getAdminResource(actorId: string, id: string): Promise<AdminResource | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<ResourceRow>(
          `select ${ADMIN_COLUMNS} ${PUBLIC_FROM} where r.id = $1`,
          [id],
        );
        const row = result.rows[0];
        return row ? toAdminResource(row) : null;
      },
      actorId,
    );
  },

  async createResource(actorId: string, input: CreateResourceRecord): Promise<{ id: string }> {
    return readAs(
      'authenticated',
      async (client) => {
        try {
          const result = await client.query<{ id: string }>(
            `select library.create_resource(
               $1, $2, $3, $4, $5::uuid, $6::uuid, $7, $8, $9, $10::bigint, $11, $12, $13,
               $14, $15, $16, $17, $18, $19, $20::text[]
             ) as id`,
            [
              input.slug,
              input.title,
              input.summary,
              input.description,
              input.categoryId,
              input.academyId,
              input.resourceType,
              input.filePath,
              input.fileName,
              input.fileSizeBytes,
              input.mimeType,
              input.externalUrl,
              input.coverImagePath,
              input.authorName,
              input.sourceName,
              input.licenceName,
              input.licenceUrl,
              input.rightsBasis,
              input.rightsNote,
              input.tags,
            ],
          );
          const id = result.rows[0]?.id;
          if (!id) throw new Error('resource_create_failed');
          return { id };
        } catch (error) {
          return mapDbError(error);
        }
      },
      actorId,
    );
  },

  async updateResource(
    actorId: string,
    id: string,
    input: UpdateResourceRecord,
  ): Promise<{ id: string } | null> {
    return readAs(
      'authenticated',
      async (client) => {
        try {
          await client.query(
            `select library.update_resource(
               $1::uuid, $2, $3, $4, $5::uuid, $6::uuid, $7, $8, $9, $10::bigint, $11, $12, $13,
               $14, $15, $16, $17, $18, $19, $20::text[], $21
             )`,
            [
              id,
              input.title,
              input.summary,
              input.description,
              input.categoryId,
              input.academyId,
              input.resourceType,
              input.filePath,
              input.fileName,
              input.fileSizeBytes,
              input.mimeType,
              input.externalUrl,
              input.coverImagePath,
              input.authorName,
              input.sourceName,
              input.licenceName,
              input.licenceUrl,
              input.rightsBasis,
              input.rightsNote,
              input.tags,
              Boolean(input.confirmRights),
            ],
          );
          return { id };
        } catch (error) {
          if (sqlErrorCode(error) === 'P0002') return null;
          return mapDbError(error);
        }
      },
      actorId,
    );
  },

  async setResourceStatus(
    actorId: string,
    id: string,
    action,
    reason,
    confirmRights,
  ): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        try {
          await client.query('select library.set_resource_status($1, $2, $3, $4)', [
            id,
            action,
            reason,
            confirmRights,
          ]);
        } catch (error) {
          mapDbError(error);
        }
      },
      actorId,
    );
  },

  async listAdminCategories(actorId: string): Promise<LibraryCategory[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{
          id: string;
          slug: string;
          name: string;
          description: string | null;
          position: number;
          is_active: boolean;
          resource_count: number;
        }>(
          `select k.id, k.slug, k.name, k.description, k.position, k.is_active,
                  (select count(*) from library.resources r where r.category_id = k.id)::int as resource_count
           from library.categories k
           order by k.position asc, k.name asc`,
        );
        return result.rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          description: row.description,
          position: row.position,
          isActive: row.is_active,
          resourceCount: row.resource_count,
        }));
      },
      actorId,
    );
  },

  async createCategory(actorId, input): Promise<{ id: string }> {
    return readAs(
      'authenticated',
      async (client) => {
        try {
          const result = await client.query<{ id: string }>(
            'select library.create_category($1, $2, $3) as id',
            [input.slug, input.name, input.description],
          );
          return { id: result.rows[0]?.id ?? '' };
        } catch (error) {
          return mapDbError(error);
        }
      },
      actorId,
    );
  },

  async updateCategory(actorId, id, input): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        try {
          await client.query('select library.update_category($1, $2, $3, $4, $5)', [
            id,
            input.name,
            input.description,
            input.position,
            input.isActive,
          ]);
        } catch (error) {
          mapDbError(error);
        }
      },
      actorId,
    );
  },

  async listAdminTags(actorId: string): Promise<LibraryTag[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<{ id: string; slug: string; name: string; is_active: boolean }>(
          'select id, slug, name, is_active from library.tags order by name asc',
        );
        return result.rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          isActive: row.is_active,
        }));
      },
      actorId,
    );
  },

  async createTag(actorId, input): Promise<{ id: string }> {
    return readAs(
      'authenticated',
      async (client) => {
        try {
          const result = await client.query<{ id: string }>(
            'select library.create_tag($1, $2) as id',
            [input.slug, input.name],
          );
          return { id: result.rows[0]?.id ?? '' };
        } catch (error) {
          return mapDbError(error);
        }
      },
      actorId,
    );
  },

  async updateTag(actorId, id, input): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        try {
          await client.query('select library.update_tag($1, $2, $3)', [id, input.name, input.isActive]);
        } catch (error) {
          mapDbError(error);
        }
      },
      actorId,
    );
  },

  async setVisibility(actorId, enabled): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select library.set_library_visibility($1)', [enabled]);
      },
      actorId,
    );
  },
};

