import { readAs } from '@/lib/db';
import type {
  OpportunityAdminAudit,
  OpportunityAdminListing,
  OpportunityAdminOverview,
  OpportunityAdminReport,
  OpportunityBoard,
  OpportunityCategory,
  OpportunityListingDetail,
  OpportunityListingInput,
  OpportunityListingSummary,
  OpportunityResult,
  OpportunityVerification,
} from '../domain/opportunity';
import type { OpportunityRepository } from '../ports/opportunity-repository';

type Row = Record<string, unknown>;
type ErrorWithCode = { code?: string; message?: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isOpportunityUuid(value: unknown): value is string {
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

const KNOWN_CODES = [
  'feature_disabled',
  'account_inactive',
  'email_verification_required',
  'verification_required',
  'organisation_under_review',
];

export function opportunityError(error: unknown): OpportunityResult<never> {
  const code = (error as ErrorWithCode | null)?.code;
  const message =
    error instanceof Error ? error.message : ((error as ErrorWithCode | null)?.message ?? '');
  if (code === 'P0002' || code === 'P0003') {
    return { ok: false, code: 'not_found', message: 'That opportunity does not exist.' };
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
        message: 'Too many reports today. Please wait and try again.',
        retryAfterSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 60,
      };
    }
    const known = KNOWN_CODES.find((item) => message.startsWith(item));
    if (known) {
      return {
        ok: false,
        code: known,
        message:
          known === 'organisation_under_review'
            ? 'Another listing from this organisation is hidden pending review. Resolve its reports first.'
            : message,
      };
    }
  }
  throw error;
}

function toCategory(row: Row): OpportunityCategory {
  return {
    id: text(row.id),
    name: text(row.name),
    slug: text(row.slug),
    sortOrder: num(row.sortOrder),
  };
}

function toSummary(row: Row): OpportunityListingSummary {
  return {
    id: text(row.id),
    slug: text(row.slug),
    title: text(row.title),
    organisation: text(row.organisation),
    categorySlug: text(row.categorySlug),
    categoryName: text(row.categoryName),
    type: text(row.type),
    description: text(row.description),
    location: nullableText(row.location),
    remote: row.remote === true,
    rewardText: nullableText(row.rewardText),
    expiresAt: iso(row.expiresAt) ?? new Date(0).toISOString(),
    publishedAt: iso(row.publishedAt),
    closingSoon: row.closingSoon === true,
    verifiedAt: iso(row.verifiedAt),
  };
}

function toDetail(value: unknown): OpportunityListingDetail {
  const row = asObject(value);
  return {
    ...toSummary({ ...row, publishedAt: row.publishedAt, closingSoon: row.closingSoon }),
    eligibility: nullableText(row.eligibility),
    state: text(row.state) === 'expired' ? 'expired' : 'published',
    applyUrl: nullableText(row.applyUrl),
  };
}

function toVerification(value: unknown): OpportunityVerification | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Row;
  return {
    method: text(row.method),
    evidenceNote: text(row.evidenceNote),
    verifiedAt: iso(row.verifiedAt) ?? new Date(0).toISOString(),
    contentVersion: num(row.contentVersion),
    verifiedByName: nullableText(row.verifiedByName),
  };
}

function toAdminOverview(value: unknown): OpportunityAdminOverview {
  const row = asObject(value);
  const counts = asObject(row.counts);
  return {
    featureEnabled: row.featureEnabled === true,
    viewerRole: text(row.viewerRole) === 'admin' ? 'admin' : 'community_moderator',
    counts: {
      openReports: num(counts.openReports),
      published: num(counts.published),
      verified: num(counts.verified),
      draft: num(counts.draft),
      unpublished: num(counts.unpublished),
      pendingReview: num(counts.pendingReview),
      expired: num(counts.expired),
      archived: num(counts.archived),
    },
    categories: asArray(row.categories).map((item) => ({
      ...toCategory(item),
      archivedAt: iso(item.archivedAt),
    })),
    listings: asArray(row.listings).map((item): OpportunityAdminListing => ({
      id: text(item.id),
      slug: text(item.slug),
      title: text(item.title),
      organisation: text(item.organisation),
      categoryId: text(item.categoryId),
      categorySlug: text(item.categorySlug),
      categoryName: text(item.categoryName),
      type: text(item.type),
      description: text(item.description),
      location: nullableText(item.location),
      remote: item.remote === true,
      eligibility: nullableText(item.eligibility),
      rewardText: nullableText(item.rewardText),
      expiresAt: iso(item.expiresAt) ?? new Date(0).toISOString(),
      applyUrl: nullableText(item.applyUrl),
      state: text(item.state),
      contentVersion: num(item.contentVersion),
      publishedAt: iso(item.publishedAt),
      archivedAt: iso(item.archivedAt),
      unpublishedReason: nullableText(item.unpublishedReason),
      openReports: num(item.openReports),
      clickCount: num(item.clickCount),
      latestVerification: toVerification(item.latestVerification),
    })),
    reports: asArray(row.reports).map((item): OpportunityAdminReport => ({
      id: text(item.id),
      listingId: text(item.listingId),
      listingTitle: text(item.listingTitle),
      listingSlug: text(item.listingSlug),
      listingState: text(item.listingState),
      category: text(item.category),
      detail: nullableText(item.detail),
      state: (text(item.state) as OpportunityAdminReport['state']) || 'open',
      reporterId: text(item.reporterId),
      reporterName: nullableText(item.reporterName),
      createdAt: iso(item.createdAt) ?? new Date(0).toISOString(),
      resolvedAt: iso(item.resolvedAt),
      resolutionNote: nullableText(item.resolutionNote),
    })),
    audit: asArray(row.audit).map((item): OpportunityAdminAudit => ({
      id: text(item.id),
      action: text(item.action),
      targetType: text(item.targetType),
      targetId: nullableText(item.targetId),
      actorName: nullableText(item.actorName),
      actorId: nullableText(item.actorId),
      createdAt: iso(item.createdAt) ?? new Date(0).toISOString(),
    })),
  };
}

