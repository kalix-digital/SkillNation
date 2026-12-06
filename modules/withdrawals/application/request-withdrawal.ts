import type { Withdrawal } from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failure, failureFrom, type WithdrawalOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURRENCY = /^[A-Za-z]{3}$/;

export type RequestWithdrawalInput = {
  amountMinor: number;
  currency: string | null;
  bankAccountId: string;
};

/**
 * SN-API-061 §4.7's body: `{ amount: { amount, currency }, bankAccountId }`. The amount is minor
 * units (SN-ADR-016) and never a computed figure the client invents — the function re-derives the
 * ceiling inside its own transaction (D3, SN-BR-602), so validation here is shape only.
 */
export function readRequestWithdrawalInput(
  body: unknown,
): { ok: true; value: RequestWithdrawalInput } | { ok: false; fields: Record<string, string> } {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Send a JSON object.' } };
  }

  const input = body as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const money = input.amount;
  const amount =
    typeof money === 'object' && money !== null
      ? (money as Record<string, unknown>).amount
      : undefined;
  const currency =
    typeof money === 'object' && money !== null
      ? (money as Record<string, unknown>).currency
      : undefined;

  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
    fields.amount = 'Send a positive whole amount in minor units.';
  }

  let normalisedCurrency: string | null = null;
  if (currency !== undefined && currency !== null) {
    if (typeof currency !== 'string' || !CURRENCY.test(currency.trim())) {
      fields.currency = 'Send a three-letter currency code.';
    } else {
      normalisedCurrency = currency.trim().toUpperCase();
    }
  }

  const bankAccountId = typeof input.bankAccountId === 'string' ? input.bankAccountId.trim() : '';
  if (!UUID.test(bankAccountId)) fields.bankAccountId = 'Choose a bank account.';

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    value: { amountMinor: amount as number, currency: normalisedCurrency, bankAccountId },
  };
}

/**
 * POST /api/v1/instructor/withdrawals (SN-API-061, SN-FS-PAY-001 F30/F31).
 *
 * The request reserves the amount the instant it is made; the row it returns is read back through
 * the guarded read, so the response carries the database's own figure and state rather than the
 * caller's.
 */
export async function requestWithdrawal(
  actorId: string,
  body: unknown,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<Withdrawal>> {
  const input = readRequestWithdrawalInput(body);
  if (!input.ok) {
    return failure('validation_failed', {
      message: 'Please correct the request.',
      fields: input.fields,
    });
  }

  const result = await repository.request(actorId, input.value);
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
