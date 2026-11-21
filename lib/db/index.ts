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

/**
 * The Supabase pooler has two modes: session (port 5432) holds one database connection per
 * client connection and is capped at ~200 clients, which Vercel's horizontal scaling blows
 * through under load (EMAXCONN). Transaction mode (port 6543) multiplexes many client sessions
 * over a small connection set and accepts thousands of clients. Rewrite a session-mode pooler
 * URL to transaction mode so serverless traffic does not trip the client limit. Direct (non-pooler)
 * hosts are left untouched.
 */
function transactionPoolerUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (!/\.pooler\.supabase\.(co|com)$/i.test(parsed.hostname)) return url;
    if (parsed.port === '6543') return url;
    parsed.port = '6543';
    return parsed.toString();
  } catch {
    return url;
  }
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
  url = transactionPoolerUrl(url);
  const mode = sslMode(url);
  const hosted = /\.supabase\.(co|com)([:/]|$)/i.test(url);

  if (mode === 'verify-full' || mode === 'disable' || (!mode && !hosted)) {
    return { connectionString: url };
  }

  return { connectionString: withoutSslMode(url), ssl: { rejectUnauthorized: false } };
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      ...poolConfig(connectionString()),
      // One connection per serverless instance: Vercel scales horizontally, so a larger pool
      // multiplies into an explosion of connections to the Supabase pooler under load and trips
      // its client limit (the source of the 500s above ~60 concurrent). Serialising DB access
      // per instance keeps the connection count proportional to instance count, not to
      // (instance count x pool size).
      max: 1,
      idleTimeoutMillis: 5_000,
      // Bound the wait for a connection so a saturated pool fails fast and predictably
      // instead of holding a request open until the platform's function timeout.
      connectionTimeoutMillis: 8_000,
      statement_timeout: 10_000,
    });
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

  // Transient connection failures (Supabase pooler dropping a connection under load) must not
  // become 500s: retry the whole transaction with jittered exponential backoff. Only
  // connection-level errors are retried; a statement error inside `run` propagates unchanged.
  //
  // The pooler reports a saturated client limit as SQLSTATE XX000 with an EMAXCONN message
  // ("max client connections reached"). It is genuinely transient: the pooler releases slots as
  // in-flight requests finish, so a retry after a short backoff succeeds where an immediate one
  // would not. XX000 is a general internal-error class, so it is retried only when the message
  // names the connection limit.
  const isMaxConnections = (error: unknown): boolean => {
    const message = error instanceof Error ? error.message : '';
    return /EMAXCONN|max client connections/i.test(message);
  };

  const isTransient = (error: unknown): boolean => {
    const code = (error as { code?: string })?.code;
    if (typeof code === 'string') {
      // 57014 is statement_timeout — do not retry a timed-out statement.
      if (code === '57014') return false;
      if (code === 'XX000') return isMaxConnections(error);
      if (
        /^08/.test(code) ||
        code === '57P01' ||
        code === '53300' ||
        code === 'ECONNRESET' ||
        code === 'ETIMEDOUT' ||
        code === 'ECONNREFUSED'
      ) {
        return true;
      }
    }
    const message = error instanceof Error ? error.message : '';
    return /connection terminated|ECONNRESET|ETIMEDOUT|ECONNREFUSED|timeout exceeded when trying to connect|EMAXCONN|max client connections/i.test(
      message,
    );
  };

  const attempt = async (): Promise<T> => {
    const client = await getPool().connect();
    try {
      await client.query('begin');
      // One round trip for role + subject instead of two, so the RLS preamble costs a single
      // network hop.
      await client.query(
        `select set_config('role', $1, true), set_config('request.jwt.claim.sub', $2, true)`,
        [role, subject ?? null],
      );
      const result = await run(client);
      await client.query('commit');
      return result;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  };

  // Four attempts total: the original plus three retries. Jitter (100 → 800 ms, halved and mixed
  // with a random factor) keeps concurrent requests from stampeding the pooler in lockstep while
  // it is still releasing connections.
  const MAX_ATTEMPTS = 4;
  const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

  for (let attemptNumber = 0; attemptNumber < MAX_ATTEMPTS; attemptNumber += 1) {
    try {
      return await attempt();
    } catch (error) {
      const last = attemptNumber === MAX_ATTEMPTS - 1;
      if (last || !isTransient(error)) throw error;
      const ceiling = Math.min(800, 100 * 2 ** attemptNumber);
      await sleep(ceiling / 2 + Math.random() * (ceiling / 2));
    }
  }

  // Unreachable: the loop returns or throws on its final iteration.
  throw new Error('database read failed after retries');
}
