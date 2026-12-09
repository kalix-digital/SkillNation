import { createHmac } from 'node:crypto';
import { postgresReferralRepository } from '../adapters/postgres-referral-repository';
import type { ReferralRepository } from '../ports/referral-repository';
import { failure, type ReferralOutcome } from './failure';

/** F01's alphabet: the ten digits without `0`/`1`, the twenty-two letters without `I/L/O/U`. */
const CODE = /^[2-9A-HJKMNP-TV-Z]{8}$/;

export type ClickRequest = {
  code: string | null;
  courseId: string | null;
  context: string | null;
  ip: string;
  userAgent: string;
};

/**
 * SN-API-071 / F03: record a link visit.
 *
 * The identifiers are hashed with HMAC-SHA256 under the server-only `REFERRAL_HASH_SECRET` and the
 * raw values never reach the database (SN-BR-509). Without the secret the call answers
 * `hashing_unavailable` rather than storing a null hash, because a null hash silently disables
 * §9's cluster signal while the endpoint still reports success (D4, Q1).
 *
 * A malformed code is not an error: the endpoint answers `204` for it, so it cannot be used to test
 * which codes are real. The function below therefore does not call the database at all when the
 * shape is wrong.
 */
export async function recordReferralClick(
  input: ClickRequest,
  secret: string | undefined = process.env.REFERRAL_HASH_SECRET,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<{ recorded: boolean }>> {
  if (!secret) {
    return failure('hashing_unavailable', 'Referral tracking is unavailable.');
  }

  const code = (input.code ?? '').trim().toUpperCase();
  if (!CODE.test(code)) {
    return { ok: true, value: { recorded: false } };
  }

  const digest = (value: string): string =>
    createHmac('sha256', secret).update(value).digest('hex');

  await repository.recordClick({
    code,
    courseId: input.courseId,
    context: input.context,
    ipHash: digest(input.ip || 'unknown'),
    userAgentHash: digest(input.userAgent || 'unknown'),
  });

  return { ok: true, value: { recorded: true } };
}

export function isCodeShaped(value: string): boolean {
  return CODE.test(value.trim().toUpperCase());
}
