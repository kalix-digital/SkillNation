import { beforeEach, describe, expect, it, vi } from 'vitest';
import { refundFailure } from '@/lib/http/refund-failure';
import {
  decideRefund,
  failRefund,
  getRefundEligibility,
  listFinanceRefunds,
  processRefund,
  readQueueQuery,
  readRefundRequestInput,
  requestRefund,
  type RefundFailure,
} from '@/modules/refunds';

const ACTOR = '00000000-0000-0000-0000-000000000001';
const REFUND = '00000000-0000-0000-0000-0000000000d1';
const REFERENCE = 'ord_refundrequest00000000004';

const ELIGIBILITY = {
  orderId: '00000000-0000-0000-0000-0000000000e4',
  amountMinor: 1250000,
  currency: 'NGN',
  paidAt: '2026-12-05T09:00:00.000Z',
  windowDays: 7,
  progressPercent: 0,
  maxProgressPercent: 30,
  eligible: false,
  reason: 'already_requested' as const,
  refund: {
    id: REFUND,
    state: 'requested' as const,
    requestedAt: '2026-12-06T09:00:00.000Z',
    decidedAt: null,
    decisionReason: null,
    processedAt: null,
    providerReference: null,
  },
};

const QUEUE_ROW = {
  id: REFUND,
  orderId: ELIGIBILITY.orderId,
  orderReference: REFERENCE,
  courseTitle: 'Refund Request Target',
  learnerAccountId: ACTOR,
  learnerDisplayName: 'learner',
  amountMinor: 1250000,
  currency: 'NGN',
  state: 'requested' as const,
  reason: 'The course is not what I expected',
  requestedBy: ACTOR,
  requestedAt: '2026-12-06T09:00:00.000Z',
  progressPercent: 0,
  decidedBy: null,
  decidedAt: null,
  decisionReason: null,
  processedAt: null,
  providerReference: null,
};

function repository() {
  return {
    eligibility: vi.fn().mockResolvedValue(ELIGIBILITY),
    request: vi.fn().mockResolvedValue(ELIGIBILITY),
    financeQueue: vi.fn().mockResolvedValue([QUEUE_ROW]),
    decide: vi.fn().mockResolvedValue({ id: REFUND, state: 'approved' as const }),
    process: vi.fn().mockResolvedValue({ id: REFUND, state: 'processed' as const }),
    fail: vi.fn().mockResolvedValue({ id: REFUND, state: 'approved' as const }),
  };
}

describe('the refund policy read (F10/D7)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('answers with the policy facts and the refund the order already has', async () => {
    await expect(getRefundEligibility(ACTOR, ` ${REFERENCE} `, repo)).resolves.toEqual({
      ok: true,
      value: ELIGIBILITY,
    });
    expect(repo.eligibility).toHaveBeenCalledWith(ACTOR, REFERENCE);
  });

  it('refuses an empty reference without asking the database', async () => {
    await expect(getRefundEligibility(ACTOR, '   ', repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { reference: 'Choose an order.' },
    });
    expect(repo.eligibility).not.toHaveBeenCalled();
  });

  it('passes a foreign reference through as not_found', async () => {
    repo.eligibility.mockResolvedValue({ refused: 'not_found' });
    await expect(getRefundEligibility(ACTOR, REFERENCE, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
  });
});

