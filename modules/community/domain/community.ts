/**
 * Community domain types (SN-FS-COM-001, SN-DBD-001 §15.1, SN-API-001 §3.13). Type declarations
 * only: the rules live in the guarded database functions (P17-2) and the use cases.
 */

export type CommunityResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      code: string;
      message: string;
      field?: string;
      retryAfterSeconds?: number;
      until?: string;
    };

export type CommunityCategory = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
};

export type CommunityGroup = {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  categoryName: string;
  description: string;
  purpose: string;
  rules: string | null;
  state: string;
  publishedAt: string | null;
  memberCount: number;
  postCount: number;
};

export type CommunityGroupDetail = CommunityGroup & {
  currentGuidelinesVersion: string | null;
};

export type CommunityPostSummary = {
  id: string;
  groupId: string;
  title: string | null;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  isModerator: boolean;
  helpfulCount: number;
  commentCount: number;
  edited: boolean;
  createdAt: string;
  editedAt: string | null;
};

export type CommunityComment = {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  isModerator: boolean;
  helpfulCount: number;
  createdAt: string;
};

export type CommunityPostDetail = {
  id: string;
  groupId: string;
  groupSlug: string;
  groupTitle: string;
  title: string | null;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  isModerator: boolean;
  helpfulCount: number;
  hidden: boolean;
  edited: boolean;
  createdAt: string;
  editedAt: string | null;
  comments: CommunityComment[];
};

export type CommunityViewerState = {
  authenticated: boolean;
  currentGuidelinesVersion: string | null;
  acceptedGuidelines: boolean;
  following: boolean;
  reactedPost: boolean;
  reactedCommentIds: string[];
};

export type CommunityAdminGroup = {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  categoryName: string;
  description: string;
  state: string;
  publishedAt: string | null;
  archivedAt: string | null;
  memberCount: number;
  postCount: number;
};

export type CommunityAdminCategory = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  archivedAt: string | null;
};

export type CommunityAdminReportItem = {
  title: string | null;
  body: string;
  authorId: string | null;
  authorName: string | null;
  groupId: string | null;
  groupSlug: string | null;
  postId?: string | null;
  hiddenAt: string | null;
  removedAt: string | null;
  deletedAt: string | null;
};

export type CommunityAdminReport = {
  id: string;
  targetType: 'post' | 'comment';
  targetId: string;
  category: string;
  detail: string | null;
  state: 'open' | 'actioned' | 'dismissed';
  urgent: boolean;
  reporterId: string;
  reporterName: string | null;
  createdAt: string;
  resolvedAt: string | null;
  item: CommunityAdminReportItem | null;
};

export type CommunityAdminRestriction = {
  id: string;
  accountId: string;
  accountName: string | null;
  kind: 'mute' | 'ban';
  reason: string;
  startsAt: string;
  endsAt: string | null;
  endedAt: string | null;
};

export type CommunityAdminAppeal = {
  id: string;
  accountId: string;
  accountName: string | null;
  moderationActionId: string;
  reason: string;
  state: 'open' | 'upheld' | 'overturned';
  createdAt: string;
};

export type CommunityAdminGuideline = {
  id: string;
  version: string;
  title: string;
  isCurrent: boolean;
  publishedAt: string | null;
};

export type CommunityAdminOverview = {
  featureEnabled: boolean;
  viewerRole: 'admin' | 'community_moderator';
  counts: {
    openReports: number;
    urgentReports: number;
    publishedGroups: number;
    draftGroups: number;
    activeRestrictions: number;
    openAppeals: number;
  };
  groups: CommunityAdminGroup[];
  categories: CommunityAdminCategory[];
  reports: CommunityAdminReport[];
  restrictions: CommunityAdminRestriction[];
  appeals: CommunityAdminAppeal[];
  guidelines: CommunityAdminGuideline[];
};

export type CommunityGroupInput = {
  id: string | null;
  slug: string;
  title: string;
  categoryId: string;
  description: string;
  purpose: string;
  rules: string | null;
};

export type CommunityModerationInput = {
  reportId: string;
  action: string;
  reasonCategory: string;
  note: string;
  muteHours?: number | null;
  outcome?: string | null;
  confirmed?: boolean;
};
