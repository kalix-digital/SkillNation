import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseTemplate, renderEmail, templateKey } from '@/modules/notifications/application/templates';

describe('versioned templates (SN-MOD-015 s7)', () => {
  const original = { ...process.env };

  beforeEach(() => {
    process.env.APP_URL = 'https://skillnation.test/';
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it('stores the version in the template key', () => {
    expect(templateKey('enrolment_confirmed')).toBe('enrolment_confirmed@1');
  });

  it('parses a versioned key back to its template', () => {
    expect(parseTemplate('enrolment_confirmed@2')).toBe('enrolment_confirmed');
    expect(parseTemplate('enrolment_confirmed')).toBe('enrolment_confirmed');
  });

  it('rejects an unknown template', () => {
    expect(parseTemplate('purchase_receipt@1')).toBeNull();
  });

  it('refuses to render an unknown template, permanently', () => {
    expect(renderEmail('nope@1', {})).toEqual({
      ok: false,
      error: 'unknown template: nope@1',
      permanent: true,
    });
  });

  it('names every missing variable instead of rendering a blank line', () => {
    const result = renderEmail('enrolment_confirmed@1', {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.permanent).toBe(true);
      expect(result.error).toContain('courseTitle');
      expect(result.error).toContain('courseId');
    }
  });

  it('treats whitespace-only variables as missing', () => {
    const result = renderEmail('enrolment_confirmed@1', { courseTitle: '   ', courseId: 'c1' });
    expect(result.ok).toBe(false);
  });

  it('renders subject, text and html with the course link', () => {
    const result = renderEmail('enrolment_confirmed@1', {
      courseTitle: 'Learning TypeScript',
      courseId: 'course-id-1',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subject).toBe('You are enrolled in Learning TypeScript');
      expect(result.text).toContain('https://skillnation.test/learn/course-id-1');
      expect(result.html).toContain('href="https://skillnation.test/learn/course-id-1"');
      expect(result.html).not.toContain('<script');
    }
  });

  it('escapes html in variables (no injection through a course title)', () => {
    const result = renderEmail('enrolment_confirmed@1', {
      courseTitle: '<img src=x onerror="alert(1)">',
      courseId: 'c1',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain('&lt;img');
      expect(result.html).not.toContain('<img');
    }
  });

  it('encodes the course id in the link so a crafted id cannot break out', () => {
    const result = renderEmail('enrolment_confirmed@1', {
      courseTitle: 'Course',
      courseId: '../../admin?x=1',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      // Slashes are percent-encoded, so the crafted id cannot escape /learn/.
      expect(result.html).toContain('/learn/..%2F..%2Fadmin%3Fx%3D1');
    }
  });
});
