import {
  COMMUNITY_MODERATION_ACTIONS,
  COMMUNITY_MUTE_HOURS,
  COMMUNITY_REASON_CATEGORIES,
  COMMUNITY_REPORT_CATEGORIES,
} from '@/lib/community/options';
import { isCommunityUuid, postgresCommunityRepository } from '../adapters/postgres-community-repository';
import type {
  CommunityAdminOverview,
  CommunityCategory,
  CommunityGroup,
  CommunityGroupDetail,
  CommunityPostDetail,
  CommunityPostSummary,
  CommunityResult,
  CommunityViewerState,
} from '../domain/community';
import type { CommunityRepository } from '../ports/community-repository';

/**
 * Community use cases (SN-FS-COM-001, SN-API-001 §3.13, SN-LEG-006). Input is checked here and
 * again in the guarded database functions; ownership, age, restriction state and rate limits are
 * decided by the database, never by the client.
 */

export const COMMUNITY_MAX_PAGE = 50;
export const COMMUNITY_TITLE_MIN = 3;
export const COMMUNITY_TITLE_MAX = 120;
export const COMMUNITY_POST_MIN = 10;
export const COMMUNITY_POST_MAX = 5000;
export const COMMUNITY_COMMENT_MAX = 2000;
export const COMMUNITY_REPORT_DETAIL_MAX = 500;

export {
  COMMUNITY_MODERATION_ACTIONS,
  COMMUNITY_MUTE_HOURS,
  COMMUNITY_REASON_CATEGORIES,
  COMMUNITY_REPORT_CATEGORIES,
};

function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? (body[key] as string).trim() : '';
}

function invalid(message: string, field?: string): CommunityResult<never> {
  return { ok: false, code: 'validation_failed', message, field };
}

export function encodeCommunityCursor(createdAt: string): string {
  return Buffer.from(JSON.stringify({ t: createdAt }), 'utf8').toString('base64url');
}

export function decodeCommunityCursor(raw: string | null): string | null | 'invalid' {
  if (raw === null || raw === '') return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { t?: unknown };
    if (typeof parsed.t !== 'string' || Number.isNaN(Date.parse(parsed.t))) return 'invalid';
    return parsed.t;
  } catch {
    return 'invalid';
  }
}

function checkPostFields(titleRaw: string, bodyRaw: string): CommunityResult<{ title: string | null; body: string }> {
  let title: string | null = null;
  if (titleRaw !== '') {
    if (titleRaw.length < COMMUNITY_TITLE_MIN || titleRaw.length > COMMUNITY_TITLE_MAX) {
      return invalid('Title must be 3 to 120 characters, or empty.', 'title');
    }
    title = titleRaw;
  }
  if (bodyRaw.length < COMMUNITY_POST_MIN || bodyRaw.length > COMMUNITY_POST_MAX) {
    return invalid('Post must be between 10 and 5000 characters.', 'body');
  }
  return { ok: true, value: { title, body: bodyRaw } };
}

export async function listCommunityGroups(
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ categories: CommunityCategory[]; groups: CommunityGroup[] }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  return repository.listGroups();
}

export async function getCommunityGroup(
  slug: string,
  input: { limit?: number | null; cursor?: string | null } = {},
  deps: { repository?: CommunityRepository } = {},
): Promise<
  CommunityResult<{
    group: CommunityGroupDetail;
    posts: CommunityPostSummary[];
    nextCursor: string | null;
    hasMore: boolean;
  }>
> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const cleanSlug = slug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(cleanSlug)) {
    return invalid('Choose a valid group.');
  }
  const limit = input.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > COMMUNITY_MAX_PAGE) {
    return invalid(`limit must be between 1 and ${COMMUNITY_MAX_PAGE}.`);
  }
  const before = decodeCommunityCursor(input.cursor ?? null);
  if (before === 'invalid') return invalid('The cursor is not valid.');

  const groupResult = await repository.getGroup(cleanSlug);
  if (!groupResult.ok) return groupResult;
  const postsResult = await repository.listPosts(groupResult.value.id, limit + 1, before);
  if (!postsResult.ok) return postsResult;
  const rows = postsResult.value;
  const hasMore = rows.length > limit;
  const posts = hasMore ? rows.slice(0, limit) : rows;
  const last = posts.at(-1);
  return {
    ok: true,
    value: {
      group: groupResult.value,
      posts,
      nextCursor: hasMore && last ? encodeCommunityCursor(last.createdAt) : null,
      hasMore,
    },
  };
}

export async function getCommunityPost(
  postId: string,
  viewerId: string | null = null,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<CommunityPostDetail>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(postId)) return invalid('Choose a valid post.');
  return repository.getPost(postId, viewerId);
}

export async function getCommunityViewerState(
  viewerId: string,
  groupId: string | null,
  postId: string | null,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<CommunityViewerState>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  return repository.viewerState(viewerId, groupId, postId);
}

export async function acceptCommunityGuidelines(
  actorId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ guidelinesId: string; version: string; acceptedAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const version = stringField(asRecord(body), 'version');
  if (version === '') return invalid('Send the current guidelines version.', 'version');
  return repository.acceptGuidelines(actorId, version);
}

export async function createCommunityPost(
  actorId: string,
  slug: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; groupId: string; createdAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const input = asRecord(body);
  const fields = checkPostFields(stringField(input, 'title'), stringField(input, 'body'));
  if (!fields.ok) return fields;
  const groupResult = await repository.getGroup(slug.trim().toLowerCase());
  if (!groupResult.ok) return groupResult;
  return repository.createPost(actorId, groupResult.value.id, fields.value.title, fields.value.body);
}

export async function editCommunityPost(
  actorId: string,
  postId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; editedAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(postId)) return invalid('Choose a valid post.');
  const input = asRecord(body);
  const fields = checkPostFields(stringField(input, 'title'), stringField(input, 'body'));
  if (!fields.ok) return fields;
  return repository.editPost(actorId, postId, fields.value.title, fields.value.body);
}

export async function deleteCommunityPost(
  actorId: string,
  postId: string,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; deletedAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(postId)) return invalid('Choose a valid post.');
  return repository.deletePost(actorId, postId);
}

export async function createCommunityComment(
  actorId: string,
  postId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; postId: string; parentId: string | null; createdAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(postId)) return invalid('Choose a valid post.');
  const input = asRecord(body);
  const text = stringField(input, 'body');
  if (text.length < 1 || text.length > COMMUNITY_COMMENT_MAX) {
    return invalid('Comment must be between 1 and 2000 characters.', 'body');
  }
  const parentRaw = input.parentId;
  let parentId: string | null = null;
  if (parentRaw !== undefined && parentRaw !== null && parentRaw !== '') {
    if (!isCommunityUuid(parentRaw)) return invalid('Choose a valid reply target.', 'parentId');
    parentId = parentRaw;
  }
  return repository.createComment(actorId, postId, text, parentId);
}

export async function deleteCommunityComment(
  actorId: string,
  commentId: string,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; deletedAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(commentId)) return invalid('Choose a valid comment.');
  return repository.deleteComment(actorId, commentId);
}

export async function toggleCommunityReaction(
  actorId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ active: boolean; count: number }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const input = asRecord(body);
  const postId = typeof input.postId === 'string' && input.postId !== '' ? input.postId : null;
  const commentId = typeof input.commentId === 'string' && input.commentId !== '' ? input.commentId : null;
  if ((postId === null) === (commentId === null)) {
    return invalid('Choose one post or comment to mark Helpful.');
  }
  if (postId !== null && !isCommunityUuid(postId)) return invalid('Choose a valid post.', 'postId');
  if (commentId !== null && !isCommunityUuid(commentId)) return invalid('Choose a valid comment.', 'commentId');
  return repository.toggleReaction(actorId, { postId, commentId });
}

