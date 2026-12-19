import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order, OrderState } from '@/modules/orders';
import type { OrderRepository } from '@/modules/orders/ports/order-repository';
import { createFakePaymentProvider } from '@/modules/orders/adapters/fake-payment-provider';
import { ProviderUnavailableError } from '@/modules/orders/ports/payment-provider';

const { initialisePayment } = await import('@/modules/orders/application/initialise-payment');
const { verifyPayment } = await import('@/modules/orders/application/verify-payment');

const ACCOUNT = 'account-1';
const REFERENCE = 'ord_00000000000000000000000000000001';
const COURSE = '44444444-4444-4444-4444-444444444444';
const PACKAGE = '00000000-0000-4000-8000-000000000001';

function order(overrides: Partial<Order> = {}): Order {
  return {
    reference: REFERENCE,
    courseId: COURSE,
    creditPackageId: null,
    creditPackageName: null,
    creditCredits: null,
    state: 'created' as OrderState,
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
    ...overrides,
  };
}

function fakeRepository(overrides: Partial<Record<keyof OrderRepository, unknown>> = {}) {
  return {
    create: vi.fn(),
    createCreditOrder: vi.fn(),
    read: vi.fn().mockResolvedValue(overrides.read ?? order()),
    readForVerify: vi.fn().mockResolvedValue(overrides.readForVerify ?? order()),
    list: vi.fn(),
    courseTitle: vi.fn().mockResolvedValue(overrides.courseTitle ?? 'Practical Project Management'),
    recordInitialised: vi.fn().mockResolvedValue(overrides.recordInitialised),
    recordVerification: vi.fn().mockResolvedValue(overrides.recordVerification),
  } as unknown as OrderRepository;
}

const context = { email: 'learner@example.com', siteUrl: 'https://skillnation.test' };

describe('checkout handoff (SN-API-031, SN-FS-PAY-001 F02/F03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens one provider transaction and records it on the order', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({
      recordInitialised: order({ state: 'pending', checkoutUrl: 'https://pay.test/one' }),
    });

    const outcome = await initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider });

    expect(provider.initialiseCalls).toHaveLength(1);
    expect(provider.initialiseCalls[0]).toMatchObject({
      reference: REFERENCE,
      amountMinor: 250000,
      currency: 'NGN',
      email: 'learner@example.com',
      courseTitle: 'Practical Project Management',
      // §4.5: the learner returns to the app's own page, never to a raw provider confirmation.
      callbackUrl: `https://skillnation.test/checkout/${REFERENCE}`,
    });
    expect(repository.recordInitialised).toHaveBeenCalledWith(
      ACCOUNT,
      REFERENCE,
      'test-provider-reference',
      'https://checkout.paystack.test/pending',
    );
    expect(outcome).toMatchObject({ ok: true, state: 'pending', reused: false });
  });

  it('uses the credit package snapshot for the provider page on a credit order', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({
      read: order({
        courseId: null,
        creditPackageId: PACKAGE,
        creditPackageName: 'Starter',
        creditCredits: 1000,
        amountMinor: 100000,
        commissionBps: 0,
      }),
      recordInitialised: order({ state: 'pending', checkoutUrl: 'https://pay.test/credit' }),
    });

    const outcome = await initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider });

    expect(provider.initialiseCalls[0]).toMatchObject({
      amountMinor: 100000,
      currency: 'NGN',
      courseTitle: 'Starter — AI credits',
    });
    expect(repository.courseTitle).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ ok: true, state: 'pending' });
  });

  it('returns the existing checkout page instead of a second provider transaction', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({
      read: order({ state: 'pending', checkoutUrl: 'https://pay.test/one' }),
    });

    const outcome = await initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider });

    expect(outcome).toMatchObject({ ok: true, reused: true, checkoutUrl: 'https://pay.test/one' });
    expect(provider.initialiseCalls).toHaveLength(0);
    expect(repository.recordInitialised).not.toHaveBeenCalled();
  });

  it('refuses an expired order with the instant it passed', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({ read: order({ state: 'expired' }) });

    const outcome = await initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider });

    expect(outcome).toMatchObject({
      ok: false,
      code: 'order_expired',
      expiresAt: '2026-12-04T13:00:00.000Z',
    });
    expect(provider.initialiseCalls).toHaveLength(0);
  });

  it.each(['paid', 'fulfilled', 'refunded'] as const)('refuses a %s order', async (state) => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({ read: order({ state }) });

    await expect(
      initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider }),
    ).resolves.toMatchObject({ ok: false, code: 'order_not_payable' });
  });

  it('answers provider_unavailable and leaves the order alone', async () => {
    const provider = createFakePaymentProvider();
    provider.queueInitialise(new ProviderUnavailableError());
    const repository = fakeRepository();

    const outcome = await initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider });

    expect(outcome).toMatchObject({ ok: false, code: 'provider_unavailable' });
    expect(repository.recordInitialised).not.toHaveBeenCalled();
  });

  it('passes the read refusal through (SN-ORD-001 §4.6)', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({ read: { refused: 'not_found' } });

    await expect(
      initialisePayment(ACCOUNT, REFERENCE, context, { repository, provider }),
    ).resolves.toMatchObject({ ok: false, code: 'not_found' });
  });
});

