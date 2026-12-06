import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withdrawalFailure } from '@/lib/http/withdrawal-failure';
import {
  addBankAccount,
  decideWithdrawal,
  failWithdrawalPayout,
  getWithdrawalPolicy,
  listFinanceWithdrawals,
  listMyBankAccounts,
  listMyWithdrawals,
  readQueueQuery,
  recordWithdrawalPayout,
  requestWithdrawal,
} from '@/modules/withdrawals';

const ACTOR = '00000000-0000-0000-0000-000000000002';
const BANK = '00000000-0000-0000-0000-0000000000b1';
const WITHDRAWAL = '00000000-0000-0000-0000-0000000000d1';

const WITHDRAWAL_ROW = {
  id: WITHDRAWAL,
  amountMinor: 500000,
  currency: 'NGN',
  state: 'requested' as const,
  requestedAt: '2026-12-06T09:00:00.000Z',
  decidedAt: null,
  decisionReason: null,
  payoutReference: null,
  payoutMethod: null,
  paidAt: null,
  failureReason: null,
  bank: { bankName: 'GTBank', accountName: 'Isiaq Bolakale', last4: '4321', verified: true },
};

const ACCOUNT = {
  id: BANK,
  bankCode: '058',
  bankName: 'GTBank',
  accountName: 'Isiaq Bolakale',
  last4: '4321',
  verified: true,
  isDefault: true,
  createdAt: '2026-12-01T09:00:00.000Z',
};

function repository() {
  return {
    request: vi.fn().mockResolvedValue(WITHDRAWAL_ROW),
    list: vi.fn().mockResolvedValue([WITHDRAWAL_ROW]),
    minimum: vi.fn().mockResolvedValue(500000),
    bankAccounts: vi.fn().mockResolvedValue([ACCOUNT]),
    addBankAccount: vi.fn().mockResolvedValue(ACCOUNT),
    financeQueue: vi.fn().mockResolvedValue([
      {
        ...WITHDRAWAL_ROW,
        instructorProfileId: '00000000-0000-0000-0000-0000000000a2',
        instructorSlug: 'instructor-two',
        instructorDisplayName: 'Instructor Two',
        availableMinor: 500000,
      },
    ]),
    decide: vi.fn().mockResolvedValue({ id: WITHDRAWAL, state: 'approved' as const }),
    recordPayout: vi.fn().mockResolvedValue({ id: WITHDRAWAL, entryId: 'entry-1' }),
    failPayout: vi.fn().mockResolvedValue({ id: WITHDRAWAL, state: 'failed' as const }),
  };
}

const body = { amount: { amount: 500000, currency: 'NGN' }, bankAccountId: BANK };

describe('withdrawal requests (SN-API-061, F30/F31)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('reserves the amount through the guarded function and returns the row it created', async () => {
    await expect(requestWithdrawal(ACTOR, body, repo)).resolves.toEqual({
      ok: true,
      value: WITHDRAWAL_ROW,
    });
    expect(repo.request).toHaveBeenCalledWith(ACTOR, {
      amountMinor: 500000,
      currency: 'NGN',
      bankAccountId: BANK,
    });
  });

  it('accepts a body without a currency, because one payable balance needs none', async () => {
    await requestWithdrawal(ACTOR, { amount: { amount: 500000 }, bankAccountId: BANK }, repo);
    expect(repo.request).toHaveBeenCalledWith(ACTOR, {
      amountMinor: 500000,
      currency: null,
      bankAccountId: BANK,
    });
  });

  it.each([0, -1, 1.5, Number.NaN])('refuses an amount of %s without asking the database', async (amount) => {
    const outcome = await requestWithdrawal(ACTOR, { amount: { amount }, bankAccountId: BANK }, repo);
    expect(outcome).toMatchObject({ ok: false, code: 'validation_failed' });
    expect(repo.request).not.toHaveBeenCalled();
  });

  it('refuses a missing amount, a bad account id and a bad currency together', async () => {
    const outcome = await requestWithdrawal(
      ACTOR,
      { amount: { currency: 'naira' }, bankAccountId: 'bank_01' },
      repo,
    );
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(Object.keys(outcome.fields ?? {})).toEqual(['amount', 'currency', 'bankAccountId']);
  });

  it('passes the minimum and the shortfall straight through from the function', async () => {
    repo.request.mockResolvedValue({
      refused: 'amount_below_minimum',
      minimumMinor: 500000,
    });
    const outcome = await requestWithdrawal(ACTOR, { amount: { amount: 1000 }, bankAccountId: BANK }, repo);
    expect(outcome).toMatchObject({
      ok: false,
      code: 'amount_below_minimum',
      minimumMinor: 500000,
    });
    expect(outcome.ok === false && outcome.message).toContain('500000');
  });

  it('names the shortfall when the balance is not enough', async () => {
    repo.request.mockResolvedValue({
      refused: 'insufficient_balance',
      shortfallMinor: 200000,
      availableMinor: 300000,
    });
    const outcome = await requestWithdrawal(ACTOR, body, repo);
    expect(outcome).toMatchObject({
      ok: false,
      code: 'insufficient_balance',
      shortfallMinor: 200000,
      availableMinor: 300000,
    });
    expect(outcome.ok === false && outcome.message).toContain('300000');
  });

  it('refuses an unverified account with the code the spec names', async () => {
    repo.request.mockResolvedValue({ refused: 'bank_account_unverified' });
    const outcome = await requestWithdrawal(ACTOR, body, repo);
    expect(outcome).toMatchObject({ ok: false, code: 'bank_account_unverified' });
  });
});

