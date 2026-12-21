import { randomUUID } from 'node:crypto';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_GENERATE_RULE } from '@/lib/rate-limit';
import { fail, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { reviewStudioProject } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/studio/projects/{id}/analyze (SN-API-176, SN-FS-STU-001 F09/F14/F19/F20).
 * Mode 2 analysis or Mode 5 consultation. Body `{ mode?, assetId?, question?, idempotencyKey? }`;
 * the `Idempotency-Key` header is also accepted. Returns the job record with the structured
 * report; no version, asset or document is changed. While `feature_ai` is off the route answers
 * 503 and no provider call or credit hold happens.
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
      [{ namespace: 'studio-analyze', subject: auth.actor.id }],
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
    const result = await reviewStudioProject(auth.actor.id, id, {
      mode: input.mode,
      assetId: input.assetId,
      question: input.question,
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
