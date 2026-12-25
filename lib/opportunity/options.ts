/**
 * Opportunities option lists shared by the server use cases and the client controls
 * (SN-FS-OPP-001 §3, §4, §9). No server imports, so it is safe in the browser bundle.
 */

export const OPPORTUNITY_TYPES = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'internship', label: 'Internship' },
  { value: 'remote', label: 'Remote role' },
  { value: 'contract', label: 'Contract' },
  { value: 'scholarship', label: 'Scholarship' },
  { value: 'grant', label: 'Grant' },
  { value: 'fellowship', label: 'Fellowship' },
  { value: 'volunteer', label: 'Volunteering' },
  { value: 'competition', label: 'Competition' },
  { value: 'training', label: 'Training' },
] as const;

export const OPPORTUNITY_REPORT_CATEGORIES = [
  { value: 'scam_fee_request', label: 'Scam or fee request' },
  { value: 'fake_misleading', label: 'Fake or misleading' },
  { value: 'expired', label: 'Expired' },
  { value: 'discrimination_harassment', label: 'Discrimination or harassment' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Other' },
] as const;

export const OPPORTUNITY_VERIFICATION_METHODS = [
  { value: 'organisation_website', label: 'Organisation website' },
  { value: 'official_announcement', label: 'Official announcement' },
  { value: 'direct_contact', label: 'Direct contact' },
  { value: 'other', label: 'Other' },
] as const;

export const OPPORTUNITY_MODERATION_ACTIONS = [
  { value: 'dismiss', label: 'Dismiss report (keep listing)' },
  { value: 'hide', label: 'Keep hidden' },
  { value: 'restore', label: 'Restore listing' },
  { value: 'remove', label: 'Remove listing (Administrator only)' },
] as const;

export const OPPORTUNITY_STATE_LABELS: Record<string, string> = {
  draft: 'Draft',
  verified: 'Verified',
  published: 'Published',
  expired: 'Expired',
  unpublished: 'Unpublished',
  unpublished_pending_review: 'Hidden, pending review',
  archived: 'Archived',
};

export const OPPORTUNITY_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  OPPORTUNITY_TYPES.map((item) => [item.value, item.label]),
);

export const OPPORTUNITY_REPORT_LABELS: Record<string, string> = Object.fromEntries(
  OPPORTUNITY_REPORT_CATEGORIES.map((item) => [item.value, item.label]),
);

export const OPPORTUNITY_VERIFICATION_LABELS: Record<string, string> = Object.fromEntries(
  OPPORTUNITY_VERIFICATION_METHODS.map((item) => [item.value, item.label]),
);
