import { randomUUID } from 'node:crypto';
import type { ApplicationRecord } from '../domain/application';
import type { ReviewDecision } from '../domain/review';
import type { InstructorRepository } from '../ports/instructor-repository';
import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';
import type { ApplicationFields } from './validate-application';
import { isIdentifier } from './ids';

const DECISIONS: ReviewDecision[] = ['approve', 'reject', 'request_changes'];
const REASON_MIN = 10;
const REASON_MAX = 1000;

export type DecideOutcome =
  | { ok: true; application: ApplicationRecord }
  | { ok: false; code: 'validation_failed'; message: string; fields: ApplicationFields }
  | { ok: false; code: 'unauthenticated' | 'forbidden' | 'not_found' | 'invalid_state'; message: string };

/**
 * POST /api/v1/admin/instructors/applications/{id}/decision (SN-API-103, SN-FS-IM-F05).
 *
 * The reason is mandatory for `reject` and `request_changes` and 10–1000 characters when present
 * (SN-MOD-006 §7); `decide_application` enforces the same rules, the capability and the
 * self-decision ban, and this copy only spares the round trip. One correlation ID is generated
 * here and travels into the audit row (SN-MOD-006 §11).
 */
export async function decideApplication(
  actorId: string,
  applicationId: string,
  body: unknown,
  repository: InstructorRepository = postgresInstructorRepository,
): Promise<DecideOutcome> {
  if (!isIdentifier(applicationId)) {
    return { ok: false, code: 'not_found', message: 'That application does not exist.' };
  }

  const { decision, reason } = (body ?? {}) as Record<string, unknown>;
  if (typeof decision !== 'string' || !DECISIONS.includes(decision as ReviewDecision)) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Please correct the highlighted fields.',
      fields: { decision: 'Choose approve, reject or request changes.' },
    };
  }

  const text = typeof reason === 'string' ? reason.trim() : '';
  const fields: ApplicationFields = {};
  if (decision !== 'approve' && text.length < REASON_MIN) {
    fields.reason = 'Give a reason between 10 and 1,000 characters.';
  }
  if (text.length > REASON_MAX) {
    fields.reason = 'Give a reason between 10 and 1,000 characters.';
  }
  if (Object.keys(fields).length > 0) {
    return { ok: false, code: 'validation_failed', message: 'Please correct the highlighted fields.', fields };
  }

  const result = await repository.decide(
    actorId,
    applicationId,
    decision as ReviewDecision,
    text || null,
    randomUUID(),
  );

  switch (result.status) {
    case 'ok':
      return { ok: true, application: result.application };
    case 'validation_failed':
      return {
        ok: false,
        code: 'validation_failed',
        message: 'Please correct the highlighted fields.',
        fields: { [result.field]: 'The review function rejected this field.' },
      };
    case 'forbidden':
      return { ok: false, code: 'forbidden', message: 'Staff access only.' };
    case 'not_found':
      return { ok: false, code: 'not_found', message: 'That application does not exist.' };
    case 'invalid_state':
      return { ok: false, code: 'invalid_state', message: 'That application has already been decided.' };
    default:
      return { ok: false, code: 'unauthenticated', message: 'Sign in to continue.' };
  }
}
