/** Response types of the web API used by the mobile screens (SN-MOB-001 §8). */

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type AccessType = 'free' | 'free_referral' | 'paid';
export type LessonType = 'video' | 'text' | 'mixed' | 'quiz' | 'resource' | 'audio';

export type Money = { amount: number; currency: string };

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  accentColour: string | null;
  position: number;
  academy: { id: string; slug: string; name: string } | null;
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
  rating: null;
  lessonCount: number;
  durationMinutes: number;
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

export type CourseDetail = CourseSummary & {
  description: string | null;
  outcomes: string[];
  requirements: string[];
  previewChapterCount: number;
  chapters: CurriculumChapter[];
};

export type Progress = { completedLessons: number; totalLessons: number; percent: number };

export type EnrolmentSummary = {
  courseId: string;
  slug: string;
  title: string;
  thumbnailUrl: string | null;
  category: { slug: string; name: string };
  status: 'active' | 'completed' | 'cancelled';
  source: 'free' | 'purchase' | 'referral' | 'admin_grant';
  enrolledAt: string;
  lastActivityAt: string | null;
  completedAt: string | null;
  progress: Progress;
  durationMinutes: number | null;
  learnedSeconds: number;
  nextLesson: { id: string; title: string } | null;
  instructorName: string | null;
};

export type EnrolOutcome = {
  enrolmentId: string;
  courseId: string;
  entitlement: { id: string; source: string; revokedAt: null };
  progress: Progress;
};

export type MeData = {
  actor: {
    id: string;
    email: string;
    displayName: string;
    bio: string | null;
    locale: string;
    roles: string[];
    instructorStatus: string | null;
  };
  preferences: Record<string, unknown>;
  capabilities: Record<string, unknown>;
};

export type RegisterStatus = 'verification_sent' | 'registered';

export type LessonMedia = {
  provider: 'youtube' | 'protected';
  playbackUrl: string;
  expiresAt: string | null;
};

export type LessonResource = { id: string; name: string; sizeBytes: number | null };

export type LessonPayload = {
  lesson: {
    id: string;
    title: string;
    type: string;
    durationSeconds: number | null;
    body: string | null;
    imageUrl: string | null;
    media: LessonMedia | null;
    resources: LessonResource[];
  };
  navigation: { previousLessonId: string | null; nextLessonId: string | null };
  progress: { completed: boolean; positionSeconds: number };
};

export type ProgressUpdate = {
  lessonId: string;
  completedAt: string | null;
  progress: Progress;
};

export type ReviewDistribution = { 1: number; 2: number; 3: number; 4: number; 5: number };

export type CourseReviewSummary = {
  average: number;
  reviewCount: number;
  stars: ReviewDistribution;
};

export type CourseReview = {
  id: string;
  rating: number;
  body: string | null;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  helpfulCount: number;
  helpfulByMe: boolean;
  isMine: boolean;
};

export type CourseReviewPage = {
  summary: CourseReviewSummary;
  reviews: CourseReview[];
};

export type QuizOption = { id: string; text: string };
export type QuizQuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'short_answer';
export type AttemptStatus = 'in_progress' | 'submitted' | 'timed_out';

export type StudentQuiz = {
  quizId: string;
  title: string;
  passPercent: number;
  attemptLimit: number | null;
  timeLimitMinutes: number | null;
  questionCount: number;
  attemptsUsed: number;
  inProgressAttemptId: string | null;
  bestPercent: number | null;
  passed: boolean;
};

export type AttemptQuestion = {
  id: string;
  prompt: string;
  type: QuizQuestionType;
  options: QuizOption[];
  points: number;
  position: number;
  answer?: unknown;
  correctOptionIds?: string[];
  explanation?: string | null;
  isCorrect?: boolean;
};

