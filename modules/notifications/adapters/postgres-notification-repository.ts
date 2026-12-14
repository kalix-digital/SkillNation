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
/** A complaint suppresses immediately; repeated hard bounces suppress after this many events. */
const HARD_BOUNCE_SUPPRESSION_THRESHOLD = 2;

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

/** One notification of the signed-in learner (P8-31). Another account's row is not found. */
export async function getMyNotification(
  accountId: string,
  id: string,
): Promise<InAppNotification | null> {
  return readAs(
    'authenticated',
    async (client) => {
      const rows = await client.query<NotificationRow>(
        `select id, kind, title, body, link_path, read_at, created_at
         from notify.notifications
         where account_id = $1 and id = $2`,
        [accountId, id],
      );
      return rows.rows[0] ? toNotification(rows.rows[0]) : null;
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

export type RecipientResolution =
  | { ok: true; email: string }
  | { ok: false; reason: string };

/**
 * Resolves the current address for a delivery. Suppressed or missing/deleted accounts are not
 * emailable, so the caller must not send (SN-MOD-015 bounce/complaint handling).
 */
export async function resolveRecipient(accountId: string): Promise<RecipientResolution> {
  const result = await getPool().query<{
    email: string;
    suppressed_at: Date | null;
    email_notifications: boolean | null;
  }>(
    `select a.email::text as email, s.suppressed_at, p.email_notifications
     from identity.accounts a
     left join notify.email_suppressions s on s.account_id = a.id
     left join identity.account_preferences p on p.account_id = a.id
     where a.id = $1 and a.deleted_at is null`,
    [accountId],
  );
  const row = result.rows[0];
  if (!row) return { ok: false, reason: 'recipient account is missing or deleted' };
  if (row.suppressed_at) return { ok: false, reason: 'recipient address is suppressed after bounce/complaint' };
  // P8-28: the learner's own switch is honoured for every email. A learner with no saved row keeps
  // the default, which is on.
  if (row.email_notifications === false) {
    return { ok: false, reason: 'learner turned off email notifications' };
  }
  return { ok: true, email: row.email };
}

export async function markSent(id: string, messageId: string | null): Promise<void> {
  await getPool().query(
    `update notify.email_deliveries
     set status = 'sent', provider_message_id = $2, last_error = null, updated_at = now()
     where id = $1`,
    [id, messageId],
  );
}

/** A failure that retrying cannot fix (unknown template, missing variables, deleted/suppressed account). */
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

export type ProviderEventKind = 'hard_bounce' | 'soft_bounce' | 'complaint' | 'delivered' | 'other';

export type ProviderEventInput = {
  providerEventId: string | null;
  providerMessageId: string | null;
  kind: ProviderEventKind;
  recipientEmails: string[];
  raw: unknown;
};

export type ProviderEventResult = {
  recorded: boolean;
  duplicate: boolean;
  accountId: string | null;
  suppressed: boolean;
};

/**
 * Records a provider delivery event idempotently (SN-MOD-015, SN-NFR-015).
 *
 * Hard bounces are counted; repeated hard bounces suppress further sends for the account. Complaints
 * suppress immediately. Soft bounces and deliveries are recorded but do not suppress on their own.
 * When a provider message id is known, the matching delivery status is updated and the owning
 * account is resolved from the delivery row; otherwise the account is resolved by recipient email.
 */
export async function recordProviderEvent(input: ProviderEventInput): Promise<ProviderEventResult> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('begin');

    if (input.providerEventId) {
      const existing = await client.query('select 1 from notify.email_provider_events where provider_event_id = $1', [
        input.providerEventId,
      ]);
      if ((existing.rowCount ?? 0) > 0) {
        await client.query('rollback');
        return { recorded: false, duplicate: true, accountId: null, suppressed: false };
      }
    }

    let accountId: string | null = null;
    let recipientHash: string | null = null;

    if (input.providerMessageId) {
      const delivery = await client.query<{ account_id: string | null; recipient_hash: string | null }>(
        `select account_id, recipient_hash from notify.email_deliveries where provider_message_id = $1 limit 1`,
        [input.providerMessageId],
      );
      accountId = delivery.rows[0]?.account_id ?? null;
      recipientHash = delivery.rows[0]?.recipient_hash ?? null;

      if (input.kind === 'hard_bounce') {
        await client.query(
          `update notify.email_deliveries
           set status = 'bounced', last_error = coalesce(last_error, 'hard bounce reported by provider'), updated_at = now()
           where provider_message_id = $1 and status in ('queued', 'sent', 'failed')`,
          [input.providerMessageId],
        );
      } else if (input.kind === 'delivered') {
        await client.query(
          `update notify.email_deliveries
           set status = 'delivered', updated_at = now()
           where provider_message_id = $1 and status in ('queued', 'sent')`,
          [input.providerMessageId],
        );
      }
    }

    if (!accountId && input.recipientEmails.length > 0) {
      const email = input.recipientEmails[0]!.trim().toLowerCase();
      recipientHash = digest(email);
      const acc = await client.query<{ id: string }>(
        `select id from identity.accounts where lower(email::text) = $1 and deleted_at is null limit 1`,
        [email],
      );
      accountId = acc.rows[0]?.id ?? null;
    }

    await client.query(
      `insert into notify.email_provider_events
         (provider_event_id, provider_message_id, event_type, recipient_hash, account_id, payload)
       values ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        input.providerEventId,
        input.providerMessageId,
        input.kind,
        recipientHash,
        accountId,
        JSON.stringify(input.raw ?? null),
      ],
    );

    let suppressed = false;
    if (accountId && (input.kind === 'hard_bounce' || input.kind === 'complaint')) {
      const row = await client.query<{ hard_bounce_count: number; complaint_count: number; suppressed_at: Date | null }>(
        `insert into notify.email_suppressions (account_id, hard_bounce_count, complaint_count, last_event_at, updated_at)
         values ($1,
                 case when $2 = 'hard_bounce' then 1 else 0 end,
                 case when $2 = 'complaint' then 1 else 0 end,
                 now(), now())
         on conflict (account_id) do update set
           hard_bounce_count = notify.email_suppressions.hard_bounce_count + case when $2 = 'hard_bounce' then 1 else 0 end,
           complaint_count = notify.email_suppressions.complaint_count + case when $2 = 'complaint' then 1 else 0 end,
           last_event_at = now(),
           updated_at = now()
         returning hard_bounce_count, complaint_count, suppressed_at`,
        [accountId, input.kind],
      );
      const counts = row.rows[0]!;
      const shouldSuppress =
        !counts.suppressed_at &&
        (counts.complaint_count >= 1 || counts.hard_bounce_count >= HARD_BOUNCE_SUPPRESSION_THRESHOLD);
      if (shouldSuppress) {
        const reason = counts.complaint_count >= 1 ? 'complaint' : 'hard_bounce';
        await client.query(
          `update notify.email_suppressions
           set suppressed_at = now(), suppression_reason = $2, updated_at = now()
           where account_id = $1 and suppressed_at is null`,
          [accountId, reason],
        );
        suppressed = true;
      } else {
        suppressed = Boolean(counts.suppressed_at);
      }
    }

    await client.query('commit');
    return { recorded: true, duplicate: false, accountId, suppressed };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export const bounceHandling = {
  hardBounceThreshold: HARD_BOUNCE_SUPPRESSION_THRESHOLD,
};
