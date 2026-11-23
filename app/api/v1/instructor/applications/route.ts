import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { applyAsInstructor } from '@/modules/instructor';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/instructor/applications (SN-API-040, SN-FS-IM-F01/F02/F13).
 *
 * The verified-address gate is checked here for the useful code; `submit_application` enforces the
 * same rule, so skipping this route cannot get around it.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to apply.');

    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address before applying.');
    }

    const outcome = await applyAsInstructor(actor.id, body);
    if (!outcome.ok) {
      switch (outcome.code) {
        case 'validation_failed':
          return fail(422, 'validation_failed', outcome.message, outcome.fields);
        case 'email_unverified':
          return fail(403, 'email_verification_required', outcome.message);
        case 'account_inactive':
          return fail(403, 'account_inactive', outcome.message);
        case 'instructor_revoked':
          return fail(403, 'instructor_revoked', outcome.message);
        case 'already_instructor':
          return fail(
            409,
            'already_instructor',
            outcome.message,
            outcome.profileSlug ? { profileSlug: outcome.profileSlug } : {},
          );
        case 'application_open':
          return fail(409, 'application_open', outcome.message);
        case 'cooling_period':
          return fail(
            403,
            'cooling_period',
            outcome.message,
            outcome.reapplyAfter ? { reapplyAfter: outcome.reapplyAfter } : {},
          );
        case 'unauthenticated':
          return fail(401, 'unauthenticated', outcome.message);
      }
    }

    return Response.json(
      {
        data: {
          id: outcome.application.id,
          revision: outcome.application.revision,
          state: outcome.application.state,
          submittedAt: outcome.application.submittedAt,
        },
      },
      { status: 201 },
    );
  } catch {
    return serverError();
  }
}
