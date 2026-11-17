import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/notifications/adapters/postgres-notification-repository', () => ({
  claimDue: vi.fn(),
  resolveRecipient: vi.fn(),
  markSent: vi.fn(),
  markFailed: vi.fn(),
  deadLetter: vi.fn(),
}));

const repository = await import('@/modules/notifications/adapters/postgres-notification-repository');
const { dispatchDue } = await import('@/modules/notifications/application/dispatch');

const claimDue = vi.mocked(repository.claimDue);
const resolveRecipient = vi.mocked(repository.resolveRecipient);
const markSent = vi.mocked(repository.markSent);
const markFailed = vi.mocked(repository.markFailed);
const deadLetter = vi.mocked(repository.deadLetter);

const provider = {
  name: 'fake',
  send: vi.fn(),
};

function claimed(overrides: Partial<{ accountId: string | null; template: string; attempts: number }> = {}) {
  return {
    id: 'delivery-1',
    accountId: 'account-1',
    template: 'enrolment_confirmed@1',
    payload: { courseTitle: 'Learning TypeScript', courseId: 'course-1' },
    attempts: 1,
    ...overrides,
  };
}

describe('email dispatch worker (SN-ADR-010, SN-MOD-015)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markFailed.mockResolvedValue('queued');
  });

  it('sends a claimed row and marks it sent', async () => {
    claimDue.mockResolvedValue([claimed()]);
    resolveRecipient.mockResolvedValue({ ok: true, email: 'learner@example.com' });
    provider.send.mockResolvedValue({ ok: true, messageId: 'provider-1' });

    const summary = await dispatchDue(25, provider);

    expect(summary).toEqual({ claimed: 1, sent: 1, failed: 0, deadLettered: 0 });
    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'learner@example.com', subject: 'You are enrolled in Learning TypeScript' }),
    );
    expect(markSent).toHaveBeenCalledWith('delivery-1', 'provider-1');
  });

  it('passes the batch size to the claim query', async () => {
    claimDue.mockResolvedValue([]);
    await dispatchDue(7, provider);
    expect(claimDue).toHaveBeenCalledWith(7);
  });

  it('dead-letters a delivery whose account is gone', async () => {
    claimDue.mockResolvedValue([claimed({ accountId: null })]);

    const summary = await dispatchDue(25, provider);

    expect(summary.deadLettered).toBe(1);
    expect(provider.send).not.toHaveBeenCalled();
    expect(deadLetter).toHaveBeenCalledWith('delivery-1', 'recipient account is missing or deleted');
  });

  it('does not send to a suppressed address (P7-6)', async () => {
    claimDue.mockResolvedValue([claimed()]);
    resolveRecipient.mockResolvedValue({
      ok: false,
      reason: 'recipient address is suppressed after bounce/complaint',
    });

    const summary = await dispatchDue(25, provider);

    expect(summary.deadLettered).toBe(1);
    expect(provider.send).not.toHaveBeenCalled();
    expect(deadLetter).toHaveBeenCalledWith(
      'delivery-1',
      'recipient address is suppressed after bounce/complaint',
    );
  });

  it('dead-letters a template that cannot render rather than retrying it', async () => {
    claimDue.mockResolvedValue([claimed({ template: 'unknown@9' })]);
    resolveRecipient.mockResolvedValue({ ok: true, email: 'learner@example.com' });

    const summary = await dispatchDue(25, provider);

    expect(summary.deadLettered).toBe(1);
    expect(provider.send).not.toHaveBeenCalled();
    expect(deadLetter).toHaveBeenCalledWith('delivery-1', 'unknown template: unknown@9');
  });

  it('counts a transient provider failure as failed and schedules a retry', async () => {
    claimDue.mockResolvedValue([claimed({ attempts: 2 })]);
    resolveRecipient.mockResolvedValue({ ok: true, email: 'learner@example.com' });
    provider.send.mockResolvedValue({ ok: false, error: 'provider 503' });
    markFailed.mockResolvedValue('queued');

    const summary = await dispatchDue(25, provider);

    expect(summary).toEqual({ claimed: 1, sent: 0, failed: 1, deadLettered: 0 });
    expect(markFailed).toHaveBeenCalledWith('delivery-1', 2, 'provider 503');
    expect(markSent).not.toHaveBeenCalled();
  });

  it('counts the final failure as dead-lettered (five attempts)', async () => {
    claimDue.mockResolvedValue([claimed({ attempts: 5 })]);
    resolveRecipient.mockResolvedValue({ ok: true, email: 'learner@example.com' });
    provider.send.mockResolvedValue({ ok: false, error: 'provider 500' });
    markFailed.mockResolvedValue('dead_letter');

    const summary = await dispatchDue(25, provider);

    expect(summary).toEqual({ claimed: 1, sent: 0, failed: 0, deadLettered: 1 });
  });

  it('processes every claimed row, including mixed outcomes', async () => {
    claimDue.mockResolvedValue([
      claimed({ accountId: null }),
      claimed(),
      claimed({ template: 'unknown@1' }),
    ]);
    resolveRecipient.mockResolvedValueOnce({ ok: true, email: 'learner@example.com' });
    provider.send.mockResolvedValue({ ok: true, messageId: null });

    const summary = await dispatchDue(25, provider);

    expect(summary).toEqual({ claimed: 3, sent: 1, failed: 0, deadLettered: 2 });
  });
});
