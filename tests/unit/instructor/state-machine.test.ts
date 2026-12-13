import { describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/instructor/adapters/postgres-instructor-repository', () => ({
  postgresInstructorRepository: {
    submit: vi.fn(),
    status: vi.fn(),
    listApplications: vi.fn(),
    decide: vi.fn(),
    revoke: vi.fn(),
    publicProfile: vi.fn(),
  },
}));

import type { ApplicationRecord, ApplicationState } from '@/modules/instructor/domain/application';
import type { ReviewDecision } from '@/modules/instructor/domain/review';
import type { InstructorRepository } from '@/modules/instructor/ports/instructor-repository';
import { applyAsInstructor } from '@/modules/instructor/application/apply';
import { decideApplication } from '@/modules/instructor/application/decide';
import { revokeInstructor } from '@/modules/instructor/application/revoke';
import { getMyApplication } from '@/modules/instructor/application/status';

const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const APPLICATION = '33333333-3333-4333-8333-333333333333';

const PAYLOAD = {
  expertise: ['Project management'],
  biography: 'x'.repeat(120),
  portfolioLinks: ['https://example.com/portfolio'],
  identityReference: 'LinkedIn profile',
};

function record(state: ApplicationState, revision = 1): ApplicationRecord {
  return {
    id: APPLICATION,
    revision,
    state,
    submittedAt: '2026-11-23T10:00:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
    decidedAt: state === 'submitted' || state === 'changes_requested'
      ? null
      : '2026-11-23T12:00:00.000Z',
    decisionReason: null,
  };
}

/** Every use case takes an injected port, so each transition is pinned at that boundary. */
function repository(overrides: Partial<InstructorRepository> = {}): InstructorRepository {
  return {
    submit: vi.fn(),
    status: vi.fn(),
    listApplications: vi.fn(),
    decide: vi.fn(),
    revoke: vi.fn(),
    publicProfile: vi.fn(),
    publicProfiles: vi.fn(),
    ...overrides,
  };
}

/**
 * The state machine (SN-MOD-006 s4, SN-IAP-001 s5 F) lives in `instructor.submit_application`,
 * `resubmit_application`, `decide_application` and `revoke_instructor`. These cases pin each edge
 * at the use case boundary so a transition cannot silently answer a different outcome:
 *
 *   (none) --submit--> submitted --approve--> approved --revoke--> revoked
 *                                  --reject--> rejected --cooling elapses--> submitted (n+1)
 *                                  --request_changes--> changes_requested --resubmit--> submitted (n+1)
 */
describe('submission transitions (SN-FS-IM-F01/F02/F13)', () => {
  it('records a first application at revision 1 in the submitted state', async () => {
    const submit = vi.fn().mockResolvedValue({ status: 'ok', application: record('submitted', 1) });
    const outcome = await applyAsInstructor(ACCOUNT, PAYLOAD, repository({ submit }));

    expect(outcome).toEqual({ ok: true, application: record('submitted', 1) });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('advances a changes_requested revision to submitted at revision n+1', async () => {
    const submit = vi.fn().mockResolvedValue({ status: 'ok', application: record('submitted', 2) });
    const outcome = await applyAsInstructor(ACCOUNT, PAYLOAD, repository({ submit }));

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.application).toMatchObject({ state: 'submitted', revision: 2, decidedAt: null });
    }
    expect(submit).toHaveBeenCalledWith(ACCOUNT, PAYLOAD);
  });

  it.each<[string, Awaited<ReturnType<InstructorRepository['submit']>>, string]>([
    [
      'a second open application',
      { status: 'application_open' },
      'application_open',
    ],
    [
      'an account that is already an instructor',
      { status: 'already_instructor', profileSlug: 'ada-lovelace' },
      'already_instructor',
    ],
    [
      'a rejected applicant inside the cooling period',
      { status: 'cooling_period', reapplyAfter: '2026-12-23T10:00:00.000Z' },
      'cooling_period',
    ],
    ['a revoked instructor', { status: 'instructor_revoked' }, 'instructor_revoked'],
    ['a suspended account', { status: 'account_inactive' }, 'account_inactive'],
    ['an unverified account', { status: 'email_unverified' }, 'email_unverified'],
    ['an unauthenticated caller', { status: 'unauthenticated' }, 'unauthenticated'],
  ])('refuses %s', async (_label, result, code) => {
    const submit = vi.fn().mockResolvedValue(result);
    await expect(applyAsInstructor(ACCOUNT, PAYLOAD, repository({ submit }))).resolves.toMatchObject({
      ok: false,
      code,
    });
  });

  it('carries the reapply instant a rejected applicant is waiting for', async () => {
    const submit = vi.fn().mockResolvedValue({
      status: 'cooling_period',
      reapplyAfter: '2026-12-23T10:00:00.000Z',
    });
    const outcome = await applyAsInstructor(ACCOUNT, PAYLOAD, repository({ submit }));

    expect(outcome).toMatchObject({
      ok: false,
      code: 'cooling_period',
      reapplyAfter: '2026-12-23T10:00:00.000Z',
    });
  });
});

