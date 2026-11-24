export type LessonMedia = {
  provider: 'youtube' | 'protected';
  playbackUrl: string;
  /** Signed URLs expire; YouTube embeds do not, so this is null for free lessons (ADR-009). */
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
    /** SN-FS-CM-F04 image lessons: an https reference rendered inline instead of a video. */
    imageUrl: string | null;
    media: LessonMedia | null;
    resources: LessonResource[];
  };
  navigation: { previousLessonId: string | null; nextLessonId: string | null };
  progress: { completed: boolean; positionSeconds: number };
};

/** The stored payload of a lesson's downloadable resource (SN-FS-CM-F06/F24). */
export type LessonResourceFile = { name: string | null; path: string | null };

export type LessonAccessCode =
  | 'lesson_not_found'
  | 'preview_not_available'
  | 'entitlement_required';

export type LessonResult =
  | { ok: true; payload: LessonPayload }
  | { ok: false; code: LessonAccessCode };

export type ProgressUpdate = {
  lessonId: string;
  completedAt: string | null;
  progress: { completedLessons: number; totalLessons: number; percent: number };
};
