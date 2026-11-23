import { randomUUID } from 'node:crypto';
import type { InstructorRepository } from '../ports/instructor-repository';
import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';
import type { ApplicationFields } from './validate-application';
import { isIdentifier } from './ids';

const REASON_MIN = 10;
const REASON_MAX = 1000;

export type RevokeOutcome =
  | { ok: true; coursesUnlisted: number }
  | { ok: false; code: 'validation_failed'; message: string; fields: ApplicationFields }
  | { ok: false; code: 'unauthenticated' | 'forbidden' | 'not_found' | 'invalid_state'; message: string };

/**
 * POST /api/v1/admin/instructors/{accountId}/revoke (SN-FS-IM-F12, SN-API-103 family).
 *
 * The reason is mandatory (10–1000 characters) and `revoke_instructor` carries the rest: admin-only
 * capability, status change, courses unlisted, entitlements untouched (SN-BR-206) and the audit row
 * with the affected course count.
 */
export async function revokeInstructor(
  actorId: string,
  accountId: string,
  body: unknown,
  repository: InstructorRepository = postgresInstructorRepository,
): Promise<RevokeOutcome> {
  if (!isIdentifier(accountId)) {
    return { ok: false, code: 'not_found', message: 'That instructor does not exist.' };
  }

  const { reason } = (body ?? {}) as Record<string, unknown>;
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (text.length < REASON_MIN || text.length > REASON_MAX) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Please correct the highlighted fields.',
      fields: { reason: 'Give a reason between 10 and 1,000 characters.' },
    };
  }

  const result = await repository.revoke(actorId, accountId, text, randomUUID());

  switch (result.status) {
    case 'ok':
      return { ok: true, coursesUnlisted: result.coursesUnlisted };
    case 'validation_failed':
      return {
        ok: false,
        code: 'validation_failed',
        message: 'Please correct the highlighted fields.',
        fields: { [result.field]: 'The review function rejected this field.' },
      };
    case 'forbidden':
      return { ok: false, code: 'forbidden', message: 'Only an administrator can revoke an instructor.' };
    case 'not_found':
      return { ok: false, code: 'not_found', message: 'No instructor profile for that account.' };
    case 'invalid_state':
      return { ok: false, code: 'invalid_state', message: 'That instructor is not currently approved.' };
    default:
      return { ok: false, code: 'unauthenticated', message: 'Sign in to continue.' };
  }
}
