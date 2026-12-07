import type { RefundFailure, RefundRefusalCode } from '@/modules/refunds';
import { fail, type ApiErrorCode } from '@/lib/http/response';

/**
 * SN-REF-001 §4.2/§4.8: each refusal's status, so the client can act on the code rather than the
 * prose. A policy answer — the window, the progress limit, an order already refunded — is `409`,
 * because the request was well formed and nothing the caller edits will change it; a decision
 * taken by the person who asked, and a refund processed before its approval, are `403`.
 */
const STATUS: Record<RefundRefusalCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  self_decision: 403,
  approval_required: 403,
  not_found: 404,
  order_not_refundable: 409,
  already_requested: 409,
  refund_not_eligible: 409,
  already_decided: 409,
  already_processed: 409,
  validation_failed: 422,
  reason_required: 422,
  invalid_reference: 422,
};

export function refundFailure(failure: RefundFailure): Response {
  return fail(
    STATUS[failure.code],
    failure.code as ApiErrorCode,
    failure.message,
    failure.fields ?? {},
  );
}
