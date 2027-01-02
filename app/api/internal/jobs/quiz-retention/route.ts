import { timingSafeEqual } from 'node:crypto';
import { getPool } from '@/lib/db';
import { proctorStorageConfigured, removeProctorPhotos } from '@/lib/quiz/proctor-storage';

export const dynamic = 'force-dynamic';

/**
 * The quiz proctoring retention job (SN-QZ-001 Phase 4 s9, SN-DEC-091): lists due face photos,
 * removes their objects from private storage, then deletes only the photo rows whose objects were
 * removed and all due proctor events. A failed storage call keeps the photo rows and paths so the
 * next run retries them. `Authorization: Bearer $JOBS_SECRET`, like the other internal jobs.
 * Without the secret it answers 503.
 */

type DuePhoto = { photoId: string; storagePath: string };
type PurgeResult = { photos: number; events: number; storagePaths: string[] };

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
    const dueResult = await getPool().query<{ data: DuePhoto[] }>(
      'select assessment.proctoring_due_photos() as data',
    );
    const due = Array.isArray(dueResult.rows[0]?.data) ? dueResult.rows[0]!.data : [];

    let removedIds: string[] = [];
    let storageRemoved = 0;

    if (due.length > 0) {
      if (!proctorStorageConfigured()) {
        // Purge events only; keep every photo row until storage is configured.
        await getPool().query('select assessment.purge_quiz_proctoring($1::uuid[]) as data', [[]]);
        return Response.json(
          { ok: false, error: 'photo_storage_not_configured', photosPending: due.length },
          { status: 503 },
        );
      }
      const removedPaths = await removeProctorPhotos(due.map((photo) => photo.storagePath));
      const removedSet = new Set(removedPaths);
      removedIds = due.filter((photo) => removedSet.has(photo.storagePath)).map((photo) => photo.photoId);
      storageRemoved = removedIds.length;
    }

    const result = await getPool().query<{ data: PurgeResult }>(
      'select assessment.purge_quiz_proctoring($1::uuid[]) as data',
      [removedIds],
    );
    const purged = result.rows[0]?.data ?? { photos: 0, events: 0, storagePaths: [] };
    const photosPending = due.length - removedIds.length;
    const payload = {
      photos: Number(purged.photos ?? 0),
      events: Number(purged.events ?? 0),
      storageRemoved,
      photosPending,
    };

    if (photosPending > 0) {
      return Response.json(
        { ok: false, error: 'photo_delete_failed', ...payload },
        { status: 503 },
      );
    }
    return Response.json({ ok: true, ...payload });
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
