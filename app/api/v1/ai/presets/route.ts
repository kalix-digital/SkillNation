import { consumeRateLimit, clientAddress, limitBucket, AI_PUBLIC_RULE } from '@/lib/rate-limit';
import { fail, ok, rateLimited, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { listAiPublicPresets } from '@/modules/ai';

export const dynamic = 'force-dynamic';

/** GET /api/v1/ai/presets (SN-API-150). Enabled preset metadata only; never prompt text. */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await aiEnabled())) return fail(404, 'not_found', 'Not available.');
    const limit = await consumeRateLimit(limitBucket('ai-public', clientAddress(request)), AI_PUBLIC_RULE);
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);
    const presets = await listAiPublicPresets();
    return ok(presets, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
