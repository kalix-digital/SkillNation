import { academiesEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAcademies } from '@/modules/catalogue';

export const dynamic = 'force-dynamic';

/** GET /api/v1/academies (SN-API-120, SN-FS-ACA-001 F05/F12). 404 while the hub flag is closed. */
export async function GET(): Promise<Response> {
  try {
    if (!(await academiesEnabled())) return fail(404, 'not_found', 'Not found.');
    return ok(await listAcademies(), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
