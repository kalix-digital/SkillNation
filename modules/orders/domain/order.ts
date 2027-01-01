/** SN-FS-PAY-001 §10: the states an order moves through. Slice C writes created/pending/expired. */
export type OrderState =
  | 'created'
  | 'pending'
  | 'paid'
  | 'fulfilled'
  | 'refunded'
  | 'expired'
  | 'abandoned';

/** What the provider said when it was asked (SN-FS-PAY-001 F07, §8). */
export type ProviderStatus = 'success' | 'failed' | 'pending' | 'abandoned' | 'unknown';

/** An order as the client is allowed to see it: no account, no course internals. */
export type Order = {
  reference: string;
  /** Null for an AI credit package order (P15-5). */
  courseId: string | null;
  /** The credit package snapshot for a credit order; null for a course order. */
  creditPackageId: string | null;
  creditPackageName: string | null;
  creditCredits: number | null;
  /** The quiz link snapshot for a stand-alone quiz entry order (Phase 2); null otherwise. */
  quizLinkId?: string | null;
  state: OrderState;
  amountMinor: number;
  currency: string;
  commissionBps: number;
  expiresAt: string;
  createdAt: string;
  checkoutUrl: string | null;
  providerReference: string | null;
  /** F08: what the provider last answered, so a failed payment keeps its reason after reload. */
  providerStatus: ProviderStatus | null;
  /** F08: the method the provider reported, kept on the order so the receipt can name it. */
  method: string | null;
  /** F08: the instant the provider says it took the payment. */
  paidAt: string | null;
};

/**
 * A history or receipt row (SN-FS-PAY-001 F11/F08): the order plus the course title the surface
 * names. The title is a catalogue read, not part of the order's own projection; a credit order
 * carries its package name snapshot instead and answers null here.
 */
export type OrderView = { order: Order; courseTitle: string | null };

/** Plan §4.6: the refusals, in the order the database checks them. */
export type OrderRefusalCode =
  | 'unauthenticated'
  | 'invalid_input'
  | 'not_found'
  | 'already_entitled'
  | 'course_is_free'
  | 'not_purchasable'
  | 'self_purchase'
  | 'order_expired'
  | 'order_not_payable'
  | 'amount_mismatch'
  | 'provider_unavailable';

export type OrderFailure = {
  ok: false;
  code: OrderRefusalCode;
  message: string;
  /** The entitlement's source (`purchase`, `admin_grant`, …) when the refusal is already_entitled. */
  source?: string;
  /** The instant an expired order passed, so the client can say when it lapsed. */
  expiresAt?: string;
  fields?: Record<string, string>;
};

export type CreateOrderResult =
  | { ok: true; order: Order; reused: boolean }
  | OrderFailure;

/** SN-API-031: the handoff the learner is sent to. */
export type HandoffResult =
  | {
      ok: true;
      reference: string;
      checkoutUrl: string;
      amountMinor: number;
      currency: string;
      state: OrderState;
      expiresAt: string;
      /** True when the order already had a checkout page and no second provider call was made. */
      reused: boolean;
    }
  | OrderFailure;

/**
 * SN-API-034: the provider's own answer, recorded. `settling` means the provider says paid and the
 * order is waiting on P11-2's fulfilment — the state is still `pending` (D10).
 */
export type VerifyResult =
  | {
      ok: true;
      reference: string;
      state: OrderState;
      providerStatus: ProviderStatus;
      amountMinor: number;
      currency: string;
      method: string | null;
      paidAt: string | null;
      settling: boolean;
    }
  | OrderFailure;

export type ReadOrderResult = { ok: true; order: Order } | OrderFailure;
