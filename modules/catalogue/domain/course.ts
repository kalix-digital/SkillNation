export type AccessType = 'free' | 'free_referral' | 'paid';
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type LessonType = 'video' | 'text' | 'mixed' | 'quiz' | 'resource';

export type Money = { amount: number; currency: string };

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  accentColour: string | null;
  position: number;
};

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

export type CourseDetail = CourseSummary & {
  description: string | null;
  outcomes: string[];
  requirements: string[];
  previewChapterCount: number;
  publishedAt: string | null;
  chapters: CurriculumChapter[];
};
