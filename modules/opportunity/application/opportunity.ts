import {
  OPPORTUNITY_MODERATION_ACTIONS,
  OPPORTUNITY_REPORT_CATEGORIES,
  OPPORTUNITY_TYPES,
  OPPORTUNITY_VERIFICATION_METHODS,
} from '@/lib/opportunity/options';
import { isOpportunityUuid, postgresOpportunityRepository } from '../adapters/postgres-opportunity-repository';
import type {
  OpportunityAdminOverview,
  OpportunityBoard,
  OpportunityListingDetail,
  OpportunityListingInput,
  OpportunityReportCreated,
  OpportunityResult,
} from '../domain/opportunity';
import type { OpportunityRepository } from '../ports/opportunity-repository';

/**
 * Opportunities use cases (SN-FS-OPP-001, SN-API-001 §3.13, SN-LEG-006 §6). Input is checked
 * here and again in the guarded database functions; roles, verification, expiry, auto-hide and
 * rate limits are decided by the database, never by the client.
 */

export const OPPORTUNITY_MAX_PAGE = 50;
export const OPPORTUNITY_TITLE_MIN = 5;
export const OPPORTUNITY_TITLE_MAX = 120;
export const OPPORTUNITY_ORG_MAX = 120;
export const OPPORTUNITY_DESCRIPTION_MIN = 50;
export const OPPORTUNITY_DESCRIPTION_MAX = 8000;
export const OPPORTUNITY_REPORT_DETAIL_MAX = 500;
export const OPPORTUNITY_EVIDENCE_MIN = 10;
export const OPPORTUNITY_EVIDENCE_MAX = 1000;
export const OPPORTUNITY_EXPIRY_MAX_DAYS = 180;

export {
  OPPORTUNITY_MODERATION_ACTIONS,
  OPPORTUNITY_REPORT_CATEGORIES,
  OPPORTUNITY_TYPES,
  OPPORTUNITY_VERIFICATION_METHODS,
};

const TYPE_VALUES = new Set<string>(OPPORTUNITY_TYPES.map((item) => item.value));
const REPORT_VALUES = new Set<string>(OPPORTUNITY_REPORT_CATEGORIES.map((item) => item.value));
const METHOD_VALUES = new Set<string>(OPPORTUNITY_VERIFICATION_METHODS.map((item) => item.value));
const MODERATION_VALUES = new Set<string>(OPPORTUNITY_MODERATION_ACTIONS.map((item) => item.value));
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;

const SHORTENER_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly',
  'cutt.ly', 'shorturl.at', 'rb.gy', 'tiny.cc', 'lnkd.in', 's.id', 'adf.ly', 'bit.do',
  'mcaf.ee', 'su.pr', 'twurl.nl', 'www.bit.ly', 'www.tinyurl.com',
]);

function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? (body[key] as string).trim() : '';
}

function invalid(message: string, field?: string): OpportunityResult<never> {
  return { ok: false, code: 'validation_failed', message, field };
}

/** `https://` only, a real host, no credentials in the URL and no known URL shortener (SN-FS-OPP-001 §3). */
export function validApplyUrl(raw: string): boolean {
  if (raw.length < 12 || raw.length > 2000) return false;
  if (/\s/.test(raw) || !raw.startsWith('https://')) return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    if (url.username || url.password) return false;
    if (SHORTENER_HOSTS.has(url.hostname.toLowerCase())) return false;
    return url.hostname.includes('.') && url.hostname.length >= 4;
  } catch {
    return false;
  }
}

export function encodeOpportunityCursor(publishedAt: string): string {
  return Buffer.from(JSON.stringify({ t: publishedAt }), 'utf8').toString('base64url');
}

export function decodeOpportunityCursor(raw: string | null): string | null | 'invalid' {
  if (raw === null || raw === '') return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { t?: unknown };
    if (typeof parsed.t !== 'string' || Number.isNaN(Date.parse(parsed.t))) return 'invalid';
    return parsed.t;
  } catch {
    return 'invalid';
  }
}

