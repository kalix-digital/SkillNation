import { timingSafeEqual } from 'node:crypto';
import { promoteDueEarnings } from '@/modules/ledger';

export const dynamic = 'force-dynamic';

/**
 * The settlement job (SN-FS-PAY-F26, P11-4 §4.4, D9).
 *
 * Invoked on a schedule (GitHub Actions, hourly) with `Authorization: Bearer $JOBS_SECRET`, exactly as
 * the email worker is. It is deliberately not part of the public API surface: without the secret it
 * answers 503, never 200, so a misconfigured scheduler is visible rather than silently promoting
 * nothing. The `limit` is bounded to 1–500 (D11, default 100) and is refused with 422 rather than
 * clamped, because the function it runs refuses a value outside that range.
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

  const raw = new URL(request.url).searchParams.get('limit');
  // A missing parameter keeps the use case's default; anything else is its own value, so `limit=abc`
  // is refused rather than quietly becoming the default.
  const limit = raw === null ? undefined : Number(raw);

  try {
    const outcome = await promoteDueEarnings({ limit });
    if (!outcome.ok) {
      return Response.json(
        { error: outcome.code, field: outcome.field, message: outcome.message },
        { status: 422 },
      );
    }
    return Response.json({ ok: true, promoted: outcome.value.promoted });
  } catch (error) {
    console.error(
      '[jobs/settlement] promotion failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return Response.json({ ok: false, error: 'promotion_failed' }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  return run(request);
}

export async function POST(request: Request): Promise<Response> {
  return run(request);
}
