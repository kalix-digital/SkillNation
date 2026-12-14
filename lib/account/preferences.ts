import { readAs } from '@/lib/db';

/**
 * Stored account preferences (P8-28, SN-FS-SM-F07, SN-API-009).
 *
 * The row is the learner's own; every read and write runs under `readAs('authenticated', …)`, so the
 * row-level policies on `identity.account_preferences` decide access and this module cannot widen it.
 * A learner with no row yet reads the defaults, which are the same values the table's columns start
 * with, so the screen and the database agree before the first save.
 */

export const LEARNING_GOALS = ['career', 'skills', 'business', 'personal', 'other'] as const;
export type LearningGoal = (typeof LEARNING_GOALS)[number];

export type AccountPreferences = {
  learningGoal: LearningGoal | null;
  topicSlugs: string[];
  emailNotifications: boolean;
  promotions: boolean;
};

export const DEFAULT_PREFERENCES: AccountPreferences = {
  learningGoal: null,
  topicSlugs: [],
  emailNotifications: true,
  promotions: true,
};

type PreferencesRow = {
  learning_goal: string | null;
  topic_slugs: string[];
  email_notifications: boolean;
  promotions: boolean;
};

function toPreferences(row: PreferencesRow | undefined): AccountPreferences {
  if (!row) return DEFAULT_PREFERENCES;
  return {
    learningGoal: (row.learning_goal as LearningGoal | null) ?? null,
    topicSlugs: row.topic_slugs ?? [],
    emailNotifications: row.email_notifications,
    promotions: row.promotions,
  };
}

export async function readPreferences(accountId: string): Promise<AccountPreferences> {
  return readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<PreferencesRow>(
        `select learning_goal, topic_slugs, email_notifications, promotions
         from identity.account_preferences
         where account_id = $1`,
        [accountId],
      );
      return toPreferences(result.rows[0]);
    },
    accountId,
  );
}

/** Writes the whole preference set; a learner who has never saved gets a row here. */
export async function savePreferences(accountId: string, input: AccountPreferences): Promise<AccountPreferences> {
  return readAs(
    'authenticated',
    async (client) => {
      const result = await client.query<PreferencesRow>(
        `insert into identity.account_preferences
           (account_id, learning_goal, topic_slugs, email_notifications, promotions)
         values ($1, $2, $3::text[], $4, $5)
         on conflict (account_id) do update set
           learning_goal = excluded.learning_goal,
           topic_slugs = excluded.topic_slugs,
           email_notifications = excluded.email_notifications,
           promotions = excluded.promotions
         returning learning_goal, topic_slugs, email_notifications, promotions`,
        [accountId, input.learningGoal, input.topicSlugs, input.emailNotifications, input.promotions],
      );
      return toPreferences(result.rows[0]);
    },
    accountId,
  );
}
