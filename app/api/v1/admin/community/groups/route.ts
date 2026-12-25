import { getActor } from '@/lib/auth/actor';
import { canEditCommunityGroups } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { saveCommunityGroup } from '@/modules/community';
import { adminCommunityFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/community/groups (SN-API-201). Create a group as a draft; Administrator and
 * Content Manager. Audited as `community.group_saved`. Publishing or archiving is a separate
 * Administrator-only step through PATCH /api/v1/admin/community/groups/{id}.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canEditCommunityGroups(actor)) {
      return fail(403, 'forbidden', 'Administrator or Content Manager access only.');
    }
    const limited = await enforceRateLimit(
      [{ namespace: 'community-admin', subject: actor.id }],
      COMMUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const result = await saveCommunityGroup(actor.id, { ...input, id: undefined });
    const failure = adminCommunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
