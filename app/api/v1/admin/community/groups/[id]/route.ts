import { getActor } from '@/lib/auth/actor';
import { canEditCommunityGroups, canManageCommunity } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { saveCommunityGroup, setCommunityGroupState } from '@/modules/community';
import { adminCommunityFailure } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * PATCH /api/v1/admin/community/groups/{id} (SN-API-201). Edit a group (Administrator or Content
 * Manager) and/or set `state` to `published` or `archived` (Administrator or Super Administrator
 * only). Every change is audited.
 */
export async function PATCH(request: Request, { params }: Params): Promise<Response> {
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
    const { id } = await params;
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const state = input.state;
    const hasState = state !== undefined;
    const hasFields = ['slug', 'title', 'categoryId', 'description', 'purpose', 'rules'].some((key) => key in input);
    if (!hasState && !hasFields) {
      return fail(422, 'validation_failed', 'Send group fields or a state of published or archived.');
    }
    let lastValue: unknown = { id };
    if (hasFields) {
      const saved = await saveCommunityGroup(actor.id, { ...input, id });
      const failure = adminCommunityFailure(saved);
      if (failure) return failure;
      if (!saved.ok) return serverError();
      lastValue = saved.value;
    }
    if (hasState) {
      if (state !== 'published' && state !== 'archived') {
        return fail(422, 'validation_failed', 'Choose a state of published or archived.', {
          state: 'Choose published or archived.',
        });
      }
      if (!canManageCommunity(actor)) {
        return fail(403, 'forbidden', 'Only an Administrator publishes or archives a group.');
      }
      const changed = await setCommunityGroupState(actor.id, id, state);
      const failure = adminCommunityFailure(changed);
      if (failure) return failure;
      if (!changed.ok) return serverError();
      lastValue = changed.value;
    }
    return ok(lastValue);
  } catch {
    return serverError();
  }
}
