import type {
  BankAccount,
  FinanceWithdrawal,
  NewBankAccount,
  Withdrawal,
  WithdrawalState,
} from '../domain/withdrawals';

/**
 * A refusal the database raised, translated from its message and DETAIL (SN-WDR-001 §4.4, D6).
 * `minimumMinor`, `shortfallMinor` and `availableMinor` come from the function's DETAIL, so the
 * page can state the number that blocked the request instead of a bare code.
 */
export type WithdrawalRefusalCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'instructor_not_approved'
  | 'validation_failed'
  | 'invalid_amount'
  | 'amount_below_minimum'
  | 'insufficient_balance'
  | 'bank_account_unverified'
  | 'currency_required'
  | 'invalid_currency'
  | 'not_found'
  | 'self_decision'
  | 'already_decided'
  | 'reason_required'
  | 'approval_required'
  | 'not_payable'
  | 'invalid_reference'
  | 'invalid_method'
  | 'bank_encryption_unavailable';

export type WithdrawalRefusal = {
  refused: WithdrawalRefusalCode;
  detail?: string;
  minimumMinor?: number;
  shortfallMinor?: number;
  availableMinor?: number;
};

export function isWithdrawalRefusal(value: unknown): value is WithdrawalRefusal {
  return typeof value === 'object' && value !== null && 'refused' in value;
}

export type WithdrawalQuery = { limit: number; before: string | null };

export type QueueQuery = { state: WithdrawalState | null; limit: number };

/** Persistence port (SN-SDD-001 §4). Every write goes through a guarded function, never DML. */
export interface WithdrawalRepository {
  /** F30/F31: reserves the amount the function re-derives, and returns the row it created. */
  request(
    actorId: string,
    input: { amountMinor: number; currency: string | null; bankAccountId: string },
  ): Promise<Withdrawal | WithdrawalRefusal>;
  /** SN-API-062: the caller's own rows, newest first. */
  list(actorId: string, query: WithdrawalQuery): Promise<Withdrawal[] | WithdrawalRefusal>;
  /** SN-UIS-001 §7: the console's smallest withdrawal, so the form can state it (D5). */
  minimum(actorId: string): Promise<number | WithdrawalRefusal>;
  /** SN-API-063: the caller's saved accounts. */
  bankAccounts(actorId: string): Promise<BankAccount[] | WithdrawalRefusal>;
  /**
   * SN-API-064: stores an account unverified, encrypted with the server-only key (D9). The key is
   * passed in rather than read here so the use case can refuse a missing one before any write.
   */
  addBankAccount(
    actorId: string,
    input: NewBankAccount & { encryptionKey: string },
  ): Promise<BankAccount | WithdrawalRefusal>;
  /** SN-API-107 / F32: the finance queue. */
  financeQueue(actorId: string, query: QueueQuery): Promise<FinanceWithdrawal[] | WithdrawalRefusal>;
  /** SN-API-108 / F33: approve or reject, once. */
  decide(
    actorId: string,
    id: string,
    approve: boolean,
    reason: string | null,
  ): Promise<{ id: string; state: WithdrawalState } | WithdrawalRefusal>;
  /** F34: records the payout, its debit entry and the earnings it covers. */
  recordPayout(
    actorId: string,
    id: string,
    reference: string,
    method: string,
  ): Promise<{ id: string; entryId: string | null } | WithdrawalRefusal>;
  /** F35: releases the reservation and stores the reason. */
  failPayout(
    actorId: string,
    id: string,
    reason: string,
  ): Promise<{ id: string; state: WithdrawalState } | WithdrawalRefusal>;
}
