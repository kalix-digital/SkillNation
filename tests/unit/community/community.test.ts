import { describe, expect, it, vi } from 'vitest';
import { communityError } from '@/modules/community/adapters/postgres-community-repository';
import {
  acceptCommunityGuidelines,
  archiveCommunityCategory,
  createCommunityComment,
  createCommunityPost,
  decideCommunityAppeal,
  decodeCommunityCursor,
  deleteCommunityComment,
  deleteCommunityPost,
  editCommunityPost,
  encodeCommunityCursor,
  endCommunityRestriction,
  getCommunityGroup,
  getCommunityPost,
  listCommunityGroups,
  moderateCommunityReport,
  reportCommunityItem,
  saveCommunityCategory,
  saveCommunityGroup,
  saveCommunityGuidelines,
  setCommunityGroupState,
  toggleCommunityFollow,
  toggleCommunityReaction,
} from '@/modules/community/application/community';
import type { CommunityRepository } from '@/modules/community/ports/community-repository';

const GROUP = '11111111-1111-4111-8111-111111111111';
const POST = '22222222-2222-4222-8222-222222222222';
const COMMENT = '33333333-3333-4333-8333-333333333333';
const CATEGORY = '44444444-4444-4444-8444-444444444444';
const REPORT = '55555555-5555-4555-8555-555555555555';
const APPEAL = '66666666-6666-4666-8666-666666666666';
const ACTOR = '77777777-7777-4777-8777-777777777777';

function groupDetail() {
  return {
    id: GROUP,
    slug: 'study-group',
    title: 'Study group',
    categoryId: CATEGORY,
    categoryName: 'Study Groups',
    description: 'Study together',
    purpose: 'A place to study together every week.',
    rules: null,
    state: 'published',
    publishedAt: '2026-12-24T00:00:00.000Z',
    memberCount: 2,
    postCount: 1,
    currentGuidelinesVersion: '1.0',
  };
}

function fakeRepo(overrides: Partial<CommunityRepository> = {}): CommunityRepository {
  const base: CommunityRepository = {
    listGroups: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        categories: [{ id: CATEGORY, name: 'Study Groups', slug: 'study-groups', sortOrder: 0 }],
        groups: [groupDetail()],
      },
    }),
    getGroup: vi.fn().mockResolvedValue({ ok: true, value: groupDetail() }),
    listPosts: vi.fn().mockResolvedValue({
      ok: true,
      value: [
        {
          id: POST,
          groupId: GROUP,
          title: 'Hello',
          body: 'A first post body',
          authorId: ACTOR,
          authorName: 'Ada',
          authorAvatar: null,
          isModerator: false,
          helpfulCount: 0,
          commentCount: 0,
          edited: false,
          createdAt: '2026-12-24T10:00:00.000Z',
          editedAt: null,
        },
      ],
    }),
    getPost: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        id: POST,
        groupId: GROUP,
        groupSlug: 'study-group',
        groupTitle: 'Study group',
        title: null,
        body: 'A first post body',
        authorId: ACTOR,
        authorName: 'Ada',
        authorAvatar: null,
        isModerator: false,
        helpfulCount: 0,
        hidden: false,
        edited: false,
        createdAt: '2026-12-24T10:00:00.000Z',
        editedAt: null,
        comments: [],
      },
    }),
    viewerState: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        authenticated: true,
        currentGuidelinesVersion: '1.0',
        acceptedGuidelines: false,
        following: false,
        reactedPost: false,
        reactedCommentIds: [],
      },
    }),
    acceptGuidelines: vi.fn().mockResolvedValue({
      ok: true,
      value: { guidelinesId: '88888888-8888-4888-8888-888888888888', version: '1.0', acceptedAt: '2026-12-24T00:00:00.000Z' },
    }),
    createPost: vi.fn().mockResolvedValue({ ok: true, value: { id: POST, groupId: GROUP, createdAt: '2026-12-24T10:00:00.000Z' } }),
    editPost: vi.fn().mockResolvedValue({ ok: true, value: { id: POST, editedAt: '2026-12-24T10:05:00.000Z' } }),
    deletePost: vi.fn().mockResolvedValue({ ok: true, value: { id: POST, deletedAt: '2026-12-24T10:06:00.000Z' } }),
    createComment: vi.fn().mockResolvedValue({
      ok: true,
      value: { id: COMMENT, postId: POST, parentId: null, createdAt: '2026-12-24T10:07:00.000Z' },
    }),
    deleteComment: vi.fn().mockResolvedValue({ ok: true, value: { id: COMMENT, deletedAt: '2026-12-24T10:08:00.000Z' } }),
    toggleReaction: vi.fn().mockResolvedValue({ ok: true, value: { active: true, count: 1 } }),
    toggleFollow: vi.fn().mockResolvedValue({ ok: true, value: { following: true, count: 3 } }),
    reportItem: vi.fn().mockResolvedValue({ ok: true, value: { id: REPORT, urgent: false, hidden: false } }),
    adminOverview: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        featureEnabled: false,
        viewerRole: 'community_moderator',
        counts: { openReports: 0, urgentReports: 0, publishedGroups: 0, draftGroups: 0, activeRestrictions: 0, openAppeals: 0 },
        groups: [],
        categories: [],
        reports: [],
        restrictions: [],
        appeals: [],
        guidelines: [],
      },
    }),
    moderateReport: vi.fn().mockResolvedValue({
      ok: true,
      value: { actionId: '99999999-9999-4999-8999-999999999999', action: 'hide', reportState: 'open', restrictionId: null },
    }),
    appealDecision: vi.fn().mockResolvedValue({ ok: true, value: { id: APPEAL, state: 'overturned' } }),
    saveGroup: vi.fn().mockResolvedValue({ ok: true, value: { id: GROUP, slug: 'study-group', state: 'draft' } }),
    publishGroup: vi.fn().mockResolvedValue({ ok: true, value: { id: GROUP, state: 'published' } }),
    archiveGroup: vi.fn().mockResolvedValue({ ok: true, value: { id: GROUP, state: 'archived' } }),
    saveCategory: vi.fn().mockResolvedValue({ ok: true, value: { id: CATEGORY, name: 'Study Groups', slug: 'study-groups', sortOrder: 0 } }),
    archiveCategory: vi.fn().mockResolvedValue({ ok: true, value: { id: CATEGORY, archivedAt: '2026-12-24T00:00:00.000Z' } }),
    saveGuidelines: vi.fn().mockResolvedValue({ ok: true, value: { id: '88888888-8888-4888-8888-888888888888', version: '1.1', title: 'Guidelines' } }),
    endRestriction: vi.fn().mockResolvedValue({ ok: true, value: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', endedAt: '2026-12-24T00:00:00.000Z' } }),
  };
  return { ...base, ...overrides };
}

