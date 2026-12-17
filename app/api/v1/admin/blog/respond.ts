import { fail } from '@/lib/http/response';
import type { BlogResult } from '@/modules/blog';

export function blogFailure<T>(result: BlogResult<T>): Response | null {
  if (result.ok) return null;
  switch (result.code) {
    case 'not_found':
      return fail(404, 'not_found', result.message ?? 'That blog post does not exist.');
    case 'conflict':
      return fail(409, 'conflict', result.message ?? 'That blog post already exists.');
    case 'invalid_state':
      return fail(409, 'invalid_state', result.message ?? 'That action is not allowed in this state.');
    case 'forbidden':
      return fail(403, 'forbidden', result.message ?? 'Content Manager or Administrator access only.');
    case 'unavailable':
      return fail(503, 'media_unavailable', result.message ?? 'Uploads are not available right now.');
    default:
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.', result.fields ?? {});
  }
}