describe('decision transitions (SN-FS-IM-F05)', () => {
  it.each<[ReviewDecision, ApplicationState]>([
    ['approve', 'approved'],
    ['reject', 'rejected'],
    ['request_changes', 'changes_requested'],
  ])('records %s as the %s state', async (decision, state) => {
    const decide = vi.fn().mockResolvedValue({ status: 'ok', application: record(state) });
    const outcome = await decideApplication(
      STAFF,
      APPLICATION,
      { decision, reason: 'A reason long enough to pass' },
      repository({ decide }),
    );

    expect(outcome).toMatchObject({ ok: true, application: { state } });
    expect(decide.mock.calls[0]![2]).toBe(decision);
  });

  it('refuses a second decision on a decided row', async () => {
    const decide = vi.fn().mockResolvedValue({ status: 'invalid_state' });
    const outcome = await decideApplication(
      STAFF,
      APPLICATION,
      { decision: 'reject', reason: 'The portfolio does not resolve.' },
      repository({ decide }),
    );

    expect(outcome).toMatchObject({ ok: false, code: 'invalid_state' });
    expect(decide).toHaveBeenCalledTimes(1);
    expect(decide.mock.calls[0]![1]).toBe(APPLICATION);
  });

  // `decide_application` only accepts `submitted`: a changes_requested row is the applicant's turn,
  // so the reviewer's answer there is `invalid_state` until the revision is resubmitted.
  it('refuses a decision while the changes are outstanding', async () => {
    const decide = vi.fn().mockResolvedValue({ status: 'invalid_state' });
    await expect(
      decideApplication(STAFF, APPLICATION, { decision: 'approve' }, repository({ decide })),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_state' });
  });

  it('refuses a staff member deciding their own application', async () => {
    const decide = vi.fn().mockResolvedValue({ status: 'forbidden' });
    await expect(
      decideApplication(STAFF, APPLICATION, { decision: 'approve' }, repository({ decide })),
    ).resolves.toMatchObject({ ok: false, code: 'forbidden' });
  });
});

describe('revocation transition (SN-FS-IM-F12)', () => {
  it('revokes an approved instructor and reports the unlisted courses', async () => {
    const revoke = vi.fn().mockResolvedValue({ status: 'ok', coursesUnlisted: 2 });
    await expect(
      revokeInstructor(
        STAFF,
        ACCOUNT,
        { reason: 'Withdrew from the platform on request' },
        repository({ revoke }),
      ),
    ).resolves.toEqual({ ok: true, coursesUnlisted: 2 });
  });

  it('refuses revocation for an account with no approved profile', async () => {
    const revoke = vi.fn().mockResolvedValue({ status: 'invalid_state' });
    await expect(
      revokeInstructor(
        STAFF,
        ACCOUNT,
        { reason: 'Withdrew from the platform on request' },
        repository({ revoke }),
      ),
    ).resolves.toMatchObject({ ok: false, code: 'invalid_state' });
  });
});

describe('applicant status across the machine (SN-API-041, SN-FS-IM-F03)', () => {
  it.each<ApplicationState>(['submitted', 'changes_requested', 'approved', 'rejected'])(
    'reports a %s application as it stands',
    async (state) => {
      const status = vi.fn().mockResolvedValue({
        application: { ...record(state), payload: PAYLOAD },
        history: [record(state)],
        expectedResponseDays: 5,
        reapplyAfter: state === 'rejected' ? '2026-12-23T10:00:00.000Z' : null,
        profileSlug: state === 'approved' ? 'ada-lovelace' : null,
      });
      const outcome = await getMyApplication(ACCOUNT, repository({ status }));

      expect(outcome).toMatchObject({
        ok: true,
        value: {
          application: { state },
          reapplyAfter: state === 'rejected' ? '2026-12-23T10:00:00.000Z' : null,
          profileSlug: state === 'approved' ? 'ada-lovelace' : null,
        },
      });
    },
  );

  it('returns every revision newest first, so a decision reads its own history', async () => {
    const history = [record('submitted', 3), record('changes_requested', 2), record('rejected', 1)];
    const status = vi.fn().mockResolvedValue({
      application: { ...history[0]!, payload: PAYLOAD },
      history,
      expectedResponseDays: 5,
      reapplyAfter: null,
      profileSlug: null,
    });
    const outcome = await getMyApplication(ACCOUNT, repository({ status }));

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.value.history.map((row) => row.revision)).toEqual([3, 2, 1]);
      expect(outcome.value.history.map((row) => row.state)).toEqual([
        'submitted',
        'changes_requested',
        'rejected',
      ]);
    }
  });
});
