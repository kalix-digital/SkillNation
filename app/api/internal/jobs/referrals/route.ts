import { timingSafeEqual } from 'node:crypto';
import { qualifyPendingReferrals } from '@/lib/jobs/referrals';

export const dynamic = 'force-dynamic';

/**
 * The referral qualification job (SN-FS-REF-001 F05, SN-BR-502, P12-1 §4.5, D6).
 *
 * Invoked on a schedule (GitHub Actions, daily) with `Authorization: Bearer $JOBS_SECRET`, exactly as
 * the settlement and reconciliation workers are. Without the secret it answers `503`, never `200`, so a
 * misconfigured scheduler is visible rather than silently qualifying nothing. `limit` defaults to 200
 * and is refused `422` outside 1–1000 rather than replaced, because the function it runs refuses it too.
 */

const DEFAULT_LIMIT = 200;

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

  const raw = new URL(request.url).searchParams.get('limit');
  // A missing parameter keeps the default; anything else is its own value, so `limit=abc` is refused
  // rather than quietly becoming the default.
  const limit = raw === null ? DEFAULT_LIMIT : Number(raw);

  try {
    const outcome = await qualifyPendingReferrals(limit);
    if (!outcome.ok) {
      return Response.json(
        { error: outcome.code, field: 'limit', message: outcome.message },
        { status: 422 },
      );
    }
    return Response.json({ ok: true, qualified: outcome.qualified, signals: outcome.signals });
  } catch (error) {
    console.error(
      '[jobs/referrals] qualification failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return Response.json({ ok: false, error: 'referral_qualification_failed' }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  return run(request);
}

export async function POST(request: Request): Promise<Response> {
  return run(request);
}