export type OpportunityFilters = {
  category?: string | null;
  type?: string | null;
  remote?: boolean | null;
  closingSoon?: boolean;
  cursor?: string | null;
  limit?: number | null;
};

export async function listOpportunities(
  filters: OpportunityFilters = {},
  deps: { repository?: OpportunityRepository } = {},
): Promise<
  OpportunityResult<{
    categories: OpportunityBoard['categories'];
    listings: OpportunityBoard['listings'];
    counts: OpportunityBoard['counts'];
    nextCursor: string | null;
    hasMore: boolean;
  }>
> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  const limit = filters.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > OPPORTUNITY_MAX_PAGE) {
    return invalid(`limit must be between 1 and ${OPPORTUNITY_MAX_PAGE}.`);
  }
  const category = filters.category ? filters.category.trim().toLowerCase() || null : null;
  const type = filters.type ? filters.type.trim().toLowerCase() || null : null;
  if (type !== null && !TYPE_VALUES.has(type)) return invalid('Choose a valid opportunity type.', 'type');
  const cursor = decodeOpportunityCursor(filters.cursor ?? null);
  if (cursor === 'invalid') return invalid('The cursor is not valid.', 'cursor');

  const result = await repository.listPublic({
    category,
    type,
    remote: filters.remote ?? null,
    closingSoon: filters.closingSoon === true,
    cursor,
    limit: limit + 1,
  });
  if (!result.ok) return result;
  const rows = result.value.listings;
  const hasMore = rows.length > limit;
  const listings = hasMore ? rows.slice(0, limit) : rows;
  const last = listings.at(-1);
  return {
    ok: true,
    value: {
      categories: result.value.categories,
      listings,
      counts: result.value.counts,
      nextCursor: hasMore && last && last.publishedAt ? encodeOpportunityCursor(last.publishedAt) : null,
      hasMore,
    },
  };
}

export async function getOpportunity(
  slug: string,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<OpportunityListingDetail>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(clean)) return invalid('Choose a valid listing.');
  return repository.getPublic(clean);
}

export function checkReportInput(body: unknown): OpportunityResult<{ category: string; detail: string | null }> {
  const input = asRecord(body);
  const category = stringField(input, 'category').toLowerCase();
  if (!REPORT_VALUES.has(category)) return invalid('Choose a report category.', 'category');
  const detailRaw = input.detail;
  let detail: string | null = null;
  if (detailRaw !== undefined && detailRaw !== null && detailRaw !== '') {
    if (typeof detailRaw !== 'string') return invalid('Detail must be text.', 'detail');
    const clean = detailRaw.trim();
    if (clean.length > OPPORTUNITY_REPORT_DETAIL_MAX) {
      return invalid('Report detail must be 500 characters or fewer.', 'detail');
    }
    detail = clean === '' ? null : clean;
  }
  return { ok: true, value: { category, detail } };
}

export async function reportOpportunity(
  actorId: string,
  slug: string,
  body: unknown,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<OpportunityReportCreated>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  const parsed = checkReportInput(body);
  if (!parsed.ok) return parsed;
  const listing = await getOpportunity(slug, { repository });
  if (!listing.ok) return listing;
  return repository.reportListing(actorId, listing.value.id, parsed.value.category, parsed.value.detail);
}

export async function recordOpportunityClick(
  slug: string,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ counted: boolean }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  const listing = await getOpportunity(slug, { repository });
  if (!listing.ok) return listing;
  if (listing.value.state !== 'published' || !listing.value.applyUrl) return { ok: true, value: { counted: false } };
  return repository.recordClick(listing.value.id);
}

export async function getOpportunityAdminOverview(
  actorId: string,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<OpportunityAdminOverview>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  return repository.adminOverview(actorId);
}

