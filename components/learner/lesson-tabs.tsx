'use client';

import { formatBytes } from '@/lib/format';

/**
 * The lesson details area under the player (sample `Course_learning_page.png`, 16 December
 * 2026). Only two panels exist in the data today: the lesson overview (the lesson's stored
 * body) and its downloadable resources. They were two tabs; they are now one quiet stack so
 * the learner does not spend clicks on controls that reveal only one panel. The Key Takeaway
 * box holds the lesson's own text where the record has one, and stays off the page when it
 * does not.
 *
 * The written body is narrowed to a reading measure (about 65-70 characters) with a roomy
 * line height, the same as the reading view (`LessonArticle`), so long overview text is
 * comfortable to follow.
 */

export type LessonTabResource = { id: string; name: string; sizeBytes: number | null };

export function LessonTabs({
  title,
  body,
  keyTakeaway,
  resources,
  downloadSlot,
}: {
  title: string;
  body: string | null;
  keyTakeaway: string | null;
  resources: LessonTabResource[];
  downloadSlot: (resourceId: string) => React.ReactNode;
}) {
  const hasResources = resources.length > 0;

  return (
    <section aria-label="About this lesson" className="mt-8">
      <div className="rounded-card border border-surface-line bg-surface-raised/60 p-5 sm:p-8">
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">About This Lesson</h2>
        <p className="sr-only">{title}</p>
        <div className="mx-auto mt-4 max-w-2xl">
          {body ? (
            <p className="whitespace-pre-line text-[15px] leading-[1.85] text-ink-secondary">{body}</p>
          ) : (
            <p className="text-[15px] leading-[1.85] text-ink-secondary">
              Watch the lesson above. Anything written for this lesson will appear here.
            </p>
          )}
          {keyTakeaway && (
            <div className="mt-6 flex gap-3 rounded-2xl border border-violet-accent/30 bg-[linear-gradient(115deg,#1C1038_0%,#2E1A5E_100%)] p-4">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/15 text-[#FBBF24]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 18h6m-5 4h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z"
                  />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#FBBF24]">Key Takeaways:</p>
                <ul className="mt-2 space-y-1.5">
                  {keyTakeaway.split('\n').filter(Boolean).map((line) => (
                    <li key={line} className="flex gap-2 text-sm leading-relaxed text-white/85">
                      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
                      </svg>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {hasResources && (
        <div className="mt-4 rounded-card border border-surface-line bg-surface-raised/60 p-5 sm:p-8">
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">Lesson Resources</h2>
          <ul className="mx-auto mt-4 max-w-2xl space-y-2">
            {resources.map((resource) => (
              <li
                key={resource.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-line bg-surface-raised px-4 py-3 text-sm text-ink-secondary"
              >
                <span className="min-w-0 break-words">
                  {resource.name}
                  {resource.sizeBytes ? ` · ${formatBytes(resource.sizeBytes)}` : ''}
                </span>
                {downloadSlot(resource.id)}
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-3 max-w-2xl text-xs leading-relaxed text-ink-muted">
            Download links are made for this visit and stop working soon, so the button asks the
            server for a fresh one each time.
          </p>
        </div>
      )}
    </section>
  );
}