async function rpc<T>(
  scope: 'anon' | 'authenticated',
  actorId: string | null,
  query: string,
  params: unknown[],
  map: (value: unknown) => T,
): Promise<OpportunityResult<T>> {
  try {
    return await readAs<OpportunityResult<T>>(
      scope,
      async (client) => {
        const result = await client.query<{ value: unknown }>(query, params);
        return { ok: true, value: map(result.rows[0]?.value) };
      },
      actorId ?? undefined,
    );
  } catch (error) {
    return opportunityError(error);
  }
}

export const postgresOpportunityRepository: OpportunityRepository = {
  listPublic(filters) {
    return rpc(
      'anon',
      null,
      'select opportunity.list_public($1, $2, $3, $4, $5, $6) as value',
      [filters.category, filters.type, filters.remote, filters.closingSoon, filters.cursor, filters.limit],
      (value) => {
        const row = asObject(value);
        const counts = asObject(row.counts);
        return {
          categories: asArray(row.categories).map(toCategory),
          listings: asArray(row.listings).map(toSummary),
          counts: {
            published: num(counts.published),
            closingSoon: num(counts.closingSoon),
            remote: num(counts.remote),
          },
        };
      },
    );
  },

  getPublic(slug) {
    return rpc('anon', null, 'select opportunity.get_public($1) as value', [slug], toDetail);
  },

  reportListing(actorId, listingId, category, detail) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.report_listing($1, $2, $3) as value',
      [listingId, category, detail],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), hidden: row.hidden === true };
      },
    );
  },

  recordClick(listingId) {
    return rpc('anon', null, 'select opportunity.record_click($1) as value', [listingId], (value) => ({
      counted: asObject(value).counted === true,
    }));
  },

  adminOverview(actorId) {
    return rpc('authenticated', actorId, 'select opportunity.admin_overview() as value', [], toAdminOverview);
  },

  saveListing(actorId, input: OpportunityListingInput) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.save_listing($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) as value',
      [
        input.id,
        input.slug,
        input.title,
        input.organisation,
        input.categorySlug,
        input.type,
        input.description,
        input.location,
        input.remote,
        input.eligibility,
        input.rewardText,
        input.expiresAt,
        input.applyUrl,
      ],
      (value) => {
        const row = asObject(value);
        return {
          id: text(row.id),
          slug: text(row.slug),
          state: text(row.state),
          contentVersion: num(row.contentVersion),
        };
      },
    );
  },

  saveVerification(actorId, listingId, method, evidence) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.save_verification($1, $2, $3) as value',
      [listingId, method, evidence],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state), contentVersion: num(row.contentVersion) };
      },
    );
  },

  publishListing(actorId, listingId) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.publish_listing($1) as value',
      [listingId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state), publishedAt: iso(row.publishedAt) };
      },
    );
  },

  unpublishListing(actorId, listingId, reason) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.unpublish_listing($1, $2) as value',
      [listingId, reason],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state) };
      },
    );
  },

  archiveListing(actorId, listingId) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.archive_listing($1) as value',
      [listingId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state) };
      },
    );
  },

  moderateReport(actorId, reportId, action, note) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.moderate_report($1, $2, $3) as value',
      [reportId, action, note],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), state: text(row.state), listingState: text(row.listingState) };
      },
    );
  },

  saveCategory(actorId, input) {
    return rpc(
      'authenticated',
      actorId,
      'select opportunity.save_category($1, $2, $3, $4) as value',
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
      'select opportunity.archive_category($1) as value',
      [categoryId],
      (value) => {
        const row = asObject(value);
        return { id: text(row.id), archivedAt: iso(row.archivedAt) ?? new Date().toISOString() };
      },
    );
  },
};
