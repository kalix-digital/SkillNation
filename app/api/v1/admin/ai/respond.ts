import { fail } from '@/lib/http/response';
import type { AiResult } from '@/modules/ai';

export function aiFailure<T>(result: AiResult<T>): Response | null {
  if (result.ok) return null;
  switch (result.code) {
    case 'not_found':
      return fail(404, 'not_found', result.message ?? 'That AI record does not exist.');
    case 'conflict':
      return fail(409, 'conflict', result.message ?? 'That AI record already exists.');
    case 'invalid_state':
      return fail(409, 'invalid_state', result.message ?? 'That action is not allowed in this state.');
    case 'forbidden':
      return fail(403, 'forbidden', result.message ?? 'Staff access only.');
    case 'feature_disabled':
      return fail(404, 'not_found', result.message ?? 'SkillNation AI is not available.');
    default:
      return fail(
        422,
        'validation_failed',
        result.message ?? 'Please correct the request.',
        result.fields ?? {},
      );
  }
}
