import { fail, type ApiErrorCode } from '@/lib/http/response';
import type { WithdrawalFailure, WithdrawalRefusalCode } from '@/modules/withdrawals';

/**
 * SN-WDR-001 §4.4/D6: each refusal's status, so the console can act on the code. A refused bank
 * account, a self-decision and an unapproved payout are `403`; a shortfall and a second decision are
 * `409`; a missing encryption key is the service's fault, not the caller's, so it is `503`.
 */
const STATUS: Record<WithdrawalRefusalCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  instructor_not_approved: 403,
  bank_account_unverified: 403,
  self_decision: 403,
  approval_required: 403,
  not_found: 404,
  insufficient_balance: 409,
  already_decided: 409,
  not_payable: 409,
  bank_encryption_unavailable: 503,
  validation_failed: 422,
  invalid_amount: 422,
  amount_below_minimum: 422,
  currency_required: 422,
  invalid_currency: 422,
  reason_required: 422,
  invalid_reference: 422,
  invalid_method: 422,
};

export function withdrawalFailure(failure: WithdrawalFailure): Response {
  const code: ApiErrorCode = failure.code;
  return fail(STATUS[failure.code], code, failure.message, failure.fields ?? {});
}
