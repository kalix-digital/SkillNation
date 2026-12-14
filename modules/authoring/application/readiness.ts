import type { AuthoringCourse, AuthoringLesson } from '../domain/authoring';

/**
 * SN-FS-CM-001 §4 F12 and §5 SN-BR-303: the checklist a course must clear before it can be submitted
 * for review. Submission itself is P10-5 (SN-API-049); this function is the rule it will consult.
 *
 * A course is blocked by **zero chapters, an empty chapter, no thumbnail or an invalid price**
 * (SN-BR-303). The title and outcomes rules come from §7's content table, and a lesson with no
 * content for its own type cannot teach anything, so it blocks too. Everything else — description,
 * requirements, promo media — is optional in the suite and is not invented here.
 */

export type ReadinessId =
  | 'title'
  | 'outcomes'
  | 'thumbnail'
  | 'chapters'
  | 'chapter_lessons'
  | 'lesson_content'
  | 'price';

export type ReadinessItem = {
  id: ReadinessId;
  label: string;
  ready: boolean;
  /** What is wrong, phrased as the fix; null when the item passes. */
  detail: string | null;
};

export type CourseReadiness = {
  ready: boolean;
  items: ReadinessItem[];
  /** Ids of the blocking items, in checklist order. */
  blocked: ReadinessId[];
};

const MAX_OUTCOMES = 12;
const MAX_OUTCOME_CHARS = 120;

function lessonHasContent(lesson: AuthoringLesson): boolean {
  switch (lesson.type) {
    case 'video':
      return lesson.mediaAssetId !== null && lesson.mediaAssetId.trim() !== '';
    case 'text':
      return lesson.body !== null && lesson.body.trim() !== '';
    case 'image':
      return lesson.imageUrl !== null && lesson.imageUrl.trim() !== '';
    case 'audio':
      return lesson.mediaAssetId !== null && lesson.mediaAssetId.trim() !== '';
    case 'resource':
      return (
        lesson.resourceUrl !== null &&
        lesson.resourceUrl.trim() !== '' &&
        lesson.resourceName !== null &&
        lesson.resourceName.trim() !== ''
      );
    default:
      return false;
  }
}

export function courseReadiness(course: AuthoringCourse): CourseReadiness {
  const lessons = course.chapters.flatMap((chapter) => chapter.lessons);
  const emptyChapters = course.chapters.filter((chapter) => chapter.lessons.length === 0);
  const emptyLessons = lessons.filter((lesson) => !lessonHasContent(lesson));
  const outcomesOk =
    course.outcomes.length >= 1 &&
    course.outcomes.length <= MAX_OUTCOMES &&
    course.outcomes.every((item) => item.trim().length > 0 && item.length <= MAX_OUTCOME_CHARS);

  const items: ReadinessItem[] = [
    {
      id: 'title',
      label: 'Title between 5 and 120 characters',
      ready: course.title.trim().length >= 5 && course.title.trim().length <= 120,
      detail:
        course.title.trim().length >= 5 && course.title.trim().length <= 120
          ? null
          : 'Give the course a title between 5 and 120 characters.',
    },
    {
      id: 'outcomes',
      label: '1–12 outcomes, each 120 characters or fewer',
      ready: outcomesOk,
      detail: outcomesOk
        ? null
        : `Add at least one outcome and keep the list to ${MAX_OUTCOMES} items of ${MAX_OUTCOME_CHARS} characters or fewer.`,
    },
    {
      id: 'thumbnail',
      label: 'Thumbnail image',
      ready: course.thumbnailUrl !== null && course.thumbnailUrl.trim() !== '',
      detail:
        course.thumbnailUrl !== null && course.thumbnailUrl.trim() !== ''
          ? null
          : 'Add a thumbnail link (16:9, at least 1280×720).',
    },
    {
      id: 'chapters',
      label: 'At least one chapter',
      ready: course.chapters.length > 0,
      detail: course.chapters.length > 0 ? null : 'Add the first chapter.',
    },
    {
      id: 'chapter_lessons',
      label: 'Every chapter has at least one lesson',
      ready: course.chapters.length > 0 && emptyChapters.length === 0,
      detail:
        course.chapters.length > 0 && emptyChapters.length === 0
          ? null
          : emptyChapters.length > 0
            ? `Add a lesson to: ${emptyChapters.map((chapter) => `“${chapter.title}”`).join(', ')}.`
            : 'Add a chapter, then a lesson inside it.',
    },
    {
      id: 'lesson_content',
      label: 'Every lesson has its content',
      ready: emptyLessons.length === 0,
      detail:
        emptyLessons.length === 0
          ? null
          : `Add the missing content to: ${emptyLessons.map((lesson) => `“${lesson.title}”`).join(', ')}.`,
    },
    {
      id: 'price',
      label: 'Price is valid for the access type',
      ready: course.accessType !== 'paid' || course.priceMinor > 0,
      detail:
        course.accessType !== 'paid' || course.priceMinor > 0
          ? null
          : 'A paid course needs a price greater than zero.',
    },
  ];

  const blocked = items.filter((item) => !item.ready).map((item) => item.id);
  return { ready: blocked.length === 0, items, blocked };
}
