/**
 * Notification domain (SN-SDD-001 s11, SN-FS-OTH-001 s7).
 *
 * Events are named domain events; the notification service maps them to templates and recipients.
 * Email and in-app records are both persisted, and an in-app record is never the only channel for a
 * security-relevant notice.
 */

export type EmailTemplate = 'enrolment_confirmed';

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