export async function toggleCommunityFollow(
  actorId: string,
  slug: string,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ following: boolean; count: number }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const groupResult = await repository.getGroup(slug.trim().toLowerCase());
  if (!groupResult.ok) return groupResult;
  return repository.toggleFollow(actorId, groupResult.value.id);
}

export async function reportCommunityItem(
  actorId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; urgent: boolean; hidden: boolean }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const input = asRecord(body);
  const targetType = stringField(input, 'targetType');
  if (targetType !== 'post' && targetType !== 'comment') {
    return invalid('Choose a post or a comment to report.', 'targetType');
  }
  const targetId = stringField(input, 'targetId');
  if (!isCommunityUuid(targetId)) return invalid('Choose a valid item to report.', 'targetId');
  const category = stringField(input, 'category');
  if (!COMMUNITY_REPORT_CATEGORIES.some((item) => item.value === category)) {
    return invalid('Choose a valid report category.', 'category');
  }
  const detail = stringField(input, 'detail');
  if (detail.length > COMMUNITY_REPORT_DETAIL_MAX) {
    return invalid('Report detail must be 500 characters or fewer.', 'detail');
  }
  return repository.reportItem(actorId, {
    targetType,
    targetId,
    category,
    detail: detail === '' ? null : detail,
  });
}

export async function getCommunityAdminOverview(
  actorId: string,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<CommunityAdminOverview>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  return repository.adminOverview(actorId);
}

export async function moderateCommunityReport(
  actorId: string,
  reportId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ actionId: string; action: string; reportState: string; restrictionId: string | null }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(reportId)) return invalid('Choose a valid report.');
  const input = asRecord(body);
  const action = stringField(input, 'action');
  if (!COMMUNITY_MODERATION_ACTIONS.some((item) => item.value === action)) {
    return invalid('Choose a moderation action.', 'action');
  }
  const reasonCategory = stringField(input, 'reasonCategory');
  if (reasonCategory.length < 1 || reasonCategory.length > 60) {
    return invalid('Choose a reason category.', 'reasonCategory');
  }
  const note = stringField(input, 'note');
  if (note.length < 1 || note.length > 500) {
    return invalid('Add a short internal note (1 to 500 characters).', 'note');
  }
  let muteHours: number | null = null;
  if (action === 'mute') {
    const raw = Number(input.muteHours);
    if (!COMMUNITY_MUTE_HOURS.includes(raw as (typeof COMMUNITY_MUTE_HOURS)[number])) {
      return invalid('Choose a mute period of 24 hours, 7 days or 30 days.', 'muteHours');
    }
    muteHours = raw;
  }
  let outcome: string | null = null;
  if (action === 'resolve') {
    outcome = stringField(input, 'outcome');
    if (outcome !== 'actioned' && outcome !== 'dismissed') {
      return invalid('Choose an outcome of actioned or dismissed.', 'outcome');
    }
  }
  return repository.moderateReport(actorId, {
    reportId,
    action,
    reasonCategory,
    note,
    muteHours,
    outcome,
    confirmed: input.confirmed === true,
  });
}

export async function decideCommunityAppeal(
  actorId: string,
  appealId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; state: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(appealId)) return invalid('Choose a valid appeal.');
  const input = asRecord(body);
  const outcome = stringField(input, 'outcome');
  if (outcome !== 'upheld' && outcome !== 'overturned') {
    return invalid('Choose upheld or overturned.', 'outcome');
  }
  const note = stringField(input, 'note');
  if (note.length < 1 || note.length > 500) {
    return invalid('Add a short note (1 to 500 characters).', 'note');
  }
  return repository.appealDecision(actorId, appealId, outcome, note);
}

