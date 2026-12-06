import { beforeEach, describe, expect, it, vi } from 'vitest';

const { promoteDueEarnings } = await import('@/modules/ledger');

function repository() {
  return {
    myBalance: vi.fn(),
    myEarnings: vi.fn(),
    promoteDueEarnings: vi.fn().mockResolvedValue(3),
  };
}

describe('settlement promotion (SN-FS-PAY-F26, P11-4 §4.2–§4.4)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('uses the default 100 when the query names no limit', async () => {
    await expect(promoteDueEarnings({}, repo)).resolves.toEqual({
      ok: true,
      value: { promoted: 3 },
    });
    expect(repo.promoteDueEarnings).toHaveBeenCalledWith(100);
  });

  it('passes a bounded limit through and answers the count promoted', async () => {
    repo.promoteDueEarnings.mockResolvedValue(0);
    await expect(promoteDueEarnings({ limit: 500 }, repo)).resolves.toEqual({
      ok: true,
      value: { promoted: 0 },
    });
    expect(repo.promoteDueEarnings).toHaveBeenCalledWith(500);
  });

  it('accepts the lower bound of 1', async () => {
    await promoteDueEarnings({ limit: 1 }, repo);
    expect(repo.promoteDueEarnings).toHaveBeenCalledWith(1);
  });

  it('refuses zero, past 500 and a fractional limit without running the promotion', async () => {
    for (const limit of [0, -1, 501, 1.5, Number.NaN]) {
      await expect(promoteDueEarnings({ limit }, repo)).resolves.toEqual({
        ok: false,
        code: 'validation_failed',
        field: 'limit',
        message: 'Use 1–500.',
      });
    }
    expect(repo.promoteDueEarnings).not.toHaveBeenCalled();
  });

  it('throws a real fault instead of answering zero', async () => {
    repo.promoteDueEarnings.mockRejectedValue(new Error('connection terminated'));
    await expect(promoteDueEarnings({ limit: 10 }, repo)).rejects.toThrow('connection terminated');
  });
});
