export type AccessType = 'free' | 'free_referral' | 'paid';
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type LessonType = 'video' | 'text' | 'mixed' | 'quiz' | 'resource' | 'audio';

export type Money = { amount: number; currency: string };

export type AcademyRef = { id: string; slug: string; name: string };

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  accentColour: string | null;
  position: number;
  /** The academy this category belongs to; null only if the academy is inactive or not public. */
  academy: AcademyRef | null;
};

/** SN-FS-ACA-001: an academy groups categories; counts are real rows and never invented. */
export type Academy = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  iconKey: string | null;
  accentColour: string | null;
  position: number;
  categoryCount: number;
  courseCount: number;
};

export type AcademyCategory = Category & { courseCount: number };
export type AcademyDetail = Academy & { categories: AcademyCategory[] };

export type CourseSummary = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: { id: string; slug: string; name: string };
  level: CourseLevel;
  accessType: AccessType;
  price: Money;
  thumbnailUrl: string | null;
  instructor: { slug: string; displayName: string } | null;
  /** Reviews arrive in R4, so no rating exists yet. */
  rating: null;
  lessonCount: number;
  durationMinutes: number;
  /** Drives the "New" badge on the catalogue card; null for a course that is not published. */
  publishedAt: string | null;
};

export type CurriculumLesson = {
  id: string;
  title: string;
  type: LessonType;
  position: number;
  durationSeconds: number | null;
  isPreview: boolean;
  locked: boolean;
};

export type CurriculumChapter = {
  id: string;
  title: string;
  position: number;
  lessons: CurriculumLesson[];
};

/** SN-FS-REF-001 F08 / SN-API-073: how far the caller is from unlocking a `free_referral` course. */
export type ReferralRequirement = {
  threshold: number;
  qualifiedCount: number;
  remaining: number;
  unlocked: boolean;
};

export type CourseDetail = CourseSummary & {
  description: string | null;
  outcomes: string[];
  requirements: string[];
  previewChapterCount: number;
  publishedAt: string | null;
  chapters: CurriculumChapter[];
};
