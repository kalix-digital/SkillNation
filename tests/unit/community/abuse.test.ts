import { describe, expect, it, vi } from 'vitest';
import { communityRouteFailure } from '@/app/api/v1/community/respond';
import { communityError } from '@/modules/community/adapters/postgres-community-repository';
import {
  createCommunityComment,
  createCommunityPost,
  reportCommunityItem,
  toggleCommunityReaction,
} from '@/modules/community/application/community';
import type { CommunityResult } from '@/modules/community';
import type { CommunityRepository } from '@/modules/community/ports/community-repository';

type CommunityFailure = Extract<CommunityResult<unknown>, { ok: false }>;
import {
  COMMUNITY_ADMIN_RULE,
  COMMUNITY_COMMENT_RULE,
  COMMUNITY_FOLLOW_RULE,
  COMMUNITY_GUIDELINES_RULE,
  COMMUNITY_POST_RULE,
  COMMUNITY_READ_RULE,
  COMMUNITY_REACTION_RULE,
  COMMUNITY_REPORT_RULE,
  COMMUNITY_WRITE_RULE,
  limitBucket,
} from '@/lib/rate-limit';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const POST = '33333333-3333-4333-8333-333333333333';

function stubRepo(overrides: Partial<CommunityRepository> = {}): CommunityRepository {
  return {
    getGroup: vi.fn(),
    createPost: vi.fn(),
    createComment: vi.fn(),
    toggleReaction: vi.fn(),
    reportItem: vi.fn(),
    ...overrides,
  } as unknown as CommunityRepository;
}

describe('Community rate-limit rules (SN-FS-COM-001 §9)', () => {
  it('keeps every account limit at the specified value', () => {
    expect(COMMUNITY_POST_RULE).toEqual({ limit: 5, windowSeconds: 600 });
    expect(COMMUNITY_COMMENT_RULE).toEqual({ limit: 15, windowSeconds: 600 });
    expect(COMMUNITY_REACTION_RULE).toEqual({ limit: 60, windowSeconds: 600 });
    expect(COMMUNITY_FOLLOW_RULE).toEqual({ limit: 60, windowSeconds: 600 });
    expect(COMMUNITY_REPORT_RULE).toEqual({ limit: 20, windowSeconds: 86400 });
    expect(COMMUNITY_GUIDELINES_RULE).toEqual({ limit: 10, windowSeconds: 3600 });
  });

  it('keeps the edge read, write and admin limits', () => {
    expect(COMMUNITY_READ_RULE).toEqual({ limit: 120, windowSeconds: 60 });
    expect(COMMUNITY_WRITE_RULE).toEqual({ limit: 30, windowSeconds: 60 });
    expect(COMMUNITY_ADMIN_RULE).toEqual({ limit: 60, windowSeconds: 60 });
  });

  it('hashes the subject in a bucket so no account id, email or IP is stored', () => {
    const bucket = limitBucket('community:post', 'learner@example.test');
    expect(bucket).not.toContain('learner@example.test');
    expect(bucket).toMatch(/^community:post:[a-f0-9]{64}$/);
    expect(limitBucket('community:post', '  LEARNER@Example.Test ')).toBe(bucket);
    expect(limitBucket('community:post', 'other@example.test')).not.toBe(bucket);
  });
});

