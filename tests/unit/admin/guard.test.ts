import { describe, expect, it } from 'vitest';
import { canAccess, canModerate, canPublish, canSwitchAcademyVisibility, canWrite } from '@/lib/admin/guard';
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

describe('static page CMS guard (SN-SPC-001 D7)', () => {
  it('admits Administrator and Course Manager to the pages area', () => {
    for (const role of ['admin', 'course_manager'] as StaffRole[]) {
      expect(canAccess(actor([role]), 'pages')).toBe(true);
      expect(canWrite(actor([role]), 'pages')).toBe(true);
    }
  });

  it('refuses a moderator, a finance account and an anonymous caller', () => {
    expect(canAccess(actor(['moderator']), 'pages')).toBe(false);
    expect(canWrite(actor(['moderator']), 'pages')).toBe(false);
    expect(canWrite(actor(['finance']), 'pages')).toBe(false);
    expect(canAccess(null, 'pages')).toBe(false);
  });
});

describe('academy taxonomy guard (SN-FS-ACA-001 F01–F04, F10, SN-SEC-003 §4.1)', () => {
  it('admits Administrator, Course Manager and Content Manager', () => {
    for (const role of ['admin', 'course_manager', 'content_manager'] as StaffRole[]) {
      expect(canAccess(actor([role]), 'academies')).toBe(true);
      expect(canWrite(actor([role]), 'academies')).toBe(true);
      expect(canAccess(actor([role]), 'categories')).toBe(true);
      expect(canWrite(actor([role]), 'categories')).toBe(true);
    }
  });

  it('refuses moderator, finance, super_admin, an instructor and anonymous callers', () => {
    for (const role of ['moderator', 'finance', 'super_admin'] as StaffRole[]) {
      expect(canAccess(actor([role]), 'academies')).toBe(false);
      expect(canWrite(actor([role]), 'academies')).toBe(false);
    }
    expect(canAccess(actor(['moderator']), 'categories')).toBe(false);
    expect(canAccess(null, 'academies')).toBe(false);
    expect(canAccess(actor([]), 'categories')).toBe(false);
  });
});

describe('academy visibility switch (SN-FS-ACA-001 §8, settings_admin_write)', () => {
  it('allows the Administrator alone', () => {
    expect(canSwitchAcademyVisibility(actor(['admin']))).toBe(true);
    expect(canSwitchAcademyVisibility(actor(['super_admin']))).toBe(false);
    expect(canSwitchAcademyVisibility(actor(['course_manager']))).toBe(false);
    expect(canSwitchAcademyVisibility(actor(['content_manager']))).toBe(false);
    expect(canSwitchAcademyVisibility(actor(['moderator']))).toBe(false);
    expect(canSwitchAcademyVisibility(actor(['finance']))).toBe(false);
    expect(canSwitchAcademyVisibility(null)).toBe(false);
  });
});
