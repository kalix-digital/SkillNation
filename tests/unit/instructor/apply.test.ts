import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/instructor/adapters/postgres-instructor-repository', () => ({
  postgresInstructorRepository: { submit: vi.fn(), status: vi.fn() },
}));

const { postgresInstructorRepository } = await import(
  '@/modules/instructor/adapters/postgres-instructor-repository'
);
const { applyAsInstructor } = await import('@/modules/instructor/application/apply');

const submit = vi.mocked(postgresInstructorRepository.submit);

const ACCOUNT = 'account-1';

const RECORD = {
  id: 'application-1',
  revision: 1,
  state: 'submitted' as const,
  submittedAt: '2026-11-23T10:00:00.000Z',
  updatedAt: '2026-11-23T10:00:00.000Z',
  decidedAt: null,
  decisionReason: null,
};

const VALID = {
  expertise: ['Project management', ' Agile delivery '],
  biography: 'x'.repeat(120),
  portfolioLinks: ['https://example.com/portfolio'],
  identityReference: 'LinkedIn profile',
};

describe('application payload validation (SN-MOD-006 s7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['a non-object body', null, 'payload'],
    ['an array body', [], 'payload'],
    ['no expertise', { ...VALID, expertise: [] }, 'expertise'],
    ['six areas', { ...VALID, expertise: ['a', 'b', 'c', 'd', 'e', 'f'] }, 'expertise'],
    ['a blank area', { ...VALID, expertise: ['  '] }, 'expertise'],
    ['a non-string area', { ...VALID, expertise: [42] }, 'expertise'],
    ['a 79-character biography', { ...VALID, biography: 'x'.repeat(79) }, 'biography'],
    ['a 2001-character biography', { ...VALID, biography: 'x'.repeat(2001) }, 'biography'],
    ['six links', { ...VALID, portfolioLinks: Array(6).fill('https://example.com') }, 'portfolioLinks'],
    ['a link without a scheme', { ...VALID, portfolioLinks: ['example.com'] }, 'portfolioLinks'],
    ['a non-array link list', { ...VALID, portfolioLinks: 'https://example.com' }, 'portfolioLinks'],
    ['a 2-character reference', { ...VALID, identityReference: 'ab' }, 'identityReference'],
    ['a 101-character reference', { ...VALID, identityReference: 'x'.repeat(101) }, 'identityReference'],
  ] as const)('refuses %s', async (_label, body, field) => {
    const outcome = await applyAsInstructor(ACCOUNT, body);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.code).toBe('validation_failed');
    if (outcome.code !== 'validation_failed') return;
    expect(Object.keys(outcome.fields)).toContain(field);
    expect(submit).not.toHaveBeenCalled();
  });

  it('accepts an omitted link list as empty', async () => {
    submit.mockResolvedValue({ status: 'ok', application: RECORD });
    const rest = {
      expertise: VALID.expertise,
      biography: VALID.biography,
      identityReference: VALID.identityReference,
    };
    await expect(applyAsInstructor(ACCOUNT, rest)).resolves.toEqual({
      ok: true,
      application: RECORD,
    });
    expect(submit).toHaveBeenCalledWith(ACCOUNT, {
      expertise: ['Project management', 'Agile delivery'],
      biography: VALID.biography,
      portfolioLinks: [],
      identityReference: 'LinkedIn profile',
    });
  });
});

describe('application submission (SN-API-040)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the new revision on success', async () => {
    submit.mockResolvedValue({ status: 'ok', application: RECORD });
    await expect(applyAsInstructor(ACCOUNT, VALID)).resolves.toEqual({
      ok: true,
      application: RECORD,
    });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('carries the SQL field through when the function rejects the payload', async () => {
    submit.mockResolvedValue({ status: 'validation_failed', field: 'expertise' });
    const outcome = await applyAsInstructor(ACCOUNT, VALID);
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    if (!outcome.ok && outcome.code === 'validation_failed') {
      expect(outcome.fields).toHaveProperty('expertise');
    }
  });

  it.each([
    ['unauthenticated', 'unauthenticated'],
    ['email_unverified', 'email_unverified'],
    ['account_inactive', 'account_inactive'],
    ['instructor_revoked', 'instructor_revoked'],
    ['application_open', 'application_open'],
  ] as const)('maps %s to %s', async (status, code) => {
    submit.mockResolvedValue({ status } as never);
    await expect(applyAsInstructor(ACCOUNT, VALID)).resolves.toMatchObject({ ok: false, code });
  });

  it('returns the profile slug when the account is already an instructor', async () => {
    submit.mockResolvedValue({ status: 'already_instructor', profileSlug: 'ada-lovelace' });
    await expect(applyAsInstructor(ACCOUNT, VALID)).resolves.toMatchObject({
      ok: false,
      code: 'already_instructor',
      profileSlug: 'ada-lovelace',
    });
  });

  it('returns the reapply date when the cooling period is running', async () => {
    submit.mockResolvedValue({
      status: 'cooling_period',
      reapplyAfter: '2026-12-23T10:00:00.000Z',
    });
    await expect(applyAsInstructor(ACCOUNT, VALID)).resolves.toMatchObject({
      ok: false,
      code: 'cooling_period',
      reapplyAfter: '2026-12-23T10:00:00.000Z',
    });
  });

  it('uses an injected repository instead of the default adapter', async () => {
    const injected = {
      submit: vi.fn().mockResolvedValue({ status: 'ok', application: RECORD }),
      status: vi.fn(),
      listApplications: vi.fn(),
      decide: vi.fn(),
      revoke: vi.fn(),
      publicProfile: vi.fn(),
      publicProfiles: vi.fn(),
    };
    await applyAsInstructor(ACCOUNT, VALID, injected);
    expect(injected.submit).toHaveBeenCalledWith(ACCOUNT, expect.objectContaining({ biography: VALID.biography }));
    expect(submit).not.toHaveBeenCalled();
  });
});