describe('community cursor', () => {
  it('round-trips a timestamp and rejects junk', () => {
    const cursor = encodeCommunityCursor('2026-12-24T10:00:00.000Z');
    expect(decodeCommunityCursor(cursor)).toBe('2026-12-24T10:00:00.000Z');
    expect(decodeCommunityCursor(null)).toBeNull();
    expect(decodeCommunityCursor('')).toBeNull();
    expect(decodeCommunityCursor('not-a-cursor')).toBe('invalid');
    expect(decodeCommunityCursor(Buffer.from('{"t":"nope"}').toString('base64url'))).toBe('invalid');
  });
});

describe('community reads and pagination', () => {
  it('passes the group list through', async () => {
    const repo = fakeRepo();
    const result = await listCommunityGroups({ repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.listGroups).toHaveBeenCalled();
  });

  it('validates the slug, limit and cursor before reading', async () => {
    const repo = fakeRepo();
    expect((await getCommunityGroup('Bad Slug!', {}, { repository: repo })).ok).toBe(false);
    expect((await getCommunityGroup('study-group', { limit: 0 }, { repository: repo })).ok).toBe(false);
    expect((await getCommunityGroup('study-group', { limit: 51 }, { repository: repo })).ok).toBe(false);
    expect((await getCommunityGroup('study-group', { cursor: 'bad' }, { repository: repo })).ok).toBe(false);
    expect(repo.getGroup).not.toHaveBeenCalled();
  });

  it('returns one page and a next cursor when more posts exist', async () => {
    const posts = Array.from({ length: 3 }, (_, index) => ({
      id: `22222222-2222-4222-8222-22222222222${index}`,
      groupId: GROUP,
      title: null,
      body: `Post number ${index} body`,
      authorId: ACTOR,
      authorName: 'Ada',
      authorAvatar: null,
      isModerator: false,
      helpfulCount: 0,
      commentCount: 0,
      edited: false,
      createdAt: `2026-12-2${index}T10:00:00.000Z`,
      editedAt: null,
    }));
    const repo = fakeRepo({ listPosts: vi.fn().mockResolvedValue({ ok: true, value: posts }) });
    const result = await getCommunityGroup('study-group', { limit: 2 }, { repository: repo });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.posts).toHaveLength(2);
    expect(result.value.hasMore).toBe(true);
    expect(result.value.nextCursor).not.toBeNull();
    expect(result.value.nextCursor && decodeCommunityCursor(result.value.nextCursor)).toBe('2026-12-21T10:00:00.000Z');
  });

  it('returns no cursor on the last page', async () => {
    const repo = fakeRepo();
    const result = await getCommunityGroup('study-group', { limit: 20 }, { repository: repo });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.hasMore).toBe(false);
    expect(result.value.nextCursor).toBeNull();
  });

  it('passes a not-found group through', async () => {
    const repo = fakeRepo({
      getGroup: vi.fn().mockResolvedValue({ ok: false, code: 'not_found', message: 'missing' }),
    });
    const result = await getCommunityGroup('study-group', {}, { repository: repo });
    expect(result).toEqual({ ok: false, code: 'not_found', message: 'missing' });
  });

  it('checks the post id before reading a post', async () => {
    const repo = fakeRepo();
    expect((await getCommunityPost('not-a-uuid', null, { repository: repo })).ok).toBe(false);
    expect(repo.getPost).not.toHaveBeenCalled();
    const result = await getCommunityPost(POST, ACTOR, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.getPost).toHaveBeenCalledWith(POST, ACTOR);
  });
});

