import { readAs } from '@/lib/db';
import type { Tool } from '../domain/tool';
import type { ListToolsQuery, ToolsRepository, UpdateToolInput } from '../ports/tools-repository';

type ToolRow = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  category_key: string;
  icon_key: string | null;
  related_category_slug: string | null;
  position: number;
  is_active: boolean;
  seo_title: string | null;
  seo_description: string | null;
};

const COLUMNS = `id, slug, name, summary, description, category_key, icon_key,
  related_category_slug, position, is_active, seo_title, seo_description`;

const CATEGORY_ORDER = `array_position(
  array['education', 'business', 'documents', 'career', 'technology', 'practical'],
  category_key
)`;

function toTool(row: ToolRow): Tool {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    description: row.description,
    categoryKey: row.category_key,
    iconKey: row.icon_key,
    relatedCategorySlug: row.related_category_slug,
    position: row.position,
    isActive: row.is_active,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  };
}

function sqlErrorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

export const postgresToolsRepository: ToolsRepository = {
  async listPublicTools(query: ListToolsQuery): Promise<Tool[]> {
    return readAs('anon', async (client) => {
      const params: unknown[] = [];
      const where = ['is_active'];
      if (query.category) {
        params.push(query.category);
        where.push(`category_key = $${params.length}`);
      }
      if (query.q) {
        params.push(query.q);
        where.push(
          `(name ilike '%' || $${params.length} || '%' or summary ilike '%' || $${params.length} || '%' or description ilike '%' || $${params.length} || '%')`,
        );
      }
      const result = await client.query<ToolRow>(
        `select ${COLUMNS}
         from tools.tools
         where ${where.join(' and ')}
         order by ${CATEGORY_ORDER} asc, position asc, name asc`,
        params,
      );
      return result.rows.map(toTool);
    });
  },

  async findPublicToolBySlug(slug: string): Promise<Tool | null> {
    return readAs('anon', async (client) => {
      const result = await client.query<ToolRow>(
        `select ${COLUMNS} from tools.tools where slug = $1 and is_active`,
        [slug],
      );
      const row = result.rows[0];
      return row ? toTool(row) : null;
    });
  },

  async listAdminTools(actorId: string): Promise<Tool[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<ToolRow>(
          `select ${COLUMNS}
           from tools.tools
           order by ${CATEGORY_ORDER} asc, position asc, name asc`,
        );
        return result.rows.map(toTool);
      },
      actorId,
    );
  },

  async updateTool(actorId: string, id: string, input: UpdateToolInput): Promise<{ id: string } | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const current = await client.query<{
          description: string;
          related_category_slug: string | null;
          position: number;
        }>(
          'select description, related_category_slug, position from tools.tools where id = $1',
          [id],
        );
        const row = current.rows[0];
        if (!row) return null;

        const description = input.description ?? row.description;
        const related = input.relatedCategorySlug === undefined ? row.related_category_slug : input.relatedCategorySlug;
        const position = input.position ?? row.position;

        try {
          await client.query('select tools.update_tool($1, $2, $3, $4)', [
            id,
            description,
            related,
            position,
          ]);
        } catch (error) {
          if (sqlErrorCode(error) === 'P0002') return null;
          throw error;
        }
        return { id };
      },
      actorId,
    );
  },

  async setToolActive(
    actorId: string,
    id: string,
    isActive: boolean,
  ): Promise<{ id: string; isActive: boolean } | null> {
    return readAs(
      'authenticated',
      async (client) => {
        try {
          await client.query('select tools.set_tool_active($1, $2)', [id, isActive]);
        } catch (error) {
          if (sqlErrorCode(error) === 'P0002') return null;
          throw error;
        }
        return { id, isActive };
      },
      actorId,
    );
  },

  async setToolsVisibility(actorId: string, enabled: boolean): Promise<void> {
    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select tools.set_tools_visibility($1)', [enabled]);
      },
      actorId,
    );
  },
};
