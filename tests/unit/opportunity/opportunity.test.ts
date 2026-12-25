import { describe, expect, it, vi } from 'vitest';
import { opportunityError } from '@/modules/opportunity/adapters/postgres-opportunity-repository';
import {
  archiveOpportunity,
  archiveOpportunityCategory,
  checkListingInput,
  checkModerationInput,
  checkReportInput,
  checkVerificationInput,
  decodeOpportunityCursor,
  encodeOpportunityCursor,
  getOpportunity,
  getOpportunityAdminOverview,
  listOpportunities,
  moderateOpportunityReport,
  publishOpportunity,
  recordOpportunityClick,
  reportOpportunity,
  saveOpportunityCategory,
  saveOpportunityListing,
  saveOpportunityVerification,
  unpublishOpportunity,
  validApplyUrl,
} from '@/modules/opportunity/application/opportunity';
import type { OpportunityRepository } from '@/modules/opportunity/ports/opportunity-repository';

const LISTING = '11111111-1111-4111-8111-111111111111';
const REPORT = '22222222-2222-4222-8222-222222222222';
const CATEGORY = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';

function summary(overrides: Record<string, unknown> = {}) {
  return {
    id: LISTING,
    slug: 'junior-data-analyst',
    title: 'Junior Data Analyst',
    organisation: 'Example Org',
    categorySlug: 'jobs',
    categoryName: 'Jobs',
    type: 'full_time',
    description: 'A role description that is long enough to pass every validation rule here.',
    location: 'Lagos, Nigeria',
    remote: false,
    rewardText: null,
    expiresAt: '2027-01-24T00:00:00.000Z',
    publishedAt: '2026-12-25T00:00:00.000Z',
    closingSoon: false,
    verifiedAt: '2026-12-25T00:00:00.000Z',
    ...overrides,
  };
}

function detail(overrides: Record<string, unknown> = {}) {
  return {
    ...summary(),
    eligibility: 'Open to graduates.',
    state: 'published' as const,
    applyUrl: 'https://example.org/careers/data-analyst',
    ...overrides,
  };
}

function listingInput(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Junior Data Analyst',
    organisation: 'Example Org',
    categorySlug: 'jobs',
    type: 'full_time',
    description: 'A role description that is long enough to pass every validation rule here.',
    location: 'Lagos, Nigeria',
    remote: false,
    eligibility: 'Open to graduates.',
    rewardText: '',
    expiresAt: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
    applyUrl: 'https://example.org/careers/data-analyst',
    ...overrides,
  };
}

function fakeRepo(overrides: Partial<OpportunityRepository> = {}): OpportunityRepository {
  const base: OpportunityRepository = {
    listPublic: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        categories: [{ id: CATEGORY, name: 'Jobs', slug: 'jobs', sortOrder: 10 }],
        listings: [summary()],
        counts: { published: 1, closingSoon: 0, remote: 0 },
      },
    }),
    getPublic: vi.fn().mockResolvedValue({ ok: true, value: detail() }),
    reportListing: vi.fn().mockResolvedValue({ ok: true, value: { id: REPORT, hidden: false } }),
    recordClick: vi.fn().mockResolvedValue({ ok: true, value: { counted: true } }),
    adminOverview: vi.fn().mockResolvedValue({
      ok: true,
      value: {
        featureEnabled: true,
        viewerRole: 'admin',
        counts: { openReports: 0, published: 0, verified: 0, draft: 0, unpublished: 0, pendingReview: 0, expired: 0, archived: 0 },
        categories: [],
        listings: [],
        reports: [],
        audit: [],
      },
    }),
    saveListing: vi.fn().mockResolvedValue({ ok: true, value: { id: LISTING, slug: 'junior-data-analyst', state: 'draft', contentVersion: 1 } }),
    saveVerification: vi.fn().mockResolvedValue({ ok: true, value: { id: LISTING, state: 'verified', contentVersion: 1 } }),
    publishListing: vi.fn().mockResolvedValue({ ok: true, value: { id: LISTING, state: 'published', publishedAt: '2026-12-25T00:00:00.000Z' } }),
    unpublishListing: vi.fn().mockResolvedValue({ ok: true, value: { id: LISTING, state: 'unpublished' } }),
    archiveListing: vi.fn().mockResolvedValue({ ok: true, value: { id: LISTING, state: 'archived' } }),
    moderateReport: vi.fn().mockResolvedValue({ ok: true, value: { id: REPORT, state: 'dismissed', listingState: 'published' } }),
    saveCategory: vi.fn().mockResolvedValue({ ok: true, value: { id: CATEGORY, name: 'Jobs', slug: 'jobs', sortOrder: 10 } }),
    archiveCategory: vi.fn().mockResolvedValue({ ok: true, value: { id: CATEGORY, archivedAt: '2026-12-25T00:00:00.000Z' } }),
    ...overrides,
  };
  return base;
}

