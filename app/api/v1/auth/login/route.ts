import { NextResponse } from 'next/server';
import { signIn } from '@/lib/auth/supabase';
import { setSessionCookie } from '@/lib/auth/session';
import { fail, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/login (SN-API-004). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { email, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return fail(422, 'validation_failed', 'Email and password are required.', {
      ...(typeof email !== 'string' || !email ? { email: 'Required.' } : {}),
      ...(typeof password !== 'string' || !password ? { password: 'Required.' } : {}),
    });
  }

  try {
    const result = await signIn(email.trim().toLowerCase(), password);
    if (!result.ok) {
      return fail(result.error.status, 'unauthenticated', result.error.message);
    }
    const response = NextResponse.json({
      data: { actor: { id: result.value.userId, email: email.trim().toLowerCase() } },
    });
    return setSessionCookie(response, result.value.refreshToken);
  } catch {
    return serverError();
  }
}
