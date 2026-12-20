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

describe('instructor application templates (SN-MOD-006 s9, SN-IAP-001 s8)', () => {
  const original = { ...process.env };

  beforeEach(() => {
    process.env.APP_URL = 'https://skillnation.test';
  });

  afterEach(() => {
    process.env = { ...original };
  });

  /** The SQL queues its payload with jsonb_build_object, so numbers arrive as numbers. */
  const payload = (values: Record<string, unknown>): Record<string, string> =>
    values as unknown as Record<string, string>;

  it.each([
    'instructor_application_received',
    'instructor_changes_requested',
    'instructor_approved',
    'instructor_rejected',
    'instructor_revoked',
  ] as const)('stores and parses %s at version 1', (name) => {
    expect(templateKey(name)).toBe(`${name}@1`);
    expect(parseTemplate(`${name}@1`)).toBe(name);
  });

  it('acknowledges a submission with the response time and a link to the status page', () => {
    const result = renderEmail(
      'instructor_application_received@1',
      payload({ displayName: 'Ada', revision: 2, expectedResponseDays: 5 }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subject).toBe('We have your instructor application');
      expect(result.text).toContain('Hi Ada');
      expect(result.text).toContain('revision 2');
      expect(result.text).toContain('within 5 days');
      expect(result.html).toContain('href="https://skillnation.test/instructor"');
    }
  });

  it('carries the reviewer note and links to the form when changes are requested', () => {
    const result = renderEmail(
      'instructor_changes_requested@1',
      payload({ displayName: 'Ada', reason: 'Tell us which courses you would teach.' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain('Tell us which courses you would teach.');
      expect(result.html).toContain('https://skillnation.test/instructor/apply');
    }
  });

  it('states the next step, the profile URL and the commission rule on approval', () => {
    const result = renderEmail(
      'instructor_approved@1',
      payload({ displayName: 'Ada', revision: 1, profileUrl: '/instructors/ada-lovelace' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subject).toBe('You are now an instructor on SkillNation');
      expect(result.text).toContain('https://skillnation.test/instructors/ada-lovelace');
      expect(result.text).toContain('Commission terms');
      expect(result.text).toContain('future sales');
    }
  });

  it('builds its links from the deployment address when no APP_URL is set', () => {
    // A deployment that configures no APP_URL still knows its own address through Vercel, so an
    // approval email must not point the new instructor at localhost.
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'skillnation-v1.vercel.app';

    const result = renderEmail(
      'instructor_approved@1',
      payload({ displayName: 'Ada', revision: 1, profileUrl: '/instructors/ada-lovelace' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain('https://skillnation-v1.vercel.app/instructors/ada-lovelace');
      expect(result.text).not.toContain('localhost');
    }
  });

  it('states the reason and the reapply policy on rejection', () => {
    const result = renderEmail(
      'instructor_rejected@1',
      payload({ displayName: 'Ada', reason: 'The portfolio did not show teaching experience.', coolingDays: 30 }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain('The portfolio did not show teaching experience.');
      expect(result.text).toContain('after 30 days');
    }
  });

  it('states the reason, the unlisted courses and the retained learner access on revocation', () => {
    const result = renderEmail(
      'instructor_revoked@1',
      payload({ displayName: 'Ada', reason: 'Repeated policy breaches.', coursesUnlisted: 3 }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain('Repeated policy breaches.');
      expect(result.text).toContain('3 of your published course(s)');
      expect(result.text).toContain('keep access');
    }
  });

  it.each([
    ['instructor_application_received@1', { displayName: 'Ada' }, 'expectedResponseDays'],
    ['instructor_changes_requested@1', { displayName: 'Ada' }, 'reason'],
    ['instructor_approved@1', { displayName: 'Ada' }, 'profileUrl'],
    ['instructor_rejected@1', { displayName: 'Ada', reason: 'A reason that is long enough' }, 'coolingDays'],
    ['instructor_revoked@1', { displayName: 'Ada' }, 'reason'],
  ] as const)('refuses to render %s without %s', (template, values, missing) => {
    const result = renderEmail(template, payload(values));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.permanent).toBe(true);
      expect(result.error).toContain(missing);
    }
  });

  it('escapes the reviewer reason it prints', () => {
    const result = renderEmail(
      'instructor_changes_requested@1',
      payload({ displayName: '<b>Ada</b>', reason: '<script>alert(1)</script> add detail' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain('&lt;script&gt;');
      expect(result.html).not.toContain('<script>');
      expect(result.html).toContain('&lt;b&gt;Ada&lt;/b&gt;');
    }
  });
});

describe('instructor template payload edges', () => {
  beforeEach(() => {
    process.env.APP_URL = 'https://skillnation.test';
  });

  it('acknowledges a submission that carries no revision', () => {
    const result = renderEmail('instructor_application_received@1', {
      displayName: 'Ada',
      expectedResponseDays: '5',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).not.toContain('revision');
      expect(result.text).toContain('within 5 days');
    }
  });

  it('omits the course count on revocation when the payload has none', () => {
    const result = renderEmail('instructor_revoked@1', {
      displayName: 'Ada',
      reason: 'Repeated policy breaches.',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain('Your courses have been removed from the catalogue.');
      expect(result.text).not.toContain('of your published course(s)');
    }
  });
});

describe('course moderation templates (SN-FS-CM-001 s10, SN-CMS-001 s5.5)', () => {
  const original = { ...process.env };

  beforeEach(() => {
    process.env.APP_URL = 'https://skillnation.test';
  });

  afterEach(() => {
    process.env = { ...original };
  });

  /** `catalogue.queue_course_notice` builds its payload with jsonb_build_object. */
  const payload = (values: Record<string, unknown>): Record<string, string> =>
    values as unknown as Record<string, string>;

  const COURSE = '33333333-3333-4333-8333-333333333333';

  it.each([
    'course_submitted',
    'course_approved',
    'course_rejected',
    'course_changes_requested',
  ] as const)('stores and parses %s at version 1', (name) => {
    expect(templateKey(name)).toBe(`${name}@1`);
    expect(parseTemplate(`${name}@1`)).toBe(name);
  });

  it('names the course, its owner and its curriculum to the reviewer', () => {
    const result = renderEmail(
      'course_submitted@1',
      payload({
        courseId: COURSE,
        courseTitle: 'Practical Project Management',
        ownerName: 'Ada Lovelace',
        chapterCount: 2,
        lessonCount: 5,
        queueUrl: '/admin/courses?lifecycle=submitted',
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subject).toBe('Review needed: Practical Project Management');
      expect(result.text).toContain('Ada Lovelace');
      expect(result.text).toContain('2 chapters and 5 lessons');
      expect(result.html).toContain('href="https://skillnation.test/admin/courses');
    }
  });

  it('singularises a one-chapter curriculum and survives a bare payload', () => {
    const one = renderEmail('course_submitted@1', payload({ courseTitle: 'Solo', chapterCount: 1, lessonCount: 1 }));
    expect(one.ok).toBe(true);
    if (one.ok) expect(one.text).toContain('1 chapter and 1 lesson.');

    const bare = renderEmail('course_submitted@1', payload({ courseTitle: 'Solo' }));
    expect(bare.ok).toBe(true);
    if (bare.ok) {
      expect(bare.text).toContain('An instructor submitted');
      expect(bare.text).not.toContain('chapter');
      expect(bare.html).toContain('/admin/courses?lifecycle=submitted');
    }
  });

  it('states that approval is not publication and links the course', () => {
    const result = renderEmail(
      'course_approved@1',
      payload({ courseId: COURSE, courseTitle: 'Practical Project Management', reviewerName: 'Grace Hopper' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subject).toContain('Practical Project Management');
      expect(result.text).toContain('Grace Hopper approved it.');
      expect(result.text).toContain('Publishing is a separate staff step');
      expect(result.text).toContain(`https://skillnation.test/instructor/courses/${COURSE}`);
    }
  });

  it('falls back to the course list when approval carries no course id', () => {
    const result = renderEmail('course_approved@1', payload({ courseTitle: 'Solo' }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.text).toContain('A moderator approved it.');
      expect(result.text).toContain('https://skillnation.test/instructor/courses');
    }
  });

  it.each(['course_rejected', 'course_changes_requested'] as const)(
    'carries the reviewer reason and the resubmit path for %s',
    (name) => {
      const result = renderEmail(
        `${name}@1`,
        payload({ courseId: COURSE, courseTitle: 'Solo', reason: 'Add an assessment to chapter one.' }),
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.text).toContain("The reviewer's");
        expect(result.text).toContain('Add an assessment to chapter one.');
        expect(result.text).toContain('submit it again');
        expect(result.html).toContain(`/instructor/courses/${COURSE}`);
      }
    },
  );

  it.each([
    ['course_submitted@1', {}, 'courseTitle'],
    ['course_approved@1', {}, 'courseTitle'],
    ['course_rejected@1', { courseTitle: 'Solo' }, 'reason'],
    ['course_changes_requested@1', { reason: 'Add an assessment to chapter one.' }, 'courseTitle'],
  ] as const)('refuses to render %s without %s', (template, values, missing) => {
    const result = renderEmail(template, payload(values));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.permanent).toBe(true);
      expect(result.error).toContain(missing);
    }
  });

  it('renders the AI daily spend alert at 70% and 90% and names missing fields', () => {
    expect(templateKey('ai_spend_alert')).toBe('ai_spend_alert@1');
    const result = renderEmail('ai_spend_alert@1', {
      day: '2026-12-20',
      thresholdPercent: '70',
      spendUsdMicros: '7000000',
      capUsdMicros: '10000000',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subject).toContain('70%');
      expect(result.text).toContain('$7.00 of $10.00');
      expect(result.html).toContain('/admin/ai/credits');
    }
    const missing = renderEmail('ai_spend_alert@1', { day: '2026-12-20' });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.permanent).toBe(true);
      expect(missing.error).toContain('thresholdPercent');
    }
  });

  it('escapes the course title and the reviewer reason', () => {
    const result = renderEmail(
      'course_changes_requested@1',
      payload({
        courseTitle: '<b>Course</b>',
        reason: '<script>alert(1)</script> add detail',
        courseId: COURSE,
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain('&lt;script&gt;');
      expect(result.html).not.toContain('<script>');
      expect(result.html).toContain('&lt;b&gt;Course&lt;/b&gt;');
    }
  });
});
