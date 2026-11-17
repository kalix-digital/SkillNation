import { NextResponse, after } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { fail, serverError } from '@/lib/http/response';
import { enrolInCourse } from '@/modules/enrolment';
import { dispatchDue } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/** POST /api/v1/courses/{slug}/enrol (SN-API-020). Empty body; idempotent for repeat calls. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to enrol.');

    // PRD US-02 / SN-MOD-002 s2: enrolment is a protected action, so the address must be verified.
    // The database enforces the same rule, this check just answers with the useful code.
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address before enrolling.');
    }

    const outcome = await enrolInCourse(actor.id, slug);
    if (!outcome.ok) {
      switch (outcome.code) {
        case 'course_not_found':
          return fail(404, 'course_not_found', 'That course does not exist.');
        case 'course_not_published':
          return fail(409, 'course_not_published', 'This course is not open for enrolment yet.');
        case 'account_inactive':
          return fail(403, 'account_inactive', 'This account cannot enrol. Contact support.');
        case 'email_unverified':
          return fail(403, 'email_verification_required', 'Verify your email address before enrolling.');
        case 'unauthenticated':
          return fail(401, 'unauthenticated', 'Sign in to enrol.');
        default:
          return fail(403, 'entitlement_required', 'This course needs to be purchased before you can enrol.');
      }
    }

    if (!outcome.alreadyEnrolled) {
      // The receipt is already queued in the enrolment transaction, so delivery can happen after the
      // response (SN-ADR-010). The scheduled worker is the retry path, not the only path.
      after(async () => {
        try {
          await dispatchDue(5);
        } catch (error) {
          console.error('[enrol] receipt dispatch failed:', error instanceof Error ? error.message : 'unknown error');
        }
      });
    }

    return NextResponse.json(
      {
        enrolmentId: outcome.enrolmentId,
        courseId: outcome.courseId,
        entitlement: outcome.entitlement,
        progress: outcome.progress,
      },
      { status: 201 },
    );
  } catch {
    return serverError();
  }
}