export type QuizAttempt = {
  attemptId: string;
  quizId: string;
  title: string;
  status: AttemptStatus;
  passPercent: number;
  timeLimitMinutes: number | null;
  randomizeOptions?: boolean;
  proctoringEnabled?: boolean;
  proctoringMode?: 'web' | 'mobile';
  consentAt?: string | null;
  startedAt: string;
  submittedAt: string | null;
  scorePercent: number | null;
  passed: boolean | null;
  scorePoints: number | null;
  totalPoints: number | null;
  answeredCount: number;
  unansweredCount: number;
  durationSeconds: number | null;
  questions: AttemptQuestion[];
};

export type QuizLinkWindowState = 'open' | 'not_open_yet' | 'closed';

export type StudentQuizLink = {
  linkId: string;
  quizId: string;
  title: string;
  passPercent: number;
  questionCount: number;
  timeLimitMinutes: number | null;
  attemptLimit: number | null;
  maxAttempts: number | null;
  opensAt: string | null;
  closesAt: string | null;
  windowState: QuizLinkWindowState;
  requiresCode: boolean;
  codeVerified: boolean;
  paymentRequired: boolean;
  priceMinor: number | null;
  currency: string | null;
  paid: boolean;
  attemptsUsed: number;
  inProgressAttemptId: string | null;
  bestPercent: number | null;
  passed: boolean;
};

export type QuizResultRow = {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  courseId: string | null;
  courseTitle: string | null;
  courseSlug: string | null;
  scorePercent: number;
  passed: boolean;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  durationSeconds: number | null;
};

export type ProctoringEventType =
  | 'no_face'
  | 'different_face'
  | 'multiple_faces'
  | 'looked_away'
  | 'app_background'
  | 'app_switch'
  | 'screen_minimized'
  | 'screenshot'
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit';

export type ProctoringStatus = {
  attemptId: string;
  enabled: boolean;
  status: AttemptStatus;
  proctoringMode: 'web' | 'mobile';
  consentAt: string | null;
  eventCount: number;
  photoCount: number;
  referenceCaptured: boolean;
  referenceCapturedAt: string | null;
  intervalSeconds: number;
  retentionDays: number;
};

export type FacePhotoResult = {
  photoId: string;
  kind: 'reference' | 'capture';
  capturedAt: string;
  deleteAfter: string;
};

export type SearchCourseItem = {
  kind: 'course';
  slug: string;
  title: string;
  summary: string | null;
  categoryName: string | null;
  accessType: AccessType;
  price: Money;
};

export type SearchOutput = {
  q: string;
  type: 'all' | 'courses' | 'tools' | 'library' | 'articles';
  page: number;
  pageSize: number;
  counts: { courses: number; tools: number; library: number; articles: number };
  courses: SearchCourseItem[];
  tools: unknown[];
  library: unknown[];
  articles: unknown[];
  hasMore: boolean;
};

export type PublicInstructorProfile = {
  slug: string;
  displayName: string;
  headline: string | null;
  biography: string | null;
  expertise: string[];
  courses: { title: string; slug: string; lessonCount: number }[];
  learners: number;
};

export type NotificationItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = { items: NotificationItem[]; unreadCount: number };

export type InAppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

export type CourseBookmark = {
  id: string;
  kind: 'course';
  targetId: string;
  createdAt: string;
  courseId: string;
  courseSlug: string;
  title: string;
  thumbnailPath: string | null;
  categorySlug: string;
  categoryName: string;
  instructorName: string | null;
  ratingAverage: number | null;
  reviewCount: number;
  progressPercent: number | null;
  enrolmentStatus: string | null;
};

export type OtherBookmark = {
  id: string;
  kind: 'instructor' | 'article';
  targetId: string;
  createdAt: string;
  title: string;
  headline?: string | null;
  excerpt?: string;
};

export type BookmarkItem = CourseBookmark | OtherBookmark;

export type UnlockProgress = {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  threshold: number;
  qualifiedCount: number;
  remaining: number;
  unlocked: boolean;
  unlockedAt: string | null;
};

export type ReferralSummary = {
  code: string;
  link: string;
  clickCount: number;
  registrationCount: number;
  qualifiedCount: number;
  unlockCount: number;
  courses: UnlockProgress[];
};
