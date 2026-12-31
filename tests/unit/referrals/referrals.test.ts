import { describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  attributeRegistration,
  disqualifyAttribution,
  disableReferralGating,
  getMyReferralSummary,
  grantReferralEntitlement,
  isCodeShaped,
  listMyReferrals,
  listMyUnlocks,
  listReferralAdminCourses,
  listReferralAdminUnlocks,
  listReferralSignals,
  recordReferralClick,
  revokeReferralUnlock,
  setCourseThreshold,
} from '../../../modules/referrals';
import { refusalFrom } from '../../../modules/referrals/ports/referral-repository';
import type { ReferralRepository } from '../../../modules/referrals/ports/referral-repository';

const ACTOR = '00000000-0000-0000-0000-000000000001';
const COURSE = '11111111-1111-4111-8111-111111111111';
const ROW = '22222222-2222-4222-8222-222222222222';
const CODE = 'ABCD2345';

function repository(): ReferralRepository & { [K in keyof ReferralRepository]: ReturnType<typeof vi.fn> } {
  return {
    summary: vi.fn(),
    referrals: vi.fn(),
    unlocks: vi.fn(),
    requirement: vi.fn(),
    recordClick: vi.fn(),
    attribute: vi.fn(),
    setThreshold: vi.fn(),
    setGating: vi.fn(),
    disqualify: vi.fn(),
    revokeUnlock: vi.fn(),
    grant: vi.fn(),
    adminSignals: vi.fn(),
    adminCourses: vi.fn(),
    adminUnlocks: vi.fn(),
  } as unknown as ReferralRepository & { [K in keyof ReferralRepository]: ReturnType<typeof vi.fn> };
}

describe('referral learner use cases (SN-API-070, 072, 073)', () => {
  it('delegates the summary and maps a database refusal', async () => {
    const repo = repository();
    repo.summary.mockResolvedValueOnce({ code: CODE, clickCount: 0, registrationCount: 0, qualifiedCount: 0, unlockCount: 0 });
    await expect(getMyReferralSummary(ACTOR, repo)).resolves.toEqual({
      ok: true,
      value: { code: CODE, clickCount: 0, registrationCount: 0, qualifiedCount: 0, unlockCount: 0 },
    });
    repo.summary.mockResolvedValueOnce({ refused: 'unauthenticated' });
    await expect(getMyReferralSummary(ACTOR, repo)).resolves.toEqual({
      ok: false,
      failure: { code: 'unauthenticated', message: 'Sign in to continue.' },
    });
  });

  it('paginates referrals and validates the limit and cursor', async () => {
    const repo = repository();
    await expect(listMyReferrals(ACTOR, { limit: 0, cursor: null }, repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'invalid_limit', field: 'limit' },
    });
    await expect(listMyReferrals(ACTOR, { limit: 101, cursor: null }, repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'invalid_limit' },
    });
    await expect(listMyReferrals(ACTOR, { limit: null, cursor: 'bad' }, repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'not_found', field: 'cursor' },
    });
    expect(repo.referrals).not.toHaveBeenCalled();

    const rows = [{ id: ROW }, { id: COURSE }];
    repo.referrals.mockResolvedValueOnce(rows);
    await expect(listMyReferrals(ACTOR, { limit: 2, cursor: null }, repo)).resolves.toEqual({
      ok: true,
      value: { referrals: rows, nextCursor: COURSE },
    });
    expect(repo.referrals).toHaveBeenCalledWith(ACTOR, { limit: 2, before: null });

    repo.referrals.mockResolvedValueOnce([{ id: ROW }]);
    await expect(listMyReferrals(ACTOR, { limit: 2, cursor: ROW }, repo)).resolves.toEqual({
      ok: true,
      value: { referrals: [{ id: ROW }], nextCursor: null },
    });
    expect(repo.referrals).toHaveBeenLastCalledWith(ACTOR, { limit: 2, before: ROW });

    repo.referrals.mockResolvedValueOnce({ refused: 'forbidden' });
    await expect(listMyReferrals(ACTOR, { limit: null, cursor: null }, repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'forbidden' },
    });
  });

  it('delegates unlocks and maps refusals', async () => {
    const repo = repository();
    repo.unlocks.mockResolvedValueOnce([{ courseId: COURSE }]);
    await expect(listMyUnlocks(ACTOR, repo)).resolves.toEqual({ ok: true, value: [{ courseId: COURSE }] });
    repo.unlocks.mockResolvedValueOnce({ refused: 'not_found' });
    await expect(listMyUnlocks(ACTOR, repo)).resolves.toMatchObject({ ok: false, failure: { code: 'not_found' } });
  });
});

