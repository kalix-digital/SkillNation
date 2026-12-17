import { libraryEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { clientAddress, enforceRateLimit, LIBRARY_DOWNLOAD_RULE } from '@/lib/rate-limit';
import { DOWNLOAD_TTL_SECONDS, recordResourceAccess, signLibraryFile } from '@/modules/library';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/library/{slug}/download (SN-API-126, SN-FS-LIB-001 F08/F09).
 *
 * Public and rate limited to 15 actions per minute per IP per resource. The access function
 * checks the public flag and published state, increments the real counter atomically and records
 * no identity. Hosted files return a signed URL that expires in 5 minutes; external links return
 * their https target for the client to open with rel="noopener noreferrer".
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  try {
    if (!(await libraryEnabled())) return fail(404, 'not_found', 'Not found.');

    const limited = await enforceRateLimit(
      [{ namespace: 'library-download', subject: `${clientAddress(request)}:${slug.toLowerCase()}` }],
      LIBRARY_DOWNLOAD_RULE,
    );
    if (limited) return limited;

    const access = await recordResourceAccess(slug);
    if (!access.ok) {
      if (access.code === 'not_found') return fail(404, 'not_found', 'That resource does not exist.');
      return fail(503, 'media_unavailable', access.message ?? 'This resource is not available right now.');
    }

    if (access.value.type === 'external') {
      return ok({ type: 'external', url: access.value.url, expiresAt: null });
    }

    const signed = await signLibraryFile(access.value.filePath, access.value.fileName);
    if (!signed) {
      return fail(503, 'media_unavailable', 'This file is not available right now. Try again or report it.');
    }

    return ok({
      type: 'download',
      url: signed.url,
      expiresAt: signed.expiresAt,
      expiresInSeconds: DOWNLOAD_TTL_SECONDS,
    });
  } catch {
    return serverError();
  }
}
