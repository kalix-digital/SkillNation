import type { OrderFailure, OrderRefusalCode } from '@/modules/orders';
import { fail, type ApiErrorCode } from '@/lib/http/response';

/** Plan §4.6: each refusal's status, so the client can act on the code rather than the prose. */
const STATUS: Record<OrderRefusalCode, number> = {
  unauthenticated: 401,
  invalid_input: 422,
  not_found: 404,
  already_entitled: 409,
  course_is_free: 409,
  not_purchasable: 409,
  self_purchase: 403,
  order_expired: 409,
  order_not_payable: 409,
  amount_mismatch: 409,
  provider_unavailable: 502,
};

export function orderFailure(failure: OrderFailure): Response {
  return fail(
    STATUS[failure.code],
    failure.code as ApiErrorCode,
    failure.message,
    failure.fields,
  );
}
