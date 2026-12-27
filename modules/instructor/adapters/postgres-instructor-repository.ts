import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  ApplicationPayload,
  ApplicationRecord,
  ApplicationState,
  ApplicantStatus,
} from '../domain/application';
import type { PublicInstructorProfile } from '../domain/public-profile';
import type { PriorDecision, QueueApplication, QueueFilter, ReviewDecision } from '../domain/review';
import type {
  DecideResult,
  InstructorRepository,
  RevokeResult,
  StaffRefusal,
  SubmitResult,
} from '../ports/instructor-repository';

type ApplicationRow = {
  id: string;
  revision: number;
  state: string;
  payload: ApplicationPayload;
  created_at: Date;
  updated_at: Date;
  decided_at: Date | null;
  decision_reason: string | null;
  profile_slug?: string | null;
};

type SettingsRow = {
  expected_days: number;
  cooling_days: number;
  last_decision_at: Date | null;
  now_ts: Date;
};

type QueueRow = {
  id: string;
  revision: number;
  state: string;
  payload: ApplicationPayload;
  created_at: Date;
  age_hours: number;
  decided_at: Date | null;
  decision_reason: string | null;
  account_id: string;
  display_name: string | null;
  email: string | null;
  instructor_status: string | null;
  prior_decisions: PriorDecision[] | null;
};

const SETTINGS_SQL = `
  select instructor.setting_days('instructor.expected_response_days', 5) as expected_days,
         instructor.setting_days('instructor.reapply_cooling_days', 30) as cooling_days,
         (select max(coalesce(a.decided_at, a.updated_at)) from instructor.applications a
           where a.account_id = $1 and a.state = 'rejected') as last_decision_at,
         now() as now_ts
`;

const DAY_MS = 86_400_000;

function toRecord(row: ApplicationRow): ApplicationRecord {
  return {
    id: row.id,
    revision: row.revision,
    state: row.state as ApplicationState,
    submittedAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
    decisionReason: row.decision_reason,
  };
}

function toQueueApplication(row: QueueRow): QueueApplication {
  return {
    id: row.id,
    revision: row.revision,
    state: row.state as ApplicationState,
    submittedAt: row.created_at.toISOString(),
    ageHours: row.age_hours,
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
    decisionReason: row.decision_reason,
    payload: row.payload,
    applicant: {
      accountId: row.account_id,
      displayName: row.display_name ?? 'Applicant',
      // LEFT JOIN: a role that may not read identity.accounts sees no address rather than no row.
      email: row.email,
      instructorStatus: row.instructor_status,
    },
    priorDecisions: (row.prior_decisions ?? []).map((decision) => ({
      revision: decision.revision,
      state: decision.state,
      decidedAt: decision.decidedAt,
    })),
  };
}

/**
 * The instant the cooling period ends, or null when it is not running. The period starts at the
 * decision (`decide_application` writes `decided_at`), not at the submission the row was created by;
 * the SQL function reads the same column, so the refusal and the instant it reports agree.
 */
function coolingEnd(settings: SettingsRow): string | null {
  if (!settings.last_decision_at) return null;
  const until = new Date(settings.last_decision_at.getTime() + settings.cooling_days * DAY_MS);
  return until.getTime() > settings.now_ts.getTime() ? until.toISOString() : null;
}

/**
 * Turns the functions' refusals into cases. They raise `validation_failed` with the field in the
 * exception DETAIL, and everything else as a distinct message with 42501/23514/P0002; pg surfaces
 * both as a DatabaseError, so the message is what identifies the rule.
 */
function mapSubmitError(error: unknown): SubmitResult {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : '';
  const detail = (error as { detail?: string })?.detail ?? '';
  const has = (needle: string): boolean => message.includes(needle);

  if (code === '22023' || has('validation_failed')) {
    return { status: 'validation_failed', field: detail || 'payload' };
  }
  if (has('email_verification_required')) return { status: 'email_unverified' };
  if (has('account_suspended')) return { status: 'account_inactive' };
  if (has('instructor_revoked')) return { status: 'instructor_revoked' };
  if (has('already_instructor')) return { status: 'already_instructor', profileSlug: null };
  if (has('cooling_period')) return { status: 'cooling_period', reapplyAfter: null };
  // A decision landed between the read below and the write, so there is nothing open to advance.
  if (has('no_open_application')) return { status: 'application_open' };
  if (has('application_open')) return { status: 'application_open' };
  if (has('unauthenticated') || code === '42501') return { status: 'unauthenticated' };

  throw error;
}

