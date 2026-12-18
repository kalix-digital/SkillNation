import { timingSafeEqual } from 'node:crypto';
import { parseJobDay, runDailyAiJobs } from '@/modules/ai';

export const dynamic = 'force-dynamic';

/**
 * Daily AI jobs (P15-2, SN-FS-AIC-F08, SN-FS-AI-F08): expire lots at 12 months and rebuild
 * `ai.usage_daily`. Invoked by the GitHub Actions schedule with `Authorization: Bearer
 * $JOBS_SECRET`, like the settlement worker. Without the secret it answers 503; both steps are
 * idempotent, so a repeated run changes nothing extra.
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
  const raw = new URL(request.url).searchParams.get('day');
  const parsed = parseJobDay(raw);
  if (!parsed.ok) {
    return Response.json({ error: parsed.code, message: parsed.message }, { status: 422 });
  }
  try {
    const outcome = await runDailyAiJobs(parsed.value);
    return Response.json({ ok: true, ...outcome });
  } catch (error) {
    console.error('[jobs/ai] job failed:', error instanceof Error ? error.message : 'unknown error');
    return Response.json({ ok: false, error: 'ai_jobs_failed' }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  return run(request);
}

export async function POST(request: Request): Promise<Response> {
  return run(request);
}
