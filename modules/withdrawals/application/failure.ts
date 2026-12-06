import type { WithdrawalRefusal, WithdrawalRefusalCode } from '../ports/withdrawal-repository';

/** The refusal, in the words the surface shows, with the number that blocked the caller (D6). */
export type WithdrawalFailure = {
  ok: false;
  code: WithdrawalRefusalCode;
  message: string;
  fields?: Record<string, string>;
  minimumMinor?: number;
  shortfallMinor?: number;
  availableMinor?: number;
};

/** Every use case answers this pair, so a route translates one shape. */
export type WithdrawalOutcome<T> = { ok: true; value: T } | WithdrawalFailure;

const MESSAGES: Record<WithdrawalRefusalCode, string> = {
  unauthenticated: 'Sign in to continue.',
  forbidden: 'Staff access only.',
  instructor_not_approved: 'Instructor access is not active for this account.',
  validation_failed: 'Please correct the request.',
  invalid_amount: 'Send a positive whole amount in minor units.',
  amount_below_minimum: 'The amount is below the smallest withdrawal.',
  insufficient_balance: 'The amount is more than the available balance.',
  bank_account_unverified: 'Add a verified bank account before requesting a withdrawal.',
  currency_required: 'Choose which balance to withdraw from.',
  invalid_currency: 'That currency is not one of your balances.',
  not_found: 'That withdrawal does not exist.',
  self_decision: 'A withdrawal cannot be decided by its own instructor.',
  already_decided: 'That withdrawal has already been decided.',
  reason_required: 'Give a reason.',
  approval_required: 'Approve the withdrawal before recording a payout.',
  not_payable: 'That withdrawal is not payable.',
  invalid_reference: 'Send the provider reference.',
  invalid_method: 'Send the payout method.',
  bank_encryption_unavailable: 'Bank accounts cannot be saved right now. Try again later.',
};

/** SN-FS-PAY-001 §12: the message carries the minimum or the shortfall, not only the code. */
function messageFor(failure: WithdrawalFailure): string {
  if (failure.code === 'amount_below_minimum' && failure.minimumMinor !== undefined) {
    return `The smallest withdrawal is ${failure.minimumMinor} minor units.`;
  }
  if (
    failure.code === 'insufficient_balance' &&
    failure.availableMinor !== undefined &&
    failure.shortfallMinor !== undefined
  ) {
    return `Available is ${failure.availableMinor} minor units; this request is ${failure.shortfallMinor} over it.`;
  }
  return MESSAGES[failure.code];
}

export function failure(
  code: WithdrawalRefusalCode,
  extra: Partial<Omit<WithdrawalFailure, 'ok' | 'code' | 'message'>> & { message?: string } = {},
): WithdrawalFailure {
  const draft: WithdrawalFailure = { ok: false, code, message: '' };
  if (extra.fields) draft.fields = extra.fields;
  if (extra.minimumMinor !== undefined) draft.minimumMinor = extra.minimumMinor;
  if (extra.shortfallMinor !== undefined) draft.shortfallMinor = extra.shortfallMinor;
  if (extra.availableMinor !== undefined) draft.availableMinor = extra.availableMinor;
  draft.message = extra.message ?? messageFor(draft);
  return draft;
}

export function failureFrom(refusal: WithdrawalRefusal): WithdrawalFailure {
  const extra: Parameters<typeof failure>[1] = {};
  if (refusal.detail && refusal.refused === 'validation_failed') {
    extra.fields = { [refusal.detail]: 'Please correct the request.' };
  }
  if (refusal.minimumMinor !== undefined) extra.minimumMinor = refusal.minimumMinor;
  if (refusal.shortfallMinor !== undefined) extra.shortfallMinor = refusal.shortfallMinor;
  if (refusal.availableMinor !== undefined) extra.availableMinor = refusal.availableMinor;
  return failure(refusal.refused, extra);
}
