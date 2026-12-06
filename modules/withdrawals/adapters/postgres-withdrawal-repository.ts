import { readAs } from '@/lib/db';
import type {
  BankAccount,
  FinanceWithdrawal,
  NewBankAccount,
  Withdrawal,
  WithdrawalState,
} from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type QueueQuery,
  type WithdrawalQuery,
  type WithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';

type WithdrawalRow = {
  id: string;
  requested_at: Date;
  state: WithdrawalState;
  amount_minor: string;
  currency: string;
  bank_name: string;
  account_name: string;
  account_last4: string;
  bank_verified: boolean;
  decided_at: Date | null;
  decision_reason: string | null;
  payout_reference: string | null;
  payout_method: string | null;
  paid_at: Date | null;
  failure_reason: string | null;
};

type BankAccountRow = {
  id: string;
  bank_code: string;
  bank_name: string;
  account_name: string;
  account_number_last4: string;
  verified_at: Date | null;
  is_default: boolean;
  created_at: Date;
};

type FinanceRow = WithdrawalRow & {
  instructor_profile_id: string;
  instructor_slug: string;
  instructor_display_name: string | null;
  available_minor: string;
};

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function toWithdrawal(row: WithdrawalRow): Withdrawal {
  return {
    id: row.id,
    amountMinor: Number(row.amount_minor),
    currency: row.currency.trim(),
    state: row.state,
    requestedAt: row.requested_at.toISOString(),
    decidedAt: iso(row.decided_at),
    decisionReason: row.decision_reason,
    payoutReference: row.payout_reference,
    payoutMethod: row.payout_method,
    paidAt: iso(row.paid_at),
    failureReason: row.failure_reason,
    bank: {
      bankName: row.bank_name,
      accountName: row.account_name,
      last4: row.account_last4.trim(),
      verified: row.bank_verified,
    },
  };
}

function toBankAccount(row: BankAccountRow): BankAccount {
  return {
    id: row.id,
    bankCode: row.bank_code,
    bankName: row.bank_name,
    accountName: row.account_name,
    last4: row.account_number_last4.trim(),
    verified: row.verified_at !== null,
    isDefault: row.is_default,
    createdAt: row.created_at.toISOString(),
  };
}

function toFinanceWithdrawal(row: FinanceRow): FinanceWithdrawal {
  return {
    ...toWithdrawal(row),
    instructorProfileId: row.instructor_profile_id,
    instructorSlug: row.instructor_slug,
    instructorDisplayName: row.instructor_display_name ?? 'Instructor',
    availableMinor: Number(row.available_minor),
  };
}

/** The functions' DETAIL is a small JSON object with the number that blocked the caller (D6). */
function detailFacts(detail: string | undefined): Pick<
  WithdrawalRefusal,
  'minimumMinor' | 'shortfallMinor' | 'availableMinor'
> {
  if (!detail) return {};
  try {
    const parsed = JSON.parse(detail) as Record<string, unknown>;
    const number = (value: unknown): number | undefined =>
      typeof value === 'number' ? value : undefined;
    return {
      minimumMinor: number(parsed.minimumMinor),
      shortfallMinor: number(parsed.shortfallMinor),
      availableMinor: number(parsed.availableMinor),
    };
  } catch {
    return {};
  }
}

/**
 * Turns the guarded functions' exceptions into cases. Every rule is its own message with 22023,
 * 42501, 23505, 23514 or P0002; pg surfaces all of them as a DatabaseError, so the message is what
 * identifies the rule — checked before the SQLSTATE catch-all, because a `self_decision` and a
 * `bank_account_unverified` are both 42501.
 */
function mapRefusal(error: unknown): WithdrawalRefusal {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : '';
  const detail = (error as { detail?: string })?.detail;
  const has = (needle: string): boolean => message.includes(needle);

  if (has('unauthenticated')) return { refused: 'unauthenticated' };
  if (has('instructor_profile_required')) return { refused: 'instructor_not_approved' };
  if (has('forbidden')) return { refused: 'forbidden' };
  if (has('self_decision')) return { refused: 'self_decision' };
  if (has('already_decided')) return { refused: 'already_decided', detail };
  if (has('reason_required')) return { refused: 'reason_required' };
  if (has('approval_required')) return { refused: 'approval_required' };
  if (has('not_payable')) return { refused: 'not_payable', detail };
  if (has('invalid_reference')) return { refused: 'invalid_reference' };
  if (has('invalid_method')) return { refused: 'invalid_method' };
  if (has('bank_account_unverified')) return { refused: 'bank_account_unverified' };
  if (has('invalid_amount')) return { refused: 'invalid_amount' };
  if (has('amount_below_minimum')) {
    return { refused: 'amount_below_minimum', ...detailFacts(detail) };
  }
  if (has('insufficient_balance')) {
    return { refused: 'insufficient_balance', ...detailFacts(detail) };
  }
  if (has('currency_required')) return { refused: 'currency_required' };
  if (has('invalid_currency')) return { refused: 'invalid_currency', detail };
  if (has('invalid_limit')) return { refused: 'validation_failed', detail: 'limit' };
  if (has('not_found') || code === 'P0002') return { refused: 'not_found' };
  if (code === '42501') return { refused: 'forbidden' };

  throw error;
}

