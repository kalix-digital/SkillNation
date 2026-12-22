import { randomUUID } from 'node:crypto';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_GENERATE_RULE } from '@/lib/rate-limit';
import { fail, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { editStudioDesign } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/studio/projects/{id}/edit (SN-API-177, SN-FS-STU-001 §4.3, F10/F12/F19/F20).
 * Mode 3 precision edit. Body `{ instruction, assetId?, regions?, confirmOptional?,
 * confirmProtected?, idempotencyKey? }`; the `Idempotency-Key` header is also accepted. A
 * supplied `regions` list is saved first (SN-API-180). Answers `503 provider_unavailable` while
 * `feature_ai` is off and uses the 10/min generate/edit limit. Returns `202` with the job
 * record, applied changes, diff flags, optional suggestions, quality report and, for a clean
 * result, the delivered version (a flagged result returns `pendingDocument` for acceptance).
 */
export async function POST(request: Request, { params }: Params): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-edit', subject: auth.actor.id }],
      STUDIO_GENERATE_RULE,
    );
    if (limited) return limited;
    if (!(await aiEnabled())) {
      return fail(503, 'provider_unavailable', 'AI is turned off right now. No credits were charged.');
    }
    const { id } = await params;
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const headerKey = request.headers.get('idempotency-key');
    const idempotencyKey =
      typeof input.idempotencyKey === 'string' && input.idempotencyKey.trim()
        ? input.idempotencyKey
        : headerKey && headerKey.trim()
          ? headerKey
          : randomUUID();
    const result = await editStudioDesign(auth.actor.id, id, {
      instruction: input.instruction,
      assetId: input.assetId,
      regions: input.regions,
      confirmOptional: input.confirmOptional,
      confirmProtected: input.confirmProtected,
      idempotencyKey,
    });
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 202 });
  } catch {
    return serverError();
  }
}
