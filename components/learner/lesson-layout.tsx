'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { LessonTabs } from '@/components/learner/lesson-tabs';
import { LessonPlayer, ResourceDownload } from '@/components/learning/lesson-player-core';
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

const CHAPTER_OPEN_KEY = 'skillnation-learn-open-chapters';

/**
 * The course learning page around the player (sample `Course_learning_page.png`, 16 December
 * 2026): the breadcrumb, the course banner with its progress figures, the two-column split
 * with the player, tabs and previous/next row on the left and the mark-complete card plus
 * the collapsible course content on the right.
 *
 * The sample's rating stars, share icons, Discussion and Notes tabs are not drawn: there is
 * no rating, share or discussion store, so each would be a control that saves nothing. The
 * lesson details sample (16 December 2026) adds the lesson number to the breadcrumb, the
 * course subtitle in the banner, the `Lesson N:` header with length and level over the
 * player, and the green Mark as Complete card over the curriculum; those are drawn here
 * with the same real figures, and its Key Takeaways box stays off the page because the
 * sample's takeaway text is sample copy, not stored lesson data.
 * Chapter open state is kept in this browser only, so the panel the learner left open is
 * open again next visit; the chapter holding the current lesson is always open.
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
  const displayPercent = localPercent ?? course.percent;
  const displayCompletedLessons =
    localPercent !== null && course.totalLessons > 0
      ? Math.min(course.totalLessons, Math.round((localPercent / 100) * course.totalLessons))
      : course.completedLessons;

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

  const badge =
    course.status === 'completed'
      ? { text: 'Completed', className: 'bg-[#34D399] text-[#06281C]' }
      : displayPercent > 0
        ? { text: 'In Progress', className: 'bg-violet-accent text-white' }
        : { text: 'Not Started', className: 'bg-[#4B5563] text-white' };

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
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

      <section
        aria-label="Course summary"
        className="overflow-hidden rounded-3xl border border-white/10 bg-surface-raised/80"
      >
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-2xl sm:h-24 sm:w-40">
            <Image
              src={course.image.src}
              alt=""
              fill
              sizes="(min-width: 640px) 10rem, 92vw"
              className="object-cover"
              unoptimized={course.image.remote}
            />
          </div>

          <div className="min-w-0 flex-1">
            <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.className}`}>
              {badge.text}
            </span>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">{course.title}</h1>
            {course.subtitle && (
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-secondary">{course.subtitle}</p>
            )}
            {course.instructorName && (
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-ink-secondary">
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-accent/25 text-[9px] font-bold text-violet-accent"
                >
                  {course.instructorName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase())
                    .join('')}
                </span>
                <span className="break-words">{course.instructorName}</span>
              </p>
            )}
          </div>

          <div className="w-full shrink-0 sm:w-56">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Course Progress</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">{displayPercent}%</p>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-surface-line"
              role="progressbar"
              aria-valuenow={displayPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Course progress"
            >
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${displayPercent}%`,
                  background: course.status === 'completed' ? '#34D399' : '#A855F7',
                }}
              />
            </div>
            <p className="mt-1.5 text-xs text-ink-secondary">
              {course.totalLessons > 0
                ? `${displayCompletedLessons} of ${course.totalLessons} Lessons`
                : 'No lessons yet'}
            </p>
            {entitled && (
              <a
                href="#lesson-player"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                Continue Learning
                <span aria-hidden="true">→</span>
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="min-w-0 text-xl font-extrabold tracking-tight sm:text-2xl">
              {lessonNumber !== null ? `Lesson ${lessonNumber}: ` : ''}
              {lesson.title}
            </h2>
            <p className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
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
          <div id="lesson-player">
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
          </div>

          <LessonTabs
            title={lesson.title}
            body={lesson.body}
            keyTakeaway={null}
            resources={lesson.resources}
            downloadSlot={(resourceId) => (
              <ResourceDownload courseId={courseId} resourceId={resourceId} />
            )}
          />

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            {navigation.previousLessonId ? (
              <Link
                href={`/learn/${courseId}/${navigation.previousLessonId}`}
                className="inline-flex items-center gap-2 rounded-full border border-surface-line px-5 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
              >
                <span aria-hidden="true">←</span> Previous Lesson
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full border border-surface-line px-5 py-2.5 text-sm font-semibold text-ink-muted">
                <span aria-hidden="true">←</span> Previous Lesson
              </span>
            )}
            {navigation.nextLessonId ? (
              <Link
                href={`/learn/${courseId}/${navigation.nextLessonId}`}
                className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
              >
                Next Lesson <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full bg-surface-line/60 px-5 py-2.5 text-sm font-bold text-ink-muted">
                Next Lesson <span aria-hidden="true">→</span>
              </span>
            )}
          </div>
        </div>

        <aside aria-label="Course content" className="min-w-0 xl:sticky xl:top-24 xl:self-start">
          {entitled && (
            <div className="mb-4 rounded-card border border-surface-line bg-surface-raised p-5">
              <button
                type="button"
                onClick={() => completeRef.current?.()}
                disabled={initialCompleted}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-bold transition-colors ${
                  initialCompleted
                    ? 'border-[#34D399]/50 text-[#34D399]'
                    : 'border-[#34D399] text-[#34D399] hover:bg-[#34D399]/10'
                } disabled:cursor-default`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
                </svg>
                {initialCompleted ? 'Lesson Completed' : 'Mark as Complete'}
              </button>
              <p className="mt-2.5 text-center text-[11px] leading-relaxed text-ink-muted">
                Finishing the video also marks this lesson complete.
              </p>
            </div>
          )}
          <div className="rounded-card border border-surface-line bg-surface-raised p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold">📚 Course Curriculum</p>
              <p className="text-xs text-ink-muted">
                {course.totalLessons} {course.totalLessons === 1 ? 'Lesson' : 'Lessons'}
              </p>
            </div>

            {course.chapters.length === 0 ? (
              <p className="mt-3 text-sm text-ink-secondary">
                Enrol to see the full curriculum and track your progress.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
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
              </div>
            )}

            {entitled && course.totalLessons > 0 && (
              <p className="mt-4 border-t border-surface-line pt-3 text-[11px] leading-relaxed text-ink-muted">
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
        </aside>
      </div>
    </div>
  );
}