describe('referral click and registration use cases (SN-API-071, F04)', () => {
  it('records a click with hashed identifiers only', async () => {
    const repo = repository();
    repo.recordClick.mockResolvedValue(undefined);
    const secret = 'test-secret';
    await expect(
      recordReferralClick(
        { code: ` ${CODE.toLowerCase()} `, courseId: COURSE, context: null, ip: '1.2.3.4', userAgent: 'UA' },
        secret,
        repo,
      ),
    ).resolves.toEqual({ ok: true, value: { recorded: true } });
    expect(repo.recordClick).toHaveBeenCalledWith({
      code: CODE,
      courseId: COURSE,
      context: null,
      ipHash: createHmac('sha256', secret).update('1.2.3.4').digest('hex'),
      userAgentHash: createHmac('sha256', secret).update('UA').digest('hex'),
    });

    await recordReferralClick({ code: CODE, courseId: null, context: null, ip: '', userAgent: '' }, secret, repo);
    expect(repo.recordClick).toHaveBeenLastCalledWith(
      expect.objectContaining({
        ipHash: createHmac('sha256', secret).update('unknown').digest('hex'),
        userAgentHash: createHmac('sha256', secret).update('unknown').digest('hex'),
      }),
    );
  });

  it('returns hashing_unavailable without a secret and skips bad code shapes', async () => {
    const repo = repository();
    await expect(
      recordReferralClick({ code: CODE, courseId: null, context: null, ip: '', userAgent: '' }, '', repo),
    ).resolves.toMatchObject({ ok: false, failure: { code: 'hashing_unavailable' } });
    await expect(
      recordReferralClick({ code: 'bad!', courseId: null, context: null, ip: '', userAgent: '' }, 'secret', repo),
    ).resolves.toEqual({ ok: true, value: { recorded: false } });
    expect(repo.recordClick).not.toHaveBeenCalled();
    expect(isCodeShaped(` ${CODE.toLowerCase()} `)).toBe(true);
    expect(isCodeShaped('bad')).toBe(false);
  });

  it('attributes a valid registration and swallows nothing itself', async () => {
    const repo = repository();
    repo.attribute.mockResolvedValue(ROW);
    await expect(attributeRegistration(ACTOR, ` ${CODE.toLowerCase()} `, COURSE, repo)).resolves.toBe(ROW);
    expect(repo.attribute).toHaveBeenCalledWith(ACTOR, CODE, COURSE);
    await expect(attributeRegistration(ACTOR, 'bad', COURSE, repo)).resolves.toBeNull();
    await expect(attributeRegistration('', CODE, COURSE, repo)).resolves.toBeNull();
    expect(repo.attribute).toHaveBeenCalledTimes(1);
  });
});