describe('guidelines and posts', () => {
  it('accepts guidelines with a version', async () => {
    const repo = fakeRepo();
    expect((await acceptCommunityGuidelines(ACTOR, {}, { repository: repo })).ok).toBe(false);
    const result = await acceptCommunityGuidelines(ACTOR, { version: '1.0' }, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.acceptGuidelines).toHaveBeenCalledWith(ACTOR, '1.0');
  });

  it('validates post fields and resolves the group slug', async () => {
    const repo = fakeRepo();
    expect((await createCommunityPost(ACTOR, 'study-group', { title: 'ab', body: 'long enough body' }, { repository: repo })).ok).toBe(false);
    expect((await createCommunityPost(ACTOR, 'study-group', { body: 'short' }, { repository: repo })).ok).toBe(false);
    const result = await createCommunityPost(
      ACTOR,
      'Study-Group',
      { title: 'Hello there', body: 'A proper post body' },
      { repository: repo },
    );
    expect(result.ok).toBe(true);
    expect(repo.getGroup).toHaveBeenCalledWith('study-group');
    expect(repo.createPost).toHaveBeenCalledWith(ACTOR, GROUP, 'Hello there', 'A proper post body');
  });

  it('allows a post without a title', async () => {
    const repo = fakeRepo();
    const result = await editCommunityPost(ACTOR, POST, { body: 'Edited post body here' }, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.editPost).toHaveBeenCalledWith(ACTOR, POST, null, 'Edited post body here');
  });

  it('validates post and comment ids', async () => {
    const repo = fakeRepo();
    expect((await editCommunityPost(ACTOR, 'x', { body: 'Edited post body' }, { repository: repo })).ok).toBe(false);
    expect((await deleteCommunityPost(ACTOR, 'x', { repository: repo })).ok).toBe(false);
    expect((await deleteCommunityComment(ACTOR, 'x', { repository: repo })).ok).toBe(false);
  });
});

