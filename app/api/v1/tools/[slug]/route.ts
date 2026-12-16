import { toolsEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { listCourses } from '@/modules/catalogue';
import { getToolBySlug } from '@/modules/tools';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/tools/{slug} (SN-API-123, SN-FS-TOOLS-001 F02/F08/F10).
 * Related courses are included only from real published rows in the related category.
 * Library resources are added when the Library module ships (P14-5).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    if (!(await toolsEnabled())) return fail(404, 'not_found', 'Not found.');

    const tool = await getToolBySlug(slug);
    if (!tool) return fail(404, 'not_found', 'That tool does not exist.');

    let relatedCourses: unknown[] = [];
    if (tool.relatedCategorySlug) {
      const { result, error } = await listCourses({
        category: tool.relatedCategorySlug,
        sort: 'popular',
        limit: '4',
      });
      if (!error) relatedCourses = result.items;
    }

    return ok(
      { ...tool, relatedCourses, relatedResources: [] },
      { nextCursor: null, hasMore: false },
    );
  } catch {
    return serverError();
  }
}
