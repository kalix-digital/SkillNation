import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/account/adapters/postgres-account-export', () => ({
  reserveExport: vi.fn(),
  collectExport: vi.fn(),
}));
vi.mock('@/modules/notifications/adapters/postgres-notification-repository', () => ({
  enqueueEnrolmentNotice: vi.fn(),
}));

const accountExport = await import('@/modules/account/adapters/postgres-account-export');
const notifications = await import('@/modules/notifications/adapters/postgres-notification-repository');
const { exportAccountData } = await import('@/modules/account/application/export');
const { notifyEnrolment } = await import('@/modules/notifications/application/notify-enrolment');

const reserveExport = vi.mocked(accountExport.reserveExport);
const collectExport = vi.mocked(accountExport.collectExport);
const enqueueEnrolmentNotice = vi.mocked(notifications.enqueueEnrolmentNotice);

const ACCOUNT = 'account-1';
const data = {
  account: { email: 'learner@example.com' },
  enrolments: [],
} as unknown as Awaited<ReturnType<typeof collectExport>>;

describe('data export window (SN-FS-SM-F13)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('collects the export once the window is reserved', async () => {
    reserveExport.mockResolvedValue({ ok: true });
    collectExport.mockResolvedValue(data);

    await expect(exportAccountData(ACCOUNT, 'learner@example.com')).resolves.toEqual({ ok: true, data });
    expect(collectExport).toHaveBeenCalledWith(ACCOUNT, 'learner@example.com');
  });

  it('reports the remaining wait instead of building a second export', async () => {
    reserveExport.mockResolvedValue({ ok: false, retryAfterSeconds: 3600 });

    await expect(exportAccountData(ACCOUNT, 'learner@example.com')).resolves.toEqual({
      ok: false,
      retryAfterSeconds: 3600,
    });
    expect(collectExport).not.toHaveBeenCalled();
  });
});

describe('enrolment notice (SN-ADR-010)', () => {
  it('queues the notice inside the caller transaction', async () => {
    const client = {} as Parameters<typeof notifyEnrolment>[0];
    const notice = { accountId: ACCOUNT, courseId: 'course-1', courseTitle: 'Course' } as unknown as Parameters<
      typeof notifyEnrolment
    >[1];

    await notifyEnrolment(client, notice);
    expect(enqueueEnrolmentNotice).toHaveBeenCalledWith(client, notice);
  });
});