/** The staff refusals, mapped the same way (SN-IAP-001 s5 C). */
function mapStaffError(error: unknown): StaffRefusal {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : '';
  const detail = (error as { detail?: string })?.detail ?? '';
  const has = (needle: string): boolean => message.includes(needle);

  if (code === '22023' || has('validation_failed')) {
    return { status: 'validation_failed', field: detail || 'payload' };
  }
  if (has('unauthenticated')) return { status: 'unauthenticated' };
  if (has('forbidden')) return { status: 'forbidden' };
  if (has('not_found')) return { status: 'not_found' };
  if (has('invalid_state') || code === '23514') return { status: 'invalid_state' };
  if (code === '42501') return { status: 'forbidden' };

  throw error;
}

async function callRpc(
  fn: 'instructor.submit_application' | 'instructor.resubmit_application',
  accountId: string,
  payload: ApplicationPayload,
): Promise<ApplicationRecord> {
  return readAs(
    'authenticated',
    async (client: PoolClient) => {
      const result = await client.query<ApplicationRow>(`select * from ${fn}($1::jsonb)`, [
        JSON.stringify(payload),
      ]);
      const row = result.rows[0];
      if (!row) throw new Error(`${fn} returned no row`);
      return toRecord(row);
    },
    accountId,
  );
}

async function openState(accountId: string): Promise<ApplicationState | null> {
  return readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<{ state: string }>(
        `select state::text
           from instructor.applications
          where account_id = $1 and state in ('submitted', 'changes_requested')
          order by created_at desc
          limit 1`,
        [accountId],
      );
      return (result.rows[0]?.state as ApplicationState | undefined) ?? null;
    },
    accountId,
  );
}

/** The profile's public slug, so a 409 can point an approved instructor at their page. */
async function profileSlug(accountId: string): Promise<string | null> {
  return readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<{ slug: string }>(
        `select slug from instructor.instructor_profiles where account_id = $1`,
        [accountId],
      );
      return result.rows[0]?.slug ?? null;
    },
    accountId,
  );
}

async function currentCoolingEnd(accountId: string): Promise<string | null> {
  return readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<SettingsRow>(SETTINGS_SQL, [accountId]);
      const row = result.rows[0];
      return row ? coolingEnd(row) : null;
    },
    accountId,
  );
}