export function checkListingInput(body: unknown): OpportunityResult<OpportunityListingInput> {
  const input = asRecord(body);
  const idRaw = input.id;
  let id: string | null = null;
  if (idRaw !== undefined && idRaw !== null && idRaw !== '') {
    if (!isOpportunityUuid(idRaw)) return invalid('Choose a valid listing.', 'id');
    id = idRaw;
  }
  const slug = stringField(input, 'slug').toLowerCase();
  if (slug !== '' && !SLUG_PATTERN.test(slug)) {
    return invalid('Slug must be 3 to 80 lowercase letters, digits and single hyphens.', 'slug');
  }
  const title = stringField(input, 'title');
  if (title.length < OPPORTUNITY_TITLE_MIN || title.length > OPPORTUNITY_TITLE_MAX) {
    return invalid('Title must be 5 to 120 characters.', 'title');
  }
  const organisation = stringField(input, 'organisation');
  if (organisation.length < 2 || organisation.length > OPPORTUNITY_ORG_MAX) {
    return invalid('Organisation must be 2 to 120 characters.', 'organisation');
  }
  const categorySlug = stringField(input, 'categorySlug').toLowerCase();
  if (categorySlug === '') return invalid('Choose a category.', 'categorySlug');
  const type = stringField(input, 'type').toLowerCase();
  if (!TYPE_VALUES.has(type)) return invalid('Choose a valid opportunity type.', 'type');
  const description = stringField(input, 'description');
  if (description.length < OPPORTUNITY_DESCRIPTION_MIN || description.length > OPPORTUNITY_DESCRIPTION_MAX) {
    return invalid('Description must be 50 to 8000 characters.', 'description');
  }
  const remote = input.remote === true || input.remote === 'true' || input.remote === 'on';
  const locationRaw = stringField(input, 'location');
  const location = locationRaw === '' ? null : locationRaw;
  if (remote) {
    if (location !== null && location.length > 120) return invalid('Location must be 120 characters or fewer.', 'location');
  } else if (location === null || location.length < 2 || location.length > 120) {
    return invalid('Location is required, 2 to 120 characters, unless the listing is remote.', 'location');
  }
  const eligibilityRaw = stringField(input, 'eligibility');
  if (eligibilityRaw.length > 1000) return invalid('Eligibility must be 1000 characters or fewer.', 'eligibility');
  const rewardRaw = stringField(input, 'rewardText');
  if (rewardRaw.length > 500) return invalid('Reward text must be 500 characters or fewer.', 'rewardText');
  const expiresRaw = stringField(input, 'expiresAt');
  const expiresTime = Date.parse(expiresRaw);
  if (expiresRaw === '' || Number.isNaN(expiresTime)) return invalid('Enter a valid expiry date.', 'expiresAt');
  const now = Date.now();
  if (expiresTime <= now) return invalid('The expiry date must be in the future.', 'expiresAt');
  if (expiresTime > now + OPPORTUNITY_EXPIRY_MAX_DAYS * 86400 * 1000) {
    return invalid('The expiry date must be at most 180 days ahead.', 'expiresAt');
  }
  const applyRaw = stringField(input, 'applyUrl');
  if (applyRaw !== '' && !validApplyUrl(applyRaw)) {
    return invalid(
      'The apply link must be a full https:// address on the organisation site. URL shorteners are not accepted.',
      'applyUrl',
    );
  }
  return {
    ok: true,
    value: {
      id,
      slug,
      title,
      organisation,
      categorySlug,
      type,
      description,
      location,
      remote,
      eligibility: eligibilityRaw === '' ? null : eligibilityRaw,
      rewardText: rewardRaw === '' ? null : rewardRaw,
      expiresAt: new Date(expiresTime).toISOString(),
      applyUrl: applyRaw === '' ? null : applyRaw,
    },
  };
}

export async function saveOpportunityListing(
  actorId: string,
  body: unknown,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; slug: string; state: string; contentVersion: number }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  const parsed = checkListingInput(body);
  if (!parsed.ok) return parsed;
  return repository.saveListing(actorId, parsed.value);
}

export function checkVerificationInput(body: unknown): OpportunityResult<{ method: string; evidence: string }> {
  const input = asRecord(body);
  const method = stringField(input, 'method').toLowerCase();
  if (!METHOD_VALUES.has(method)) return invalid('Choose a verification method.', 'method');
  const evidence = stringField(input, 'evidence');
  if (evidence.length < OPPORTUNITY_EVIDENCE_MIN || evidence.length > OPPORTUNITY_EVIDENCE_MAX) {
    return invalid('The evidence note must be 10 to 1000 characters.', 'evidence');
  }
  return { ok: true, value: { method, evidence } };
}

