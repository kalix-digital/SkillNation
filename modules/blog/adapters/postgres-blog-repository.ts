import { readAs } from '@/lib/db';
import type {
  AdminBlogPost,
  BlogPost,
  BlogSection,
  BlogStatus,
  BlogSummary,
  BlogTag,
  BlogVersion,
} from '../domain/blog';
import type { BlogFields } from '../domain/blog-rules';
import type {
  BlogRepository,
  ListPublicBlogQuery,
  ListPublicBlogResult,
} from '../ports/blog-repository';

type BlogRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover_image_path: string | null;
  cover_image_alt: string | null;
  author_display_name: string | null;
  published_at: Date | string | null;
  body_sections?: BlogSection[] | null;
  seo_title?: string | null;
  seo_description?: string | null;
  category_id?: string | null;
  category_slug?: string | null;
  category_name?: string | null;
  tags: BlogTag[] | null;
  status?: BlogStatus;
  publish_at?: Date | string | null;
  version?: number;
  created_by?: string | null;
  updated_by?: string | null;
  created_at?: Date | string | null;
  updated_at?: Date | string | null;
};

type VersionRow = {
  id: string;
  post_id: string;
  version: number;
  title: string;
  excerpt: string;
  cover_image_path: string | null;
  cover_image_alt: string | null;
  category_id: string | null;
  body_sections: BlogSection[] | null;
  author_display_name: string | null;
  seo_title: string | null;
  seo_description: string | null;
  saved_by: string | null;
  saved_at: Date | string;
  published_at: Date | string | null;
};

const SELECT_COLUMNS = `p.id, p.slug, p.title, p.excerpt, p.cover_image_path, p.cover_image_alt,
  p.author_display_name, p.published_at, p.body_sections, p.seo_title, p.seo_description,
  c.id as category_id, c.slug as category_slug, c.name as category_name,
  coalesce((
    select json_agg(json_build_object('slug', t.slug, 'name', t.name) order by t.name)
    from content.blog_post_tags pt
    join library.tags t on t.id = pt.tag_id and t.is_active
    where pt.post_id = p.id
  ), '[]'::json) as tags`;

const PUBLIC_WHERE = `p.status = 'published' and p.deleted_at is null
  and p.published_at is not null and p.published_at <= now()`;

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toSummary(row: BlogRow): BlogSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    coverImagePath: row.cover_image_path,
    coverImageAlt: row.cover_image_alt,
    category:
      row.category_id && row.category_slug && row.category_name
        ? { id: row.category_id, slug: row.category_slug, name: row.category_name }
        : null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    authorDisplayName: row.author_display_name,
    publishedAt: iso(row.published_at),
  };
}

function toPost(row: BlogRow): BlogPost {
  return {
    ...toSummary(row),
    bodySections: Array.isArray(row.body_sections) ? row.body_sections : [],
    seoTitle: row.seo_title ?? null,
    seoDescription: row.seo_description ?? null,
  };
}

function toAdminPost(row: BlogRow): AdminBlogPost {
  return {
    ...toPost(row),
    status: (row.status ?? 'draft') as BlogStatus,
    publishAt: iso(row.publish_at),
    version: Number(row.version ?? 1),
    createdBy: row.created_by ?? null,
    updatedBy: row.updated_by ?? null,
    createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date(0).toISOString(),
  };
}