describe('the refund request (SN-API-036, F10)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('sends the trimmed reason and returns the row the function wrote', async () => {
    await expect(
      requestRefund(ACTOR, REFERENCE, { reason: '  Wrong course  ' }, repo),
    ).resolves.toEqual({ ok: true, value: ELIGIBILITY });
    expect(repo.request).toHaveBeenCalledWith(ACTOR, REFERENCE, 'Wrong course');
  });

  it('never reads an amount from the body', () => {
    expect(readRefundRequestInput({ reason: 'Wrong course', amount: 1 })).toEqual({
      ok: true,
      reason: 'Wrong course',
    });
  });

  it.each([{}, { reason: '   ' }, { reason: 42 }, null])(
    'refuses a body without a reason (%s)',
    (body) => {
      expect(readRefundRequestInput(body).ok).toBe(false);
    },
  );

  it('refuses a reason past the column’s bound', () => {
    expect(readRefundRequestInput({ reason: 'x'.repeat(1001) })).toEqual({
      ok: false,
      fields: { reason: 'Keep the reason under 1000 characters.' },
    });
  });

  it('refuses an empty reference before validating the body', async () => {
    await expect(requestRefund(ACTOR, ' ', { reason: 'x' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { reference: 'Choose an order.' },
    });
    expect(repo.request).not.toHaveBeenCalled();
  });

  it('turns the policy refusal into its reason in words', async () => {
    repo.request.mockResolvedValue({
      refused: 'refund_not_eligible',
      policyReason: 'outside_window',
    });
    await expect(requestRefund(ACTOR, REFERENCE, { reason: 'x' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'refund_not_eligible',
      policyReason: 'outside_window',
      message: 'The refund window has closed.',
    });
  });

  it('names the progress limit, an order already refunded and an open refund', async () => {
    repo.request.mockResolvedValue({
      refused: 'refund_not_eligible',
      policyReason: 'progress_exceeds_policy',
    });
    await expect(requestRefund(ACTOR, REFERENCE, { reason: 'x' }, repo)).resolves.toMatchObject({
      message: 'Your progress is past the refund limit.',
    });

    repo.request.mockResolvedValue({
      refused: 'order_not_refundable',
      policyReason: 'already_refunded',
    });
    await expect(requestRefund(ACTOR, REFERENCE, { reason: 'x' }, repo)).resolves.toMatchObject({
      message: 'That order has already been refunded.',
    });

    repo.request.mockResolvedValue({ refused: 'already_requested' });
    await expect(requestRefund(ACTOR, REFERENCE, { reason: 'x' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'already_requested',
    });
  });

  it('passes an order that was never paid through as its own refusal', async () => {
    repo.request.mockResolvedValue({
      refused: 'order_not_refundable',
      policyReason: 'order_not_refundable',
    });
    await expect(requestRefund(ACTOR, REFERENCE, { reason: 'x' }, repo)).resolves.toMatchObject({
      message: 'That order cannot be refunded.',
    });
  });
});

describe('the finance queue (F10)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('defaults to 50 rows and no state filter', async () => {
    await expect(
      listFinanceRefunds(ACTOR, { state: null, limit: null }, repo),
    ).resolves.toEqual({ ok: true, value: [QUEUE_ROW] });
    expect(repo.financeQueue).toHaveBeenCalledWith(ACTOR, { state: null, limit: 50 });
  });

  it('passes a state filter and a page size through', async () => {
    await listFinanceRefunds(ACTOR, { state: 'processed', limit: 10 }, repo);
    expect(repo.financeQueue).toHaveBeenCalledWith(ACTOR, { state: 'processed', limit: 10 });
  });

  it('reads the query string, ignoring an unknown state', () => {
    expect(readQueueQuery(new URLSearchParams('state=approved&limit=20'))).toEqual({
      state: 'approved',
      limit: 20,
    });
    expect(readQueueQuery(new URLSearchParams('state=refunded'))).toEqual({
      state: null,
      limit: null,
    });
  });

  it.each([0, 201, 1.5, Number.NaN])('refuses a page of %s', async (limit) => {
    await expect(
      listFinanceRefunds(ACTOR, { state: null, limit }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed', fields: { limit: 'Use 1–200.' } });
    expect(repo.financeQueue).not.toHaveBeenCalled();
  });

  it('refuses to widen an unknown state', async () => {
    await expect(
      listFinanceRefunds(ACTOR, { state: 'refunded' as never, limit: 50 }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed', fields: { state: 'Choose one of the refund states.' } });
    expect(repo.financeQueue).not.toHaveBeenCalled();
  });
});

describe('the refund decision (F10)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('approves with no reason', async () => {
    await expect(decideRefund(ACTOR, REFUND, { approve: true }, repo)).resolves.toEqual({
      ok: true,
      value: { id: REFUND, state: 'approved' },
    });
    expect(repo.decide).toHaveBeenCalledWith(ACTOR, REFUND, true, null);
  });

  it('rejects with the trimmed reason', async () => {
    repo.decide.mockResolvedValue({ id: REFUND, state: 'rejected' });
    await decideRefund(ACTOR, REFUND, { approve: false, reason: '  Outside the policy  ' }, repo);
    expect(repo.decide).toHaveBeenCalledWith(ACTOR, REFUND, false, 'Outside the policy');
  });

  it('refuses a rejection without a reason before the database is asked', async () => {
    await expect(decideRefund(ACTOR, REFUND, { approve: false, reason: '  ' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'reason_required',
      fields: { reason: 'Give a reason.' },
    });
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('refuses an unknown id, a missing flag and an over-long reason', async () => {
    await expect(decideRefund(ACTOR, 'refund_01', { approve: true }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { id: 'Choose a refund.' },
    });
    await expect(decideRefund(ACTOR, REFUND, { reason: 'x' }, repo)).resolves.toMatchObject({
      ok: false,
      fields: { approve: 'Send approve: true or false.' },
    });
    await expect(
      decideRefund(ACTOR, REFUND, { approve: false, reason: 'x'.repeat(1001) }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    await expect(decideRefund(ACTOR, REFUND, null, repo)).resolves.toMatchObject({
      ok: false,
      fields: { body: 'Send a JSON object.' },
    });
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('passes a self-decision and a second decision through', async () => {
    repo.decide.mockResolvedValue({ refused: 'self_decision' });
    await expect(decideRefund(ACTOR, REFUND, { approve: true }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'self_decision',
    });
    repo.decide.mockResolvedValue({ refused: 'already_decided', detail: 'processed' });
    await expect(decideRefund(ACTOR, REFUND, { approve: true }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'already_decided',
    });
  });
});

describe('the processing and the failed attempt (F10, D8/D9)', () => {
  let repo: ReturnType<typeof repository>;

  beforeEach(() => {
    repo = repository();
  });

  it('records the provider reference the refund produced', async () => {
    await expect(
      processRefund(ACTOR, REFUND, { providerReference: '  PSK-REFUND-1  ' }, repo),
    ).resolves.toEqual({ ok: true, value: { id: REFUND, state: 'processed' } });
    expect(repo.process).toHaveBeenCalledWith(ACTOR, REFUND, 'PSK-REFUND-1');
  });

  it('refuses a missing or over-long reference without asking the database', async () => {
    await expect(processRefund(ACTOR, REFUND, {}, repo)).resolves.toMatchObject({
      ok: false,
      code: 'validation_failed',
      fields: { providerReference: 'Send the provider reference, up to 120 characters.' },
    });
    await expect(
      processRefund(ACTOR, REFUND, { providerReference: 'x'.repeat(121) }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    expect(repo.process).not.toHaveBeenCalled();
  });

  it('refuses an unknown id and a non-object body', async () => {
    await expect(processRefund(ACTOR, 'x', {}, repo)).resolves.toMatchObject({
      ok: false,
      fields: { id: 'Choose a refund.' },
    });
    await expect(processRefund(ACTOR, REFUND, null, repo)).resolves.toMatchObject({
      ok: false,
      fields: { body: 'Send a JSON object.' },
    });
  });

  it('passes the approval gate and an already-processed row through', async () => {
    repo.process.mockResolvedValue({ refused: 'approval_required' });
    await expect(
      processRefund(ACTOR, REFUND, { providerReference: 'PSK-1' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'approval_required' });

    repo.process.mockResolvedValue({ refused: 'already_processed', detail: 'processed' });
    await expect(
      processRefund(ACTOR, REFUND, { providerReference: 'PSK-1' }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'already_processed' });
  });

  it('records a failed attempt only with its reason', async () => {
    await expect(
      failRefund(ACTOR, REFUND, { reason: '  Provider declined  ' }, repo),
    ).resolves.toEqual({ ok: true, value: { id: REFUND, state: 'approved' } });
    expect(repo.fail).toHaveBeenCalledWith(ACTOR, REFUND, 'Provider declined');
  });

  it('refuses a failure with no reason, an over-long one and an unknown id', async () => {
    await expect(failRefund(ACTOR, REFUND, {}, repo)).resolves.toMatchObject({
      ok: false,
      code: 'reason_required',
    });
    await expect(
      failRefund(ACTOR, REFUND, { reason: 'x'.repeat(1001) }, repo),
    ).resolves.toMatchObject({ ok: false, code: 'validation_failed' });
    await expect(failRefund(ACTOR, 'x', { reason: 'declined' }, repo)).resolves.toMatchObject({
      ok: false,
      fields: { id: 'Choose a refund.' },
    });
    expect(repo.fail).not.toHaveBeenCalled();
  });
});

describe('the refusal statuses (SN-REF-001 §4.2/§4.8)', () => {
  it.each([
    ['unauthenticated', 401],
    ['forbidden', 403],
    ['self_decision', 403],
    ['approval_required', 403],
    ['not_found', 404],
    ['order_not_refundable', 409],
    ['already_requested', 409],
    ['refund_not_eligible', 409],
    ['already_decided', 409],
    ['already_processed', 409],
    ['validation_failed', 422],
    ['reason_required', 422],
    ['invalid_reference', 422],
  ] as const)('answers %s with %i', async (code, status) => {
    const failure: RefundFailure = { ok: false, code, message: 'x' };
    const response = refundFailure(failure);
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toMatchObject({ error: { code } });
  });
});