describe('apply link rules', () => {
  it('accepts a full https link', () => {
    expect(validApplyUrl('https://example.org/careers/data-analyst')).toBe(true);
  });

  it('rejects http, shorteners, scripts and credentials', () => {
    expect(validApplyUrl('http://example.org/apply')).toBe(false);
    expect(validApplyUrl('https://bit.ly/abc123')).toBe(false);
    expect(validApplyUrl('javascript:alert(1)')).toBe(false);
    expect(validApplyUrl('https://user:pass@example.org/apply')).toBe(false);
  });
});

describe('cursor', () => {
  it('round-trips a published timestamp and rejects junk', () => {
    const cursor = encodeOpportunityCursor('2026-12-25T00:00:00.000Z');
    expect(decodeOpportunityCursor(cursor)).toBe('2026-12-25T00:00:00.000Z');
    expect(decodeOpportunityCursor('not-a-cursor')).toBe('invalid');
    expect(decodeOpportunityCursor(null)).toBeNull();
  });
});

describe('listOpportunities', () => {
  it('returns a page with hasMore and a next cursor', async () => {
    const rows = [summary({ id: 'a', publishedAt: '2026-12-25T00:00:00.000Z' }), summary({ id: 'b', publishedAt: '2026-12-24T00:00:00.000Z' })];
    const repository = fakeRepo({
      listPublic: vi.fn().mockResolvedValue({ ok: true, value: { categories: [], listings: rows, counts: { published: 2, closingSoon: 0, remote: 0 } } }),
    });
    const result = await listOpportunities({ limit: 1, category: ' Jobs ', remote: true }, { repository });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.listings).toHaveLength(1);
    expect(result.value.hasMore).toBe(true);
    expect(result.value.nextCursor).toBe(encodeOpportunityCursor('2026-12-25T00:00:00.000Z'));
    expect(repository.listPublic).toHaveBeenCalledWith({
      category: 'jobs',
      type: null,
      remote: true,
      closingSoon: false,
      cursor: null,
      limit: 2,
    });
  });

  it('refuses an unknown type and a bad limit', async () => {
    const repository = fakeRepo();
    const bad = await listOpportunities({ type: 'gig' }, { repository });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.field).toBe('type');
    const limit = await listOpportunities({ limit: 500 }, { repository });
    expect(limit.ok).toBe(false);
    expect(repository.listPublic).not.toHaveBeenCalled();
  });
});

describe('getOpportunity', () => {
  it('refuses an invalid slug without calling the repository', async () => {
    const repository = fakeRepo();
    const result = await getOpportunity('Bad Slug!', { repository });
    expect(result.ok).toBe(false);
    expect(repository.getPublic).not.toHaveBeenCalled();
  });
});

describe('reportOpportunity', () => {
  it('checks the category and resolves the listing before reporting', async () => {
    const repository = fakeRepo();
    const bad = await reportOpportunity(ACTOR, 'junior-data-analyst', { category: 'nonsense' }, { repository });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.field).toBe('category');
    expect(repository.reportListing).not.toHaveBeenCalled();

    const ok = await reportOpportunity(ACTOR, ' Junior-Data-Analyst ', { category: 'scam_fee_request', detail: '  ' }, { repository });
    expect(ok.ok).toBe(true);
    expect(repository.reportListing).toHaveBeenCalledWith(ACTOR, LISTING, 'scam_fee_request', null);
  });

  it('refuses a detail over 500 characters', () => {
    const result = checkReportInput({ category: 'other', detail: 'x'.repeat(501) });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.field).toBe('detail');
  });
});

