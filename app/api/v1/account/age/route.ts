import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { readAs } from '@/lib/db';
import { fail, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** POST /api/v1/account/age — record the caller's own date of birth. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { dateOfBirth, guardianConsent } = (body ?? {}) as Record<string, unknown>;
  if (typeof dateOfBirth !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(dateOfBirth)) {
    return fail(422, 'validation_failed', 'Enter a valid date of birth.', {
      dateOfBirth: 'Invalid date.',
    });
  }

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) return fail(403, 'forbidden', 'Verify your email before continuing.');

    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select ai.record_own_age_details($1::date, $2::boolean)', [
          dateOfBirth,
          guardianConsent === true,
        ]);
      },
      actor.id,
    );

    return NextResponse.json({ data: { updated: true } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save your date of birth.';
    if (message.includes('email_unverified')) {
      return fail(403, 'forbidden', 'Verify your email before continuing.');
    }
    if (message.includes('Date of birth cannot be in the future')) {
      return fail(422, 'validation_failed', 'Date of birth cannot be in the future.', {
        dateOfBirth: 'Invalid date.',
      });
    }
    console.error('[account/age] unhandled:', message);
    return serverError();
  }
}
