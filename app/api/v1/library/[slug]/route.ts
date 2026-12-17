import { libraryEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { clientAddress, enforceRateLimit, LIBRARY_LIST_RULE } from '@/lib/rate-limit';
import { getPublicResource } from '@/modules/library';

export const dynamic = 'force-dynamic';

/** GET /api/v1/library/{slug} (SN-API-125, SN-FS-LIB-001 F07). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    if (!(await libraryEnabled())) return fail(404, 'not_found', 'Not found.');

    const limited = await enforceRateLimit(
      [{ namespace: 'library-list', subject: clientAddress(request) }],
      LIBRARY_LIST_RULE,
    );
    if (limited) return limited;

    const resource = await getPublicResource(slug);
    if (!resource) return fail(404, 'not_found', 'That resource does not exist.');

    return ok(resource);
  } catch {
    return serverError();
  }
}
