'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LessonTabs } from '@/components/learner/lesson-tabs';
import { LessonPlayer, ResourceDownload } from '@/components/learning/lesson-player-core';
import { LessonAudio, isAudioUrl } from '@/components/learning/lesson-audio';
import { LessonArticle } from '@/components/learner/lesson-article';
import { formatDuration } from '@/lib/money';
import type { LessonPayload } from '@/modules/learning';

export type LearnChapter = {
  id: string;
  title: string;
  position: number;
  lessons: {
    id: string;
    title: string;
    durationSeconds: number | null;
    completed: boolean;
  }[];
};

export type LearnCourse = {
  title: string;
  subtitle: string | null;
  level: string | null;
  slug: string;
  image: { src: string; remote: boolean };
  instructorName: string | null;
  status: 'active' | 'completed' | null;
  percent: number;
  completedLessons: number;
  totalLessons: number;
  chapters: LearnChapter[];
};

function formatClock(totalSeconds: number | null): string {
  if (totalSeconds === null || !Number.isFinite(totalSeconds) || totalSeconds < 0) return '';
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

const CHAPTER_OPEN_KEY = 'ednori-learn-open-chapters';

/**
 * The course learning page around the player (sample `Course_learning_page.png`, 16 December
 * 2026).
 *
 * P8-45 (28 December 2026): the learner asked for a calmer page with room to focus.
 * - The two-column split is gone. The lesson is one centred column (`max-w-4xl`), so the
 *   player and text keep a comfortable measure at every width.
 * - Course progress is one quiet line under the title: "Lesson N of M" and "X% complete",
 *   with a thin bar. The local percentage from the player updates it without a reload.
 * - There is one Mark complete control: the player's own button for video/audio, or the
 *   button under the reading view for articles. The separate green card in the old right
 *   column is removed.
 * - The curriculum moved into a drawer that opens from a "Course content" button on the
 *   title row, with a backdrop, Escape close, scroll lock and the same browser-saved chapter
 *   state as before. The current lesson's chapter is always open when the drawer opens.
 * - The details area is one stack (Lesson overview, then resources), not tabs; the written
 *   body is narrowed to a reading measure in `LessonTabs`.
 *
 * Behaviour is unchanged: the server still gates the lesson, position saving still runs in
 * the player at 15 seconds, and a lesson still completes through the same endpoint.
 */
export function LessonLayout({
  courseId,
  lesson,
  navigation,
  initialCompleted,
  resumeAt,
  entitled,
  course,
  currentLessonId,
}: {
  courseId: string;
  lesson: LessonPayload['lesson'];
  navigation: LessonPayload['navigation'];
  initialCompleted: boolean;
  resumeAt: number;
  entitled: boolean;
  course: LearnCourse;
  currentLessonId: string;
}) {
  const [localPercent, setLocalPercent] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentChapterId = useMemo(
    () => course.chapters.find((chapter) => chapter.lessons.some((item) => item.id === currentLessonId))?.id ?? null,
    [course.chapters, currentLessonId],
  );

  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(CHAPTER_OPEN_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const isOpen = (chapterId: string) =>
    chapterId === currentChapterId || openChapters[chapterId] === true;

  const toggleChapter = (chapterId: string) => {
    setOpenChapters((previous) => {
      const next = { ...previous, [chapterId]: !isOpen(chapterId) };
      try {
        window.localStorage.setItem(CHAPTER_OPEN_KEY, JSON.stringify(next));
      } catch {
        /* the panel still works for this visit */
      }
      return next;
    });
  };

  // Close the course content drawer when the learner moves to another lesson.
  useEffect(() => {
    setDrawerOpen(false);
  }, [currentLessonId]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  useEffect(() => {
    if (drawerOpen) {
      const previous = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = previous;
      };
    }
    return;
  }, [drawerOpen]);

  const globalIndex = (chapterIndex: number, lessonIndex: number) => {
    let count = lessonIndex + 1;
    for (let i = 0; i < chapterIndex; i += 1) count += course.chapters[i]?.lessons.length ?? 0;
    return count;
  };

  const lessonNumber = useMemo(() => {
    let count = 0;
    for (const chapter of course.chapters) {
      for (const item of chapter.lessons) {
        count += 1;
        if (item.id === currentLessonId) return count;
      }
    }
    return null;
  }, [course.chapters, currentLessonId]);

  const completeRef = useMemo(() => ({ current: null as null | (() => void) }), []);

  const isAudio =
    lesson.media?.provider === 'protected' && isAudioUrl(lesson.media.playbackUrl);
  const isArticle = !lesson.media;

  const [articleDone, setArticleDone] = useState(initialCompleted);
  async function markArticleComplete() {
    if (!entitled || articleDone) return;
    setArticleDone(true);
    try {
      const response = await fetch(`/api/v1/learn/${courseId}/lessons/${lesson.id}/complete`, {
        method: 'POST',
      });
      if (!response.ok) setArticleDone(false);
    } catch {
      setArticleDone(false);
    }
  }

  const percent = Math.min(100, Math.max(0, Math.round(localPercent ?? course.percent)));
  const showProgress = lessonNumber !== null && course.totalLessons > 0;
  const hasCurriculum = course.chapters.length > 0;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
        <Link href="/my-courses" className="inline-flex items-center gap-1.5 hover:text-ink-primary">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="m3 10.5 9-7 9 7M5 9.5V20h14V9.5" />
          </svg>
          My Courses
        </Link>
        <span aria-hidden="true" className="text-ink-muted">›</span>
        <Link href={`/courses/${course.slug}`} className="max-w-[60vw] truncate font-semibold text-ink-primary hover:underline">
          {course.title}
        </Link>
        {lessonNumber !== null && (
          <>
            <span aria-hidden="true" className="text-ink-muted">›</span>
            <span aria-current="page" className="font-semibold text-ink-primary">
              Lesson {lessonNumber}
            </span>
          </>
        )}
      </nav>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {lessonNumber !== null ? `Lesson ${lessonNumber}: ` : ''}
            {lesson.title}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
            {lesson.durationSeconds !== null && (
              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="8" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
                </svg>
                {formatDuration(Math.max(1, Math.round(lesson.durationSeconds / 60)))}
              </span>
            )}
            {course.level && (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#34D399]" />
                {course.level.charAt(0).toUpperCase() + course.level.slice(1)}
              </span>
            )}
          </p>
        </div>

        {hasCurriculum && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            aria-controls="course-content"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-surface-line bg-surface-raised px-5 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
            </svg>
            Course content
          </button>
        )}
      </div>

      {showProgress && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-semibold text-ink-secondary">
            <span>
              Lesson {lessonNumber} of {course.totalLessons}
            </span>
            <span>{percent}% complete</span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-line"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Course progress"
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)] transition-[width] duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}

      {entitled && (
        <div className="mt-4 flex justify-end">
          <a
            href={`/learn/${courseId}/quiz`}
            className="text-xs font-semibold text-violet-accent underline"
          >
            Open course quiz →
          </a>
        </div>
      )}

      <div id="lesson-player" className="mt-8">
        {isAudio && lesson.media ? (
          <LessonAudio
            courseId={courseId}
            lessonId={lesson.id}
            title={lesson.title}
            src={lesson.media.playbackUrl}
            imageUrl={lesson.imageUrl}
            initialPositionSeconds={resumeAt}
            entitled={entitled}
            onLocalProgress={setLocalPercent}
            onCompleteReady={(fn) => {
              completeRef.current = fn;
            }}
          />
        ) : isArticle ? (
          <LessonArticle title={lesson.title} body={lesson.body} imageUrl={lesson.imageUrl} />
        ) : (
          <LessonPlayer
            courseId={courseId}
            lesson={lesson}
            initialCompleted={initialCompleted}
            initialPositionSeconds={resumeAt}
            entitled={entitled}
            resumeAt={resumeAt}
            onLocalProgress={setLocalPercent}
            onCompleteReady={(fn) => {
              completeRef.current = fn;
            }}
          />
        )}
      </div>

      {isArticle && entitled && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => void markArticleComplete()}
            disabled={articleDone}
            className="btn-primary w-full !py-3 sm:w-auto sm:!px-8"
          >
            {articleDone ? 'Completed' : 'Mark complete'}
          </button>
        </div>
      )}

      {!isArticle && (
        <LessonTabs
          title={lesson.title}
          body={lesson.body}
          keyTakeaway={null}
          resources={lesson.resources}
          downloadSlot={(resourceId) => (
            <ResourceDownload courseId={courseId} resourceId={resourceId} />
          )}
        />
      )}

      {isArticle && lesson.resources.length > 0 && (
        <section
          aria-label="Lesson resources"
          className="mt-8 rounded-card border border-surface-line bg-surface-raised/60 p-5 sm:p-8"
        >
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">Lesson Resources</h2>
          <ul className="mx-auto mt-4 max-w-2xl space-y-3">
            {lesson.resources.map((resource) => (
              <li key={resource.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words text-sm text-ink-secondary">{resource.name}</span>
                <ResourceDownload courseId={courseId} resourceId={resource.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {navigation.previousLessonId ? (
          <Link
            href={`/learn/${courseId}/${navigation.previousLessonId}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-surface-line px-5 py-3 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-overlay sm:w-auto sm:py-2.5"
          >
            <span aria-hidden="true">←</span> Previous Lesson
          </Link>
        ) : (
          <span className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-surface-line px-5 py-3 text-sm font-semibold text-ink-muted sm:w-auto sm:py-2.5">
            <span aria-hidden="true">←</span> Previous Lesson
          </span>
        )}
        {navigation.nextLessonId ? (
          <Link
            href={`/learn/${courseId}/${navigation.nextLessonId}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90 sm:w-auto sm:py-2.5"
          >
            Next Lesson <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <span className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-surface-line/60 px-5 py-3 text-sm font-bold text-ink-muted sm:w-auto sm:py-2.5">
            Next Lesson <span aria-hidden="true">→</span>
          </span>
        )}
      </div>

      {drawerOpen && (
        <>
          <button
            type="button"
            aria-label="Close course content"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-30 cursor-default bg-black/60"
          />
          <aside
            id="course-content"
            role="dialog"
            aria-modal="true"
            aria-label="Course content"
            className="fixed inset-y-0 right-0 z-40 flex w-[min(360px,90vw)] flex-col border-l border-surface-line bg-surface-raised shadow-2xl"
          >
            <div className="flex h-16 shrink-0 items-center gap-3 border-b border-surface-line px-5">
              <div className="min-w-0">
                <p className="text-sm font-bold">Course content</p>
                <p className="text-[11px] text-ink-muted">
                  {course.totalLessons} {course.totalLessons === 1 ? 'Lesson' : 'Lessons'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close course content"
                className="ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {!hasCurriculum ? (
                <p className="text-sm text-ink-secondary">
                  Enrol to see the full curriculum and track your progress.
                </p>
              ) : (
                <div className="space-y-4">
                  {course.chapters.map((chapter, chapterIndex) => {
                    const open = isOpen(chapter.id);
                    return (
                      <div key={chapter.id}>
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={`chapter-${chapter.id}`}
                          onClick={() => toggleChapter(chapter.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
                        >
                          <span className="min-w-0 break-words">
                            Chapter {chapter.position}: {chapter.title}
                          </span>
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                          </svg>
                        </button>

                        {open && (
                          <ul id={`chapter-${chapter.id}`} className="mt-2 space-y-1">
                            {chapter.lessons.map((item, lessonIndex) => {
                              const current = item.id === currentLessonId;
                              return (
                                <li key={item.id}>
                                  <Link
                                    href={`/learn/${courseId}/${item.id}`}
                                    onClick={() => setDrawerOpen(false)}
                                    aria-current={current ? 'page' : undefined}
                                    className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm ${
                                      current
                                        ? 'bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] font-semibold text-white'
                                        : 'text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary'
                                    }`}
                                  >
                                    <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                                      {item.completed && !current ? (
                                        <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#34D399]" fill="none" stroke="currentColor" strokeWidth="2.4">
                                          <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
                                        </svg>
                                      ) : current ? (
                                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                                          <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                                        </svg>
                                      ) : (
                                        <span className="text-xs font-semibold">{globalIndex(chapterIndex, lessonIndex)}.</span>
                                      )}
                                    </span>
                                    <span className="min-w-0 flex-1 break-words">{item.title}</span>
                                    {item.durationSeconds !== null && (
                                      <span
                                        className={`shrink-0 text-[11px] tabular-nums ${current ? 'text-white/85' : 'text-ink-muted'}`}
                                      >
                                        {formatClock(item.durationSeconds)}
                                      </span>
                                    )}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}

                  {entitled && course.totalLessons > 0 && (
                    <p className="border-t border-surface-line pt-3 text-[11px] leading-relaxed text-ink-muted">
                      {formatDuration(
                        Math.round(
                          course.chapters.reduce(
                            (sum, chapter) =>
                              sum + chapter.lessons.reduce((inner, item) => inner + (item.durationSeconds ?? 0), 0),
                            0,
                          ) / 60,
                        ),
                      )}{' '}
                      of lessons in total.
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
