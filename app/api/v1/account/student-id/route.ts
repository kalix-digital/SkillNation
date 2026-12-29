import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { fail, serverError } from '@/lib/http/response';
import { setMyStudentHandle } from '@/modules/private-courses';

export const dynamic = 'force-dynamic';

/** POST /api/v1/account/student-id — set the caller's own student handle (P21-1). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { handle } = (body ?? {}) as Record<string, unknown>;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const result = await setMyStudentHandle(actor.id, handle);
    if (!result.ok) {
      if (result.code === 'unauthenticated') return fail(401, 'unauthenticated', result.message);
      if (result.code === 'forbidden') return fail(403, 'forbidden', result.message);
      return fail(422, 'validation_failed', result.message, { handle: result.message });
    }

    return NextResponse.json({ data: { studentId: result.value } });
  } catch (error) {
    console.error('[account/student-id] unhandled:', error instanceof Error ? `${error.name}: ${error.message}` : error);
    return serverError();
  }
}
