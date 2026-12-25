/**
 * Community option lists shared by the server use cases and the client controls
 * (SN-FS-COM-001 §6, §7.1, SN-LEG-006). No server imports, so it is safe in the browser bundle.
 */

export const COMMUNITY_REPORT_CATEGORIES = [
  { value: 'spam', label: 'Spam' },
  { value: 'scam_fraud', label: 'Scam or fraud' },
  { value: 'harassment_bullying', label: 'Harassment or bullying' },
  { value: 'hate_speech', label: 'Hate speech' },
  { value: 'sexual_content', label: 'Sexual content' },
  { value: 'violence_threats', label: 'Violence or threats' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'personal_data', label: 'Personal data exposed' },
  { value: 'copyright', label: 'Copyright' },
  { value: 'other', label: 'Other' },
] as const;

export const COMMUNITY_MODERATION_ACTIONS = [
  { value: 'hide', label: 'Hide' },
  { value: 'remove', label: 'Remove' },
  { value: 'restore', label: 'Restore' },
  { value: 'warn', label: 'Warn author' },
  { value: 'mute', label: 'Mute author' },
  { value: 'ban', label: 'Ban author' },
  { value: 'resolve', label: 'Resolve report' },
] as const;

export const COMMUNITY_REASON_CATEGORIES = [
  { value: 'harassment_bullying', label: 'Harassment or bullying' },
  { value: 'hate_speech', label: 'Hate speech' },
  { value: 'spam_or_scam', label: 'Spam or scam' },
  { value: 'sexual_content', label: 'Sexual content' },
  { value: 'violence_threats', label: 'Violence or threats' },
  { value: 'personal_data', label: 'Personal data exposed' },
  { value: 'copyright', label: 'Copyright' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Other' },
] as const;

export const COMMUNITY_MUTE_HOURS = [24, 168, 720] as const;

export const COMMUNITY_REPORT_LABELS: Record<string, string> = Object.fromEntries(
  COMMUNITY_REPORT_CATEGORIES.map((item) => [item.value, item.label]),
);
