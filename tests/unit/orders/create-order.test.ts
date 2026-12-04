import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '@/modules/orders';
import type { OrderRepository } from '@/modules/orders/ports/order-repository';

const { createOrder, readCreateOrderInput } = await import(
  '@/modules/orders/application/create-order'
);

const ACCOUNT = 'account-1';
const COURSE = '44444444-4444-4444-4444-444444444444';

const ORDER: Order = {
  reference: 'ord_00000000000000000000000000000001',
  courseId: COURSE,
  state: 'created',
  // The server's own amount: nothing a client sends can change it (SN-BR-602).
  amountMinor: 250000,
  currency: 'NGN',
  commissionBps: 2500,
  expiresAt: '2026-12-04T13:00:00.000Z',
  createdAt: '2026-12-04T12:30:00.000Z',
  checkoutUrl: null,
  providerReference: null,
  providerStatus: null,
  method: null,
  paidAt: null,
};

function fakeRepository(overrides: Partial<Record<keyof OrderRepository, unknown>> = {}) {
  return {
    create: vi.fn().mockResolvedValue(overrides.create),
    read: vi.fn().mockResolvedValue(overrides.read),
    readForVerify: vi.fn().mockResolvedValue(overrides.readForVerify),
    list: vi.fn().mockResolvedValue(overrides.list ?? []),
    courseTitle: vi.fn().mockResolvedValue(overrides.courseTitle ?? null),
    recordInitialised: vi.fn().mockResolvedValue(overrides.recordInitialised),
    recordVerification: vi.fn().mockResolvedValue(overrides.recordVerification),
  } as unknown as OrderRepository;
}

describe('create order input (SN-API-030)', () => {
  it('accepts a course id and a key, and ignores an amount the client sends', () => {
    expect(
      readCreateOrderInput({
        courseId: COURSE,
        idempotencyKey: 'orders-key-one',
        amountMinor: 1,
        currency: 'USD',
      }),
    ).toEqual({ ok: true, value: { courseId: COURSE, idempotencyKey: 'orders-key-one' } });
  });

  it.each([
    [{}, ['courseId', 'idempotencyKey']],
    [{ courseId: 'not-a-uuid', idempotencyKey: 'short' }, ['courseId', 'idempotencyKey']],
    [{ courseId: COURSE, idempotencyKey: '   ' }, ['idempotencyKey']],
    ['nope', ['body']],
  ] as const)('refuses %j', (body, fields) => {
    const outcome = readCreateOrderInput(body);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(Object.keys(outcome.fields).sort()).toEqual([...fields].sort());
  });
});

describe('order creation (SN-FS-PAY-001 F01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the stored order and marks a new one', async () => {
    const fake = fakeRepository({ create: { order: ORDER, reused: false } });

    await expect(
      createOrder(ACCOUNT, { courseId: COURSE, idempotencyKey: 'orders-key-one' }, fake),
    ).resolves.toEqual({ ok: true, order: ORDER, reused: false });

    // The amount, the currency and the commission never reach the repository: its signature has no
    // place for them (S1).
    expect(fake.create).toHaveBeenCalledWith(ACCOUNT, COURSE, 'orders-key-one', expect.any(String));
  });

  it('returns the existing order rather than a conflict', async () => {
    const fake = fakeRepository({ create: { order: ORDER, reused: true } });

    const outcome = await createOrder(
      ACCOUNT,
      { courseId: COURSE, idempotencyKey: 'orders-key-one' },
      fake,
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.reused).toBe(true);
  });

  it.each([
    [{ refused: 'already_entitled', detail: 'purchase' }, 'already_entitled', 'purchase'],
    [{ refused: 'course_is_free' }, 'course_is_free', undefined],
    [{ refused: 'not_purchasable' }, 'not_purchasable', undefined],
    [{ refused: 'self_purchase' }, 'self_purchase', undefined],
    [{ refused: 'not_found' }, 'not_found', undefined],
    [{ refused: 'order_expired', detail: '2026-12-04T13:00:00Z' }, 'order_expired', undefined],
  ] as const)('maps %j to a refusal', async (refusal, code, source) => {
    const fake = fakeRepository({ create: refusal });

    const outcome = await createOrder(
      ACCOUNT,
      { courseId: COURSE, idempotencyKey: 'orders-key-one' },
      fake,
    );

    expect(outcome).toMatchObject({ ok: false, code });
    if (source) expect(outcome).toMatchObject({ source });
  });

  it('refuses an invalid body without touching the database', async () => {
    const fake = fakeRepository({});

    const outcome = await createOrder(ACCOUNT, { courseId: COURSE }, fake);

    expect(outcome).toMatchObject({ ok: false, code: 'invalid_input' });
    expect(fake.create).not.toHaveBeenCalled();
  });
});