describe('verification (SN-API-034, SN-FS-PAY-001 F07, D10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('records the provider answer and leaves settlement to P11-2', async () => {
    const provider = createFakePaymentProvider({
      lookup: {
        status: 'success',
        amountMinor: 250000,
        currency: 'NGN',
        method: 'card',
        paidAt: '2026-12-04T12:40:00.000Z',
      },
    });
    const repository = fakeRepository({
      readForVerify: order({ state: 'pending', providerReference: 'test-provider-reference' }),
      recordVerification: order({ state: 'pending', providerReference: 'test-provider-reference' }),
    });

    const outcome = await verifyPayment(ACCOUNT, REFERENCE, { repository, provider });

    expect(provider.lookupCalls).toEqual(['test-provider-reference']);
    expect(repository.recordVerification).toHaveBeenCalledWith(
      ACCOUNT,
      REFERENCE,
      expect.objectContaining({
        providerStatus: 'success',
        amountMinor: 250000,
        currency: 'NGN',
        method: 'card',
        paidAt: '2026-12-04T12:40:00.000Z',
        correlationId: expect.any(String),
      }),
    );
    // F07: the provider says paid, but nothing here writes `paid` — the order is still pending.
    expect(outcome).toMatchObject({
      ok: true,
      state: 'pending',
      providerStatus: 'success',
      settling: true,
    });
  });

  it('turns a provider amount mismatch into its refusal (SN-BR-601/602)', async () => {
    const provider = createFakePaymentProvider({
      lookup: {
        status: 'success',
        amountMinor: 1,
        currency: 'NGN',
        method: 'card',
        paidAt: null,
      },
    });
    const repository = fakeRepository({
      readForVerify: order({ state: 'pending' }),
      recordVerification: { refused: 'amount_mismatch' },
    });

    await expect(verifyPayment(ACCOUNT, REFERENCE, { repository, provider })).resolves.toMatchObject(
      { ok: false, code: 'amount_mismatch' },
    );
  });

  it('never asks the provider about a settled order', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({ readForVerify: order({ state: 'paid' }) });

    const outcome = await verifyPayment(ACCOUNT, REFERENCE, { repository, provider });

    expect(provider.lookupCalls).toEqual([]);
    expect(outcome).toMatchObject({ ok: true, state: 'paid', settling: false });
  });

  it('refuses an expired order before asking the provider', async () => {
    const provider = createFakePaymentProvider();
    const repository = fakeRepository({
      readForVerify: { refused: 'order_expired', detail: '2026-12-04T13:00:00Z' },
    });

    await expect(verifyPayment(ACCOUNT, REFERENCE, { repository, provider })).resolves.toMatchObject(
      { ok: false, code: 'order_expired', expiresAt: '2026-12-04T13:00:00Z' },
    );
    expect(provider.lookupCalls).toEqual([]);
  });

  it('answers provider_unavailable rather than trusting a client claim', async () => {
    const provider = createFakePaymentProvider();
    provider.queueLookup(new ProviderUnavailableError());
    const repository = fakeRepository();

    await expect(verifyPayment(ACCOUNT, REFERENCE, { repository, provider })).resolves.toMatchObject(
      { ok: false, code: 'provider_unavailable' },
    );
    expect(repository.recordVerification).not.toHaveBeenCalled();
  });
});
