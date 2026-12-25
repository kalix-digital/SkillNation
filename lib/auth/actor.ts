import { readAs } from '@/lib/db';
import { getUser } from './supabase';
import { resolveSession, type SessionIdentity } from './resolve-session';

export type StaffRole =
  | 'moderator'
  | 'course_manager'
  | 'admin'
  | 'finance'
  | 'super_admin'
  | 'content_manager'
  | 'support_agent'
  | 'community_moderator';
export type Actor = {
  id: string;
  email: string;
  accessToken: string;
  roles: StaffRole[];
  instructorStatus: 'pending' | 'approved' | 'rejected' | 'revoked' | null;
  displayName: string;
  bio: string | null;
  locale: string;
  countryCode: string | null;
  timezone: string | null;
  emailVerified: boolean;
  dateOfBirth: string | null;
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
    'academy.manage',
    'tool.manage',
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
    'academy.manage',
    'tool.manage',
    'library.manage',
    'blog.manage',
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
  // SN-SEC-003 §4.1 (R5): content work only. No finance, settings-write, course publishing or user
  // administration. Tool, Library and blog permissions take effect when those modules ship.
  content_manager: [
    'category.manage',
    'academy.manage',
    'tool.manage',
    'library.manage',
    'blog.manage',
    'settings.read',
  ],
  // SN-FS-AI-001 §2, SN-FS-AIC-001 §2: read-only support diagnostics with audit; no writes.
  support_agent: ['settings.read'],
  // SN-FS-COM-001 §2, SN-SEC-003 §4.4: Community moderation only; no finance, settings, role,
  // course, Library, blog, tool or Studio write rights.
  community_moderator: ['course.read_public', 'course.learn', 'community.moderate'],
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
  country_code: string | null;
  timezone: string | null;
  status: string | null;
  roles: StaffRole[] | null;
  instructor_status: Actor['instructorStatus'];
  email_verified_at: Date | null;
  date_of_birth: string | null;
};

/**
 * Who a cached token belongs to (SN-ADR-026 s5).
 *
 * `sn_at` is decoded locally only to read `exp`, so a token taken from the cookie has been verified
 * by nobody. Its subject is what `readAs` hands the database as `auth.uid()`, so trusting the
 * token's own `sub` would let a forged cookie act as any account. The provider is therefore asked to
 * confirm the token before its subject is used: one call, which is what the refresh used to cost.
 */
async function verifyCachedIdentity(accessToken: string): Promise<SessionIdentity | null> {
  try {
    const verified = await getUser(accessToken);
    if (!verified.ok) return null;
    return { userId: verified.value.id, email: verified.value.email };
  } catch {
    // A dropped connection is unauthenticated here, exactly as a failed refresh was before this
    // helper existed, so a provider incident does not become a 500 on every route.
    return null;
  }
}

/** Resolves the caller from the session cookie, returning null for anonymous requests. */
export async function getActor(request: Request): Promise<Actor | null> {
  const session = await resolveSession(request);
  if (!session.ok) return null;

  // A refresh is the provider's own answer, so its identity is already verified; a cached token
  // carries none and must be confirmed first.
  const identity =
    session.value.identity ?? (await verifyCachedIdentity(session.value.accessToken));
  if (!identity) return null;

  const userId = identity.userId;
  const email = identity.email;

  const rows = await readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<ActorRow>(
        `select p.display_name,
                p.bio,
                p.locale,
                p.country_code::text as country_code,
                p.timezone,
                (select a.status::text from identity.accounts a
                  where a.id = $1) as status,
                (select array_agg(r.role::text) from identity.role_assignments r
                  where r.account_id = $1) as roles,
                (select ip.status::text from instructor.instructor_profiles ip
                  where ip.account_id = $1) as instructor_status,
                (select a.email_verified_at from identity.accounts a
                  where a.id = $1) as email_verified_at,
                (select ag.date_of_birth::text from ai.account_age ag
                  where ag.account_id = $1) as date_of_birth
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
    accessToken: session.value.accessToken,
    roles: (row?.roles ?? []) as StaffRole[],
    instructorStatus: row?.instructor_status ?? null,
    displayName: row?.display_name ?? '',
    bio: row?.bio ?? null,
    locale: row?.locale ?? 'en-NG',
    countryCode: row?.country_code ?? null,
    timezone: row?.timezone ?? null,
    emailVerified: row?.email_verified_at != null,
    dateOfBirth: row?.date_of_birth ?? null,
  };
}