describe('comments, reactions, follows and reports', () => {
  it('validates comment body and parent', async () => {
    const repo = fakeRepo();
    expect((await createCommunityComment(ACTOR, POST, { body: '' }, { repository: repo })).ok).toBe(false);
    expect((await createCommunityComment(ACTOR, POST, { body: 'A'.repeat(2001) }, { repository: repo })).ok).toBe(false);
    expect((await createCommunityComment(ACTOR, POST, { body: 'Nice', parentId: 'bad' }, { repository: repo })).ok).toBe(false);
    const result = await createCommunityComment(ACTOR, POST, { body: 'Nice point', parentId: COMMENT }, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.createComment).toHaveBeenCalledWith(ACTOR, POST, 'Nice point', COMMENT);
  });

  it('toggles Helpful on exactly one target', async () => {
    const repo = fakeRepo();
    expect((await toggleCommunityReaction(ACTOR, {}, { repository: repo })).ok).toBe(false);
    expect((await toggleCommunityReaction(ACTOR, { postId: POST, commentId: COMMENT }, { repository: repo })).ok).toBe(false);
    expect((await toggleCommunityReaction(ACTOR, { postId: 'bad' }, { repository: repo })).ok).toBe(false);
    const result = await toggleCommunityReaction(ACTOR, { commentId: COMMENT }, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.toggleReaction).toHaveBeenCalledWith(ACTOR, { postId: null, commentId: COMMENT });
  });

  it('follows through the group slug', async () => {
    const repo = fakeRepo();
    const result = await toggleCommunityFollow(ACTOR, 'study-group', { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.toggleFollow).toHaveBeenCalledWith(ACTOR, GROUP);
  });

  it('validates report target, category and detail', async () => {
    const repo = fakeRepo();
    expect((await reportCommunityItem(ACTOR, { targetType: 'group', targetId: POST, category: 'spam' }, { repository: repo })).ok).toBe(false);
    expect((await reportCommunityItem(ACTOR, { targetType: 'post', targetId: 'bad', category: 'spam' }, { repository: repo })).ok).toBe(false);
    expect((await reportCommunityItem(ACTOR, { targetType: 'post', targetId: POST, category: 'nope' }, { repository: repo })).ok).toBe(false);
    expect(
      (await reportCommunityItem(ACTOR, { targetType: 'post', targetId: POST, category: 'spam', detail: 'x'.repeat(501) }, { repository: repo })).ok,
    ).toBe(false);
    const result = await reportCommunityItem(
      ACTOR,
      { targetType: 'comment', targetId: COMMENT, category: 'hate_speech', detail: '  ' },
      { repository: repo },
    );
    expect(result.ok).toBe(true);
    expect(repo.reportItem).toHaveBeenCalledWith(ACTOR, {
      targetType: 'comment',
      targetId: COMMENT,
      category: 'hate_speech',
      detail: null,
    });
  });
});

describe('staff moderation and management', () => {
  it('validates a moderation action, reason, note, mute period and resolve outcome', async () => {
    const repo = fakeRepo();
    expect((await moderateCommunityReport(ACTOR, 'bad', {}, { repository: repo })).ok).toBe(false);
    expect((await moderateCommunityReport(ACTOR, REPORT, { action: 'delete', reasonCategory: 'other', note: 'n' }, { repository: repo })).ok).toBe(false);
    expect((await moderateCommunityReport(ACTOR, REPORT, { action: 'hide', reasonCategory: '', note: 'n' }, { repository: repo })).ok).toBe(false);
    expect((await moderateCommunityReport(ACTOR, REPORT, { action: 'hide', reasonCategory: 'other', note: '' }, { repository: repo })).ok).toBe(false);
    expect(
      (await moderateCommunityReport(ACTOR, REPORT, { action: 'mute', reasonCategory: 'other', note: 'n', muteHours: 48 }, { repository: repo })).ok,
    ).toBe(false);
    expect(
      (await moderateCommunityReport(ACTOR, REPORT, { action: 'resolve', reasonCategory: 'other', note: 'n', outcome: 'maybe' }, { repository: repo })).ok,
    ).toBe(false);
    const result = await moderateCommunityReport(
      ACTOR,
      REPORT,
      { action: 'mute', reasonCategory: 'spam_or_scam', note: 'Spam repeat', muteHours: 168, confirmed: true },
      { repository: repo },
    );
    expect(result.ok).toBe(true);
    expect(repo.moderateReport).toHaveBeenCalledWith(ACTOR, {
      reportId: REPORT,
      action: 'mute',
      reasonCategory: 'spam_or_scam',
      note: 'Spam repeat',
      muteHours: 168,
      outcome: null,
      confirmed: true,
    });
  });

  it('validates an appeal decision', async () => {
    const repo = fakeRepo();
    expect((await decideCommunityAppeal(ACTOR, APPEAL, { outcome: 'maybe', note: 'n' }, { repository: repo })).ok).toBe(false);
    expect((await decideCommunityAppeal(ACTOR, APPEAL, { outcome: 'upheld', note: '' }, { repository: repo })).ok).toBe(false);
    const result = await decideCommunityAppeal(ACTOR, APPEAL, { outcome: 'overturned', note: 'Restored after review' }, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.appealDecision).toHaveBeenCalledWith(ACTOR, APPEAL, 'overturned', 'Restored after review');
  });

  it('validates group fields and state changes', async () => {
    const repo = fakeRepo();
    const base = {
      slug: 'study-group',
      title: 'Study group',
      categoryId: CATEGORY,
      description: 'Study together',
      purpose: 'A place to study together every week.',
      rules: '',
    };
    expect((await saveCommunityGroup(ACTOR, { ...base, categoryId: 'bad' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGroup(ACTOR, { ...base, slug: 'Bad Slug' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGroup(ACTOR, { ...base, title: 'ab' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGroup(ACTOR, { ...base, description: '' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGroup(ACTOR, { ...base, purpose: 'short' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGroup(ACTOR, { ...base, rules: 'x'.repeat(4001) }, { repository: repo })).ok).toBe(false);
    const result = await saveCommunityGroup(ACTOR, base, { repository: repo });
    expect(result.ok).toBe(true);
    expect(repo.saveGroup).toHaveBeenCalledWith(ACTOR, {
      id: null,
      slug: 'study-group',
      title: 'Study group',
      categoryId: CATEGORY,
      description: 'Study together',
      purpose: 'A place to study together every week.',
      rules: null,
    });
    expect((await setCommunityGroupState(ACTOR, 'bad', 'published', { repository: repo })).ok).toBe(false);
    await setCommunityGroupState(ACTOR, GROUP, 'published', { repository: repo });
    expect(repo.publishGroup).toHaveBeenCalledWith(ACTOR, GROUP);
    await setCommunityGroupState(ACTOR, GROUP, 'archived', { repository: repo });
    expect(repo.archiveGroup).toHaveBeenCalledWith(ACTOR, GROUP);
  });

  it('validates categories, guidelines and restriction endings', async () => {
    const repo = fakeRepo();
    expect((await saveCommunityCategory(ACTOR, { name: 'A', slug: 'study-groups' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityCategory(ACTOR, { name: 'Study Groups', slug: 'x' }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityCategory(ACTOR, { name: 'Study Groups', slug: 'study-groups', sortOrder: -1 }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityCategory(ACTOR, { name: 'Study Groups', slug: 'study-groups', sortOrder: 1 }, { repository: repo })).ok).toBe(true);
    expect((await archiveCommunityCategory(ACTOR, 'bad', { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGuidelines(ACTOR, { version: '', title: 'Guidelines', bodyMd: 'x'.repeat(30) }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGuidelines(ACTOR, { version: '1.1', title: 'ab', bodyMd: 'x'.repeat(30) }, { repository: repo })).ok).toBe(false);
    expect((await saveCommunityGuidelines(ACTOR, { version: '1.1', title: 'Guidelines', bodyMd: 'short' }, { repository: repo })).ok).toBe(false);
    expect(
      (await saveCommunityGuidelines(ACTOR, { version: '1.1', title: 'Guidelines', bodyMd: 'x'.repeat(30) }, { repository: repo })).ok,
    ).toBe(true);
    expect((await endCommunityRestriction(ACTOR, 'bad', {}, { repository: repo })).ok).toBe(false);
  });
});

describe('communityError mapping', () => {
  it('maps database refusals to Community result codes', () => {
    expect(communityError({ code: 'P0002', message: 'not_found' })).toMatchObject({ code: 'not_found' });
    expect(communityError({ code: '42501', message: 'unauthenticated' })).toMatchObject({ code: 'unauthenticated' });
    expect(communityError({ code: '42501', message: 'forbidden' })).toMatchObject({ code: 'forbidden' });
    expect(communityError({ code: '22023', message: 'Post must be between 10 and 5000 characters.' })).toMatchObject({
      code: 'validation_failed',
      message: 'Post must be between 10 and 5000 characters.',
    });
    expect(communityError({ code: '55000', message: 'invalid_state: the item cannot be hidden.' })).toMatchObject({
      code: 'invalid_state',
      message: 'the item cannot be hidden.',
    });
    expect(communityError({ code: 'P0001', message: 'conflict: another group uses that slug.' })).toMatchObject({
      code: 'conflict',
      message: 'another group uses that slug.',
    });
    expect(communityError({ code: 'P0001', message: 'rate_limited:120' })).toMatchObject({
      code: 'rate_limited',
      retryAfterSeconds: 120,
    });
    expect(communityError({ code: 'P0001', message: 'community_adults_only' })).toMatchObject({
      code: 'community_adults_only',
    });
    expect(communityError({ code: 'P0001', message: 'community_restricted:2026-12-26T00:00:00Z' })).toMatchObject({
      code: 'community_restricted',
      until: '2026-12-26T00:00:00Z',
    });
    expect(communityError({ code: 'P0001', message: 'guidelines_acceptance_required' })).toMatchObject({
      code: 'guidelines_acceptance_required',
    });
    expect(() => communityError({ code: '08006', message: 'connection lost' })).toThrow();
  });
});
