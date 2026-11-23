import type { QueueApplication, QueueFilter } from '../domain/review';
import type { InstructorRepository } from '../ports/instructor-repository';
import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';

/** SN-API-102's filters; `open` is the default so a reviewer lands on the work, not the history. */
const FILTERS: QueueFilter[] = ['open', 'submitted', 'changes_requested', 'approved', 'rejected', 'all'];

export type ReviewQueueOutcome =
  | { ok: true; applications: QueueApplication[] }
  | { ok: false; field: 'state' | 'limit'; message: string };

/**
 * GET /api/v1/admin/instructors/applications (SN-API-102, SN-FS-IM-F04).
 *
 * Ordered oldest first by the adapter, because F04's "age" is the reviewer's queue discipline: the
 * row that has waited longest is the next one to read.
 */
export async function listReviewQueue(
  actorId: string,
  query: { state?: string | null; limit?: string | null },
  repository: InstructorRepository = postgresInstructorRepository,
): Promise<ReviewQueueOutcome> {
  const state = (query.state ?? 'open') as QueueFilter;
  if (!FILTERS.includes(state)) {
    return {
      ok: false,
      field: 'state',
      message: 'Choose open, submitted, changes_requested, approved, rejected or all.',
    };
  }

  const limit = Number(query.limit ?? 50);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return { ok: false, field: 'limit', message: 'Use 1–100.' };
  }

  return { ok: true, applications: await repository.listApplications(actorId, { state, limit }) };
}
