import { getPool } from '@/lib/db';

/**
 * Reads the authoritative account state (SN-FR-017).
 *
 * This runs on the owner connection on purpose: the caller is either a signed-in session being
 * checked after Supabase authenticated it, or a login that has not been resolved to a role yet, so
 * there is no trustworthy `auth.uid()` row scope to lean on. Only the status leaves this function.
 */
export type AccountStatus = 'active' | 'suspended' | 'deactivated';

export async function readAccountStatus(accountId: string): Promise<AccountStatus | null> {
  const result = await getPool().query<{ status: AccountStatus }>(
    `select status::text as status from identity.accounts
     where id = $1 and deleted_at is null`,
    [accountId],
  );
  return result.rows[0]?.status ?? null;
}
