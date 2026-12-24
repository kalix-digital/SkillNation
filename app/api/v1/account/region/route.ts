import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { readAs } from '@/lib/db';
import { fail, serverError } from '@/lib/http/response';
import { validTimeZone } from '@/lib/time/format';
import { setTimezoneCookie } from '@/lib/time/server';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/account/region — record the caller's own country and time zone (SN-API-211,
 * SN-DEC-057). The country is stored as an ISO 3166-1 alpha-2 code and the time zone as an IANA
 * name in `identity.profiles`; dates and times on the learner's own screens use that time zone.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const { countryCode, timezone } = (body ?? {}) as Record<string, unknown>;
  const country = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  const zone = typeof timezone === 'string' ? timezone.trim() : '';
  const fields: Record<string, string> = {};
  if (!/^[A-Z]{2}$/.test(country)) fields.countryCode = 'Choose your country.';
  if (!validTimeZone(zone)) fields.timezone = 'Choose a valid time zone.';
  if (Object.keys(fields).length > 0) {
    return fail(422, 'validation_failed', 'Please correct the highlighted fields.', fields);
  }

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) return fail(403, 'forbidden', 'Verify your email before continuing.');

    await readAs(
      'authenticated',
      async (client) => {
        await client.query('select identity.record_own_region($1::text, $2::text)', [country, zone]);
      },
      actor.id,
    );

    const response = NextResponse.json({
      data: { updated: true, countryCode: country, timezone: zone },
    });
    return setTimezoneCookie(response, zone);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('email_unverified')) {
      return fail(403, 'forbidden', 'Verify your email before continuing.');
    }
    if (message.includes('invalid_country')) {
      return fail(422, 'validation_failed', 'Choose a valid country.', {
        countryCode: 'Invalid country.',
      });
    }
    if (message.includes('invalid_timezone')) {
      return fail(422, 'validation_failed', 'Choose a valid time zone.', {
        timezone: 'Invalid time zone.',
      });
    }
    console.error('[account/region] unhandled:', message);
    return serverError();
  }
}
