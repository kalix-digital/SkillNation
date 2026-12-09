import { fail } from '@/lib/http/response';
import { clientAddress, enforceRateLimit, REFERRAL_CLICK_RULE } from '@/lib/rate-limit';
import { recordReferralClick } from '@/modules/referrals';
import { referralsEnabled } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/referrals/click (SN-API-071, F03): records a link visit.
 *
 * Public, and it answers `204` for every well-formed request — an unknown code, a malformed code, a
 * course that does not exist — so it is not a code oracle (S3–S4). Three answers are not `204`:
 * `404` while the referral flag is off (D13), `429` at 60 clicks an hour per IP (API-SPEC §5), and
 * `503` when `REFERRAL_HASH_SECRET` is missing, because storing a null hash would silently disable
 * §9's cluster signal while reporting success (D4, Q1).
 */
export async function POST(request: Request): Promise<Response> {
  if (!(await referralsEnabled())) {
    return new Response(null, { status: 404 });
  }

  const limited = await enforceRateLimit(
    [{ namespace: 'referral:click', subject: clientAddress(request) }],
    REFERRAL_CLICK_RULE,
  );
  if (limited) return limited;

  // A body this route cannot read is still a click-shaped request with nothing to record, so it
  // answers 204 rather than telling the caller what was wrong with it.
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 204 });
  }

  const { code, courseId, context } = (body ?? {}) as Record<string, unknown>;

  const outcome = await recordReferralClick({
    code: typeof code === 'string' ? code : null,
    courseId: typeof courseId === 'string' ? courseId : null,
    context: typeof context === 'string' ? context.slice(0, 40) : null,
    ip: clientAddress(request),
    userAgent: request.headers.get('user-agent') ?? '',
  });

  if (!outcome.ok && outcome.failure.code === 'hashing_unavailable') {
    return fail(503, 'hashing_unavailable', 'Referral tracking is unavailable.');
  }

  return new Response(null, { status: 204 });
}
