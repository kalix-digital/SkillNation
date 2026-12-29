import { describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET,
  LINK_TOKEN_PATTERN,
  STUDENT_ID_PATTERN,
  isCourseVisibility,
  normalizeEmail,
  normalizeLinkToken,
  normalizeStudentId,
  visibilityLabel,
} from '../../../modules/private-courses/domain/private-course';

describe('student ID format', () => {
  it('uses only characters that are hard to confuse', () => {
    expect(CODE_ALPHABET).not.toMatch(/[0O1IL]/);
  });

  it('accepts a well-shaped ID and normalises case and spaces', () => {
    expect(STUDENT_ID_PATTERN.test('SN-7K4M-92QX')).toBe(true);
    expect(normalizeStudentId('  sn-7k4m 92qx ')).toBe('SN-7K4M-92QX');
  });

  it('rejects confused characters and wrong shapes', () => {
    expect(normalizeStudentId('SN-0K4M-92QX')).toBeNull();
    expect(normalizeStudentId('SN-IK4M-92QX')).toBeNull();
    expect(normalizeStudentId('SN-7K4M-92Q')).toBeNull();
    expect(normalizeStudentId('7K4M-92QX')).toBeNull();
    expect(normalizeStudentId(42)).toBeNull();
  });
});

describe('share link token format', () => {
  it('accepts three groups of four safe characters', () => {
    expect(LINK_TOKEN_PATTERN.test('ABCD-EFGH-JKMN')).toBe(true);
    expect(normalizeLinkToken(' abcd-efgh-jkmn ')).toBe('ABCD-EFGH-JKMN');
  });

  it('rejects guessable or malformed tokens', () => {
    expect(normalizeLinkToken('my-course')).toBeNull();
    expect(normalizeLinkToken('ABCD-EFGH')).toBeNull();
    expect(normalizeLinkToken('ABCD-EFG1-JKMN')).toBeNull();
    expect(normalizeLinkToken(null)).toBeNull();
  });
});

describe('visibility and email checks', () => {
  it('recognises only the three visibility values', () => {
    expect(isCourseVisibility('public')).toBe(true);
    expect(isCourseVisibility('link')).toBe(true);
    expect(isCourseVisibility('list')).toBe(true);
    expect(isCourseVisibility('private')).toBe(false);
    expect(visibilityLabel('list')).toBe('Only my student list');
  });

  it('normalises emails and refuses empty or malformed ones', () => {
    expect(normalizeEmail(' Student@School.EDU ')).toBe('student@school.edu');
    expect(normalizeEmail('no-at-sign')).toBeNull();
    expect(normalizeEmail('')).toBeNull();
  });
});