export const postgresInstructorRepository: InstructorRepository = {
  async submit(accountId: string, payload: ApplicationPayload): Promise<SubmitResult> {
    const state = await openState(accountId);
    const fn =
      state === 'changes_requested'
        ? 'instructor.resubmit_application'
        : 'instructor.submit_application';

    try {
      return { status: 'ok', application: await callRpc(fn, accountId, payload) };
    } catch (error) {
      const mapped = mapSubmitError(error);
      // The two refusals carry a value the applicant is better off with than the bare code.
      if (mapped.status === 'already_instructor') {
        return { ...mapped, profileSlug: await profileSlug(accountId) };
      }
      if (mapped.status === 'cooling_period') {
        return { ...mapped, reapplyAfter: await currentCoolingEnd(accountId) };
      }
      return mapped;
    }
  },

  async status(accountId: string): Promise<ApplicantStatus | null> {
    return readAs(
      'authenticated',
      async (client) => {
        const rows = await client.query<ApplicationRow>(
          `select id, revision, state::text, payload, created_at, updated_at, decided_at,
                  decision_reason,
                  (select ip.slug from instructor.instructor_profiles ip
                    where ip.account_id = $1) as profile_slug
             from instructor.applications
            where account_id = $1
            order by created_at desc, revision desc`,
          [accountId],
        );
        const [latest] = rows.rows;
        if (!latest) return null;

        const settings = await client.query<SettingsRow>(SETTINGS_SQL, [accountId]);
        const row = settings.rows[0];

        return {
          application: { ...toRecord(latest), payload: latest.payload },
          history: rows.rows.map(toRecord),
          expectedResponseDays: row?.expected_days ?? 5,
          reapplyAfter: row ? coolingEnd(row) : null,
          profileSlug: latest.profile_slug ?? null,
        };
      },
      accountId,
    );
  },

  async listApplications(
    actorId: string,
    query: { state: QueueFilter; limit: number },
  ): Promise<QueueApplication[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const params: unknown[] = [];
        let where = 'true';
        if (query.state === 'open') {
          where = `a.state in ('submitted', 'changes_requested')`;
        } else if (query.state !== 'all') {
          params.push(query.state);
          where = `a.state = $${params.length}::instructor.application_state`;
        }
        params.push(query.limit);

        const result = await client.query<QueueRow>(
          `select a.id, a.revision, a.state::text, a.payload, a.created_at, a.decided_at, a.decision_reason,
                  a.updated_at,
                  floor(extract(epoch from (now() - a.updated_at)) / 3600)::int as age_hours,
                  a.account_id,
                  p.display_name, acc.email::text, ip.status::text as instructor_status,
                  prior.decisions as prior_decisions
             from instructor.applications a
             left join identity.profiles p on p.account_id = a.account_id
             left join identity.accounts acc on acc.id = a.account_id
             left join instructor.instructor_profiles ip on ip.account_id = a.account_id
             left join lateral (
               select jsonb_agg(
                        jsonb_build_object(
                          'revision', x.revision,
                          'state', x.state,
                          'decidedAt', x.decided_at
                        )
                        order by x.created_at desc
                      ) as decisions
                 from instructor.applications x
                where x.account_id = a.account_id
                  and x.state in ('approved', 'rejected')
             ) prior on true
            where ${where}
            order by a.updated_at asc, a.created_at asc
            limit $${params.length}`,
          params,
        );

        return result.rows.map(toQueueApplication);
      },
      actorId,
    );
  },

  async publicProfile(slug: string): Promise<PublicInstructorProfile | null> {
    // Anonymous: the function is granted to `anon` and returns nothing unless the profile is
    // approved and not revoked, so the public page needs no session of its own.
    return readAs('anon', async (client) => {
      const result = await client.query<{ profile: PublicInstructorProfile | null }>(
        `select instructor.public_profile($1::text) as profile`,
        [slug],
      );
      return result.rows[0]?.profile ?? null;
    });
  },

  async publicProfiles(): Promise<PublicInstructorProfile[]> {
    // The directory is the approved set, whether or not the instructor has published a course, so
    // it reads the profiles table (granted to `anon`, policy `instructor_profiles_public_read`) and
    // takes each row's public projection for the learner and course counts.
    return readAs('anon', async (client) => {
      const result = await client.query<{ profile: PublicInstructorProfile | null }>(
        `select instructor.public_profile(ip.slug) as profile
           from instructor.instructor_profiles ip
          where ip.status = 'approved'
          order by ip.slug`,
      );
      return result.rows
        .map((row) => row.profile)
        .filter((profile): profile is PublicInstructorProfile => profile !== null);
    });
  },

  async decide(
    actorId: string,
    applicationId: string,
    decision: ReviewDecision,
    reason: string | null,
    correlationId: string,
  ): Promise<DecideResult> {
    try {
      const application = await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<ApplicationRow>(
            `select * from instructor.decide_application($1::uuid, $2::text, $3::text, $4::text)`,
            [applicationId, decision, reason, correlationId],
          );
          const row = result.rows[0];
          if (!row) throw new Error('decide_application returned no row');
          return toRecord(row);
        },
        actorId,
      );
      return { status: 'ok', application };
    } catch (error) {
      return mapStaffError(error);
    }
  },

  async revoke(
    actorId: string,
    accountId: string,
    reason: string,
    correlationId: string,
  ): Promise<RevokeResult> {
    try {
      const coursesUnlisted = await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ courses_unlisted: number }>(
            `select instructor.revoke_instructor($1::uuid, $2::text, $3::text) as courses_unlisted`,
            [accountId, reason, correlationId],
          );
          return Number(result.rows[0]?.courses_unlisted ?? 0);
        },
        actorId,
      );
      return { status: 'ok', coursesUnlisted };
    } catch (error) {
      return mapStaffError(error);
    }
  },
};
