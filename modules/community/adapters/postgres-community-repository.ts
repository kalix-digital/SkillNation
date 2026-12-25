import { readAs } from '@/lib/db';
import type {
  CommunityAdminAppeal,
  CommunityAdminCategory,
  CommunityAdminGroup,
  CommunityAdminGuideline,
  CommunityAdminOverview,
  CommunityAdminReport,
  CommunityAdminRestriction,
  CommunityCategory,
  CommunityComment,
  CommunityGroup,
  CommunityGroupDetail,
  CommunityGroupInput,
  CommunityModerationInput,
  CommunityPostDetail,
  CommunityPostSummary,
  CommunityResult,
  CommunityViewerState,
} from '../domain/community';
import type { CommunityRepository, CommunityReportTarget } from '../ports/community-repository';

type Row = Record<string, unknown>;
type ErrorWithCode = { code?: string; message?: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCommunityUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function nullableText(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function asObject(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {};
}

function asArray(value: unknown): Row[] {
  return Array.isArray(value) ? (value as Row[]) : [];
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

const KNOWN_CODES = [
  'feature_disabled',
  'account_inactive',
  'email_verification_required',
  'age_verification_required',
  'community_adults_only',
  'guidelines_acceptance_required',
  'guidelines_unavailable',
  'guideline_version_mismatch',
  'group_not_published',
  'duplicate_post',
  'edit_window_closed',
  'self_reaction',
  'self_moderation',
  'second_review_required',
  'different_admin_required',
  'appeal_window_closed',
];

export function communityError(error: unknown): CommunityResult<never> {
  const code = (error as ErrorWithCode | null)?.code;
  const message =
    error instanceof Error ? error.message : ((error as ErrorWithCode | null)?.message ?? '');
  if (code === 'P0002' || code === 'P0003') {
    return { ok: false, code: 'not_found', message: 'That Community item does not exist.' };
  }
  if (code === '42501') {
    if (message.startsWith('unauthenticated')) {
      return { ok: false, code: 'unauthenticated', message: 'Sign in to continue.' };
    }
    return { ok: false, code: 'forbidden', message: 'You do not have access to that action.' };
  }
  if (code === '22023') {
    return { ok: false, code: 'validation_failed', message };
  }
  if (code === '55000' && message.startsWith('invalid_state')) {
    return { ok: false, code: 'invalid_state', message: message.replace(/^invalid_state:\s*/, '') };
  }
  if (code === 'P0001') {
    if (message.startsWith('conflict')) {
      return { ok: false, code: 'conflict', message: message.replace(/^conflict:\s*/, '') };
    }
    if (message.startsWith('rate_limited')) {
      const seconds = Number(message.split(':')[1]);
      return {
        ok: false,
        code: 'rate_limited',
        message: 'Too many requests. Please wait and try again.',
        retryAfterSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 60,
      };
    }
    if (message.startsWith('community_restricted')) {
      const raw = message.slice('community_restricted:'.length);
      const until = raw && raw !== 'permanent' ? raw : undefined;
      return {
        ok: false,
        code: 'community_restricted',
        message: until
          ? `Community write access is restricted until ${until}. You can still read.`
          : 'Community write access is restricted. You can still read.',
        until,
      };
    }
    const known = KNOWN_CODES.find((item) => message.startsWith(item));
    if (known) {
      return { ok: false, code: known, message };
    }
  }
  throw error;
}

function toCategory(row: Row): CommunityCategory {
  return {
    id: text(row.id),
    name: text(row.name),
    slug: text(row.slug),
    sortOrder: num(row.sortOrder),
  };
}

function toGroup(row: Row): CommunityGroup {
  return {
    id: text(row.id),
    slug: text(row.slug),
    title: text(row.title),
    categoryId: text(row.categoryId),
    categoryName: text(row.categoryName),
    description: text(row.description),
    purpose: text(row.purpose),
    rules: nullableText(row.rules),
    state: text(row.state),
    publishedAt: iso(row.publishedAt),
    memberCount: num(row.memberCount),
    postCount: num(row.postCount),
  };
}

function toGroupDetail(value: unknown): CommunityGroupDetail {
  const row = asObject(value);
  return {
    ...toGroup(row),
    currentGuidelinesVersion: nullableText(row.currentGuidelinesVersion),
  };
}

function toPostSummary(row: Row): CommunityPostSummary {
  return {
    id: text(row.id),
    groupId: text(row.groupId),
    title: nullableText(row.title),
    body: text(row.body),
    authorId: text(row.authorId),
    authorName: text(row.authorName) || 'Deleted account',
    authorAvatar: nullableText(row.authorAvatar),
    isModerator: row.isModerator === true,
    helpfulCount: num(row.helpfulCount),
    commentCount: num(row.commentCount),
    edited: row.edited === true,
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    editedAt: iso(row.editedAt),
  };
}

function toComment(row: Row): CommunityComment {
  return {
    id: text(row.id),
    postId: text(row.postId),
    parentId: nullableText(row.parentId),
    body: text(row.body),
    authorId: text(row.authorId),
    authorName: text(row.authorName) || 'Deleted account',
    authorAvatar: nullableText(row.authorAvatar),
    isModerator: row.isModerator === true,
    helpfulCount: num(row.helpfulCount),
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
  };
}

function toPostDetail(value: unknown): CommunityPostDetail {
  const row = asObject(value);
  return {
    id: text(row.id),
    groupId: text(row.groupId),
    groupSlug: text(row.groupSlug),
    groupTitle: text(row.groupTitle),
    title: nullableText(row.title),
    body: text(row.body),
    authorId: text(row.authorId),
    authorName: text(row.authorName) || 'Deleted account',
    authorAvatar: nullableText(row.authorAvatar),
    isModerator: row.isModerator === true,
    helpfulCount: num(row.helpfulCount),
    hidden: row.hidden === true,
    edited: row.edited === true,
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    editedAt: iso(row.editedAt),
    comments: asArray(row.comments).map(toComment),
  };
}

function toViewerState(value: unknown): CommunityViewerState {
  const row = asObject(value);
  return {
    authenticated: row.authenticated === true,
    currentGuidelinesVersion: nullableText(row.currentGuidelinesVersion),
    acceptedGuidelines: row.acceptedGuidelines === true,
    following: row.following === true,
    reactedPost: row.reactedPost === true,
    reactedCommentIds: strArray(row.reactedCommentIds),
  };
}

function toAdminOverview(value: unknown): CommunityAdminOverview {
  const row = asObject(value);
  const counts = asObject(row.counts);
  return {
    featureEnabled: row.featureEnabled === true,
    viewerRole: text(row.viewerRole) === 'admin' ? 'admin' : 'community_moderator',
    counts: {
      openReports: num(counts.openReports),
      urgentReports: num(counts.urgentReports),
      publishedGroups: num(counts.publishedGroups),
      draftGroups: num(counts.draftGroups),
      activeRestrictions: num(counts.activeRestrictions),
      openAppeals: num(counts.openAppeals),
    },
    groups: asArray(row.groups).map((item): CommunityAdminGroup => ({
      id: text(item.id),
      slug: text(item.slug),
      title: text(item.title),
      categoryId: text(item.categoryId),
      categoryName: text(item.categoryName),
      description: text(item.description),
      state: text(item.state),
      publishedAt: iso(item.publishedAt),
      archivedAt: iso(item.archivedAt),
      memberCount: num(item.memberCount),
      postCount: num(item.postCount),
    })),
    categories: asArray(row.categories).map((item): CommunityAdminCategory => ({
      id: text(item.id),
      name: text(item.name),
      slug: text(item.slug),
      sortOrder: num(item.sortOrder),
      archivedAt: iso(item.archivedAt),
    })),
    reports: asArray(row.reports).map((item): CommunityAdminReport => {
      const snapshot = item.item && typeof item.item === 'object' ? asObject(item.item) : null;
      return {
        id: text(item.id),
        targetType: text(item.targetType) === 'comment' ? 'comment' : 'post',
        targetId: text(item.targetId),
        category: text(item.category),
        detail: nullableText(item.detail),
        state: (text(item.state) as CommunityAdminReport['state']) || 'open',
        urgent: item.urgent === true,
        reporterId: text(item.reporterId),
        reporterName: nullableText(item.reporterName),
        createdAt: iso(item.createdAt) ?? new Date(0).toISOString(),
        resolvedAt: iso(item.resolvedAt),
        item: snapshot
          ? {
              title: nullableText(snapshot.title),
              body: text(snapshot.body),
              authorId: nullableText(snapshot.authorId),
              authorName: nullableText(snapshot.authorName),
              groupId: nullableText(snapshot.groupId),
              groupSlug: nullableText(snapshot.groupSlug),
              postId: nullableText(snapshot.postId),
              hiddenAt: iso(snapshot.hiddenAt),
              removedAt: iso(snapshot.removedAt),
              deletedAt: iso(snapshot.deletedAt),
            }
          : null,
      };
    }),
    restrictions: asArray(row.restrictions).map((item): CommunityAdminRestriction => ({
      id: text(item.id),
      accountId: text(item.accountId),
      accountName: nullableText(item.accountName),
      kind: text(item.kind) === 'ban' ? 'ban' : 'mute',
      reason: text(item.reason),
      startsAt: iso(item.startsAt) ?? new Date(0).toISOString(),
      endsAt: iso(item.endsAt),
      endedAt: iso(item.endedAt),
    })),
    appeals: asArray(row.appeals).map((item): CommunityAdminAppeal => ({
      id: text(item.id),
      accountId: text(item.accountId),
      accountName: nullableText(item.accountName),
      moderationActionId: text(item.moderationActionId),
      reason: text(item.reason),
      state: (text(item.state) as CommunityAdminAppeal['state']) || 'open',
      createdAt: iso(item.createdAt) ?? new Date(0).toISOString(),
    })),
    guidelines: asArray(row.guidelines).map((item): CommunityAdminGuideline => ({
      id: text(item.id),
      version: text(item.version),
      title: text(item.title),
      isCurrent: item.isCurrent === true,
      publishedAt: iso(item.publishedAt),
    })),
  };
}

async function rpc<T>(
  scope: 'anon' | 'authenticated',
  actorId: string | null,
  query: string,
  params: unknown[],
  map: (value: unknown) => T,
): Promise<CommunityResult<T>> {
  try {
    return await readAs<CommunityResult<T>>(
      scope,
      async (client) => {
        const result = await client.query<{ value: unknown }>(query, params);
        return { ok: true, value: map(result.rows[0]?.value) };
      },
      actorId ?? undefined,
    );
  } catch (error) {
    return communityError(error);
  }
}

export const postgresCommunityRepository: CommunityRepository = {
  listGroups() {
    return rpc('anon', null, 'select community.list_groups() as value', [], (value) => {
      const row = asObject(value);
      return {
        categories: asArray(row.categories).map(toCategory),
        groups: asArray(row.groups).map(toGroup),
      };
    });
  },

  getGroup(slug) {
    return rpc('anon', null, 'select community.get_group($1) as value', [slug], toGroupDetail);
  },

  listPosts(groupId, limit, before) {
    return rpc(
      'anon',
      null,
      'select community.list_posts($1, $2, $3) as value',
      [groupId, limit, before],
      (value) => asArray(value).map(toPostSummary),
    );
  },

  getPost(postId, viewerId) {
    return rpc(
      viewerId ? 'authenticated' : 'anon',
      viewerId,
      'select community.get_post($1) as value',
      [postId],
      toPostDetail,
    );
  },

  viewerState(viewerId, groupId, postId) {
    return rpc(
      'authenticated',
      viewerId,
      'select community.viewer_state($1, $2) as value',
      [groupId, postId],
      toViewerState,
    );
  },

  acceptGuidelines(actorId, version) {
    return rpc(
      'authenticated',
      actorId,
      'select community.accept_guidelines($1) as value',
      [version],
      (value) => {
        const row = asObject(value);
        return {
          guidelinesId: text(row.guidelinesId),
          version: text(row.version),
          acceptedAt: iso(row.acceptedAt) ?? new Date().toISOString(),
        };
      },
    );
  },

  createPost(actorId, groupId, title, body) {
    return rpc(
      'authenticated',
      actorId,
      'select community.create_post($1, $2, $3) as value',
      [groupId, title, body],
      (value) => {
        const row = asObject(value);
        return {
          id: text(row.id),
          groupId: text(row.groupId),
          createdAt: iso(row.createdAt) ?? new Date().toISOString(),
        };
      },
    );
  },

  editPost(actorId, postId, title, body) {
    return rpc(
      'authenticated',
      actorId,
      'select community.edit_post($1, $2, $3) as value',
      [postId, title, body],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), editedAt: iso(row.editedAt) ?? new Date().toISOString() };
      },
    );
  },

  deletePost(actorId, postId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.delete_post($1) as value',
      [postId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), deletedAt: iso(row.deletedAt) ?? new Date().toISOString() };
      },
    );
  },

  createComment(actorId, postId, body, parentId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.create_comment($1, $2, $3) as value',
      [postId, body, parentId],
      (value) => {
        const row = asObject(value);
        return {
          id: text(row.id),
          postId: text(row.postId),
          parentId: nullableText(row.parentId),
          createdAt: iso(row.createdAt) ?? new Date().toISOString(),
        };
      },
    );
  },

  deleteComment(actorId, commentId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.delete_comment($1) as value',
      [commentId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), deletedAt: iso(row.deletedAt) ?? new Date().toISOString() };
      },
    );
  },

  toggleReaction(actorId, input) {
    return rpc(
      'authenticated',
      actorId,
      'select community.toggle_reaction($1, $2) as value',
      [input.postId, input.commentId],
      (value) => {
        const row = asObject(value);
        return { active: row.active === true, count: num(row.count) };
      },
    );
  },

  toggleFollow(actorId, groupId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.toggle_follow($1) as value',
      [groupId],
      (value) => {
        const row = asObject(value);
        return { following: row.following === true, count: num(row.count) };
      },
    );
  },

  reportItem(actorId, input) {
    return rpc(
      'authenticated',
      actorId,
      'select community.report_item($1, $2, $3, $4) as value',
      [input.targetType, input.targetId, input.category, input.detail],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), urgent: row.urgent === true, hidden: row.hidden === true };
      },
    );
  },

  adminOverview(actorId) {
    return rpc('authenticated', actorId, 'select community.admin_overview() as value', [], toAdminOverview);
  },

  moderateReport(actorId, input: CommunityModerationInput) {
    return rpc(
      'authenticated',
      actorId,
      'select community.moderate_report($1, $2, $3, $4, $5, $6, $7) as value',
      [
        input.reportId,
        input.action,
        input.reasonCategory,
        input.note,
        input.muteHours ?? null,
        input.outcome ?? null,
        input.confirmed === true,
      ],
      (value) => {
        const row = asObject(value);
        return {
          actionId: text(row.actionId),
          action: text(row.action),
          reportState: text(row.reportState),
          restrictionId: nullableText(row.restrictionId),
        };
      },
    );
  },

  appealDecision(actorId, appealId, outcome, note) {
    return rpc(
      'authenticated',
      actorId,
      'select community.appeal_decision($1, $2, $3) as value',
      [appealId, outcome, note],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state) };
      },
    );
  },

  saveGroup(actorId, input: CommunityGroupInput) {
    return rpc(
      'authenticated',
      actorId,
      'select community.save_group($1, $2, $3, $4, $5, $6, $7) as value',
      [input.id, input.slug, input.title, input.categoryId, input.description, input.purpose, input.rules],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), slug: text(row.slug), state: text(row.state) };
      },
    );
  },

  publishGroup(actorId, groupId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.publish_group($1) as value',
      [groupId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state) };
      },
    );
  },

  archiveGroup(actorId, groupId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.archive_group($1) as value',
      [groupId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state) };
      },
    );
  },

  saveCategory(actorId, input) {
    return rpc(
      'authenticated',
      actorId,
      'select community.save_category($1, $2, $3, $4) as value',
      [input.id, input.name, input.slug, input.sortOrder],
      (value) => {
        const row = asObject(value);
        return {
          id: text(row.id),
          name: text(row.name),
          slug: text(row.slug),
          sortOrder: num(row.sortOrder),
        };
      },
    );
  },

  archiveCategory(actorId, categoryId) {
    return rpc(
      'authenticated',
      actorId,
      'select community.archive_category($1) as value',
      [categoryId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), archivedAt: iso(row.archivedAt) ?? new Date().toISOString() };
      },
    );
  },

  saveGuidelines(actorId, input) {
    return rpc(
      'authenticated',
      actorId,
      'select community.save_guidelines($1, $2, $3) as value',
      [input.version, input.title, input.bodyMd],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), version: text(row.version), title: text(row.title) };
      },
    );
  },

  endRestriction(actorId, restrictionId, note) {
    return rpc(
      'authenticated',
      actorId,
      'select community.end_restriction($1, $2) as value',
      [restrictionId, note],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), endedAt: iso(row.endedAt) ?? new Date().toISOString() };
      },
    );
  },
};

export type { CommunityReportTarget };
