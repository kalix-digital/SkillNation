import { timingSafeEqual } from 'node:crypto';
import { getPool } from '@/lib/db';
import { removeProctorPhotos } from '@/lib/quiz/proctor-storage';

export const dynamic = 'force-dynamic';

/**
 * The quiz proctoring retention job (SN-QZ-001 Phase 4 s9): deletes face photos past their
 * `delete_after` and proctor events past the retention window, then removes the photo objects
 * from private storage. `Authorization: Bearer $JOBS_SECRET`, like the other internal jobs.
 * Without the secret it answers 503.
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

  try {
    const result = await getPool().query<{ data: { photos: number; events: number; storagePaths: string[] } }>(
      'select assessment.purge_quiz_proctoring() as data',
    );
    const purged = result.rows[0]?.data ?? { photos: 0, events: 0, storagePaths: [] };
    const paths = Array.isArray(purged.storagePaths) ? purged.storagePaths : [];
    const removed = await removeProctorPhotos(paths);
    return Response.json({
      ok: true,
      photos: Number(purged.photos ?? 0),
      events: Number(purged.events ?? 0),
      storageRemoved: removed,
    });
  } catch (error) {
    console.error(
      '[jobs/quiz-retention] purge failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return Response.json({ ok: false, error: 'quiz_retention_failed' }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  return run(request);
}

export async function POST(request: Request): Promise<Response> {
  return run(request);
}
