import { getPool, readAs } from '@/lib/db';
import type {
  AttributionState,
  CourseRequirement,
  Referral,
  ReferralAdminCourse,
  ReferralAdminUnlock,
  ReferralSignal,
  ReferralSummary,
  SignalName,
  UnlockProgress,
} from '../domain/referrals';
import {
  refusalFrom,
  type ReferralRefusal,
  type ReferralRepository,
} from '../ports/referral-repository';

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function mapRefusal(error: unknown): ReferralRefusal {
  const message = error instanceof Error ? error.message : '';
  const detail = (error as { detail?: string })?.detail ?? '';
  return { refused: refusalFrom(`${message} ${detail}`) };
}

export const postgresReferralRepository: ReferralRepository = {
  async summary(actorId: string): Promise<ReferralSummary | ReferralRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            code: string;
            click_count: string;
            registration_count: string;
            qualified_count: string;
            unlock_count: string;
          }>('select * from referral.my_summary()');
          const row = result.rows[0];
          if (!row) throw new Error('my_summary returned no row');
          return {
            code: row.code,
            clickCount: Number(row.click_count),
            registrationCount: Number(row.registration_count),
            qualifiedCount: Number(row.qualified_count),
            unlockCount: Number(row.unlock_count),
          };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async referrals(actorId, query): Promise<Referral[] | ReferralRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            id: string;
            course_id: string | null;
            course_slug: string | null;
            course_title: string | null;
            state: AttributionState;
            qualified_at: Date | null;
            created_at: Date;
          }>('select * from referral.my_referrals($1::int, $2::uuid)', [
            query.limit,
            query.before,
          ]);
          return result.rows.map((row) => ({
            id: row.id,
            courseId: row.course_id,
            courseSlug: row.course_slug,
            courseTitle: row.course_title,
            state: row.state,
            qualifiedAt: iso(row.qualified_at),
            createdAt: row.created_at.toISOString(),
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async unlocks(actorId: string): Promise<UnlockProgress[] | ReferralRefusal> {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            course_id: string;
            course_slug: string;
            course_title: string;
            threshold: number;
            qualified_count: number;
            remaining: number;
            unlocked: boolean;
            unlocked_at: Date | null;
          }>('select * from referral.my_unlocks()');
          return result.rows.map((row) => ({
            courseId: row.course_id,
            courseSlug: row.course_slug,
            courseTitle: row.course_title,
            threshold: row.threshold,
            qualifiedCount: row.qualified_count,
            remaining: row.remaining,
            unlocked: row.unlocked,
            unlockedAt: iso(row.unlocked_at),
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async requirement(actorId, courseId): Promise<CourseRequirement | null> {
    const read = async (client: {
      query: <T>(sql: string, values: unknown[]) => Promise<{ rows: T[] }>;
    }): Promise<CourseRequirement | null> => {
      const result = await client.query<{
        threshold: number;
        qualified_count: number;
        remaining: number;
        unlocked: boolean;
      }>('select * from referral.course_requirement($1::uuid)', [courseId]);
      const row = result.rows[0];
      if (!row) return null;
      return {
        threshold: row.threshold,
        qualifiedCount: row.qualified_count,
        remaining: row.remaining,
        unlocked: row.unlocked,
      };
    };

    try {
      return actorId
        ? await readAs('authenticated', read, actorId)
        : await readAs('anon', read);
    } catch (error) {
      console.error(
        '[referral] requirement read failed:',
        error instanceof Error ? error.message : 'unknown',
      );
      return null;
    }
  },

  async recordClick(input): Promise<void> {
    try {
      await readAs('anon', async (client) => {
        await client.query(
          'select referral.record_click($1::text, $2::uuid, $3::text, $4::text, $5::text)',
          [input.code, input.courseId, input.context, input.ipHash, input.userAgentHash],
        );
      });
    } catch (error) {
      // A click is best-effort by contract: the visitor's page must not fail because a record did.
      console.error('[referral] click failed:', error instanceof Error ? error.message : 'unknown');
    }
  },

  async attribute(referredAccountId, code, courseId): Promise<string | null> {
    try {
      // Owner connection: the account exists but has no session yet, and `referral.attribute` is
      // internal for exactly that reason (F04, D5).
      const result = await getPool().query<{ id: string | null }>(
        'select referral.attribute($1::uuid, $2::text, $3::uuid) as id',
        [referredAccountId, code, courseId],
      );
      return result.rows[0]?.id ?? null;
    } catch (error) {
      // D5: attribution never fails the registration.
      console.error('[referral] attribute failed:', error instanceof Error ? error.message : 'unknown');
      return null;
    }
  },

  async setThreshold(actorId, courseId, threshold) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ threshold: number }>(
            'select referral.set_course_threshold($1::uuid, $2::int) as threshold',
            [courseId, threshold],
          );
          return { courseId, threshold: result.rows[0]?.threshold ?? threshold };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async setGating(actorId, courseId) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ granted: number }>(
            'select referral.set_gating($1::uuid, false) as granted',
            [courseId],
          );
          return { courseId, entitlementsGranted: Number(result.rows[0]?.granted ?? 0) };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async disqualify(actorId, attributionId, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          await client.query('select referral.disqualify($1::uuid, $2::text)', [
            attributionId,
            reason,
          ]);
          return { attributionId, state: 'disqualified' as const };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async revokeUnlock(actorId, unlockId, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          await client.query('select referral.revoke_unlock($1::uuid, $2::text)', [
            unlockId,
            reason,
          ]);
          return { unlockId };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async grant(actorId, accountId, courseId, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ id: string }>(
            'select referral.grant($1::uuid, $2::uuid, $3::text) as id',
            [accountId, courseId, reason],
          );
          const entitlementId = result.rows[0]?.id;
          if (!entitlementId) throw new Error('grant returned no entitlement');
          return { entitlementId };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async adminSignals(actorId, limit) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            id: string;
            attribution_id: string;
            signal: SignalName;
            detail: Record<string, unknown>;
            created_at: Date;
            reviewed_at: Date | null;
            attribution_state: AttributionState;
            referrer_display_name: string | null;
            referrer_email: string;
            referred_display_name: string | null;
            referred_email: string;
            course_id: string | null;
            course_slug: string | null;
            course_title: string | null;
          }>('select * from referral.admin_signals($1::int)', [limit]);
          return result.rows.map((row) => ({
            id: row.id,
            attributionId: row.attribution_id,
            signal: row.signal,
            detail: row.detail ?? {},
            createdAt: row.created_at.toISOString(),
            reviewedAt: iso(row.reviewed_at),
            attributionState: row.attribution_state,
            referrerName: row.referrer_display_name ?? row.referrer_email,
            referrerEmail: row.referrer_email,
            referredName: row.referred_display_name ?? row.referred_email,
            referredEmail: row.referred_email,
            courseId: row.course_id,
            courseSlug: row.course_slug,
            courseTitle: row.course_title,
          }));
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async adminCourses(actorId) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            course_id: string;
            slug: string;
            title: string;
            access_type: string;
            threshold: number;
            qualified_total: string;
            unlock_total: string;
          }>('select * from referral.admin_courses()');
          return result.rows.map(
            (row): ReferralAdminCourse => ({
              courseId: row.course_id,
              slug: row.slug,
              title: row.title,
              accessType: row.access_type,
              threshold: row.threshold,
              qualifiedTotal: Number(row.qualified_total),
              unlockTotal: Number(row.unlock_total),
            }),
          );
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async adminUnlocks(actorId, limit) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{
            unlock_id: string;
            referrer_account_id: string;
            referrer_display_name: string | null;
            referrer_email: string;
            course_id: string;
            course_slug: string;
            course_title: string;
            threshold: number;
            qualified_count: number;
            created_at: Date;
            revoked_at: Date | null;
            revocation_reason: string | null;
          }>('select * from referral.admin_unlocks($1::int)', [limit]);
          return result.rows.map(
            (row): ReferralAdminUnlock => ({
              unlockId: row.unlock_id,
              referrerAccountId: row.referrer_account_id,
              referrerName: row.referrer_display_name ?? row.referrer_email,
              referrerEmail: row.referrer_email,
              courseId: row.course_id,
              courseSlug: row.course_slug,
              courseTitle: row.course_title,
              threshold: row.threshold,
              qualifiedCount: row.qualified_count,
              createdAt: row.created_at.toISOString(),
              revokedAt: iso(row.revoked_at),
              revocationReason: row.revocation_reason,
            }),
          );
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },
};
