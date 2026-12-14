'use client';

import { useState } from 'react';
import { formatBytes } from '@/lib/format';

/**
 * The tabs under the player on the course learning page (sample `Course_learning_page.png`,
 * 16 December 2026). Only two panels exist in the data today: the lesson overview (the
 * lesson's stored body) and its downloadable resources. The sample's Discussion and Notes
 * tabs are not drawn, because there is no discussion or notes store; a tab that opens
 * nothing would be a false control. The Key Takeaway box holds the lesson's own text where
 * the record has one, and stays off the page when it does not.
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
  const [tab, setTab] = useState<'overview' | 'resources'>('overview');
  const hasResources = resources.length > 0;

  const tabClass = (active: boolean) =>
    `border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
      active
        ? 'border-violet-accent bg-violet-accent/10 text-ink-primary'
        : 'border-transparent text-ink-secondary hover:text-ink-primary'
    }`;

  return (
    <div className="mt-5">
      <div role="tablist" aria-label="Lesson details" className="flex flex-wrap gap-1 border-b border-surface-line">
        <button
          type="button"
          role="tab"
          id="tab-overview"
          aria-selected={tab === 'overview'}
          aria-controls="panel-overview"
          onClick={() => setTab('overview')}
          className={tabClass(tab === 'overview')}
        >
          Lesson Overview
        </button>
        {hasResources && (
          <button
            type="button"
            role="tab"
            id="tab-resources"
            aria-selected={tab === 'resources'}
            aria-controls="panel-resources"
            onClick={() => setTab('resources')}
            className={tabClass(tab === 'resources')}
          >
            Resources ({resources.length})
          </button>
        )}
      </div>

      {tab === 'overview' && (
        <div
          role="tabpanel"
          id="panel-overview"
          aria-labelledby="tab-overview"
          className="rounded-b-card border border-t-0 border-surface-line bg-surface-raised/60 p-5"
        >
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {body ? (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{body}</p>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Watch the lesson above. Anything written for this lesson will appear here.
            </p>
          )}
          {keyTakeaway && (
            <div className="mt-4 flex gap-3 rounded-2xl border border-violet-accent/30 bg-[linear-gradient(115deg,#1C1038_0%,#2E1A5E_100%)] p-4">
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
                <p className="text-sm font-bold text-[#FBBF24]">Key Takeaway:</p>
                <p className="mt-1 text-sm leading-relaxed text-white/85">{keyTakeaway}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'resources' && hasResources && (
        <div
          role="tabpanel"
          id="panel-resources"
          aria-labelledby="tab-resources"
          className="rounded-b-card border border-t-0 border-surface-line bg-surface-raised/60 p-5"
        >
          <h2 className="text-lg font-bold tracking-tight">Lesson resources</h2>
          <ul className="mt-3 space-y-2">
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
          <p className="mt-3 text-xs leading-relaxed text-ink-muted">
            Download links are made for this visit and stop working soon, so the button asks the
            server for a fresh one each time.
          </p>
        </div>
      )}

    </div>
  );
}
