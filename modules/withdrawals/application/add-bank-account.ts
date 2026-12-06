import type { BankAccount, NewBankAccount } from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failure, failureFrom, type WithdrawalOutcome } from './failure';

const BANK_CODE = /^[0-9A-Za-z_-]{2,20}$/;
const ACCOUNT_NUMBER = /^\d{10}$/;

export type AddBankAccountInput = NewBankAccount;

export function readAddBankAccountInput(
  body: unknown,
): { ok: true; value: AddBankAccountInput } | { ok: false; fields: Record<string, string> } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Send a JSON object.' } };
  }

  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

  const bankCode = text(input.bankCode);
  const bankName = text(input.bankName);
  const accountName = text(input.accountName);
  const accountNumber = text(input.accountNumber).replace(/\s+/g, '');

  if (!BANK_CODE.test(bankCode)) fields.bankCode = 'Send the bank code.';
  if (bankName.length < 2 || bankName.length > 80) fields.bankName = 'Send the bank name.';
  if (accountName.length < 2 || accountName.length > 80) {
    fields.accountName = 'Send the account name as the bank holds it.';
  }
  if (!ACCOUNT_NUMBER.test(accountNumber)) fields.accountNumber = 'Send the 10-digit account number.';

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { bankCode, bankName, accountName, accountNumber } };
}

/**
 * POST /api/v1/instructor/bank-accounts (SN-API-064).
 *
 * An account is stored **unverified** — finance verifies it in the queue, which is also where
 * SN-BR-608's name check happens (D7). The number is encrypted with the server-only key; when that
 * key is missing the route answers `503 bank_encryption_unavailable` and writes nothing, rather than
 * storing a number in plaintext (D9).
 */
export async function addBankAccount(
  actorId: string,
  body: unknown,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
  encryptionKey: string | null = (process.env.BANK_ACCOUNT_ENCRYPTION_KEY ?? '').trim() || null,
): Promise<WithdrawalOutcome<BankAccount>> {
  if (!encryptionKey) return failure('bank_encryption_unavailable');

  const input = readAddBankAccountInput(body);
  if (!input.ok) {
    return failure('validation_failed', {
      message: 'Please correct the request.',
      fields: input.fields,
    });
  }

  const result = await repository.addBankAccount(actorId, {
    ...input.value,
    encryptionKey,
  });
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
