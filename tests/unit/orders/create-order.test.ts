import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '@/modules/orders';
import type { OrderRepository } from '@/modules/orders/ports/order-repository';

const { createOrder, readCreateOrderInput } = await import(
  '@/modules/orders/application/create-order'
);
const { createCreditOrder, readCreateCreditOrderInput } = await import(
  '@/modules/orders/application/create-credit-order'
);

const ACCOUNT = 'account-1';
const COURSE = '44444444-4444-4444-4444-444444444444';
const PACKAGE = '00000000-0000-4000-8000-000000000001';

const ORDER: Order = {
  reference: 'ord_00000000000000000000000000000001',
  courseId: COURSE,
  creditPackageId: null,
  creditPackageName: null,
  creditCredits: null,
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

const CREDIT_ORDER: Order = {
  ...ORDER,
  reference: 'ord_00000000000000000000000000000002',
  courseId: null,
  creditPackageId: PACKAGE,
  creditPackageName: 'Starter',
  creditCredits: 1000,
  amountMinor: 100000,
  commissionBps: 0,
};

function fakeRepository(overrides: Partial<Record<keyof OrderRepository, unknown>> = {}) {
  return {
    create: vi.fn().mockResolvedValue(overrides.create),
    createCreditOrder: vi.fn().mockResolvedValue(overrides.createCreditOrder),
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

describe('credit order creation (SN-API-163, SN-FS-AIC-001 F02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts a package id and optional key, and ignores an amount or credit count', () => {
    expect(
      readCreateCreditOrderInput({
        packageId: PACKAGE,
        idempotencyKey: 'credit-key-one',
        amountMinor: 1,
        credits: 999999,
        currency: 'USD',
      }),
    ).toEqual({ ok: true, value: { packageId: PACKAGE, idempotencyKey: 'credit-key-one' } });

    const generated = readCreateCreditOrderInput({ packageId: PACKAGE });
    expect(generated.ok).toBe(true);
    if (generated.ok) expect(generated.value.idempotencyKey.length).toBeGreaterThanOrEqual(8);
  });

  it.each([
    [{}, ['packageId']],
    [{ packageId: 'not-a-uuid' }, ['packageId']],
    [{ packageId: PACKAGE, idempotencyKey: 'short' }, ['idempotencyKey']],
    ['nope', ['body']],
  ] as const)('refuses %j', (body, fields) => {
    const outcome = readCreateCreditOrderInput(body);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(Object.keys(outcome.fields).sort()).toEqual([...fields].sort());
  });

  it('stores one order from the package snapshot and marks a new one', async () => {
    const fake = fakeRepository({ createCreditOrder: { order: CREDIT_ORDER, reused: false } });

    await expect(
      createCreditOrder(ACCOUNT, { packageId: PACKAGE, idempotencyKey: 'credit-key-one' }, fake),
    ).resolves.toEqual({ ok: true, order: CREDIT_ORDER, reused: false });

    expect(fake.createCreditOrder).toHaveBeenCalledWith(
      ACCOUNT,
      PACKAGE,
      'credit-key-one',
      expect.any(String),
    );
  });

  it('returns the existing credit order rather than a conflict', async () => {
    const fake = fakeRepository({ createCreditOrder: { order: CREDIT_ORDER, reused: true } });

    const outcome = await createCreditOrder(
      ACCOUNT,
      { packageId: PACKAGE, idempotencyKey: 'credit-key-one' },
      fake,
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.reused).toBe(true);
  });

  it.each([
    [{ refused: 'not_purchasable' }, 'not_purchasable'],
    [{ refused: 'not_found' }, 'not_found'],
  ] as const)('maps %j to a refusal', async (refusal, code) => {
    const fake = fakeRepository({ createCreditOrder: refusal });

    const outcome = await createCreditOrder(
      ACCOUNT,
      { packageId: PACKAGE, idempotencyKey: 'credit-key-one' },
      fake,
    );

    expect(outcome).toMatchObject({ ok: false, code });
  });

  it('refuses an invalid body without touching the database', async () => {
    const fake = fakeRepository({});

    const outcome = await createCreditOrder(ACCOUNT, { packageId: 'bad' }, fake);

    expect(outcome).toMatchObject({ ok: false, code: 'invalid_input' });
    expect(fake.createCreditOrder).not.toHaveBeenCalled();
  });
});
