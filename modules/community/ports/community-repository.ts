import type {
  CommunityAdminOverview,
  CommunityCategory,
  CommunityComment,
  CommunityGroupDetail,
  CommunityGroupInput,
  CommunityGroup,
  CommunityModerationInput,
  CommunityPostDetail,
  CommunityPostSummary,
  CommunityResult,
  CommunityViewerState,
} from '../domain/community';

export type CommunityReportTarget = 'post' | 'comment';

export interface CommunityRepository {
  listGroups(): Promise<CommunityResult<{ categories: CommunityCategory[]; groups: CommunityGroup[] }>>;
  getGroup(slug: string): Promise<CommunityResult<CommunityGroupDetail>>;
  listPosts(groupId: string, limit: number, before: string | null): Promise<CommunityResult<CommunityPostSummary[]>>;
  getPost(postId: string, viewerId: string | null): Promise<CommunityResult<CommunityPostDetail>>;
  viewerState(
    viewerId: string,
    groupId: string | null,
    postId: string | null,
  ): Promise<CommunityResult<CommunityViewerState>>;
  acceptGuidelines(
    actorId: string,
    version: string,
  ): Promise<CommunityResult<{ guidelinesId: string; version: string; acceptedAt: string }>>;
  createPost(
    actorId: string,
    groupId: string,
    title: string | null,
    body: string,
  ): Promise<CommunityResult<{ id: string; groupId: string; createdAt: string }>>;
  editPost(
    actorId: string,
    postId: string,
    title: string | null,
    body: string,
  ): Promise<CommunityResult<{ id: string; editedAt: string }>>;
  deletePost(actorId: string, postId: string): Promise<CommunityResult<{ id: string; deletedAt: string }>>;
  createComment(
    actorId: string,
    postId: string,
    body: string,
    parentId: string | null,
  ): Promise<CommunityResult<{ id: string; postId: string; parentId: string | null; createdAt: string }>>;
  deleteComment(actorId: string, commentId: string): Promise<CommunityResult<{ id: string; deletedAt: string }>>;
  toggleReaction(
    actorId: string,
    input: { postId: string | null; commentId: string | null },
  ): Promise<CommunityResult<{ active: boolean; count: number }>>;
  toggleFollow(
    actorId: string,
    groupId: string,
  ): Promise<CommunityResult<{ following: boolean; count: number }>>;
  reportItem(
    actorId: string,
    input: { targetType: CommunityReportTarget; targetId: string; category: string; detail: string | null },
  ): Promise<CommunityResult<{ id: string; urgent: boolean; hidden: boolean }>>;
  adminOverview(actorId: string): Promise<CommunityResult<CommunityAdminOverview>>;
  moderateReport(
    actorId: string,
    input: CommunityModerationInput,
  ): Promise<CommunityResult<{ actionId: string; action: string; reportState: string; restrictionId: string | null }>>;
  appealDecision(
    actorId: string,
    appealId: string,
    outcome: string,
    note: string,
  ): Promise<CommunityResult<{ id: string; state: string }>>;
  saveGroup(actorId: string, input: CommunityGroupInput): Promise<CommunityResult<{ id: string; slug: string; state: string }>>;
  publishGroup(actorId: string, groupId: string): Promise<CommunityResult<{ id: string; state: string }>>;
  archiveGroup(actorId: string, groupId: string): Promise<CommunityResult<{ id: string; state: string }>>;
  saveCategory(
    actorId: string,
    input: { id: string | null; name: string; slug: string; sortOrder: number },
  ): Promise<CommunityResult<{ id: string; name: string; slug: string; sortOrder: number }>>;
  archiveCategory(actorId: string, categoryId: string): Promise<CommunityResult<{ id: string; archivedAt: string }>>;
  saveGuidelines(
    actorId: string,
    input: { version: string; title: string; bodyMd: string },
  ): Promise<CommunityResult<{ id: string; version: string; title: string }>>;
  endRestriction(
    actorId: string,
    restrictionId: string,
    note: string,
  ): Promise<CommunityResult<{ id: string; endedAt: string }>>;
}

export type { CommunityComment };
