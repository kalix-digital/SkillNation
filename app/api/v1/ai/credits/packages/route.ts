import { fail, ok, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { listActiveAiPackages } from '@/modules/ai';

export const dynamic = 'force-dynamic';

/** GET /api/v1/ai/credits/packages (SN-API-162). Active NGN packages; inactive rows never appear. */
export async function GET(): Promise<Response> {
  try {
    if (!(await aiEnabled())) return fail(404, 'not_found', 'Not available.');
    return ok(await listActiveAiPackages(), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
