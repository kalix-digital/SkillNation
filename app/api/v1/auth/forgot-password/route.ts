import { NextResponse } from 'next/server';
import { requestPasswordReset } from '@/lib/auth/supabase';
import { fail, serverError } from '@/lib/http/response';
import { AUTH_RULE, clientAddress, enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/forgot-password (SN-API-006). Always neutral (no account enumeration). */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { email } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== 'string' || !email.includes('@')) {
    return fail(422, 'validation_failed', 'Enter a valid email address.', { email: 'Invalid email.' });
  }

  const normalisedEmail = email.trim().toLowerCase();
  const limited = await enforceRateLimit(
    [
      { namespace: 'forgot:ip', subject: clientAddress(request) },
      { namespace: 'forgot:account', subject: normalisedEmail },
    ],
    AUTH_RULE,
  );
  if (limited) return limited;

  try {
    await requestPasswordReset(normalisedEmail);
    return NextResponse.json({ data: { status: 'email_sent' } });
  } catch {
    return serverError();
  }
}
