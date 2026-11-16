import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { getPool, readAs } from '@/lib/db';
import type {
  ClaimedEmail,
  InAppNotification,
  NotificationPage,
  TemplateVariables,
} from '../domain/notification';
import { templateKey } from '../application/templates';

/**
 * Notification persistence (SN-DB-001 s11, SN-ADR-010).
 *
 * `enqueueEnrolmentNotice` is called with the transaction client of the business change, so the email
 * intent and the in-app record exist exactly when the enrolment does. The worker half runs on the
 * owner connection because it acts for the platform, not for a signed-in learner.
 */

const MAX_ATTEMPTS = 5;

export type EnrolmentNotice = {
  accountId: string;
  courseId: string;
  courseTitle: string;
};

function digest(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export async function enqueueEnrolmentNotice(client: PoolClient, notice: EnrolmentNotice): Promise<void> {
  // The queue stores a digest rather than the address (SN-DB-001 s11.2); the worker resolves the
  // address at send time. Reading the learner's own row is permitted by `accounts_self_read`.
  const account = await client.query<{ email: string }>(
    `select email::text as email from identity.accounts where id = $1 and deleted_at is null`,
    [notice.accountId],
  );
  const email = account.rows[0]?.email;
  if (!email) return;

  // One call writes both channels; `notify.enqueue` is security definer and refuses any account other
  // than the caller's (SN-DB-001 s12 "insert via service").
  await client.query(
    `select notify.enqueue($1, $2, $3, $4::jsonb, 'enrolment', $5, $6, $7)`,
    [
      notice.accountId,
      templateKey('enrolment_confirmed'),
      digest(email),
      JSON.stringify({ courseTitle: notice.courseTitle, courseId: notice.courseId }),
      `You are enrolled in ${notice.courseTitle}`,
      'Your progress is saved automatically, so you can pick up wherever you stop.',
      `/learn/${notice.courseId}`,
    ],
  );
}

type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link_path: string | null;
  read_at: Date | null;
  created_at: Date;
};

function toNotification(row: NotificationRow): InAppNotification {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    linkPath: row.link_path,
    readAt: row.read_at ? row.read_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

export async function listMyNotifications(accountId: string, limit = 20): Promise<NotificationPage> {
  return readAs(
    'authenticated',
    async (client) => {
      const rows = await client.query<NotificationRow>(
        `select id, kind, title, body, link_path, read_at, created_at
         from notify.notifications
         where account_id = $1
         order by created_at desc
         limit $2`,
        [accountId, limit],
      );

      const unread = await client.query<{ count: string }>(
        `select count(*)::text as count from notify.notifications
         where account_id = $1 and read_at is null`,
        [accountId],
      );

      return {
        items: rows.rows.map(toNotification),
        unreadCount: Number(unread.rows[0]?.count ?? '0'),
      };
    },
    accountId,
  );
}

export async function markNotificationsRead(accountId: string, ids: string[] | null): Promise<number> {
  return readAs(
    'authenticated',
    async (client) => {
      const result = await client.query(
        `update notify.notifications
         set read_at = now()
         where account_id = $1
           and read_at is null
           and ($2::uuid[] is null or id = any($2::uuid[]))`,
        [accountId, ids],
      );
      return result.rowCount ?? 0;
    },
    accountId,
  );
}

type ClaimedRow = {
  id: string;
  account_id: string | null;
  template: string;
  payload: TemplateVariables;
  attempts: number;
};

/**
 * Claims due rows for this worker run (SN-ADR-010). The lease pushed into `next_attempt_at` keeps a
 * crashed run from leaving rows invisible: they become due again without another attempt being
 * recorded until the lease expires.
 */
export async function claimDue(limit: number): Promise<ClaimedEmail[]> {
  const client = await getPool().connect();
  try {
    const result = await client.query<ClaimedRow>(
      `with due as (
         select id from notify.email_deliveries
         where status = 'queued' and next_attempt_at <= now()
         order by next_attempt_at asc
         limit $1
         for update skip locked
       )
       update notify.email_deliveries d
       set attempts = d.attempts + 1,
           next_attempt_at = now() + interval '10 minutes',
           updated_at = now()
       from due
       where d.id = due.id
       returning d.id, d.account_id, d.template, d.payload, d.attempts`,
      [limit],
    );

    return result.rows.map((row) => ({
      id: row.id,
      accountId: row.account_id,
      template: row.template,
      payload: row.payload ?? {},
      attempts: row.attempts,
    }));
  } finally {
    client.release();
  }
}

export async function resolveRecipient(accountId: string): Promise<string | null> {
  const result = await getPool().query<{ email: string }>(
    `select email::text as email from identity.accounts where id = $1 and deleted_at is null`,
    [accountId],
  );
  return result.rows[0]?.email ?? null;
}

export async function markSent(id: string, messageId: string | null): Promise<void> {
  await getPool().query(
    `update notify.email_deliveries
     set status = 'sent', provider_message_id = $2, last_error = null, updated_at = now()
     where id = $1`,
    [id, messageId],
  );
}

/** A failure that retrying cannot fix (unknown template, missing variables, deleted account). */
export async function deadLetter(id: string, error: string): Promise<void> {
  await getPool().query(
    `update notify.email_deliveries
     set status = 'dead_letter', last_error = $2, updated_at = now()
     where id = $1`,
    [id, error.slice(0, 1000)],
  );
}

/** Records a failure; the fifth attempt dead-letters the row (SN-ADR-010). */
export async function markFailed(id: string, attempts: number, error: string): Promise<'queued' | 'dead_letter'> {
  const dead = attempts >= MAX_ATTEMPTS;
  await getPool().query(
    `update notify.email_deliveries
     set status = $2,
         last_error = $3,
         next_attempt_at = now() + make_interval(secs => least(3600, 60 * $4 * $4)),
         updated_at = now()
     where id = $1`,
    [id, dead ? 'dead_letter' : 'queued', error.slice(0, 1000), attempts],
  );
  return dead ? 'dead_letter' : 'queued';
}