describe('recordOpportunityClick', () => {
  it('does not count a click on an expired listing', async () => {
    const repository = fakeRepo({
      getPublic: vi.fn().mockResolvedValue({ ok: true, value: detail({ state: 'expired', applyUrl: null }) }),
    });
    const result = await recordOpportunityClick('junior-data-analyst', { repository });
    expect(result).toEqual({ ok: true, value: { counted: false } });
    expect(repository.recordClick).not.toHaveBeenCalled();
  });

  it('counts a click on a published listing', async () => {
    const repository = fakeRepo();
    const result = await recordOpportunityClick('junior-data-analyst', { repository });
    expect(result).toEqual({ ok: true, value: { counted: true } });
    expect(repository.recordClick).toHaveBeenCalledWith(LISTING);
  });
});

describe('checkListingInput', () => {
  it('normalises a valid remote listing', () => {
    const result = checkListingInput(listingInput({ location: '', remote: true, title: '  Product Designer  ' }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.location).toBeNull();
      expect(result.value.remote).toBe(true);
      expect(result.value.title).toBe('Product Designer');
      expect(result.value.categorySlug).toBe('jobs');
    }
  });

  it('refuses short titles, short descriptions, missing location and bad links', () => {
    const title = checkListingInput(listingInput({ title: 'Job' }));
    expect(title.ok).toBe(false);
    if (!title.ok) expect(title.field).toBe('title');
    const description = checkListingInput(listingInput({ description: 'Too short.' }));
    expect(description.ok).toBe(false);
    if (!description.ok) expect(description.field).toBe('description');
    const location = checkListingInput(listingInput({ location: '', remote: false }));
    expect(location.ok).toBe(false);
    if (!location.ok) expect(location.field).toBe('location');
    const link = checkListingInput(listingInput({ applyUrl: 'https://tinyurl.com/abc' }));
    expect(link.ok).toBe(false);
    if (!link.ok) expect(link.field).toBe('applyUrl');
  });

  it('refuses a past expiry and one more than 180 days ahead', () => {
    const past = checkListingInput(listingInput({ expiresAt: new Date(Date.now() - 3600 * 1000).toISOString() }));
    expect(past.ok).toBe(false);
    if (!past.ok) expect(past.field).toBe('expiresAt');
    const far = checkListingInput(listingInput({ expiresAt: new Date(Date.now() + 200 * 86400 * 1000).toISOString() }));
    expect(far.ok).toBe(false);
    if (!far.ok) expect(far.field).toBe('expiresAt');
  });
});

