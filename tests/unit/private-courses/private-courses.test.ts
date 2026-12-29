import { describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET,
  LINK_TOKEN_PATTERN,
  STUDENT_HANDLE_PATTERN,
  isCourseVisibility,
  normalizeEmail,
  normalizeLinkToken,
  normalizeStudentHandle,
  normalizeStudentId,
  visibilityLabel,
} from '../../../modules/private-courses/domain/private-course';

describe('student ID handle format', () => {
  it('uses only characters that are hard to confuse in link tokens', () => {
    expect(CODE_ALPHABET).not.toMatch(/[0O1IL]/);
  });

  it('accepts a handle with or without @ and normalises case and spaces', () => {
    expect(STUDENT_HANDLE_PATTERN.test('@amaka')).toBe(true);
    expect(normalizeStudentHandle('  @Amaka_1 ')).toBe('@amaka_1');
    expect(normalizeStudentHandle('tunde')).toBe('@tunde');
  });

  it('rejects handles that are too short, too long or badly shaped', () => {
    expect(normalizeStudentHandle('@ab')).toBeNull();
    expect(normalizeStudentHandle('@1amaka')).toBeNull();
    expect(normalizeStudentHandle('@amaka-jane')).toBeNull();
    expect(normalizeStudentHandle('@' + 'a'.repeat(21))).toBeNull();
    expect(normalizeStudentHandle(42)).toBeNull();
  });

  it('keeps accepting old random IDs for accounts that have not chosen a handle', () => {
    expect(normalizeStudentId('  sn-7k4m-92qx ')).toBe('SN-7K4M-92QX');
    expect(normalizeStudentId('@Amaka')).toBe('@amaka');
    expect(normalizeStudentId('SN-0K4M-92QX')).toBeNull();
    expect(normalizeStudentId('SN-7K4M-92Q')).toBeNull();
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
