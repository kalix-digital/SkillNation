import { Pool, type PoolClient } from 'pg';

/**
 * Database access (SN-SDD-001 s2, s16).
 *
 * DATABASE_URL is server-only and never reaches the client bundle. Reads run inside a transaction
 * with `SET LOCAL ROLE` so the row-level security policies apply to the caller rather than the
 * connection owner; the connection user bypasses RLS, so skipping this step would silently widen
 * access.
 */

let pool: Pool | null = null;

function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }
  return url;
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: connectionString(), max: 5, idleTimeoutMillis: 10_000 });
  }
  return pool;
}

const ROLE_PATTERN = /^[a-z_][a-z0-9_]*$/;

export type ReadScope = 'anon' | 'authenticated';

/**
 * Runs a read as the given database role. `authenticated` additionally needs the caller's subject
 * so `auth.uid()` resolves; that arrives with the identity flow in the next R1 increment.
 */
export async function readAs<T>(
  scope: ReadScope,
  run: (client: PoolClient) => Promise<T>,
  subject?: string,
): Promise<T> {
  const role = scope === 'authenticated' ? 'authenticated' : 'anon';
  if (!ROLE_PATTERN.test(role)) {
    throw new Error('invalid database role');
  }

  const client = await getPool().connect();
  try {
    await client.query('begin');
    await client.query(`set local role ${role}`);
    if (subject) {
      await client.query(`select set_config('request.jwt.claim.sub', $1, true)`, [subject]);
    }
    const result = await run(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
