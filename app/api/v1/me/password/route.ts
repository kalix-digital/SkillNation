import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { updatePassword } from '@/lib/auth/supabase';
import { fail, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** POST /api/v1/me/password (SN-API-010). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { password } = (body ?? {}) as Record<string, unknown>;
  if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return fail(422, 'validation_failed', 'Use at least 8 characters with a letter and a number.', {
      password: 'Password is too weak.',
    });
  }

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const result = await updatePassword(actor.accessToken, password);
    if (!result.ok) {
      return fail(result.error.status, 'validation_failed', result.error.message);
    }
    return new NextResponse(null, { status: 204 });
  } catch {
    return serverError();
  }
}