export async function saveCommunityGroup(
  actorId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; slug: string; state: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const input = asRecord(body);
  const idRaw = input.id;
  let id: string | null = null;
  if (idRaw !== undefined && idRaw !== null && idRaw !== '') {
    if (!isCommunityUuid(idRaw)) return invalid('Choose a valid group.', 'id');
    id = idRaw;
  }
  const categoryId = stringField(input, 'categoryId');
  if (!isCommunityUuid(categoryId)) return invalid('Choose a purpose category.', 'categoryId');
  const slug = stringField(input, 'slug').toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(slug)) {
    return invalid('Slug must be 3 to 80 lowercase letters, digits and hyphens.', 'slug');
  }
  const title = stringField(input, 'title');
  if (title.length < 3 || title.length > 80) {
    return invalid('Title must be 3 to 80 characters.', 'title');
  }
  const description = stringField(input, 'description');
  if (description.length < 1 || description.length > 300) {
    return invalid('Description must be 1 to 300 characters.', 'description');
  }
  const purpose = stringField(input, 'purpose');
  if (purpose.length < 10 || purpose.length > 5000) {
    return invalid('Purpose must be 10 to 5000 characters.', 'purpose');
  }
  const rules = stringField(input, 'rules');
  if (rules.length > 4000) return invalid('Rules must be 4000 characters or fewer.', 'rules');
  return repository.saveGroup(actorId, {
    id,
    slug,
    title,
    categoryId,
    description,
    purpose,
    rules: rules === '' ? null : rules,
  });
}

export async function setCommunityGroupState(
  actorId: string,
  groupId: string,
  state: 'published' | 'archived',
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; state: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(groupId)) return invalid('Choose a valid group.');
  return state === 'published'
    ? repository.publishGroup(actorId, groupId)
    : repository.archiveGroup(actorId, groupId);
}

export async function saveCommunityCategory(
  actorId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; name: string; slug: string; sortOrder: number }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const input = asRecord(body);
  const idRaw = input.id;
  let id: string | null = null;
  if (idRaw !== undefined && idRaw !== null && idRaw !== '') {
    if (!isCommunityUuid(idRaw)) return invalid('Choose a valid category.', 'id');
    id = idRaw;
  }
  const name = stringField(input, 'name');
  if (name.length < 2 || name.length > 60) return invalid('Name must be 2 to 60 characters.', 'name');
  const slug = stringField(input, 'slug').toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(slug)) {
    return invalid('Slug must be 3 to 60 lowercase letters, digits and hyphens.', 'slug');
  }
  const sortOrder = input.sortOrder === undefined ? 0 : Number(input.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) {
    return invalid('Sort order must be 0 to 100000.', 'sortOrder');
  }
  return repository.saveCategory(actorId, { id, name, slug, sortOrder });
}

export async function archiveCommunityCategory(
  actorId: string,
  categoryId: string,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; archivedAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(categoryId)) return invalid('Choose a valid category.');
  return repository.archiveCategory(actorId, categoryId);
}

export async function saveCommunityGuidelines(
  actorId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; version: string; title: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  const input = asRecord(body);
  const version = stringField(input, 'version');
  if (version.length < 1 || version.length > 40) {
    return invalid('Version must be 1 to 40 characters.', 'version');
  }
  const title = stringField(input, 'title');
  if (title.length < 3 || title.length > 120) {
    return invalid('Title must be 3 to 120 characters.', 'title');
  }
  const bodyMd = stringField(input, 'bodyMd');
  if (bodyMd.length < 20 || bodyMd.length > 20000) {
    return invalid('Guidelines body must be 20 to 20000 characters.', 'bodyMd');
  }
  return repository.saveGuidelines(actorId, { version, title, bodyMd });
}

export async function endCommunityRestriction(
  actorId: string,
  restrictionId: string,
  body: unknown,
  deps: { repository?: CommunityRepository } = {},
): Promise<CommunityResult<{ id: string; endedAt: string }>> {
  const repository = deps.repository ?? postgresCommunityRepository;
  if (!isCommunityUuid(restrictionId)) return invalid('Choose a valid restriction.');
  const note = stringField(asRecord(body), 'note');
  return repository.endRestriction(actorId, restrictionId, note);
}
