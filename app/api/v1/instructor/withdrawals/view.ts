import type { BankAccount, Withdrawal } from '@/modules/withdrawals';

/**
 * SN-API-061 §4.7's withdrawal shape. `estimatedSettlementAt` is part of the example response but
 * no column or setting defines an estimate for a payout, so it is `null` rather than invented (D19).
 */
export function withdrawalView(withdrawal: Withdrawal): Record<string, unknown> {
  return {
    id: withdrawal.id,
    amount: { amount: withdrawal.amountMinor, currency: withdrawal.currency },
    status: withdrawal.state,
    requestedAt: withdrawal.requestedAt,
    estimatedSettlementAt: null,
    decidedAt: withdrawal.decidedAt,
    decisionReason: withdrawal.decisionReason,
    bank: withdrawal.bank,
    payoutReference: withdrawal.payoutReference,
    payoutMethod: withdrawal.payoutMethod,
    paidAt: withdrawal.paidAt,
    failureReason: withdrawal.failureReason,
  };
}

/** SN-API-063: an account without its number (D9). */
export function bankAccountView(account: BankAccount): Record<string, unknown> {
  return {
    id: account.id,
    bankCode: account.bankCode,
    bankName: account.bankName,
    accountName: account.accountName,
    last4: account.last4,
    verified: account.verified,
    isDefault: account.isDefault,
    createdAt: account.createdAt,
  };
}
