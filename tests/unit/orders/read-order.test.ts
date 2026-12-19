import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order, OrderView } from '@/modules/orders';
import type { OrderRepository } from '@/modules/orders/ports/order-repository';

const { getOrderView, listAllOrderViews, listMyOrderViews } = await import(
  '@/modules/orders/application/read-order'
);

const ACCOUNT = 'account-1';
const FIRST = '44444444-4444-4444-4444-444444444444';
const SECOND = '55555555-5555-5555-5555-555555555555';
const PACKAGE = '00000000-0000-4000-8000-000000000001';

function order(overrides: Partial<Order> = {}): Order {
  return {
    reference: 'ord_00000000000000000000000000000001',
    courseId: FIRST,
    creditPackageId: null,
    creditPackageName: null,
    creditCredits: null,
    state: 'created',
    amountMinor: 100000,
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
    read: vi.fn().mockResolvedValue(order()),
    readForVerify: vi.fn(),
    list: vi.fn().mockResolvedValue([]),
    listAll: vi.fn().mockResolvedValue([]),
    courseTitle: vi.fn().mockResolvedValue('Practical Project Management'),
    recordInitialised: vi.fn(),
    recordVerification: vi.fn(),
    ...overrides,
  } as unknown as OrderRepository & Record<string, ReturnType<typeof vi.fn>>;
}

describe('one order and its course title (§4.7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the owned order with the course title beside it', async () => {
    const fake = fakeRepository();

    await expect(getOrderView(ACCOUNT, order().reference, fake)).resolves.toEqual({
      ok: true,
      view: { order: order(), courseTitle: 'Practical Project Management' },
    });

    // Both reads run as the caller: the order's own row and the course's public row.
    expect(fake.read).toHaveBeenCalledWith(ACCOUNT, order().reference);
    expect(fake.courseTitle).toHaveBeenCalledWith(FIRST);
  });

  it('answers a refused read as it is and reads no title', async () => {
    const fake = fakeRepository({ read: vi.fn().mockResolvedValue({ refused: 'not_found' }) });

    await expect(getOrderView(ACCOUNT, 'ord_missing', fake)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    expect(fake.courseTitle).not.toHaveBeenCalled();
  });

  it('keeps a credit order titled by its package snapshot and reads no course', async () => {
    const credit = order({
      courseId: null,
      creditPackageId: PACKAGE,
      creditPackageName: 'Starter',
      creditCredits: 1000,
      commissionBps: 0,
    });
    const fake = fakeRepository({ read: vi.fn().mockResolvedValue(credit) });

    await expect(getOrderView(ACCOUNT, credit.reference, fake)).resolves.toEqual({
      ok: true,
      view: { order: credit, courseTitle: null },
    });
    expect(fake.courseTitle).not.toHaveBeenCalled();
  });

  it('answers a missing course title with null and keeps the order', async () => {
    const fake = fakeRepository({ courseTitle: vi.fn().mockResolvedValue(null) });

    const outcome = await getOrderView(ACCOUNT, order().reference, fake);

    expect(outcome).toMatchObject({ ok: true, view: { courseTitle: null } });
  });
});

describe('purchase history and the console list (§4.7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads one title per distinct course, not one per order', async () => {
    const fake = fakeRepository({
      list: vi.fn().mockResolvedValue([
        order({ reference: 'ord_00000000000000000000000000000001' }),
        order({ reference: 'ord_00000000000000000000000000000002' }),
        order({ reference: 'ord_00000000000000000000000000000003', courseId: SECOND }),
      ]),
      courseTitle: vi.fn().mockImplementation((courseId: string) =>
        Promise.resolve(courseId === SECOND ? 'Web Development Essentials' : 'Practical Project Management'),
      ),
    });

    const views: OrderView[] = await listMyOrderViews(ACCOUNT, fake);

    expect(views.map((view) => view.courseTitle)).toEqual([
      'Practical Project Management',
      'Practical Project Management',
      'Web Development Essentials',
    ]);
    expect(fake.courseTitle).toHaveBeenCalledTimes(2);
    expect(fake.list).toHaveBeenCalledWith(ACCOUNT);
  });

  it('reads the whole console list through the staff read', async () => {
    const fake = fakeRepository({
      listAll: vi.fn().mockResolvedValue([order({ courseId: SECOND })]),
      courseTitle: vi.fn().mockResolvedValue('Web Development Essentials'),
    });

    const views = await listAllOrderViews(ACCOUNT, fake);

    expect(views).toEqual([
      { order: order({ courseId: SECOND }), courseTitle: 'Web Development Essentials' },
    ]);
    expect(fake.listAll).toHaveBeenCalledWith(ACCOUNT);
    // The history read is not the one the console uses.
    expect(fake.list).not.toHaveBeenCalled();
  });
});
