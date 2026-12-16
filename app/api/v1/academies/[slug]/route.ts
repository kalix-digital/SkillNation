import { academiesEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { getAcademyBySlug } from '@/modules/catalogue';

export const dynamic = 'force-dynamic';

/** GET /api/v1/academies/{slug} (SN-API-121, SN-FS-ACA-001 F06/F12). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    if (!(await academiesEnabled())) return fail(404, 'not_found', 'Not found.');
    const academy = await getAcademyBySlug(slug);
    if (!academy) return fail(404, 'not_found', 'That academy does not exist.');
    return ok(academy, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