describe('withdrawal history (SN-API-062)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('defaults to 50 rows with no cursor', async () => {
    await expect(listMyWithdrawals(ACTOR, { limit: null, cursor: null }, repo)).resolves.toEqual({
      ok: true,
      value: { withdrawals: [WITHDRAWAL_ROW], nextCursor: null },
    });
    expect(repo.list).toHaveBeenCalledWith(ACTOR, { limit: 50, before: null });
  });

  it('hands a full page its last id as the next cursor', async () => {
    repo.list.mockResolvedValue([WITHDRAWAL_ROW]);
    const outcome = await listMyWithdrawals(ACTOR, { limit: 1, cursor: null }, repo);
    expect(outcome).toEqual({
      ok: true,
      value: { withdrawals: [WITHDRAWAL_ROW], nextCursor: WITHDRAWAL },
    });
  });

  it('passes a trimmed cursor through as the page start', async () => {
    await listMyWithdrawals(ACTOR, { limit: 20, cursor: ` ${WITHDRAWAL} ` }, repo);
    expect(repo.list).toHaveBeenCalledWith(ACTOR, { limit: 20, before: WITHDRAWAL });
  });

  it.each([0, 101, 1.5, Number.NaN])('refuses a limit of %s without querying', async (limit) => {
    await expect(listMyWithdrawals(ACTOR, { limit, cursor: null }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { limit: 'Use 1–100.' },
    });
    expect(repo.list).not.toHaveBeenCalled();
  });

  it('refuses a cursor that is not a withdrawal id', async () => {
    await expect(
      listMyWithdrawals(ACTOR, { limit: 20, cursor: 'wdr_01' }, repo),
    ).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { cursor: 'Use the cursor from the previous page.' },
    });
    expect(repo.list).not.toHaveBeenCalled();
  });
});

describe('the withdrawal minimum (SN-UIS-001 §7, D5)', () => {
  it('reads the console\u2019s figure rather than a constant', async () => {
    const repo = repository();
    await expect(getWithdrawalPolicy(ACTOR, repo)).resolves.toEqual({ ok: true, value: 500000 });
    expect(repo.minimum).toHaveBeenCalledWith(ACTOR);
  });

  it('passes a refusal through', async () => {
    const repo = repository();
    repo.minimum.mockResolvedValue({ refused: 'unauthenticated' });
    await expect(getWithdrawalPolicy(ACTOR, repo)).resolves.toMatchObject({
      ok: false,
      code: 'unauthenticated',
    });
  });
});

describe('bank accounts (SN-API-063/064, D9)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('lists the caller’s accounts without their numbers', async () => {
    await expect(listMyBankAccounts(ACTOR, repo)).resolves.toEqual({ ok: true, value: [ACCOUNT] });
    expect(ACCOUNT).not.toHaveProperty('accountNumber');
  });

  it('refuses to store anything when the server key is missing', async () => {
    const outcome = await addBankAccount(
      ACTOR,
      { bankCode: '058', bankName: 'GTBank', accountName: 'Isiaq', accountNumber: '0123456789' },
      repo,
      null,
    );
    expect(outcome).toMatchObject({ ok: false, code: 'bank_encryption_unavailable' });
    expect(repo.addBankAccount).not.toHaveBeenCalled();
  });

  it('stores an account unverified through the encrypted path', async () => {
    const outcome = await addBankAccount(
      ACTOR,
      { bankCode: '058', bankName: 'GTBank', accountName: 'Isiaq', accountNumber: '0123456789' },
      repo,
      'server-key',
    );
    expect(outcome).toEqual({ ok: true, value: ACCOUNT });
    expect(repo.addBankAccount).toHaveBeenCalledWith(ACTOR, {
      bankCode: '058',
      bankName: 'GTBank',
      accountName: 'Isiaq',
      accountNumber: '0123456789',
      encryptionKey: 'server-key',
    });
  });

  it('refuses an account number that is not ten digits', async () => {
    const outcome = await addBankAccount(
      ACTOR,
      { bankCode: '058', bankName: 'GTBank', accountName: 'Isiaq', accountNumber: '1234' },
      repo,
      'server-key',
    );
    expect(outcome).toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { accountNumber: 'Send the 10-digit account number.' },
    });
    expect(repo.addBankAccount).not.toHaveBeenCalled();
  });
});