describe('staff use cases', () => {
  it('saves a listing only after validation', async () => {
    const repository = fakeRepo();
    const bad = await saveOpportunityListing(ACTOR, listingInput({ type: 'gig' }), { repository });
    expect(bad.ok).toBe(false);
    expect(repository.saveListing).not.toHaveBeenCalled();
    const ok = await saveOpportunityListing(ACTOR, listingInput(), { repository });
    expect(ok.ok).toBe(true);
    expect(repository.saveListing).toHaveBeenCalledOnce();
  });

  it('checks verification method and evidence', async () => {
    const repository = fakeRepo();
    const badMethod = await saveOpportunityVerification(ACTOR, LISTING, { method: 'guess', evidence: 'Long enough note.' }, { repository });
    expect(badMethod.ok).toBe(false);
    const short = checkVerificationInput({ method: 'direct_contact', evidence: 'short' });
    expect(short.ok).toBe(false);
    const ok = await saveOpportunityVerification(ACTOR, LISTING, { method: 'direct_contact', evidence: 'Called the organisation and confirmed the role.' }, { repository });
    expect(ok.ok).toBe(true);
    expect(repository.saveVerification).toHaveBeenCalledWith(ACTOR, LISTING, 'direct_contact', 'Called the organisation and confirmed the role.');
  });

  it('refuses a bad listing id on publish, unpublish and archive', async () => {
    const repository = fakeRepo();
    expect((await publishOpportunity(ACTOR, 'nope', { repository })).ok).toBe(false);
    expect((await unpublishOpportunity(ACTOR, LISTING, { reason: '' }, { repository })).ok).toBe(false);
    expect((await archiveOpportunity(ACTOR, 'nope', { repository })).ok).toBe(false);
    expect(repository.publishListing).not.toHaveBeenCalled();
  });

  it('requires a reason to unpublish', async () => {
    const repository = fakeRepo();
    const bad = await unpublishOpportunity(ACTOR, LISTING, { reason: 'no' }, { repository });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.field).toBe('reason');
    const ok = await unpublishOpportunity(ACTOR, LISTING, { reason: 'Deadline moved.' }, { repository });
    expect(ok.ok).toBe(true);
    expect(repository.unpublishListing).toHaveBeenCalledWith(ACTOR, LISTING, 'Deadline moved.');
  });

  it('checks moderation actions and the reason for hide and remove', async () => {
    expect(checkModerationInput({ action: 'nonsense' }).ok).toBe(false);
    expect(checkModerationInput({ action: 'hide', note: '' }).ok).toBe(false);
    expect(checkModerationInput({ action: 'remove', note: 'x' }).ok).toBe(false);
    expect(checkModerationInput({ action: 'dismiss' }).ok).toBe(true);
    const repository = fakeRepo();
    const ok = await moderateOpportunityReport(ACTOR, REPORT, { action: 'restore', note: 'Looks fine.' }, { repository });
    expect(ok.ok).toBe(true);
    expect(repository.moderateReport).toHaveBeenCalledWith(ACTOR, REPORT, 'restore', 'Looks fine.');
  });

  it('checks category fields and passes the admin overview through', async () => {
    const repository = fakeRepo();
    expect((await saveOpportunityCategory(ACTOR, { name: 'J', slug: 'jobs', sortOrder: 1 }, { repository })).ok).toBe(false);
    expect((await saveOpportunityCategory(ACTOR, { name: 'Jobs', slug: 'Jobs!', sortOrder: 1 }, { repository })).ok).toBe(false);
    expect((await archiveOpportunityCategory(ACTOR, 'nope', { repository })).ok).toBe(false);
    const saved = await saveOpportunityCategory(ACTOR, { name: 'Jobs', slug: 'jobs', sortOrder: 10 }, { repository });
    expect(saved.ok).toBe(true);
    const overview = await getOpportunityAdminOverview(ACTOR, { repository });
    expect(overview.ok).toBe(true);
    expect(repository.adminOverview).toHaveBeenCalledWith(ACTOR);
  });
});

describe('opportunityError', () => {
  it('maps database refusals to domain codes', () => {
    expect(opportunityError({ code: 'P0002', message: 'not_found' })).toMatchObject({ ok: false, code: 'not_found' });
    expect(opportunityError({ code: '42501', message: 'forbidden' })).toMatchObject({ ok: false, code: 'forbidden' });
    expect(opportunityError({ code: '22023', message: 'Title must be 5 to 120 characters.' })).toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(opportunityError({ code: '55000', message: 'invalid_state: only a verified listing can be published.' })).toMatchObject({
      ok: false,
      code: 'invalid_state',
    });
    expect(opportunityError({ code: 'P0001', message: 'verification_required' })).toMatchObject({
      ok: false,
      code: 'verification_required',
    });
    expect(opportunityError({ code: 'P0001', message: 'organisation_under_review' })).toMatchObject({
      ok: false,
      code: 'organisation_under_review',
    });
    expect(opportunityError({ code: 'P0001', message: 'rate_limited:120' })).toMatchObject({
      ok: false,
      code: 'rate_limited',
      retryAfterSeconds: 120,
    });
    expect(opportunityError({ code: 'P0001', message: 'conflict: another listing uses that slug.' })).toMatchObject({
      ok: false,
      code: 'conflict',
    });
  });
});
