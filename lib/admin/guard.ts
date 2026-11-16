import type { Actor, StaffRole } from '@/lib/auth/actor';

export type AdminArea = 'users' | 'courses' | 'categories' | 'audit';

/**
 * Which staff role may do what, per the SN-FS-ADM role table. Kept beside the routes rather than
 * derived from capabilities: the console is a privileged surface and each area names its roles.
 */
const AREA_ROLES: Record<AdminArea, StaffRole[]> = {
  users: ['admin'],
  courses: ['admin', 'course_manager', 'moderator'],
  categories: ['admin', 'course_manager'],
  audit: ['admin', 'course_manager', 'moderator', 'finance', 'super_admin'],
};

export function canAccess(actor: Actor | null, area: AdminArea): actor is Actor {
  if (!actor) return false;
  return actor.roles.some((role) => AREA_ROLES[area].includes(role));
}

/** Roles that may mutate, as opposed to read. */
export function canWrite(actor: Actor | null, area: Exclude<AdminArea, 'audit'>): actor is Actor {
  if (!actor) return false;
  if (area === 'users') return actor.roles.includes('admin');
  if (area === 'categories') {
    return actor.roles.includes('admin') || actor.roles.includes('course_manager');
  }
  return actor.roles.some((role) =>
    (['admin', 'course_manager', 'moderator'] as StaffRole[]).includes(role),
  );
}
