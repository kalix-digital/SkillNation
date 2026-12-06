import { getPool, readAs } from '@/lib/db';
import type { EarningLine, EarningState, InstructorBalance } from '../domain/ledger';
import type { BalanceResult, EarningsResult, LedgerFailure, LedgerRepository } from '../ports/ledger-repository';

type BalanceRow = {
  currency: string;
  posted_minor: string;
  pending_minor: string;
  reserved_minor: string;
  available_minor: string;
};

type EarningRow = {
  sequence: string;
  earned_at: Date;
  course_title: string;
  gross_minor: string;
  commission_minor: string;
  net_minor: string;
  commission_rate_bps: number;
  state: EarningState;
  available_at: Date | null;
  currency: string;
};

/**
 * `42501 unauthenticated` is the only refusal these reads raise; everything else is a real fault
 * and is rethrown so the route answers 500 rather than an empty balance.
 */
function mapFailure(error: unknown): LedgerFailure {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : '';
  if (code === '42501' || message.includes('unauthenticated')) {
    return { status: 'unauthenticated' };
  }
  throw error;
}

function isFailure(value: unknown): value is LedgerFailure {
  return typeof value === 'object' && value !== null && 'status' in value;
}

export const postgresLedgerRepository: LedgerRepository = {
  async myBalance(actorId: string): Promise<BalanceResult> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<BalanceRow>(
            `select currency, posted_minor, pending_minor, reserved_minor, available_minor
               from ledger.instructor_balance()`,
          );
          return result.rows.map<InstructorBalance>((row) => ({
            currency: row.currency,
            postedMinor: Number(row.posted_minor),
            pendingMinor: Number(row.pending_minor),
            reservedMinor: Number(row.reserved_minor),
            availableMinor: Number(row.available_minor),
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapFailure(error);
    }
  },

  async myEarnings(
    actorId: string,
    query: { limit: number; beforeSequence: string | null },
  ): Promise<EarningsResult> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<EarningRow>(
            `select sequence, earned_at, course_title, gross_minor, commission_minor, net_minor,
                    commission_rate_bps, state, available_at, currency
               from ledger.instructor_earnings($1::int, $2::bigint)`,
            [query.limit, query.beforeSequence],
          );
          return result.rows.map<EarningLine>((row) => ({
            sequence: String(row.sequence),
            earnedAt: row.earned_at.toISOString(),
            courseTitle: row.course_title,
            grossMinor: Number(row.gross_minor),
            commissionMinor: Number(row.commission_minor),
            netMinor: Number(row.net_minor),
            commissionRateBps: Number(row.commission_rate_bps),
            state: row.state,
            availableAt: row.available_at ? row.available_at.toISOString() : null,
            currency: row.currency,
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapFailure(error);
    }
  },

  async promoteDueEarnings(limit: number): Promise<number> {
    // The ledger tables are forced-RLS and closed to `authenticated` and `anon` (P11-3's D1, S1), so
    // this is the one path that does not run through `readAs`: the job connects as the owner, which
    // `ledger.promote_earnings` is `SECURITY DEFINER` for. The function's own transaction is the
    // batch (§4.3); this wrapper adds none, so a crash still rolls the whole batch back.
    const result = await getPool().query<{ promoted: number }>(
      'select ledger.promote_earnings($1::int) as promoted',
      [limit],
    );
    return Number(result.rows[0]?.promoted ?? 0);
  },
};

export { isFailure };
