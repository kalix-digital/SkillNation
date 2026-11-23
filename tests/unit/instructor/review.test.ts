import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/instructor/adapters/postgres-instructor-repository', () => ({
  postgresInstructorRepository: {
    submit: vi.fn(),
    status: vi.fn(),
    listApplications: vi.fn(),
    decide: vi.fn(),
    revoke: vi.fn(),
  },
}));

const { postgresInstructorRepository } = await import(
  '@/modules/instructor/adapters/postgres-instructor-repository'
);
const { listReviewQueue } = await import('@/modules/instructor/application/review-queue');
const { decideApplication } = await import('@/modules/instructor/application/decide');
const { revokeInstructor } = await import('@/modules/instructor/application/revoke');

const listApplications = vi.mocked(postgresInstructorRepository.listApplications);
const decide = vi.mocked(postgresInstructorRepository.decide);
const revoke = vi.mocked(postgresInstructorRepository.revoke);

const STAFF = 'staff-1';
const APPLICANT = '22222222-2222-4222-8222-222222222222';
const APPLICATION = '11111111-1111-4111-8111-111111111111';

const RECORD = {
  id: APPLICATION,
  revision: 1,
  state: 'approved' as const,
  submittedAt: '2026-11-23T10:00:00.000Z',
  updatedAt: '2026-11-23T12:00:00.000Z',
  decidedAt: '2026-11-23T12:00:00.000Z',
  decisionReason: null,
};

describe('review queue (SN-API-102, SN-FS-IM-F04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listApplications.mockResolvedValue([]);
  });

  it('defaults to open applications, 50 per page', async () => {
    await listReviewQueue(STAFF, {});
    expect(listApplications).toHaveBeenCalledWith(STAFF, { state: 'open', limit: 50 });
  });

  it('passes a filter and a page size through', async () => {
    await listReviewQueue(STAFF, { state: 'approved', limit: '10' });
    expect(listApplications).toHaveBeenCalledWith(STAFF, { state: 'approved', limit: 10 });
  });

  it('refuses an unknown filter', async () => {
    await expect(listReviewQueue(STAFF, { state: 'pending' })).resolves.toEqual({
      ok: false,
      field: 'state',
      message: 'Choose open, submitted, changes_requested, approved, rejected or all.',
    });
    expect(listApplications).not.toHaveBeenCalled();
  });

  it.each(['0', '101', '-1', '1.5', 'lots'])('refuses limit %j', async (limit) => {
    await expect(listReviewQueue(STAFF, { limit })).resolves.toEqual({
      ok: false,
      field: 'limit',
      message: 'Use 1–100.',
    });
    expect(listApplications).not.toHaveBeenCalled();
  });
});

describe('decisions (SN-API-103, SN-FS-IM-F05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers not_found for a malformed id without asking the database', async () => {
    await expect(decideApplication(STAFF, 'not-a-uuid', { decision: 'approve' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That application does not exist.',
    });
    expect(decide).not.toHaveBeenCalled();
  });

  it('refuses an unknown decision', async () => {
    const outcome = await decideApplication(STAFF, APPLICATION, { decision: 'maybe' });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('decision');
    }
    expect(decide).not.toHaveBeenCalled();
  });

  it.each([
    ['reject', 'too short'],
    ['request_changes', '   '],
  ] as const)('requires a reason of 10+ characters for %s', async (decision, reason) => {
    const outcome = await decideApplication(STAFF, APPLICATION, { decision, reason });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('reason');
    }
    expect(decide).not.toHaveBeenCalled();
  });

  it('refuses a reason over 1,000 characters even on approval', async () => {
    const outcome = await decideApplication(STAFF, APPLICATION, {
      decision: 'approve',
      reason: 'x'.repeat(1001),
    });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(decide).not.toHaveBeenCalled();
  });

  it('approves without a reason and passes a correlation id into the audit path', async () => {
    decide.mockResolvedValue({ status: 'ok', application: RECORD });
    await expect(decideApplication(STAFF, APPLICATION, { decision: 'approve' })).resolves.toEqual({
      ok: true,
      application: RECORD,
    });
    const [, id, decision, reason, correlation] = decide.mock.calls[0]!;
    expect([id, decision, reason]).toEqual([APPLICATION, 'approve', null]);
    expect(correlation).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('trims the reason it sends', async () => {
    decide.mockResolvedValue({ status: 'ok', application: RECORD });
    await decideApplication(STAFF, APPLICATION, {
      decision: 'reject',
      reason: '  Portfolio links do not resolve.  ',
    });
    expect(decide.mock.calls[0]![3]).toBe('Portfolio links do not resolve.');
  });

  it.each([
    ['forbidden', 'forbidden'],
    ['not_found', 'not_found'],
    ['invalid_state', 'invalid_state'],
    ['unauthenticated', 'unauthenticated'],
  ] as const)('maps %s', async (status, code) => {
    decide.mockResolvedValue({ status } as never);
    await expect(decideApplication(STAFF, APPLICATION, { decision: 'approve' })).resolves.toMatchObject({
      ok: false,
      code,
    });
  });

  it('carries a field the function rejected', async () => {
    decide.mockResolvedValue({ status: 'validation_failed', field: 'reason' });
    const outcome = await decideApplication(STAFF, APPLICATION, { decision: 'approve' });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('reason');
    }
  });
});

describe('revocation (SN-FS-IM-F12)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers not_found for a malformed account id', async () => {
    await expect(revokeInstructor(STAFF, 'x', { reason: 'Repeated policy breaches' })).resolves.toEqual({
      ok: false,
      code: 'not_found',
      message: 'That instructor does not exist.',
    });
    expect(revoke).not.toHaveBeenCalled();
  });

  it.each([['short'], ['x'.repeat(1001)]])('refuses a %i-character reason', async (reason) => {
    const outcome = await revokeInstructor(STAFF, APPLICANT, { reason });
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('reason');
    }
    expect(revoke).not.toHaveBeenCalled();
  });

  it('returns the number of unlisted courses', async () => {
    revoke.mockResolvedValue({ status: 'ok', coursesUnlisted: 3 });
    await expect(
      revokeInstructor(STAFF, APPLICANT, { reason: 'Withdrew from the platform on request' }),
    ).resolves.toEqual({ ok: true, coursesUnlisted: 3 });
    const [, accountId, reason, correlation] = revoke.mock.calls[0]!;
    expect([accountId, reason]).toEqual([APPLICANT, 'Withdrew from the platform on request']);
    expect(correlation).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    ['forbidden', 'forbidden'],
    ['not_found', 'not_found'],
    ['invalid_state', 'invalid_state'],
    ['unauthenticated', 'unauthenticated'],
    ['validation_failed', 'validation_failed'],
  ] as const)('maps %s', async (status, code) => {
    revoke.mockResolvedValue({ status, field: 'reason' } as never);
    const outcome = await revokeInstructor(STAFF, APPLICANT, { reason: 'A valid long enough reason' });
    expect(outcome).toMatchObject({ ok: false, code });
  });
});
