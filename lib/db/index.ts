import { Pool, type PoolClient, type PoolConfig } from 'pg';

/**
 * Database access (SN-SDD-001 s2, s16).
 *
 * DATABASE_URL is server-only and never reaches the client bundle. Reads run inside a transaction
 * with `SET LOCAL ROLE` so the row-level security policies apply to the caller rather than the
 * connection owner; the connection user bypasses RLS, so skipping this step would silently widen
 * access.
 */

let pool: Pool | null = null;

/**
 * The connection string, or a clear failure.
 *
 * `DATABASE_URL` is the documented variable (SDD s16). The Vercel Supabase integration, however,
 * installs `POSTGRES_URL` (the Supavisor pooler, which Vercel needs because the direct
 * `db.<ref>.supabase.co` host is IPv6-only) and never `DATABASE_URL`, so it is accepted as a
 * fallback rather than leaving a bare "application error" in production.
 */
function connectionString(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set (POSTGRES_URL may be used instead)');
  }
  return url;
}

function sslMode(url: string): string | null {
  const query = url.indexOf('?');
  if (query === -1) return null;
  for (const pair of url.slice(query + 1).split('&')) {
    const equals = pair.indexOf('=');
    const key = equals === -1 ? pair : pair.slice(0, equals);
    if (key.toLowerCase() === 'sslmode') {
      return (equals === -1 ? '' : pair.slice(equals + 1)).toLowerCase();
    }
  }
  return null;
}

function withoutSslMode(url: string): string {
  const query = url.indexOf('?');
  if (query === -1) return url;
  const params = url
    .slice(query + 1)
    .split('&')
    .filter((pair) => !/^sslmode=/i.test(pair));
  return params.length > 0 ? `${url.slice(0, query)}?${params.join('&')}` : url.slice(0, query);
}

/**
 * Connection options, with TLS settled here rather than left to the connection string.
 *
 * node-postgres 8 resolves `sslmode=require` to `verify-full`, and Supabase presents a
 * certificate chain that Node does not trust, so a Supabase connection string copied from the
 * dashboard fails the handshake with `SELF_SIGNED_CERT_IN_CHAIN` before authentication. Passing
 * `ssl` as an option does not help: the parsed parameter wins. The mode is therefore removed from
 * the string and TLS is configured directly — still encrypted, but without a CA check the server
 * cannot satisfy. A hosted URL carries no mode by default, which would otherwise connect in the
 * clear and put the database password on the wire.
 *
 * `sslmode=verify-full` is honoured untouched, `disable` is left alone, and a local URL keeps its
 * existing behaviour so development against a socket or a local server is unchanged.
 */
function poolConfig(url: string): PoolConfig {
  const mode = sslMode(url);
  const hosted = /\.supabase\.(co|com)([:/]|$)/i.test(url);

  if (mode === 'verify-full' || mode === 'disable' || (!mode && !hosted)) {
    return { connectionString: url };
  }

  return { connectionString: withoutSslMode(url), ssl: { rejectUnauthorized: false } };
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ ...poolConfig(connectionString()), max: 5, idleTimeoutMillis: 10_000 });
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
