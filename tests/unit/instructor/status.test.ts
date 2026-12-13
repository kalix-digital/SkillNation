import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/instructor/adapters/postgres-instructor-repository', () => ({
  postgresInstructorRepository: { submit: vi.fn(), status: vi.fn() },
}));

const { postgresInstructorRepository } = await import(
  '@/modules/instructor/adapters/postgres-instructor-repository'
);
const { getMyApplication } = await import('@/modules/instructor/application/status');

const status = vi.mocked(postgresInstructorRepository.status);

const ACCOUNT = 'account-1';

const STATUS = {
  application: {
    id: 'application-1',
    revision: 2,
    state: 'changes_requested' as const,
    submittedAt: '2026-11-23T10:00:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
    decidedAt: '2026-11-23T12:00:00.000Z',
    decisionReason: 'Tell us more about the courses you would teach.',
    payload: {
      expertise: ['Project management'],
      biography: 'x'.repeat(120),
      portfolioLinks: [],
      identityReference: 'LinkedIn profile',
    },
  },
  history: [
    {
      id: 'application-1',
      revision: 2,
      state: 'changes_requested' as const,
      submittedAt: '2026-11-23T10:00:00.000Z',
      updatedAt: '2026-11-23T10:00:00.000Z',
      decidedAt: '2026-11-23T12:00:00.000Z',
      decisionReason: 'Tell us more about the courses you would teach.',
    },
  ],
  expectedResponseDays: 5,
  reapplyAfter: null,
  profileSlug: null,
};

describe('applicant status (SN-API-041, SN-FS-IM-F03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers not_found for an account that never applied', async () => {
    status.mockResolvedValue(null);
    await expect(getMyApplication(ACCOUNT)).resolves.toEqual({ ok: false, code: 'not_found' });
    expect(status).toHaveBeenCalledWith(ACCOUNT);
  });

  it('returns the revisions and the configured figures', async () => {
    status.mockResolvedValue(STATUS);
    await expect(getMyApplication(ACCOUNT)).resolves.toEqual({ ok: true, value: STATUS });
  });

  it('uses an injected repository instead of the default adapter', async () => {
    const injected = {
      submit: vi.fn(),
      status: vi.fn().mockResolvedValue(STATUS),
      listApplications: vi.fn(),
      decide: vi.fn(),
      revoke: vi.fn(),
      publicProfile: vi.fn(),
      publicProfiles: vi.fn(),
    };
    await getMyApplication(ACCOUNT, injected);
    expect(injected.status).toHaveBeenCalledWith(ACCOUNT);
    expect(status).not.toHaveBeenCalled();
  });
});
