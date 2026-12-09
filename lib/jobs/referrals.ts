import { getPool } from '@/lib/db';

/**
 * The referral qualification job (SN-FS-REF-001 F05, SN-BR-502, P12-1 §4.5, D6).
 *
 * The granular work is `referral.qualify_pending`, which walks the pending attributions whose referred
 * account is verified and lets `referral.qualify` decide each one against §6's conditions. This module
 * only validates the page bound the function enforces (1–1000) before the query runs, so a mistyped
 * `limit` is a `422` from the route rather than a database error reported as a fault.
 *
 * Like the reconciliation job, the `referral` tables are forced-RLS and the function has no browser
 * grant, so this connects as the owner through `getPool` rather than through `readAs`.
 */

const MAX_LIMIT = 1000;

export type ReferralSweep =
  | { ok: true; qualified: number }
  | { ok: false; code: 'invalid_limit'; message: string };

export async function qualifyPendingReferrals(limit: number): Promise<ReferralSweep> {
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return {
      ok: false,
      code: 'invalid_limit',
      message: `Use 1–${MAX_LIMIT}.`,
    };
  }

  try {
    const result = await getPool().query<{ qualified: number }>(
      'select referral.qualify_pending($1) as qualified',
      [limit],
    );

    return { ok: true, qualified: Number(result.rows[0]?.qualified ?? 0) };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === '22023') {
      return {
        ok: false,
        code: 'invalid_limit',
        message: (error as { detail?: string }).detail ?? 'refused',
      };
    }
    throw error;
  }
}
