import { describe, expect, it } from 'vitest';
import {
  formatBlogDate,
  parseTagList,
  readingMinutes,
  validateBlogFields,
  validateCoverFile,
  validateSections,
} from '@/modules/blog/application/rules';
import { parsePublicBlogInput } from '@/modules/blog/application/public-blog';
import { parseSearchInput } from '@/modules/search/application/search';

const validRaw = {
  slug: 'study-timetable-guide',
  title: 'How to build a study timetable',
  excerpt: 'A practical plan for building a weekly study timetable you can keep.',
  categoryId: '00000000-0000-0000-0000-000000000001',
  coverImagePath: '/images/blog-ai-tools.jpg',
  coverImageAlt: 'A student writing a timetable',
  authorDisplayName: 'SkillNation Team',
  seoTitle: '',
  seoDescription: '',
  tags: ['study-skills'],
  bodySections: [{ heading: 'Start small', paragraphs: ['Plan two hours first.'], bullets: ['Keep it visible.'] }],
};

describe('blog validation rules (SN-FS-CH-001 §4.1)', () => {
  it('accepts a complete post and trims optional fields', () => {
    const result = validateBlogFields(validRaw, { requireSlug: true });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.slug).toBe('study-timetable-guide');
      expect(result.value.seoTitle).toBeNull();
      expect(result.value.tags).toEqual(['study-skills']);
    }
  });

  it.each([
    [{ ...validRaw, slug: 'Bad Slug!' }, 'slug'],
    [{ ...validRaw, title: 'Hi' }, 'title'],
    [{ ...validRaw, excerpt: 'Too short' }, 'excerpt'],
    [{ ...validRaw, title: 'Has <b>HTML</b>' }, 'title'],
    [{ ...validRaw, bodySections: [] }, 'bodySections'],
    [{ ...validRaw, tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] }, 'tags'],
  ])('refuses invalid fields (%j)', (raw, field) => {
    const result = validateBlogFields(raw, { requireSlug: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.field).toBe(field);
  });

  it('rejects raw HTML in headings, paragraphs and bullets', () => {
    expect(validateSections([{ heading: '<b>x</b>', paragraphs: ['ok'] }]).ok).toBe(false);
    expect(validateSections([{ paragraphs: ['Hello <script>alert(1)</script>'] }]).ok).toBe(false);
    expect(validateSections([{ bullets: ['Use <img onerror=x>'] }]).ok).toBe(false);
    expect(validateSections([{ paragraphs: ['Plain text < 100'] }]).ok).toBe(false);
  });

  it('requires at least one paragraph or bullet per section', () => {
    expect(validateSections([{ heading: 'Empty' }]).ok).toBe(false);
    expect(validateSections([{ heading: 'One bullet', bullets: ['Item'] }]).ok).toBe(true);
  });

  it('checks cover type and size', () => {
    expect(validateCoverFile({ name: 'cover.png', type: 'image/png', size: 1024, bytes: new Uint8Array() }).ok).toBe(true);
    expect(validateCoverFile({ name: 'cover.gif', type: 'image/gif', size: 1024, bytes: new Uint8Array() }).ok).toBe(false);
    expect(validateCoverFile({ name: 'cover.jpg', type: 'image/jpeg', size: 2 * 1024 * 1024 + 1, bytes: new Uint8Array() }).ok).toBe(false);
  });

  it('parses and dedupes comma tag lists and formats dates', () => {
    expect(parseTagList('Study, study ,career')).toEqual(['study', 'career']);
    expect(formatBlogDate('2026-12-10T00:00:00Z')).toBe('Dec 10, 2026');
    expect(readingMinutes([{ paragraphs: ['word '.repeat(400)] }])).toBe(2);
  });
});

describe('public blog query parsing', () => {
  it('accepts valid filters and defaults', () => {
    const parsed = parsePublicBlogInput({ q: 'study', category: 'study-skills', tag: 'exams', page: '2' });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.query).toMatchObject({ search: 'study', category: 'study-skills', tag: 'exams', page: 2 });
  });

  it.each([
    [{ q: 'a'.repeat(101) }, 'q'],
    [{ category: 'Bad Category' }, 'category'],
    [{ tag: '../x' }, 'tag'],
    [{ page: '0' }, 'page'],
    [{ page: 'abc' }, 'page'],
  ])('refuses invalid query %j', (raw, field) => {
    const parsed = parsePublicBlogInput(raw as Record<string, string>);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.field).toBe(field);
  });
});

describe('unified search query parsing', () => {
  it('accepts q, type and page', () => {
    expect(parseSearchInput({ q: 'design', type: 'courses', page: '2' })).toEqual({ ok: true, q: 'design', type: 'courses', page: 2 });
    expect(parseSearchInput({})).toEqual({ ok: true, q: '', type: 'all', page: 1 });
  });

  it.each([
    [{ q: 'a' }, 'q'],
    [{ q: 'a'.repeat(101) }, 'q'],
    [{ q: 'design', type: 'videos' }, 'type'],
    [{ q: 'design', page: '0' }, 'page'],
    [{ q: 'design', page: '1.5' }, 'page'],
  ])('refuses invalid input %j', (raw, field) => {
    const parsed = parseSearchInput(raw);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.field).toBe(field);
  });
});
