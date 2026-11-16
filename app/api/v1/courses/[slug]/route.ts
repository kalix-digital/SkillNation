import { getCourseBySlug } from '@/modules/catalogue';
import { fail, ok, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** GET /api/v1/courses/{slug} (SN-API-012). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    const course = await getCourseBySlug(slug);
    if (!course) {
      return fail(404, 'not_found', 'This course is not available.');
    }
    return ok(course);
  } catch {
    return serverError();
  }
}
