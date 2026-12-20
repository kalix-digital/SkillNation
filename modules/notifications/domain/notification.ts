/**
 * Notification domain (SN-SDD-001 s11, SN-FS-OTH-001 s7).
 *
 * Events are named domain events; the notification service maps them to templates and recipients.
 * Email and in-app records are both persisted, and an in-app record is never the only channel for a
 * security-relevant notice.
 */

export type EmailTemplate =
  | 'enrolment_confirmed'
  // Instructor application lifecycle (SN-MOD-006 s9, SN-IAP-001 s8). The SQL functions queue these
  // keys, so the names here and in `instructor.queue_notice` have to stay in step.
  | 'instructor_application_received'
  | 'instructor_changes_requested'
  | 'instructor_approved'
  | 'instructor_rejected'
  | 'instructor_revoked'
  // Course lifecycle (SN-FS-CM-001 s10, SN-CMS-001 s5.5). `catalogue.submit_course` and
  // `catalogue.decide_course` queue these through `catalogue.queue_course_notice`, so the names
  // here and in that function have to stay in step.
  | 'course_submitted'
  | 'course_approved'
  | 'course_rejected'
  | 'course_changes_requested'
  // Finance alert (SN-FS-ADM-001 §6, P11-7 D5). `ledger.run_reconciliation` queues this key directly,
  // so the name here and in that function have to stay in step.
  | 'reconciliation_variance'
  // AI daily spend alert at 70% and 90% (SN-FS-AI-001 F15). `ai.evaluate_spend_alert` queues this
  // key directly, so the name here and in that function have to stay in step.
  | 'ai_spend_alert';

export type DeliveryStatus = 'queued' | 'sent' | 'delivered' | 'bounced' | 'failed' | 'dead_letter';

export type TemplateVariables = Record<string, string>;

export type InAppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = {
  items: InAppNotification[];
  unreadCount: number;
};

/** A row the worker has claimed and must now deliver. */
export type ClaimedEmail = {
  id: string;
  accountId: string | null;
  template: string;
  payload: TemplateVariables;
  attempts: number;
};

export type DispatchSummary = {
  claimed: number;
  sent: number;
  failed: number;
  deadLettered: number;
};
