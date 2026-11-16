import { listCategories } from '@/modules/catalogue';
import { ok, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** GET /api/v1/categories (SN-API-013). */
export async function GET(): Promise<Response> {
  try {
    return ok(await listCategories());
  } catch {
    return serverError();
  }
}
