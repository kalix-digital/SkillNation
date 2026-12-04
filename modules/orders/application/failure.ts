import type {
  OrderFailure,
  OrderRefusalCode,
} from '../domain/order';

/**
 * The refusal envelope's messages and constructors (SN-ORD-001 §4.6, SN-API-001 §2.1). They live in
 * the application layer because the domain layer is type declarations only (SN-CICD-001 §5).
 */
export const REFUSAL_MESSAGES: Record<OrderRefusalCode, string> = {
  unauthenticated: 'Sign in to continue.',
  invalid_input: 'Please correct the request.',
  not_found: 'That order does not exist.',
  already_entitled: 'You already have access to this course.',
  course_is_free: 'This course is free, so there is nothing to buy.',
  not_purchasable: 'This course cannot be purchased at the moment.',
  self_purchase: 'You cannot buy your own course.',
  order_expired: 'This checkout has expired. Start a new order.',
  order_not_payable: 'This order can no longer be paid.',
  amount_mismatch: 'The provider reported an amount that does not match this order.',
  provider_unavailable: 'The payment provider is unavailable. Please try again.',
};

export function failure(
  code: OrderRefusalCode,
  extra: Partial<Pick<OrderFailure, 'source' | 'expiresAt' | 'fields' | 'message'>> = {},
): OrderFailure {
  return { ok: false, code, message: extra.message ?? REFUSAL_MESSAGES[code], ...extra };
}

/**
 * Carries the function's DETAIL into the envelope: the entitlement's source, the instant an order
 * expired, or the amounts a provider reported (SN-API-001 §2.1).
 */
export function failureFrom(refusal: { refused: OrderRefusalCode; detail?: string }): OrderFailure {
  switch (refusal.refused) {
    case 'already_entitled':
      return failure('already_entitled', refusal.detail ? { source: refusal.detail } : {});
    case 'order_expired':
      return failure('order_expired', refusal.detail ? { expiresAt: refusal.detail } : {});
    default:
      return failure(refusal.refused);
  }
}
