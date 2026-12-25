import type {
  OpportunityAdminOverview,
  OpportunityBoard,
  OpportunityListingDetail,
  OpportunityListingInput,
  OpportunityReportCreated,
  OpportunityResult,
} from '../domain/opportunity';

export interface OpportunityRepository {
  listPublic(filters: {
    category: string | null;
    type: string | null;
    remote: boolean | null;
    closingSoon: boolean;
    cursor: string | null;
    limit: number;
  }): Promise<OpportunityResult<OpportunityBoard>>;
  getPublic(slug: string): Promise<OpportunityResult<OpportunityListingDetail>>;
  reportListing(
    actorId: string,
    listingId: string,
    category: string,
    detail: string | null,
  ): Promise<OpportunityResult<OpportunityReportCreated>>;
  recordClick(listingId: string): Promise<OpportunityResult<{ counted: boolean }>>;
  adminOverview(actorId: string): Promise<OpportunityResult<OpportunityAdminOverview>>;
  saveListing(
    actorId: string,
    input: OpportunityListingInput,
  ): Promise<OpportunityResult<{ id: string; slug: string; state: string; contentVersion: number }>>;
  saveVerification(
    actorId: string,
    listingId: string,
    method: string,
    evidence: string,
  ): Promise<OpportunityResult<{ id: string; state: string; contentVersion: number }>>;
  publishListing(
    actorId: string,
    listingId: string,
  ): Promise<OpportunityResult<{ id: string; state: string; publishedAt: string | null }>>;
  unpublishListing(
    actorId: string,
    listingId: string,
    reason: string,
  ): Promise<OpportunityResult<{ id: string; state: string }>>;
  archiveListing(actorId: string, listingId: string): Promise<OpportunityResult<{ id: string; state: string }>>;
  moderateReport(
    actorId: string,
    reportId: string,
    action: string,
    note: string | null,
  ): Promise<OpportunityResult<{ id: string; state: string; listingState: string }>>;
  saveCategory(
    actorId: string,
    input: { id: string | null; name: string; slug: string; sortOrder: number },
  ): Promise<OpportunityResult<{ id: string; name: string; slug: string; sortOrder: number }>>;
  archiveCategory(
    actorId: string,
    categoryId: string,
  ): Promise<OpportunityResult<{ id: string; archivedAt: string }>>;
}
