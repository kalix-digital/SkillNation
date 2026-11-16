import { NextResponse } from 'next/server';
import { resendVerification } from '@/lib/auth/supabase';
import { fail, serverError } from '@/lib/http/response';
import { RESEND_RULE, enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** POST /api/v1/auth/resend-verification (SN-API-003). Response is neutral to avoid enumeration. */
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
  // SN-API-001 s5: 3 per hour per account. Counted before the provider call, and neutral either way.
  const limited = await enforceRateLimit(
    [{ namespace: 'resend:account', subject: normalisedEmail }],
    RESEND_RULE,
  );
  if (limited) return limited;

  try {
    const result = await resendVerification(normalisedEmail);
    if (!result.ok && result.error.code === 'rate_limited') {
      return fail(429, 'rate_limited', result.error.message);
    }
    return new NextResponse(null, { status: 204 });
  } catch {
    return serverError();
  }
}
