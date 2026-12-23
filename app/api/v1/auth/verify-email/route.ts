import { NextResponse } from 'next/server';
import { verifyTokenHash } from '@/lib/auth/supabase';
import { setSessionCookies } from '@/lib/auth/session';
import { readAccountDateOfBirth } from '@/lib/auth/account-status';
import { fail, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/verify-email (SN-API-002). Consumes a single-use token and starts a session. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { tokenHash } = (body ?? {}) as Record<string, unknown>;
  if (typeof tokenHash !== 'string' || tokenHash.length < 10) {
    return fail(422, 'validation_failed', 'The verification link is invalid.', {
      tokenHash: 'Missing or malformed token.',
    });
  }

  try {
    const result = await verifyTokenHash(tokenHash, 'signup');
    if (!result.ok) {
      return fail(422, 'validation_failed', 'This verification link has expired. Request a new one.');
    }
    const dateOfBirth = await readAccountDateOfBirth(result.value.userId);
    const response = NextResponse.json({
      data: { verified: true, redirectTo: dateOfBirth ? '/' : '/onboarding' },
    });
    return setSessionCookies(response, result.value);
  } catch {
    return serverError();
  }
}
