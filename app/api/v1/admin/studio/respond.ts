import { fail } from '@/lib/http/response';
import type { StudioResult } from '@/modules/studio';

/** Failure mapping for the Admin Studio routes (SN-API-184/185). */
export function adminStudioFailure<T>(result: StudioResult<T>): Response | null {
  if (result.ok) return null;
  const message = result.message ?? 'The request could not be completed.';
  switch (result.code) {
    case 'not_found':
      return fail(404, 'not_found', message);
    case 'forbidden':
    case 'unauthenticated':
      return fail(403, 'forbidden', 'Administrator access only.');
    case 'conflict':
      return fail(409, 'conflict', message);
    default:
      return fail(422, 'validation_failed', message);
  }
}
