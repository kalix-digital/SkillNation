import { clientAddress, enforceRateLimit, COMMUNITY_READ_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { getCommunityGroup } from '@/modules/community';
import { communityRouteFailure, requireCommunityFlag } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

/**
 * GET /api/v1/community/groups/{slug} (SN-API-187). Published group detail with one page of its
 * posts, newest first, cursor paginated. Every query is scoped to this one group.
 */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  try {
    const off = await requireCommunityFlag();
    if (off) return off;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-read', subject: clientAddress(request) }],
      COMMUNITY_READ_RULE,
    );
    if (limited) return limited;
    const { slug } = await params;
    const url = new URL(request.url);
    const rawLimit = url.searchParams.get('limit');
    const limit = rawLimit === null ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return fail(422, 'validation_failed', 'limit must be between 1 and 50.');
    }
    const result = await getCommunityGroup(slug, {
      limit,
      cursor: url.searchParams.get('cursor'),
    });
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(
      { group: result.value.group, posts: result.value.posts },
      { nextCursor: result.value.nextCursor, hasMore: result.value.hasMore },
    );
  } catch {
    return serverError();
  }
}
