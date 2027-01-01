import type { Order, OrderRefusalCode, ProviderStatus } from '../domain/order';

/** A database refusal, translated from the function's message and DETAIL (SN-ORD-001 §4.6). */
export type Refusal = { refused: OrderRefusalCode; detail?: string };

export function isRefusal(value: unknown): value is Refusal {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && 'refused' in value;
}

export type CreateResult = { order: Order; reused: boolean } | Refusal;

export type VerificationRecord = {
  providerReference: string | null;
  providerStatus: ProviderStatus;
  amountMinor: number | null;
  currency: string | null;
  method: string | null;
  paidAt: string | null;
  correlationId: string | null;
};

/** Persistence port (SN-SDD-001 §4). Every write goes through a guarded function, never DML. */
export interface OrderRepository {
  /** SN-FS-PAY-001 F01: creates or returns the live order for this key. */
  create(
    accountId: string,
    courseId: string,
    idempotencyKey: string,
    correlationId: string,
  ): Promise<CreateResult>;
  /** P15-5 / SN-API-163: creates or returns the live NGN credit-package order for this key. */
  createCreditOrder(
    accountId: string,
    packageId: string,
    idempotencyKey: string,
    correlationId: string,
  ): Promise<CreateResult>;
  /** SN-QZ-001 Phase 2: creates or returns the live paid quiz-link order for this key. */
  createQuizOrder(
    accountId: string,
    linkId: string,
    idempotencyKey: string,
    correlationId: string,
  ): Promise<CreateResult>;
  /** F01/F11: reads one owned order, storing the lazy expiry. */
  read(accountId: string, reference: string): Promise<Order | Refusal>;
  /** F07: reads one owned order and refuses it when it has expired. */
  readForVerify(accountId: string, reference: string): Promise<Order | Refusal>;
  /** F11: the caller's purchase history, newest first. */
  list(accountId: string): Promise<Order[]>;
  /**
   * SN-ORD-001 §4.7: the console's read. The `orders_staff_read` policy returns every order to a
   * staff reader and only its own to anyone else, so the caller cannot widen it here (S11).
   */
  listAll(accountId: string): Promise<Order[]>;
  /** SN-FS-ADM-F41: the console's one-order read, guarded by the same staff roles as the list. */
  readAny(accountId: string, reference: string): Promise<Order | Refusal>;
  /** F02: the course title the provider's page needs. */
  courseTitle(courseId: string | null): Promise<string | null>;
  /** F02: stores the provider's transaction on the order and moves it to pending. */
  recordInitialised(
    accountId: string,
    reference: string,
    providerReference: string,
    checkoutUrl: string,
  ): Promise<Order | Refusal>;
  /** F07: records what the provider answered without settling anything (D10). */
  recordVerification(
    accountId: string,
    reference: string,
    record: VerificationRecord,
  ): Promise<Order | Refusal>;
}
