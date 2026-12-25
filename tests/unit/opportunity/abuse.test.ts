import { describe, expect, it, vi } from 'vitest';
import { adminOpportunityFailure } from '@/app/api/v1/admin/opportunities/respond';
import { opportunityRouteFailure } from '@/app/api/v1/opportunities/respond';
import { opportunityError } from '@/modules/opportunity/adapters/postgres-opportunity-repository';
import {
  checkListingInput,
  checkModerationInput,
  checkReportInput,
  checkVerificationInput,
  moderateOpportunityReport,
  validApplyUrl,
} from '@/modules/opportunity/application/opportunity';
import type { OpportunityResult } from '@/modules/opportunity';
import type { OpportunityRepository } from '@/modules/opportunity/ports/opportunity-repository';

type OpportunityFailure = Extract<OpportunityResult<unknown>, { ok: false }>;
import {
  OPPORTUNITY_ADMIN_RULE,
  OPPORTUNITY_CLICK_RULE,
  OPPORTUNITY_READ_RULE,
  OPPORTUNITY_REPORT_RULE,
  limitBucket,
} from '@/lib/rate-limit';

const REPORT = '11111111-1111-4111-8111-111111111111';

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

describe('Opportunity rate-limit rules (SN-FS-OPP-001 §8)', () => {
  it('keeps the specified board, report, click and staff limits', () => {
    expect(OPPORTUNITY_READ_RULE).toEqual({ limit: 120, windowSeconds: 60 });
    expect(OPPORTUNITY_REPORT_RULE).toEqual({ limit: 20, windowSeconds: 86400 });
    expect(OPPORTUNITY_CLICK_RULE).toEqual({ limit: 60, windowSeconds: 60 });
    expect(OPPORTUNITY_ADMIN_RULE).toEqual({ limit: 120, windowSeconds: 60 });
  });

  it('hashes the ip or account in the bucket', () => {
    const bucket = limitBucket('opportunity:report', '203.0.113.7');
    expect(bucket).not.toContain('203.0.113.7');
    expect(bucket).toMatch(/^opportunity:report:[a-f0-9]{64}$/);
  });
});

describe('Opportunity route failure mapping', () => {
  it('answers 429 with Retry-After for a rate-limited report', async () => {
    const response = opportunityRouteFailure(opportunityError({ code: 'P0001', message: 'rate_limited:45' }));
    expect(response).not.toBeNull();
    expect(response!.status).toBe(429);
    expect(response!.headers.get('Retry-After')).toBe('45');
    const body = (await response!.json()) as { error: { code: string } };
    expect(body.error.code).toBe('rate_limited');
    expect(opportunityError({ code: 'P0001', message: 'rate_limited:oops' })).toMatchObject({
      code: 'rate_limited',
      retryAfterSeconds: 60,
    });
  });

  it('keeps publish and moderation refusals distinct on the public and staff routes', async () => {
    const publicCases: Array<[OpportunityFailure, number, string]> = [
      [{ ok: false, code: 'feature_disabled', message: 'off' }, 404, 'not_found'],
      [{ ok: false, code: 'not_found', message: 'missing' }, 404, 'not_found'],
      [{ ok: false, code: 'unauthenticated', message: 'sign in' }, 401, 'unauthenticated'],
      [{ ok: false, code: 'email_verification_required', message: 'verify' }, 401, 'email_verification_required'],
      [{ ok: false, code: 'forbidden', message: 'no' }, 403, 'forbidden'],
      [{ ok: false, code: 'verification_required', message: 'verify first' }, 409, 'verification_required'],
      [{ ok: false, code: 'organisation_under_review', message: 'review open' }, 409, 'organisation_under_review'],
      [{ ok: false, code: 'invalid_state', message: 'wrong state' }, 409, 'invalid_state'],
      [{ ok: false, code: 'validation_failed', message: 'bad', field: 'detail' }, 422, 'validation_failed'],
    ];
    for (const [result, status, code] of publicCases) {
      const response = opportunityRouteFailure(result);
      expect(response, code).not.toBeNull();
      expect(response!.status, code).toBe(status);
      const body = (await response!.json()) as { error: { code: string } };
      expect(body.error.code, code).toBe(code);
    }
    expect(opportunityRouteFailure({ ok: true, value: { counted: true } })).toBeNull();

    const adminCases: Array<[OpportunityFailure, number, string]> = [
      [{ ok: false, code: 'not_found', message: 'missing' }, 404, 'not_found'],
      [{ ok: false, code: 'forbidden', message: 'no' }, 403, 'forbidden'],
      [{ ok: false, code: 'verification_required', message: 'verify first' }, 409, 'verification_required'],
      [{ ok: false, code: 'organisation_under_review', message: 'review open' }, 409, 'organisation_under_review'],
      [{ ok: false, code: 'rate_limited', message: 'slow down' }, 429, 'rate_limited'],
    ];
    for (const [result, status, code] of adminCases) {
      const response = adminOpportunityFailure(result);
      expect(response, code).not.toBeNull();
      expect(response!.status, code).toBe(status);
      const body = (await response!.json()) as { error: { code: string; message: string } };
      expect(body.error.code, code).toBe(code);
      if (result.code === 'forbidden') expect(body.error.message).toBe('Administrator access only.');
    }
    expect(adminOpportunityFailure({ ok: true, value: { id: REPORT } })).toBeNull();
  });

  it('turns a database organisation_under_review refusal into a clear message', () => {
    expect(opportunityError({ code: 'P0001', message: 'organisation_under_review' })).toMatchObject({
      ok: false,
      code: 'organisation_under_review',
      message: 'Another listing from this organisation is hidden pending review. Resolve its reports first.',
    });
  });
});

