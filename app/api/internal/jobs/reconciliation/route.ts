import { timingSafeEqual } from 'node:crypto';
import { runReconciliation } from '@/lib/jobs/reconciliation';
import { parseReconciliationQuery } from '@/lib/jobs/reconciliation-query';

export const dynamic = 'force-dynamic';

/**
 * The reconciliation job (SN-FS-PAY-001 §13, P11-7 §4.4, D6).
 *
 * Invoked on a schedule (GitHub Actions, daily) with `Authorization: Bearer $JOBS_SECRET`, exactly as the
 * settlement and email workers are. Without the secret it answers `503`, never `200`, so a misconfigured
 * scheduler is visible rather than silently reconciling nothing. `day` defaults to yesterday in UTC; a
 * `day` or `currency` that is present but wrong is refused `422` rather than replaced with a default, and
 * the function's own refusals (a future day, a malformed currency) arrive as `422` too.
 */

function authorised(request: Request): boolean {
  const secret = process.env.JOBS_SECRET;
  if (!secret) return false;

  const header = request.headers.get('authorization') ?? '';
  const provided = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(request: Request): Promise<Response> {
  if (!process.env.JOBS_SECRET) {
    return Response.json({ error: 'job secret not configured' }, { status: 503 });
  }
  if (!authorised(request)) {
    return Response.json({ error: 'unauthorised' }, { status: 401 });
  }

  const query = parseReconciliationQuery(new URL(request.url).searchParams);
  if (!query.ok) {
    return Response.json({ error: 'invalid_query', field: query.field, message: query.message }, { status: 422 });
  }

  try {
    const outcome = await runReconciliation({ day: query.day, currency: query.currency });
    if (!outcome.ok) {
      return Response.json({ error: outcome.code, message: outcome.message }, { status: 422 });
    }
    return Response.json({ ok: true, day: outcome.day, snapshots: outcome.snapshots });
  } catch (error) {
    console.error(
      '[jobs/reconciliation] run failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return Response.json({ ok: false, error: 'reconciliation_failed' }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  return run(request);
}