function toVersion(row: VersionRow): BlogVersion {
  return {
    id: row.id,
    postId: row.post_id,
    version: row.version,
    title: row.title,
    excerpt: row.excerpt,
    coverImagePath: row.cover_image_path,
    coverImageAlt: row.cover_image_alt,
    categoryId: row.category_id,
    bodySections: Array.isArray(row.body_sections) ? row.body_sections : [],
    authorDisplayName: row.author_display_name,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    savedBy: row.saved_by,
    savedAt: iso(row.saved_at) ?? new Date(0).toISOString(),
    publishedAt: iso(row.published_at),
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function mapDbError(error: unknown): never {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === '23505' || (message ?? '').includes('duplicate key')) {
    const wrapped = new Error('A post with that slug already exists.') as Error & { code?: string };
    wrapped.code = '23505';
    throw wrapped;
  }
  throw error;
}

export const postgresBlogRepository: BlogRepository = {
  async listPublicPosts(query: ListPublicBlogQuery): Promise<ListPublicBlogResult> {
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const pageSize = Math.min(24, Math.max(1, Math.floor(query.pageSize ?? 9)));
    const search = (query.search ?? '').trim().slice(0, 100);
    const category = (query.category ?? '').trim().toLowerCase();
    const tag = (query.tag ?? '').trim().toLowerCase();

    return readAs('anon', async (client) => {
      const params: unknown[] = [];
      const where: string[] = [PUBLIC_WHERE];
      if (search !== '') {
        params.push(`%${escapeLike(search)}%`);
        where.push(`(p.title ilike $${params.length} escape '\\' or p.excerpt ilike $${params.length} escape '\\')`);
      }
      if (category !== '') {
        params.push(category);
        where.push(`c.slug = $${params.length}`);
      }
      if (tag !== '') {
        params.push(tag);
        where.push(`exists (
          select 1 from content.blog_post_tags pt
          join library.tags t on t.id = pt.tag_id and t.is_active
          where pt.post_id = p.id and t.slug = $${params.length}
        )`);
      }
      const whereSql = where.join(' and ');

      const countResult = await client.query<{ count: string }>(
        `select count(*)::text as count
         from content.blog_posts p
         left join library.categories c on c.id = p.category_id
         where ${whereSql}`,
        params,
      );
      const total = Number(countResult.rows[0]?.count ?? 0);

      const listParams = [...params, pageSize, (page - 1) * pageSize];
      const result = await client.query<BlogRow>(
        `select ${SELECT_COLUMNS}
         from content.blog_posts p
         left join library.categories c on c.id = p.category_id
         where ${whereSql}
         order by p.published_at desc nulls last, p.id desc
         limit $${listParams.length - 1} offset $${listParams.length}`,
        listParams,
      );

      const items = result.rows.map(toSummary);
      return {
        items,
        total,
        page,
        pageSize,
        hasMore: page * pageSize < total,
      };
    });
  },

  async findPublicPostBySlug(slug: string): Promise<BlogPost | null> {
    return readAs('anon', async (client) => {
      const result = await client.query<BlogRow>(
        `select ${SELECT_COLUMNS}
         from content.blog_posts p
         left join library.categories c on c.id = p.category_id
         where ${PUBLIC_WHERE} and p.slug = $1
         limit 1`,
        [slug],
      );
      return result.rows[0] ? toPost(result.rows[0]) : null;
    });
  },

  async relatedPublicPosts(post: BlogPost, limit: number): Promise<BlogSummary[]> {
    return readAs('anon', async (client) => {
      const params: unknown[] = [post.id, post.category?.id ?? null];
      const sharedTag = `exists (
        select 1 from content.blog_post_tags mine
        join content.blog_post_tags other on other.tag_id = mine.tag_id
        where mine.post_id = $1 and other.post_id = p.id
      )`;
      const categoryMatch = post.category ? 'p.category_id = $2' : 'false';
      params.push(Math.min(6, Math.max(1, limit)));
      const result = await client.query<BlogRow>(
        `select ${SELECT_COLUMNS}
         from content.blog_posts p
         left join library.categories c on c.id = p.category_id
         where ${PUBLIC_WHERE} and p.id <> $1 and (${categoryMatch} or ${sharedTag})
         order by p.published_at desc nulls last
         limit $${params.length}`,
        params,
      );
      return result.rows.map(toSummary);
    });
  },

  async relatedPublicPostsByTaxonomy(input): Promise<BlogSummary[]> {
    if (!input.categorySlug && input.tagSlugs.length === 0) return [];
    return readAs('anon', async (client) => {
      const params: unknown[] = [
        input.categorySlug,
        input.tagSlugs,
        Math.min(6, Math.max(1, input.limit)),
      ];
      const result = await client.query<BlogRow>(
        `select ${SELECT_COLUMNS}
         from content.blog_posts p
         left join library.categories c on c.id = p.category_id
         where ${PUBLIC_WHERE}
           and (
             ($1::text is not null and c.slug = $1)
             or exists (
               select 1 from content.blog_post_tags pt
               join library.tags t on t.id = pt.tag_id and t.is_active
               where pt.post_id = p.id and t.slug = any($2::text[])
             )
           )
         order by p.published_at desc nulls last, p.id desc
         limit $3`,
        params,
      );
      return result.rows.map(toSummary);
    });
  },

  async listPublishedForSitemap() {
    return readAs('anon', async (client) => {
      const result = await client.query<{ slug: string; published_at: Date | null }>(
        `select p.slug, p.published_at from content.blog_posts p where ${PUBLIC_WHERE}
         order by p.published_at desc`,
      );
      return result.rows.map((row) => ({ slug: row.slug, publishedAt: iso(row.published_at) }));
    });
  },

  async publicSlugExists(slug: string): Promise<boolean> {
    return readAs('anon', async (client) => {
      const result = await client.query(
        `select 1 from content.blog_posts p where ${PUBLIC_WHERE} and p.slug = $1 limit 1`,
        [slug],
      );
      return (result.rowCount ?? 0) > 0;
    });
  },

  async listAdminPosts(actorId: string): Promise<AdminBlogPost[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<BlogRow>(
          `select ${SELECT_COLUMNS}, p.status, p.publish_at, p.version,
                  p.created_by, p.updated_by, p.created_at, p.updated_at
           from content.blog_posts p
           left join library.categories c on c.id = p.category_id
           where p.deleted_at is null
           order by p.updated_at desc, p.created_at desc`,
        );
        return result.rows.map(toAdminPost);
      },
      actorId,
    );
  },

  async getAdminPost(actorId: string, id: string): Promise<AdminBlogPost | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<BlogRow>(
          `select ${SELECT_COLUMNS}, p.status, p.publish_at, p.version,
                  p.created_by, p.updated_by, p.created_at, p.updated_at
           from content.blog_posts p
           left join library.categories c on c.id = p.category_id
           where p.id = $1 and p.deleted_at is null`,
          [id],
        );
        return result.rows[0] ? toAdminPost(result.rows[0]) : null;
      },
      actorId,
    );
  },

  async createPost(actorId: string, input: BlogFields): Promise<{ id: string }> {
    return readAs(
      'authenticated',
      async (client) => {
        try {
          const result = await client.query<{ id: string }>(
            `select content.create_blog_post($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11) as id`,
            [
              input.slug,
              input.title,
              input.excerpt,
              input.categoryId,
              input.coverImagePath,
              input.coverImageAlt,
              JSON.stringify(input.bodySections),
              input.authorDisplayName,
              input.seoTitle,
              input.seoDescription,
              input.tags,
            ],
          );
          return { id: result.rows[0]?.id ?? '' };
        } catch (error) {
          mapDbError(error);
        }
      },
      actorId,
    );
  },

  async updatePost(actorId: string, id: string, input: BlogFields): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        try {
          await client.query(
            `select content.update_blog_post($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12)`,
            [
              id,
              input.slug,
              input.title,
              input.excerpt,
              input.categoryId,
              input.coverImagePath,
              input.coverImageAlt,
              JSON.stringify(input.bodySections),
              input.authorDisplayName,
              input.seoTitle,
              input.seoDescription,
              input.tags,
            ],
          );
        } catch (error) {
          mapDbError(error);
        }
      },
      actorId,
    );
  },

  async setStatus(actorId, id, action, publishAt): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select content.set_blog_status($1, $2, $3)', [id, action, publishAt]);
      },
      actorId,
    );
  },

  async rollback(actorId, id, version): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select content.rollback_blog_post($1, $2)', [id, version]);
      },
      actorId,
    );
  },

  async listVersions(actorId: string, id: string): Promise<BlogVersion[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<VersionRow>(
          `select id, post_id, version, title, excerpt, cover_image_path, cover_image_alt,
                  category_id, body_sections, author_display_name, seo_title, seo_description,
                  saved_by, saved_at, published_at
           from content.blog_post_versions
           where post_id = $1
           order by version desc`,
          [id],
        );
        return result.rows.map(toVersion);
      },
      actorId,
    );
  },
};
