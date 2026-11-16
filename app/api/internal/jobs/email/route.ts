import { timingSafeEqual } from 'node:crypto';
import { dispatchDue } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/**
 * Email worker (SN-ADR-010).
 *
 * Invoked on a schedule (Vercel Cron or any scheduler) with `Authorization: Bearer $JOBS_SECRET`.
 * The endpoint is deliberately not part of the public API surface: without the secret it answers 503,
 * never 200, so a misconfigured scheduler is visible rather than silently doing nothing.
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

  const limitParam = Number(new URL(request.url).searchParams.get('limit') ?? '25');
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(Math.trunc(limitParam), 1), 100) : 25;

  try {
    const summary = await dispatchDue(limit);
    return Response.json({ ok: true, ...summary });
  } catch (error) {
    console.error('[jobs/email] dispatch failed:', error instanceof Error ? error.message : 'unknown error');
    return Response.json({ ok: false, error: 'dispatch_failed' }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  return run(request);
}

export async function POST(request: Request): Promise<Response> {
  return run(request);
}
