import type { ApplicationRecord } from '../domain/application';
import type { InstructorRepository } from '../ports/instructor-repository';
import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';
import { readApplicationPayload, type ApplicationFields } from './validate-application';

/**
 * POST /api/v1/instructor/applications (SN-API-040, SN-FS-IM-F01/F02/F13).
 *
 * One endpoint covers both writes: `submit_application` when the account has nothing open and
 * `resubmit_application` when a `changes_requested` row is waiting, because F02 makes the open row
 * the only thing an applicant may change. The adapter picks the function from the row itself.
 */
export type ApplyOutcome =
  | { ok: true; application: ApplicationRecord }
  | { ok: false; code: 'validation_failed'; message: string; fields: ApplicationFields }
  | { ok: false; code: 'unauthenticated'; message: string }
  | { ok: false; code: 'email_unverified'; message: string }
  | { ok: false; code: 'account_inactive'; message: string }
  | { ok: false; code: 'instructor_revoked'; message: string }
  | { ok: false; code: 'already_instructor'; message: string; profileSlug: string | null }
  | { ok: false; code: 'application_open'; message: string }
  | { ok: false; code: 'cooling_period'; message: string; reapplyAfter: string | null };

export async function applyAsInstructor(
  accountId: string,
  body: unknown,
  repository: InstructorRepository = postgresInstructorRepository,
): Promise<ApplyOutcome> {
  const parsed = readApplicationPayload(body);
  if (!parsed.ok) {
    return {
      ok: false,
      code: 'validation_failed',
      message: 'Please correct the highlighted fields.',
      fields: parsed.fields,
    };
  }

  const result = await repository.submit(accountId, parsed.payload);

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
    case 'email_unverified':
      return { ok: false, code: 'email_unverified', message: 'Verify your email address before applying.' };
    case 'account_inactive':
      return { ok: false, code: 'account_inactive', message: 'This account cannot apply. Contact support.' };
    case 'instructor_revoked':
      return {
        ok: false,
        code: 'instructor_revoked',
        message: 'A revoked instructor cannot reapply. Contact support.',
      };
    case 'already_instructor':
      return {
        ok: false,
        code: 'already_instructor',
        message: 'You are already an approved instructor.',
        profileSlug: result.profileSlug,
      };
    case 'application_open':
      return {
        ok: false,
        code: 'application_open',
        message: 'You already have an application with the review team.',
      };
    case 'cooling_period':
      return {
        ok: false,
        code: 'cooling_period',
        message: 'You can apply again once the cooling period after your last decision ends.',
        reapplyAfter: result.reapplyAfter,
      };
    default:
      return { ok: false, code: 'unauthenticated', message: 'Sign in to apply.' };
  }
}
