import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type {
  ApplicationPayload,
  ApplicationRecord,
  ApplicationState,
  ApplicantStatus,
} from '../domain/application';
import type { InstructorRepository, SubmitResult } from '../ports/instructor-repository';

type ApplicationRow = {
  id: string;
  revision: number;
  state: string;
  payload: ApplicationPayload;
  created_at: Date;
  updated_at: Date;
  decided_at: Date | null;
  decision_reason: string | null;
};

type SettingsRow = {
  expected_days: number;
  cooling_days: number;
  last_rejected_at: Date | null;
  now_ts: Date;
};

const SETTINGS_SQL = `
  select instructor.setting_days('instructor.expected_response_days', 5) as expected_days,
         instructor.setting_days('instructor.reapply_cooling_days', 30) as cooling_days,
         (select max(a.created_at) from instructor.applications a
           where a.account_id = $1 and a.state = 'rejected') as last_rejected_at,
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

/** The instant the cooling period ends, or null when it is not running. */
function coolingEnd(settings: SettingsRow): string | null {
  if (!settings.last_rejected_at) return null;
  const until = new Date(settings.last_rejected_at.getTime() + settings.cooling_days * DAY_MS);
  return until.getTime() > settings.now_ts.getTime() ? until.toISOString() : null;
}

/**
 * Turns the functions' refusals into cases. They raise `validation_failed` with the field in the
 * exception DETAIL (SN053 semantics), and everything else as a distinct message with 42501/23505;
 * pg surfaces both as a DatabaseError, so the message is what identifies the rule.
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
                  decision_reason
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
        };
      },
      accountId,
    );
  },
};
