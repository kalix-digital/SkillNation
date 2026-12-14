export { notifyEnrolment } from './application/notify-enrolment';
export { emailProvider } from './adapters/resend-email-provider';
export type { EmailProvider, OutboundEmail, SendResult } from './ports/email-provider';
export { dispatchDue } from './application/dispatch';
export {
  getMyNotification,
  listMyNotifications,
  markNotificationsRead,
  recordProviderEvent,
} from './adapters/postgres-notification-repository';
export type {
  ClaimedEmail,
  DeliveryStatus,
  DispatchSummary,
  EmailTemplate,
  InAppNotification,
  NotificationPage,
  TemplateVariables,
} from './domain/notification';
