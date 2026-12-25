/**
 * Opportunities domain types (SN-FS-OPP-001, SN-DBD-001 §15.2, SN-API-001 §3.13). Type
 * declarations only: the rules live in the guarded database functions (P17-4) and the use cases.
 */

export type OpportunityResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      code: string;
      message: string;
      field?: string;
      retryAfterSeconds?: number;
    };

export type OpportunityCategory = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
};

export type OpportunityListingSummary = {
  id: string;
  slug: string;
  title: string;
  organisation: string;
  categorySlug: string;
  categoryName: string;
  type: string;
  description: string;
  location: string | null;
  remote: boolean;
  rewardText: string | null;
  expiresAt: string;
  publishedAt: string | null;
  closingSoon: boolean;
  verifiedAt: string | null;
};

export type OpportunityListingDetail = OpportunityListingSummary & {
  eligibility: string | null;
  state: 'published' | 'expired';
  applyUrl: string | null;
};

export type OpportunityBoard = {
  categories: OpportunityCategory[];
  listings: OpportunityListingSummary[];
  counts: { published: number; closingSoon: number; remote: number };
};

export type OpportunityReportCreated = {
  id: string;
  hidden: boolean;
};

export type OpportunityVerification = {
  method: string;
  evidenceNote: string;
  verifiedAt: string;
  contentVersion: number;
  verifiedByName: string | null;
};

export type OpportunityAdminListing = {
  id: string;
  slug: string;
  title: string;
  organisation: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  type: string;
  description: string;
  location: string | null;
  remote: boolean;
  eligibility: string | null;
  rewardText: string | null;
  expiresAt: string;
  applyUrl: string | null;
  state: string;
  contentVersion: number;
  publishedAt: string | null;
  archivedAt: string | null;
  unpublishedReason: string | null;
  openReports: number;
  clickCount: number;
  latestVerification: OpportunityVerification | null;
};

export type OpportunityAdminReport = {
  id: string;
  listingId: string;
  listingTitle: string;
  listingSlug: string;
  listingState: string;
  category: string;
  detail: string | null;
  state: 'open' | 'actioned' | 'dismissed';
  reporterId: string;
  reporterName: string | null;
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
};

export type OpportunityAdminAudit = {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  actorName: string | null;
  actorId: string | null;
  createdAt: string;
};

export type OpportunityAdminOverview = {
  featureEnabled: boolean;
  viewerRole: 'admin' | 'community_moderator';
  counts: {
    openReports: number;
    published: number;
    verified: number;
    draft: number;
    unpublished: number;
    pendingReview: number;
    expired: number;
    archived: number;
  };
  categories: Array<OpportunityCategory & { archivedAt: string | null }>;
  listings: OpportunityAdminListing[];
  reports: OpportunityAdminReport[];
  audit: OpportunityAdminAudit[];
};

export type OpportunityListingInput = {
  id: string | null;
  slug: string;
  title: string;
  organisation: string;
  categorySlug: string;
  type: string;
  description: string;
  location: string | null;
  remote: boolean;
  eligibility: string | null;
  rewardText: string | null;
  expiresAt: string;
  applyUrl: string | null;
};
