import { readAs } from '@/lib/db';
import { refreshSession } from './supabase';
import { readRefreshToken } from './session';

export type StaffRole = 'moderator' | 'course_manager' | 'admin' | 'finance' | 'super_admin';
export type Actor = {
  id: string;
  email: string;
  accessToken: string;
  roles: StaffRole[];
  instructorStatus: 'pending' | 'approved' | 'rejected' | 'revoked' | null;
  displayName: string;
  bio: string | null;
  locale: string;
  emailVerified: boolean;
};

/**
 * Capabilities from SN-SEC-003 s4. Ownership-scoped entries in that matrix ("own", "limited") are
 * deliberately absent: they depend on the target row and are decided by policy helpers, not by a
 * flat capability list.
 */
const ROLE_CAPABILITIES: Record<StaffRole, string[]> = {
  moderator: ['course.read_public', 'course.learn', 'course.moderate', 'instructor.decide', 'review.moderate'],
  course_manager: [
    'course.read_public',
    'course.learn',
    'course.author_platform',
    'course.moderate',
    'course.publish',
    'category.manage',
    'instructor.decide',
    'settings.read',
  ],
  admin: [
    'course.read_public',
    'course.learn',
    'course.read_gated',
    'course.author_platform',
    'course.moderate',
    'course.publish',
    'category.manage',
    'instructor.decide',
    'instructor.revoke',
    'order.read_all',
    'referral.configure',
    'referral.revoke',
    'user.read_all',
    'user.manage',
    'settings.read',
    'settings.manage',
    'audit.read',
    'report.export',
    'entitlement.grant',
  ],
  finance: [
    'course.read_public',
    'course.learn',
    'order.read_all',
    'order.refund',
    'ledger.read_all',
    'withdrawal.decide',
    'withdrawal.record_payout',
    'settings.read',
    'report.export',
  ],
  super_admin: ['user.manage', 'settings.manage', 'audit.read'],
};

export function capabilitiesFor(roles: StaffRole[], instructorStatus: Actor['instructorStatus']): string[] {
  const base = ['course.read_public', 'course.learn', 'order.create', 'order.read_own', 'referral.use', 'review.write'];
  const set = new Set(base);
  for (const role of roles) {
    for (const capability of ROLE_CAPABILITIES[role] ?? []) set.add(capability);
  }
  if (instructorStatus === 'approved') {
    set.add('course.author_own');
    set.add('ledger.read_own');
    set.add('withdrawal.request');
  }
  return [...set].sort();
}

type ActorRow = {
  display_name: string | null;
  bio: string | null;
  locale: string | null;
  status: string | null;
  roles: StaffRole[] | null;
  instructor_status: Actor['instructorStatus'];
  email_verified_at: Date | null;
};

/** Resolves the caller from the session cookie, returning null for anonymous requests. */
export async function getActor(request: Request): Promise<Actor | null> {
  const refreshToken = readRefreshToken(request);
  if (!refreshToken) return null;

  const refreshed = await refreshSession(refreshToken);
  if (!refreshed.ok) return null;

  // The refresh response already carries the user's id and email, so the extra /auth/v1/user
  // round trip that used to run here is dropped: it halved the auth-provider load under
  // concurrency and removed one of the two places a dropped connection became a 500.
  const userId = refreshed.value.userId;
  const email = refreshed.value.email;

  const rows = await readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<ActorRow>(
        `select p.display_name,
                p.bio,
                p.locale,
                (select a.status::text from identity.accounts a
                  where a.id = $1) as status,
                (select array_agg(r.role::text) from identity.role_assignments r
                  where r.account_id = $1) as roles,
                (select ip.status::text from instructor.instructor_profiles ip
                  where ip.account_id = $1) as instructor_status,
                (select a.email_verified_at from identity.accounts a
                  where a.id = $1) as email_verified_at
         from identity.profiles p
         where p.account_id = $1`,
        [userId],
      );
      return result.rows;
    },
    userId,
  );

  const row = rows[0];

  // Suspended and deactivated accounts are refused everywhere, including an already-issued session
  // (SN-FR-017, SN-SEC-003: 401/403 everywhere). Their data is retained, so nothing is deleted here.
  if (row?.status !== 'active') return null;

  return {
    id: userId,
    email,
    accessToken: refreshed.value.accessToken,
    roles: (row?.roles ?? []) as StaffRole[],
    instructorStatus: row?.instructor_status ?? null,
    displayName: row?.display_name ?? '',
    bio: row?.bio ?? null,
    locale: row?.locale ?? 'en-NG',
    emailVerified: row?.email_verified_at != null,
  };
}
