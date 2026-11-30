import { describe, expect, it } from 'vitest';
import { canAccess, canModerate, canPublish, canWrite } from '@/lib/admin/guard';
import type { Actor, StaffRole } from '@/lib/auth/actor';

function actor(roles: StaffRole[]): Actor {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'staff@example.test',
    accessToken: 'token',
    roles,
    instructorStatus: null,
    displayName: 'Staff One',
    bio: null,
    locale: 'en-NG',
    emailVerified: true,
  };
}

describe('course publication guard (SN-CMS-001 G5, D13)', () => {
  it('admits Administrator and Course Manager', () => {
    expect(canPublish(actor(['admin']))).toBe(true);
    expect(canPublish(actor(['course_manager']))).toBe(true);
  });

  it('refuses a moderator, who still reviews the same courses', () => {
    const moderator = actor(['moderator']);
    expect(canPublish(moderator)).toBe(false);
    expect(canModerate(moderator)).toBe(true);
    expect(canWrite(moderator, 'courses')).toBe(true);
    expect(canAccess(moderator, 'courses')).toBe(true);
  });

  it('refuses an anonymous caller and a role with no course duty', () => {
    expect(canPublish(null)).toBe(false);
    expect(canPublish(actor(['finance']))).toBe(false);
    expect(canPublish(actor(['super_admin']))).toBe(false);
  });
});