describe('Community route failure mapping', () => {
  it('answers 429 with Retry-After when the database rate limit is hit', async () => {
    const response = communityRouteFailure(communityError({ code: 'P0001', message: 'rate_limited:37' }));
    expect(response).not.toBeNull();
    expect(response!.status).toBe(429);
    expect(response!.headers.get('Retry-After')).toBe('37');
    const body = (await response!.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('rate_limited');
  });

  it('falls back to 60 seconds when a rate-limited result has no valid wait', () => {
    const result: CommunityResult<unknown> = {
      ok: false,
      code: 'rate_limited',
      message: 'Too many requests.',
    };
    const response = communityRouteFailure(result);
    expect(response!.status).toBe(429);
    expect(response!.headers.get('Retry-After')).toBe('60');
    expect(communityError({ code: 'P0001', message: 'rate_limited:0' })).toMatchObject({
      code: 'rate_limited',
      retryAfterSeconds: 60,
    });
    expect(communityError({ code: 'P0001', message: 'rate_limited:NaN' })).toMatchObject({
      code: 'rate_limited',
      retryAfterSeconds: 60,
    });
  });

  it('keeps write restrictions, privacy and moderation refusals apart', async () => {
    const cases: Array<[CommunityFailure, number, string]> = [
      [{ ok: false, code: 'feature_disabled', message: 'off' }, 404, 'not_found'],
      [{ ok: false, code: 'not_found', message: 'missing' }, 404, 'not_found'],
      [{ ok: false, code: 'unauthenticated', message: 'sign in' }, 401, 'unauthenticated'],
      [{ ok: false, code: 'email_verification_required', message: 'verify' }, 401, 'email_verification_required'],
      [{ ok: false, code: 'forbidden', message: 'no' }, 403, 'forbidden'],
      [{ ok: false, code: 'account_inactive', message: 'inactive' }, 403, 'forbidden'],
      [{ ok: false, code: 'community_adults_only', message: 'adults only' }, 403, 'community_adults_only'],
      [{ ok: false, code: 'community_restricted', message: 'muted' }, 403, 'community_restricted'],
      [{ ok: false, code: 'guidelines_acceptance_required', message: 'accept' }, 403, 'guidelines_acceptance_required'],
      [{ ok: false, code: 'self_moderation', message: 'own item' }, 403, 'self_moderation'],
      [{ ok: false, code: 'different_admin_required', message: 'other admin' }, 403, 'different_admin_required'],
      [{ ok: false, code: 'duplicate_post', message: 'same post' }, 409, 'duplicate_post'],
      [{ ok: false, code: 'edit_window_closed', message: 'too late' }, 409, 'edit_window_closed'],
      [{ ok: false, code: 'invalid_state', message: 'wrong state' }, 409, 'invalid_state'],
      [{ ok: false, code: 'self_reaction', message: 'own post' }, 422, 'self_reaction'],
      [{ ok: false, code: 'validation_failed', message: 'short body', field: 'body' }, 422, 'validation_failed'],
    ];
    for (const [result, status, code] of cases) {
      const response = communityRouteFailure(result);
      expect(response, code).not.toBeNull();
      expect(response!.status, code).toBe(status);
      const body = (await response!.json()) as { error: { code: string; fields: Record<string, string> } };
      expect(body.error.code, code).toBe(code);
      if (result.code === 'validation_failed') {
        expect(body.error.fields.body).toBe('short body');
      }
    }
    expect(communityRouteFailure({ ok: true, value: { id: POST } })).toBeNull();
  });
});

describe('Community abuse inputs are refused before the database', () => {
  it('refuses a post that is too short, too long or has a bad title', async () => {
    const repository = stubRepo();
    const short = await createCommunityPost(ACTOR, 'study-group', { title: 'Hello there', body: 'too short' }, { repository });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.field).toBe('body');
    const long = await createCommunityPost(ACTOR, 'study-group', { title: 'Hello there', body: 'a'.repeat(5001) }, { repository });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.field).toBe('body');
    const title = await createCommunityPost(ACTOR, 'study-group', { title: 'x', body: 'A body that is long enough.' }, { repository });
    expect(title.ok).toBe(false);
    if (!title.ok) expect(title.field).toBe('title');
    expect(repository.getGroup).not.toHaveBeenCalled();
    expect(repository.createPost).not.toHaveBeenCalled();
  });

  it('refuses an oversized comment and a malformed reply target', async () => {
    const repository = stubRepo();
    const long = await createCommunityComment(ACTOR, POST, { body: 'a'.repeat(2001) }, { repository });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.field).toBe('body');
    const parent = await createCommunityComment(ACTOR, POST, { body: 'A reply.', parentId: 'not-a-uuid' }, { repository });
    expect(parent.ok).toBe(false);
    if (!parent.ok) expect(parent.field).toBe('parentId');
    expect(repository.createComment).not.toHaveBeenCalled();
  });

  it('refuses report targets, categories and detail that do not match the rules', async () => {
    const repository = stubRepo();
    const targetType = await reportCommunityItem(ACTOR, { targetType: 'feed', targetId: POST, category: 'spam' }, { repository });
    expect(targetType.ok).toBe(false);
    const targetId = await reportCommunityItem(ACTOR, { targetType: 'post', targetId: 'x', category: 'spam' }, { repository });
    expect(targetId.ok).toBe(false);
    const category = await reportCommunityItem(ACTOR, { targetType: 'post', targetId: POST, category: 'rude' }, { repository });
    expect(category.ok).toBe(false);
    const detail = await reportCommunityItem(
      ACTOR,
      { targetType: 'post', targetId: POST, category: 'spam', detail: 'a'.repeat(501) },
      { repository },
    );
    expect(detail.ok).toBe(false);
    if (!detail.ok) expect(detail.field).toBe('detail');
    expect(repository.reportItem).not.toHaveBeenCalled();
  });

  it('refuses a reaction with no target or two targets', async () => {
    const repository = stubRepo();
    const none = await toggleCommunityReaction(ACTOR, {}, { repository });
    expect(none.ok).toBe(false);
    const both = await toggleCommunityReaction(ACTOR, { postId: POST, commentId: POST }, { repository });
    expect(both.ok).toBe(false);
    expect(repository.toggleReaction).not.toHaveBeenCalled();
  });

});