describe('finance queue and decisions (SN-API-107/108, F32/F33)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('reads the queue unpublished with the default page and no state filter', async () => {
    const outcome = await listFinanceWithdrawals(ACTOR, { state: null, limit: null }, repo);
    expect(outcome.ok).toBe(true);
    expect(repo.financeQueue).toHaveBeenCalledWith(ACTOR, { state: null, limit: 50 });
  });

  it('passes a state filter through', async () => {
    await listFinanceWithdrawals(ACTOR, { state: 'approved', limit: 10 }, repo);
    expect(repo.financeQueue).toHaveBeenCalledWith(ACTOR, { state: 'approved', limit: 10 });
  });

  it.each([0, 201, 2.5])('refuses a queue limit of %s without querying', async (limit) => {
    await expect(
      listFinanceWithdrawals(ACTOR, { state: null, limit }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    expect(repo.financeQueue).not.toHaveBeenCalled();
  });

  it('reads the query string, ignoring an unknown state', () => {
    expect(readQueueQuery(new URLSearchParams('state=approved&limit=10'))).toEqual({
      state: 'approved',
      limit: 10,
    });
    expect(readQueueQuery(new URLSearchParams('state=settled'))).toEqual({
      state: null,
      limit: null,
    });
  });

  it('approves with no reason', async () => {
    await expect(decideWithdrawal(ACTOR, WITHDRAWAL, { approve: true }, repo)).resolves.toEqual({
      ok: true,
      value: { id: WITHDRAWAL, state: 'approved' },
    });
    expect(repo.decide).toHaveBeenCalledWith(ACTOR, WITHDRAWAL, true, null);
  });

  it('refuses a rejection without a reason before the database is asked', async () => {
    await expect(
      decideWithdrawal(ACTOR, WITHDRAWAL, { approve: false }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'reason_required' });
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('rejects with the trimmed reason', async () => {
    repo.decide.mockResolvedValue({ id: WITHDRAWAL, state: 'rejected' });
    await decideWithdrawal(ACTOR, WITHDRAWAL, { approve: false, reason: '  Wrong account  ' }, repo);
    expect(repo.decide).toHaveBeenCalledWith(ACTOR, WITHDRAWAL, false, 'Wrong account');
  });

  it('refuses an unknown withdraw id and a missing approve flag', async () => {
    await expect(decideWithdrawal(ACTOR, 'nope', { approve: true }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    await expect(decideWithdrawal(ACTOR, WITHDRAWAL, {}, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
    });
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('passes a self-decision and a second decision through as refusals', async () => {
    repo.decide.mockResolvedValue({ refused: 'self_decision' });
    await expect(decideWithdrawal(ACTOR, WITHDRAWAL, { approve: true }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'self_decision',
    });
    repo.decide.mockResolvedValue({ refused: 'already_decided', detail: 'paid' });
    await expect(decideWithdrawal(ACTOR, WITHDRAWAL, { approve: true }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'already_decided',
    });
  });
});

describe('payout recording and failure (F34/F35)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('records the reference and method finance saw', async () => {
    await expect(
      recordWithdrawalPayout(ACTOR, WITHDRAWAL, { reference: ' TRF-1 ', method: 'bank_transfer' }, repo),
    ).resolves.toEqual({ ok: true, value: { id: WITHDRAWAL, entryId: 'entry-1' } });
    expect(repo.recordPayout).toHaveBeenCalledWith(ACTOR, WITHDRAWAL, 'TRF-1', 'bank_transfer');
  });

  it('refuses a payout before approval with the spec’s code', async () => {
    repo.recordPayout.mockResolvedValue({ refused: 'approval_required' });
    await expect(
      recordWithdrawalPayout(ACTOR, WITHDRAWAL, { reference: 'TRF-1', method: 'bank_transfer' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'approval_required' });
  });

  it('refuses a payout with no reference or method', async () => {
    await expect(recordWithdrawalPayout(ACTOR, WITHDRAWAL, {}, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { reference: 'Send the provider reference.', method: 'Send the payout method.' },
    });
    expect(repo.recordPayout).not.toHaveBeenCalled();
  });

  it('records a failure only with its reason', async () => {
    await expect(
      failWithdrawalPayout(ACTOR, WITHDRAWAL, { reason: 'Beneficiary rejected' }, repo),
    ).resolves.toEqual({ ok: true, value: { id: WITHDRAWAL, state: 'failed' } });
    expect(repo.failPayout).toHaveBeenCalledWith(ACTOR, WITHDRAWAL, 'Beneficiary rejected');

    await expect(failWithdrawalPayout(ACTOR, WITHDRAWAL, {}, repo)).resolves.toMatchObject({
      ok: false,
      code: 'reason_required',
    });
  });
});

describe('the refusal statuses (SN-WDR-001 §4.4, D6)', () => {
  it.each([
    ['unauthenticated', 401],
    ['forbidden', 403],
    ['bank_account_unverified', 403],
    ['self_decision', 403],
    ['approval_required', 403],
    ['not_found', 404],
    ['insufficient_balance', 409],
    ['already_decided', 409],
    ['not_payable', 409],
    ['amount_below_minimum', 422],
    ['reason_required', 422],
    ['bank_encryption_unavailable', 503],
  ] as const)('answers %s with %i', async (code, status) => {
    const response = withdrawalFailure({ ok: false, code, message: 'x' });
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toMatchObject({ error: { code } });
  });
});
