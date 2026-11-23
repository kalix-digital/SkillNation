import { getPublicProfile } from '@/modules/instructor';
import { fail, ok, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** GET /api/v1/instructors/{slug} (SN-API-015, SN-FS-IM-F07). Public, no session required. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    const result = await getPublicProfile(slug);
    if (!result.ok) return fail(404, 'not_found', 'This instructor profile is not available.');
    return ok(result.profile);
  } catch {
    return serverError();
  }
}
