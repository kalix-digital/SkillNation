/**
 * SN-FS-PAY-001 §4 F30–F35, §5 F32–F35 and §7 SN-BR-607/609: what a withdrawal is.
 *
 * Declarations only — the amounts, the states and the money are decided by the guarded database
 * functions (proven by `supabase/tests/withdrawal_*.sql`), and this module translates them for the
 * routes. `availableMinor` is derived the same way the instructor's balance is, never stored.
 */

/** §8.4's five states: a request, a decision, and the money either leaving or not. */
export type WithdrawalState = 'requested' | 'approved' | 'rejected' | 'paid' | 'failed';

/** F32/SN-BR-608: the account a payout would reach, identified by name and last four, never its number. */
export type WithdrawalBank = {
  bankName: string;
  accountName: string;
  last4: string;
  verified: boolean;
};

/** One request, as its own instructor reads it (SN-API-062). */
export type Withdrawal = {
  id: string;
  amountMinor: number;
  currency: string;
  state: WithdrawalState;
  requestedAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
  payoutReference: string | null;
  payoutMethod: string | null;
  paidAt: string | null;
  failureReason: string | null;
  bank: WithdrawalBank;
};

/** SN-API-063: a saved account. The number is never part of the read. */
export type BankAccount = {
  id: string;
  bankCode: string;
  bankName: string;
  accountName: string;
  last4: string;
  verified: boolean;
  isDefault: boolean;
  createdAt: string;
};

/** SN-API-107 / F32: one row of the finance queue. */
export type FinanceWithdrawal = Withdrawal & {
  instructorProfileId: string;
  instructorSlug: string;
  instructorDisplayName: string;
  /** The instructor's current available figure in the row's currency, derived like F23's. */
  availableMinor: number;
};

/** SN-API-062: one page, with the id the next page starts after. */
export type WithdrawalPage = {
  withdrawals: Withdrawal[];
  nextCursor: string | null;
};

/** SN-API-064: what an instructor sends to save an account. */
export type NewBankAccount = {
  bankCode: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
};

/** SN-API-108: the one decision a request accepts. */
export type WithdrawalDecision = {
  approve: boolean;
  reason: string | null;
};

/** F34: the facts a finance officer records about the transfer the provider made. */
export type PayoutRecord = {
  reference: string;
  method: string;
};
