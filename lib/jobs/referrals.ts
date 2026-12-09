import { getPool } from '@/lib/db';

/**
 * The referral job (SN-FS-REF-001 F05/F12, SN-BR-502, P12-1 §4.5, §4.10, D6, D11).
 *
 * Two steps, in this order: `referral.qualify_pending`, which walks the pending attributions whose
 * referred account is verified and lets `referral.qualify` decide each one against §6; then
 * `referral.scan_signals`, which records §9's four observations. A signal is never a punishment —
 * disqualification is an admin act — so the scan runs after the sweep and changes no state by
 * itself.
 *
 * Like the reconciliation job, the `referral` tables are forced-RLS and the functions have no
 * browser grant, so this connects as the owner through `getPool` rather than through `readAs`.
 */

const MAX_LIMIT = 1000;

export type ReferralSweep =
  | { ok: true; qualified: number; signals: number }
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
    const qualified = await getPool().query<{ qualified: number }>(
      'select referral.qualify_pending($1) as qualified',
      [limit],
    );

    // The scan is a second statement rather than part of the sweep: if it fails, the
    // qualifications already committed stay, and the job reports the failure on the next run.
    const signals = await getPool().query<{ signals: number }>(
      'select referral.scan_signals() as signals',
    );

    return {
      ok: true,
      qualified: Number(qualified.rows[0]?.qualified ?? 0),
      signals: Number(signals.rows[0]?.signals ?? 0),
    };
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