export async function saveOpportunityVerification(
  actorId: string,
  listingId: string,
  body: unknown,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; state: string; contentVersion: number }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  if (!isOpportunityUuid(listingId)) return invalid('Choose a valid listing.');
  const parsed = checkVerificationInput(body);
  if (!parsed.ok) return parsed;
  return repository.saveVerification(actorId, listingId, parsed.value.method, parsed.value.evidence);
}

export async function publishOpportunity(
  actorId: string,
  listingId: string,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; state: string; publishedAt: string | null }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  if (!isOpportunityUuid(listingId)) return invalid('Choose a valid listing.');
  return repository.publishListing(actorId, listingId);
}

export async function unpublishOpportunity(
  actorId: string,
  listingId: string,
  body: unknown,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; state: string }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  if (!isOpportunityUuid(listingId)) return invalid('Choose a valid listing.');
  const reason = stringField(asRecord(body), 'reason');
  if (reason.length < 3 || reason.length > 500) return invalid('A reason of 3 to 500 characters is required.', 'reason');
  return repository.unpublishListing(actorId, listingId, reason);
}

export async function archiveOpportunity(
  actorId: string,
  listingId: string,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; state: string }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  if (!isOpportunityUuid(listingId)) return invalid('Choose a valid listing.');
  return repository.archiveListing(actorId, listingId);
}

export function checkModerationInput(body: unknown): OpportunityResult<{ action: string; note: string | null }> {
  const input = asRecord(body);
  const action = stringField(input, 'action').toLowerCase();
  if (!MODERATION_VALUES.has(action)) return invalid('Choose a valid report action.', 'action');
  const note = stringField(input, 'note');
  if ((action === 'hide' || action === 'remove') && (note.length < 3 || note.length > 500)) {
    return invalid('A reason of 3 to 500 characters is required.', 'note');
  }
  if (note.length > 500) return invalid('The note must be 500 characters or fewer.', 'note');
  return { ok: true, value: { action, note: note === '' ? null : note } };
}

export async function moderateOpportunityReport(
  actorId: string,
  reportId: string,
  body: unknown,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; state: string; listingState: string }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  if (!isOpportunityUuid(reportId)) return invalid('Choose a valid report.');
  const parsed = checkModerationInput(body);
  if (!parsed.ok) return parsed;
  return repository.moderateReport(actorId, reportId, parsed.value.action, parsed.value.note);
}

export async function saveOpportunityCategory(
  actorId: string,
  body: unknown,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; name: string; slug: string; sortOrder: number }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  const input = asRecord(body);
  const idRaw = input.id;
  let id: string | null = null;
  if (idRaw !== undefined && idRaw !== null && idRaw !== '') {
    if (!isOpportunityUuid(idRaw)) return invalid('Choose a valid category.', 'id');
    id = idRaw;
  }
  const name = stringField(input, 'name');
  if (name.length < 2 || name.length > 60) return invalid('Category name must be 2 to 60 characters.', 'name');
  const slug = stringField(input, 'slug').toLowerCase();
  if (!SLUG_PATTERN.test(slug) || slug.length > 60) {
    return invalid('Category slug must be 3 to 60 lowercase letters, digits and single hyphens.', 'slug');
  }
  const sortOrder = Number(input.sortOrder ?? 0);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) {
    return invalid('Sort order must be 0 to 100000.', 'sortOrder');
  }
  return repository.saveCategory(actorId, { id, name, slug, sortOrder });
}

export async function archiveOpportunityCategory(
  actorId: string,
  categoryId: string,
  deps: { repository?: OpportunityRepository } = {},
): Promise<OpportunityResult<{ id: string; archivedAt: string }>> {
  const repository = deps.repository ?? postgresOpportunityRepository;
  if (!isOpportunityUuid(categoryId)) return invalid('Choose a valid category.');
  return repository.archiveCategory(actorId, categoryId);
}