describe('Opportunity abuse inputs are refused before the database', () => {
  it('refuses non-https and shortener apply links', () => {
    const bad = [
      '',
      'http://example.org/jobs',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'https://bit.ly/abc123',
      'https://tinyurl.com/abc123',
      'https://t.co/abc123',
      'https://user:pass@example.org/jobs',
      'https://example.org/has space',
      'https://localhost/jobs',
      `https://example.org/${'a'.repeat(2000)}`,
    ];
    for (const url of bad) {
      expect(validApplyUrl(url), url.slice(0, 40)).toBe(false);
    }
    expect(validApplyUrl('https://example.org/careers/data-analyst')).toBe(true);
  });

  it('refuses a listing with a short description, missing location or bad expiry', () => {
    const description = checkListingInput(listingInput({ description: 'Too short.' }));
    expect(description.ok).toBe(false);
    if (!description.ok) expect(description.field).toBe('description');
    const location = checkListingInput(listingInput({ location: '  ', remote: false }));
    expect(location.ok).toBe(false);
    if (!location.ok) expect(location.field).toBe('location');
    const past = checkListingInput(listingInput({ expiresAt: new Date(Date.now() - 3600 * 1000).toISOString() }));
    expect(past.ok).toBe(false);
    if (!past.ok) expect(past.field).toBe('expiresAt');
    const far = checkListingInput(listingInput({ expiresAt: new Date(Date.now() + 181 * 86400 * 1000).toISOString() }));
    expect(far.ok).toBe(false);
    if (!far.ok) expect(far.field).toBe('expiresAt');
    const scheme = checkListingInput(listingInput({ applyUrl: 'http://example.org/jobs' }));
    expect(scheme.ok).toBe(false);
    if (!scheme.ok) expect(scheme.field).toBe('applyUrl');
    const type = checkListingInput(listingInput({ type: 'anything' }));
    expect(type.ok).toBe(false);
    if (!type.ok) expect(type.field).toBe('type');
  });

  it('refuses report, verification and moderation inputs outside the rules', () => {
    expect(checkReportInput({ category: 'rude' }).ok).toBe(false);
    expect(checkReportInput({ category: 'spam', detail: 'a'.repeat(501) }).ok).toBe(false);
    expect(checkReportInput({ category: 'spam', detail: '' })).toMatchObject({ ok: true, value: { category: 'spam', detail: null } });
    expect(checkVerificationInput({ method: 'phone_call', evidence: 'Enough evidence text.' }).ok).toBe(false);
    expect(checkVerificationInput({ method: 'other', evidence: 'short' }).ok).toBe(false);
    expect(checkVerificationInput({ method: 'other', evidence: 'a'.repeat(1001) }).ok).toBe(false);
    expect(checkModerationInput({ action: 'delete' }).ok).toBe(false);
    expect(checkModerationInput({ action: 'hide', note: 'x' }).ok).toBe(false);
    expect(checkModerationInput({ action: 'hide', note: 'a'.repeat(501) }).ok).toBe(false);
    expect(checkModerationInput({ action: 'dismiss' })).toMatchObject({ ok: true, value: { action: 'dismiss', note: null } });
  });

  it('does not call the repository when a moderation action is invalid', async () => {
    const repository = { moderateReport: vi.fn() } as unknown as OpportunityRepository;
    const bad = await moderateOpportunityReport(
      '33333333-3333-4333-8333-333333333333',
      'not-a-uuid',
      { action: 'dismiss' },
      { repository },
    );
    expect(bad.ok).toBe(false);
    const result = await moderateOpportunityReport(
      REPORT,
      '22222222-2222-4222-8222-222222222222',
      { action: 'remove', note: '' },
      { repository },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.field).toBe('note');
    expect(repository.moderateReport).not.toHaveBeenCalled();
  });
});
