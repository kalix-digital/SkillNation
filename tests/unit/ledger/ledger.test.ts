import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMyBalance, listMyEarnings } = await import('@/modules/ledger');

const ACTOR = 'account-2';

const BALANCE = {
  currency: 'NGN',
  postedMinor: 155000,
  pendingMinor: 100000,
  reservedMinor: 0,
  availableMinor: 55000,
};

const LINE = {
  sequence: '7',
  earnedAt: '2026-12-05T09:00:00.000Z',
  courseTitle: 'Paid Course',
  grossMinor: 100000,
  commissionMinor: 25000,
  netMinor: 75000,
  commissionRateBps: 2500,
  state: 'pending' as const,
  availableAt: null,
  currency: 'NGN',
};

function repository() {
  return {
    myBalance: vi.fn().mockResolvedValue([BALANCE]),
    myEarnings: vi.fn().mockResolvedValue([LINE]),
    promoteDueEarnings: vi.fn().mockResolvedValue(0),
  };
}

describe('ledger reads (SN-API-060, SN-API-052, SN-FS-PAY-001 F23/F24)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('returns the derived figures for the caller', async () => {
    await expect(getMyBalance(ACTOR, repo)).resolves.toEqual({ ok: true, value: [BALANCE] });
    expect(repo.myBalance).toHaveBeenCalledWith(ACTOR);
  });

  it('answers an empty balance rather than inventing a currency', async () => {
    repo.myBalance.mockResolvedValue([]);
    await expect(getMyBalance(ACTOR, repo)).resolves.toEqual({ ok: true, value: [] });
  });

  it('maps a missing session on the balance to unauthenticated', async () => {
    repo.myBalance.mockResolvedValue({ status: 'unauthenticated' });
    await expect(getMyBalance(ACTOR, repo)).resolves.toEqual({
      ok: false,
      code: 'unauthenticated',
    });
  });

  it('defaults the statement to 20 rows with no cursor', async () => {
    await expect(listMyEarnings(ACTOR, {}, repo)).resolves.toEqual({
      ok: true,
      value: { lines: [LINE], nextCursor: null },
    });
    expect(repo.myEarnings).toHaveBeenCalledWith(ACTOR, { limit: 20, beforeSequence: null });
  });

  it('hands a full page its last sequence as the next cursor', async () => {
    repo.myEarnings.mockResolvedValue([LINE, { ...LINE, sequence: '9' }].slice(0, 2));
    const outcome = await listMyEarnings(ACTOR, { limit: 2 }, repo);
    expect(outcome).toEqual({
      ok: true,
      value: { lines: [LINE, { ...LINE, sequence: '9' }], nextCursor: '9' },
    });
  });

  it('passes a trimmed cursor through as the next page start', async () => {
    await listMyEarnings(ACTOR, { limit: 5, cursor: ' 7 ' }, repo);
    expect(repo.myEarnings).toHaveBeenCalledWith(ACTOR, { limit: 5, beforeSequence: '7' });
  });

  it('treats a blank cursor as the first page', async () => {
    await listMyEarnings(ACTOR, { cursor: '   ' }, repo);
    expect(repo.myEarnings).toHaveBeenCalledWith(ACTOR, { limit: 20, beforeSequence: null });
  });

  it.each([0, 101, 1.5, Number.NaN])('refuses a limit of %s without querying', async (limit) => {
    await expect(listMyEarnings(ACTOR, { limit }, repo)).resolves.toEqual({
      ok: false,
      code: 'validation_failed',
      field: 'limit',
      message: 'Use 1–100.',
    });
    expect(repo.myEarnings).not.toHaveBeenCalled();
  });

  it.each(['abc', '0', '-1', '7.5', '1e3'])(
    'refuses a cursor of %s without querying',
    async (cursor) => {
      await expect(listMyEarnings(ACTOR, { cursor }, repo)).resolves.toEqual({
        ok: false,
        code: 'validation_failed',
        field: 'cursor',
        message: 'Use the cursor from the previous page.',
      });
      expect(repo.myEarnings).not.toHaveBeenCalled();
    },
  );

  it('maps a missing session on the statement to unauthenticated', async () => {
    repo.myEarnings.mockResolvedValue({ status: 'unauthenticated' });
    await expect(listMyEarnings(ACTOR, {}, repo)).resolves.toEqual({
      ok: false,
      code: 'unauthenticated',
    });
  });

  it('passes an empty statement through with no cursor', async () => {
    repo.myEarnings.mockResolvedValue([]);
    await expect(listMyEarnings(ACTOR, {}, repo)).resolves.toEqual({
      ok: true,
      value: { lines: [], nextCursor: null },
    });
  });
});
