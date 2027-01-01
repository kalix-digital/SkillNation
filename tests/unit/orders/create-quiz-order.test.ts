import { describe, expect, it, vi } from 'vitest';
import {
  createQuizOrder,
  readCreateQuizOrderInput,
} from '../../../modules/orders/application/create-quiz-order';
import type { OrderRepository } from '../../../modules/orders/ports/order-repository';
import type { Order } from '../../../modules/orders/domain/order';

const ACCOUNT = '00000000-0000-0000-0000-000000000001';
const LINK = '55555555-5555-4555-8555-555555555555';

const ORDER: Order = {
  reference: 'ord_abcdefghijklmnopqrstuvwx',
  courseId: null,
  creditPackageId: null,
  creditPackageName: null,
  creditCredits: null,
  quizLinkId: LINK,
  state: 'created',
  amountMinor: 500000,
  currency: 'NGN',
  commissionBps: 0,
  expiresAt: '2027-01-02T10:00:00.000Z',
  createdAt: '2027-01-02T09:30:00.000Z',
  checkoutUrl: null,
  providerReference: null,
  providerStatus: null,
  method: null,
  paidAt: null,
};

describe('createQuizOrder (SN-QZ-001 Phase 2 payment)', () => {
  it('reads the link id and an optional idempotency key', () => {
    expect(readCreateQuizOrderInput(null)).toMatchObject({ ok: false });
    expect(readCreateQuizOrderInput({})).toMatchObject({ ok: false });
    expect(readCreateQuizOrderInput({ linkId: 'bad' })).toMatchObject({ ok: false });
    expect(readCreateQuizOrderInput({ linkId: LINK, idempotencyKey: 'short' })).toMatchObject({ ok: false });
    const valid = readCreateQuizOrderInput({ linkId: LINK });
    expect(valid.ok).toBe(true);
    const withKey = readCreateQuizOrderInput({ linkId: ` ${LINK} `, idempotencyKey: ' key-12345678' });
    expect(withKey).toEqual({ ok: true, value: { linkId: LINK, idempotencyKey: 'key-12345678' } });
  });

  it('creates and reuses an order through the guarded function', async () => {
    const createQuizOrderRepo = vi.fn().mockResolvedValue({ order: ORDER, reused: false });
    const repository = { createQuizOrder: createQuizOrderRepo } as unknown as OrderRepository;

    await expect(createQuizOrder(ACCOUNT, { linkId: LINK }, repository)).resolves.toEqual({
      ok: true,
      order: ORDER,
      reused: false,
    });
    expect(createQuizOrderRepo).toHaveBeenCalledWith(
      ACCOUNT,
      LINK,
      expect.any(String),
      expect.any(String),
    );

    createQuizOrderRepo.mockResolvedValueOnce({ order: ORDER, reused: true });
    await expect(
      createQuizOrder(ACCOUNT, { linkId: LINK, idempotencyKey: 'key-12345678' }, repository),
    ).resolves.toEqual({ ok: true, order: ORDER, reused: true });
  });

  it('maps an invalid body and a repository refusal', async () => {
    const repository = { createQuizOrder: vi.fn() } as unknown as OrderRepository;
    await expect(createQuizOrder(ACCOUNT, { linkId: 'bad' }, repository)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });

    const refused = {
      createQuizOrder: vi.fn().mockResolvedValue({ refused: 'not_purchasable' }),
    } as unknown as OrderRepository;
    await expect(createQuizOrder(ACCOUNT, { linkId: LINK }, refused)).resolves.toMatchObject({
      ok: false,
      code: 'not_purchasable',
    });
  });
});
