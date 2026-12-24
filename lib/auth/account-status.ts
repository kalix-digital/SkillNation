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

export async function readAccountDateOfBirth(accountId: string): Promise<string | null> {
  const result = await getPool().query<{ date_of_birth: string | null }>(
    `select date_of_birth::text as date_of_birth from ai.account_age
     where account_id = $1`,
    [accountId],
  );
  return result.rows[0]?.date_of_birth ?? null;
}

export async function readAccountRegion(
  accountId: string,
): Promise<{ countryCode: string | null; timezone: string | null }> {
  const result = await getPool().query<{ country_code: string | null; timezone: string | null }>(
    `select country_code::text as country_code, timezone from identity.profiles
     where account_id = $1`,
    [accountId],
  );
  return {
    countryCode: result.rows[0]?.country_code?.trim() ?? null,
    timezone: result.rows[0]?.timezone ?? null,
  };
}

/** Reads which account owns a device fingerprint hash (SN-DEC-057). */
export async function readDeviceBindingAccount(deviceHash: string): Promise<string | null> {
  const result = await getPool().query<{ account_id: string }>(
    `select account_id from identity.device_bindings where device_hash = $1`,
    [deviceHash],
  );
  return result.rows[0]?.account_id ?? null;
}

export async function readAccountEmailVerified(accountId: string): Promise<boolean> {
  const result = await getPool().query<{ email_verified_at: Date | null }>(
    `select email_verified_at from identity.accounts where id = $1 and deleted_at is null`,
    [accountId],
  );
  return result.rows[0]?.email_verified_at != null;
}