export const postgresWithdrawalRepository: WithdrawalRepository = {
  async request(actorId, input): Promise<Withdrawal | WithdrawalRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const created = await client.query<{ id: string }>(
            `select ledger.request_withdrawal($1::bigint, $2::uuid, $3::char(3)) as id`,
            [input.amountMinor, input.bankAccountId, input.currency],
          );
          const id = created.rows[0]?.id;
          if (!id) throw new Error('request_withdrawal returned no id');

          // The table is closed to every browser role, so the created row is read back through the
          // guarded read the history uses (slice E's `ledger.my_withdrawals`).
          const row = await client.query<WithdrawalRow>(
            `select * from ledger.my_withdrawals(1, null, $1::uuid)`,
            [id],
          );
          const withdrawal = row.rows[0];
          if (!withdrawal) throw new Error('my_withdrawals returned no row');
          return toWithdrawal(withdrawal);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async list(actorId: string, query: WithdrawalQuery): Promise<Withdrawal[] | WithdrawalRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<WithdrawalRow>(
            `select * from ledger.my_withdrawals($1::int, $2::uuid)`,
            [query.limit, query.before],
          );
          return result.rows.map(toWithdrawal);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async minimum(actorId: string): Promise<number | WithdrawalRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ min_withdrawal_minor: string }>(
            `select min_withdrawal_minor from ledger.withdrawal_policy()`,
          );
          return Number(result.rows[0]?.min_withdrawal_minor ?? 0);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async bankAccounts(actorId: string): Promise<BankAccount[] | WithdrawalRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<BankAccountRow>(
            `select id, bank_code, bank_name, account_name, account_number_last4, verified_at,
                    is_default, created_at
               from instructor.bank_accounts
              where instructor_profile_id = (
                select id from instructor.instructor_profiles where account_id = $1
              )
              order by is_default desc, created_at`,
            [actorId],
          );
          return result.rows.map(toBankAccount);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async addBankAccount(
    actorId: string,
    input: NewBankAccount & { encryptionKey: string },
  ): Promise<BankAccount | WithdrawalRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          // D9: the number is stored encrypted with the server-only key, never in plaintext. The
          // first account becomes the default so the form has something selected.
          const result = await client.query<BankAccountRow>(
            `insert into instructor.bank_accounts
               (instructor_profile_id, bank_code, bank_name, account_number_enc,
                account_number_last4, account_name, is_default)
             values (
               (select id from instructor.instructor_profiles where account_id = $1),
               $2, $3, pgp_sym_encrypt($4, $5), right($4, 4), $6,
               not exists (
                 select 1 from instructor.bank_accounts b
                  where b.instructor_profile_id = (
                    select id from instructor.instructor_profiles where account_id = $1
                  )
               )
             )
             returning id, bank_code, bank_name, account_name, account_number_last4,
                       verified_at, is_default, created_at`,
            [
              actorId,
              input.bankCode,
              input.bankName,
              input.accountNumber,
              input.encryptionKey,
              input.accountName,
            ],
          );
          const row = result.rows[0];
          if (!row) throw new Error('bank account insert returned no row');
          return toBankAccount(row);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async financeQueue(
    actorId: string,
    query: QueueQuery,
  ): Promise<FinanceWithdrawal[] | WithdrawalRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<FinanceRow>(
            `select * from ledger.finance_withdrawals($1::ledger.withdrawal_state, $2::int)`,
            [query.state, query.limit],
          );
          return result.rows.map(toFinanceWithdrawal);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async decide(actorId, id, approve, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ state: WithdrawalState }>(
            `select ledger.decide_withdrawal($1::uuid, $2::boolean, $3::text) as state`,
            [id, approve, reason],
          );
          const state = result.rows[0]?.state;
          if (!state) throw new Error('decide_withdrawal returned no state');
          return { id, state };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async recordPayout(actorId, id, reference, method) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          // A replay against a paid row answers null, which is the recording's idempotency (S10).
          const result = await client.query<{ entry_id: string | null }>(
            `select ledger.record_payout($1::uuid, $2::text, $3::text) as entry_id`,
            [id, reference, method],
          );
          return { id, entryId: result.rows[0]?.entry_id ?? null };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async failPayout(actorId, id, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ state: WithdrawalState }>(
            `select ledger.fail_payout($1::uuid, $2::text) as state`,
            [id, reason],
          );
          const state = result.rows[0]?.state;
          if (!state) throw new Error('fail_payout returned no state');
          return { id, state };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },
};

export { isWithdrawalRefusal };
