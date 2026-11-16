import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { fail, serverError } from '@/lib/http/response';
import { enrolInCourse } from '@/modules/enrolment';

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

    const outcome = await enrolInCourse(actor.id, slug);
    if (!outcome.ok) {
      switch (outcome.code) {
        case 'course_not_found':
          return fail(404, 'course_not_found', 'That course does not exist.');
        case 'course_not_published':
          return fail(409, 'course_not_published', 'This course is not open for enrolment yet.');
        case 'account_inactive':
          return fail(403, 'account_inactive', 'This account cannot enrol. Contact support.');
        case 'unauthenticated':
          return fail(401, 'unauthenticated', 'Sign in to enrol.');
        default:
          return fail(403, 'entitlement_required', 'This course needs to be purchased before you can enrol.');
      }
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
