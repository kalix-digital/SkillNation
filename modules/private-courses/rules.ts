/** Runtime checks and constants for private courses (P21-1). Domain types stay in domain/private-course.ts. */

import type { CourseVisibility } from './domain/private-course';

export const VISIBILITIES = ['public', 'link', 'list'] as const;

/** Same alphabet as the database generator: no 0/O and no 1/I/L, so it is easy to read aloud. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const CODE_GROUP = '[A-HJKMNP-Z2-9]{4}';
export const LINK_TOKEN_PATTERN = new RegExp(`^${CODE_GROUP}-${CODE_GROUP}-${CODE_GROUP}$`);
/** A student-chosen handle, stored with its @ prefix, for example @amaka. */
export const STUDENT_HANDLE_PATTERN = /^@[a-z][a-z0-9_]{2,19}$/;
/** Old random IDs stay valid for accounts that have not chosen a handle yet. */
const LEGACY_STUDENT_ID_PATTERN = new RegExp(`^SN-${CODE_GROUP}-${CODE_GROUP}$`);

export function isCourseVisibility(value: unknown): value is CourseVisibility {
  return typeof value === 'string' && (VISIBILITIES as readonly string[]).includes(value);
}

export function normalizeLinkToken(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const token = value.trim().toUpperCase();
  return LINK_TOKEN_PATTERN.test(token) ? token : null;
}

export function normalizeStudentHandle(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let raw = value.trim().toLowerCase();
  while (raw.startsWith('@')) raw = raw.slice(1);
  return /^[a-z][a-z0-9_]{2,19}$/.test(raw) ? `@${raw}` : null;
}

export function normalizeStudentId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;
  if (raw.startsWith('@')) return normalizeStudentHandle(raw);
  const upper = raw.toUpperCase().replace(/\s+/g, '');
  if (LEGACY_STUDENT_ID_PATTERN.test(upper)) return upper;
  return normalizeStudentHandle(raw);
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function visibilityLabel(visibility: CourseVisibility): string {
  if (visibility === 'link') return 'Anyone with the link';
  if (visibility === 'list') return 'Only my student list';
  return 'Public catalogue';
}
