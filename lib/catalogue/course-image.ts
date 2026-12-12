import type { CourseSummary } from '@/modules/catalogue';

/**
 * Catalogue thumbnails (SN-UIS-001 s9.1).
 *
 * `CourseSummary.thumbnailUrl` is always null today: object storage signing arrives with uploads in
 * R2. Until then each category keeps a stand-in photograph, so a card is never a blank rectangle.
 */
const FALLBACK_BY_CATEGORY: Record<string, string> = {
  'ui-ux-design': '/images/course-ui-ux.jpg',
  'web-development': '/images/course-web-development.jpg',
  'digital-marketing': '/images/course-digital-marketing.jpg',
  'practical-learning': '/images/course-data-science.jpg',
};

const DEFAULT_IMAGE = '/images/course-data-science.jpg';

export function courseImage(course: Pick<CourseSummary, 'thumbnailUrl' | 'category'>): {
  src: string;
  remote: boolean;
} {
  const src =
    course.thumbnailUrl ?? FALLBACK_BY_CATEGORY[course.category.slug] ?? DEFAULT_IMAGE;
  return { src, remote: src.startsWith('http') };
}