describe('referral admin use cases (SN-API-110…114)', () => {
  it('lists signals, courses and unlocks with refusals mapped', async () => {
    const repo = repository();
    repo.adminSignals.mockResolvedValueOnce([]);
    await expect(listReferralSignals(ACTOR, 50, repo)).resolves.toEqual({ ok: true, value: [] });
    expect(repo.adminSignals).toHaveBeenCalledWith(ACTOR, 50);
    repo.adminSignals.mockResolvedValueOnce({ refused: 'forbidden' });
    await expect(listReferralSignals(ACTOR, 100, repo)).resolves.toMatchObject({ ok: false, failure: { code: 'forbidden' } });

    repo.adminCourses.mockResolvedValueOnce([]);
    await expect(listReferralAdminCourses(ACTOR, repo)).resolves.toEqual({ ok: true, value: [] });
    repo.adminCourses.mockResolvedValueOnce({ refused: 'forbidden' });
    await expect(listReferralAdminCourses(ACTOR, repo)).resolves.toMatchObject({ ok: false });

    repo.adminUnlocks.mockResolvedValueOnce([]);
    await expect(listReferralAdminUnlocks(ACTOR, 100, repo)).resolves.toEqual({ ok: true, value: [] });
    repo.adminUnlocks.mockResolvedValueOnce({ refused: 'not_found' });
    await expect(listReferralAdminUnlocks(ACTOR, 100, repo)).resolves.toMatchObject({ ok: false, failure: { code: 'not_found' } });
  });

  it('validates the threshold override and gating change', async () => {
    const repo = repository();
    await expect(setCourseThreshold(ACTOR, 'bad', 5, repo)).resolves.toMatchObject({ ok: false, failure: { field: 'courseId' } });
    for (const value of [null, 0, 1001, 1.5, 'abc']) {
      await expect(setCourseThreshold(ACTOR, COURSE, value, repo)).resolves.toMatchObject({
        ok: false,
        failure: { code: 'invalid_threshold', field: 'threshold' },
      });
    }
    repo.setThreshold.mockResolvedValueOnce({ courseId: COURSE, threshold: 10 });
    await expect(setCourseThreshold(ACTOR, COURSE, '10', repo)).resolves.toEqual({
      ok: true,
      value: { courseId: COURSE, threshold: 10 },
    });
    expect(repo.setThreshold).toHaveBeenCalledWith(ACTOR, COURSE, 10);
    repo.setThreshold.mockResolvedValueOnce({ refused: 'not_referral_course' });
    await expect(setCourseThreshold(ACTOR, COURSE, 10, repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'not_referral_course' },
    });

    await expect(disableReferralGating(ACTOR, 'bad', repo)).resolves.toMatchObject({ ok: false, failure: { field: 'courseId' } });
    repo.setGating.mockResolvedValueOnce({ courseId: COURSE, entitlementsGranted: 2 });
    await expect(disableReferralGating(ACTOR, COURSE, repo)).resolves.toEqual({
      ok: true,
      value: { courseId: COURSE, entitlementsGranted: 2 },
    });
    repo.setGating.mockResolvedValueOnce({ refused: 'gating_one_way' });
    await expect(disableReferralGating(ACTOR, COURSE, repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'gating_one_way' },
    });
  });

  it('validates ids and reasons for disqualify, revoke and grant', async () => {
    const repo = repository();
    await expect(disqualifyAttribution(ACTOR, 'bad', 'reason', repo)).resolves.toMatchObject({ ok: false, failure: { field: 'attributionId' } });
    await expect(disqualifyAttribution(ACTOR, ROW, ' x ', repo)).resolves.toMatchObject({ ok: false, failure: { code: 'invalid_reason' } });
    await expect(disqualifyAttribution(ACTOR, ROW, 'x'.repeat(501), repo)).resolves.toMatchObject({ ok: false });
    repo.disqualify.mockResolvedValueOnce({ attributionId: ROW, state: 'disqualified' });
    await expect(disqualifyAttribution(ACTOR, ROW, '  duplicate account ', repo)).resolves.toEqual({
      ok: true,
      value: { attributionId: ROW, state: 'disqualified' },
    });
    expect(repo.disqualify).toHaveBeenCalledWith(ACTOR, ROW, 'duplicate account');
    repo.disqualify.mockResolvedValueOnce({ refused: 'invalid_state' });
    await expect(disqualifyAttribution(ACTOR, ROW, 'duplicate account', repo)).resolves.toMatchObject({
      ok: false,
      failure: { code: 'invalid_state' },
    });

    await expect(revokeReferralUnlock(ACTOR, 'bad', 'reason', repo)).resolves.toMatchObject({ ok: false, failure: { field: 'unlockId' } });
    await expect(revokeReferralUnlock(ACTOR, ROW, null, repo)).resolves.toMatchObject({ ok: false, failure: { code: 'invalid_reason' } });
    repo.revokeUnlock.mockResolvedValueOnce({ unlockId: ROW });
    await expect(revokeReferralUnlock(ACTOR, ROW, 'fraud review', repo)).resolves.toEqual({ ok: true, value: { unlockId: ROW } });
    repo.revokeUnlock.mockResolvedValueOnce({ refused: 'forbidden' });
    await expect(revokeReferralUnlock(ACTOR, ROW, 'fraud review', repo)).resolves.toMatchObject({ ok: false });

    await expect(grantReferralEntitlement(ACTOR, 'bad', COURSE, 'reason', repo)).resolves.toMatchObject({ ok: false, failure: { field: 'accountId' } });
    await expect(grantReferralEntitlement(ACTOR, ACTOR, 'bad', 'reason', repo)).resolves.toMatchObject({ ok: false, failure: { field: 'courseId' } });
    await expect(grantReferralEntitlement(ACTOR, ACTOR, COURSE, 'no', repo)).resolves.toMatchObject({ ok: false, failure: { code: 'invalid_reason' } });
    repo.grant.mockResolvedValueOnce({ entitlementId: COURSE });
    await expect(grantReferralEntitlement(ACTOR, ACTOR, COURSE, 'manual grant', repo)).resolves.toEqual({
      ok: true,
      value: { entitlementId: COURSE },
    });
    repo.grant.mockResolvedValueOnce({ refused: 'not_found' });
    await expect(grantReferralEntitlement(ACTOR, ACTOR, COURSE, 'manual grant', repo)).resolves.toMatchObject({ ok: false });
  });
});

describe('referral refusal mapping', () => {
  it('maps every database message onto a refusal code', () => {
    expect(refusalFrom('unauthenticated')).toBe('unauthenticated');
    expect(refusalFrom('forbidden')).toBe('forbidden');
    expect(refusalFrom('invalid_threshold')).toBe('invalid_threshold');
    expect(refusalFrom('invalid_reason')).toBe('invalid_reason');
    expect(refusalFrom('invalid_limit')).toBe('invalid_limit');
    expect(refusalFrom('gating_cannot_be_reenabled')).toBe('gating_one_way');
    expect(refusalFrom('threshold_requires_referral_course')).toBe('not_referral_course');
    expect(refusalFrom('not_a_referral_course')).toBe('not_referral_course');
    expect(refusalFrom('already_decided')).toBe('invalid_state');
    expect(refusalFrom('already_revoked')).toBe('invalid_state');
    expect(refusalFrom('unknown_thing')).toBe('not_found');
    expect(refusalFrom('something else')).toBe('not_found');
  });
});
