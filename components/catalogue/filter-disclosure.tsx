'use client';

import { useId, useState } from 'react';

/**
 * Filter panel header for the catalogue (Product Owner, 12 December 2026).
 *
 * On a phone the panel is long, so it starts closed behind one button and the results stay in view;
 * from `lg` the button disappears and the panel is simply there. The section heading stays in the
 * document on every width, so the aside keeps an accessible name.
 */
export function FilterDisclosure({
  children,
  title = 'Filter Courses',
  headingId = 'filter-courses',
}: {
  children: React.ReactNode;
  /** Button and heading text; the course list and the instructor directory each name their own. */
  title?: string;
  /** The aside's accessible name comes from this id, so two panels never share one. */
  headingId?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <>
      <h2 id={headingId} className="hidden items-center gap-2 text-lg font-bold text-ink-primary lg:flex">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-ember-from" aria-hidden="true" fill="currentColor">
          <path d="M3 5h18l-7 8v6l-4 2v-8Z" />
        </svg>
        {title}
      </h2>

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-surface-raised/70 px-4 py-3.5 text-left lg:hidden"
      >
        <span className="flex items-center gap-2 text-base font-bold text-ink-primary">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-ember-from" aria-hidden="true" fill="currentColor">
            <path d="M3 5h18l-7 8v6l-4 2v-8Z" />
          </svg>
          {title}
        </span>
        <svg
          viewBox="0 0 24 24"
          className={`h-5 w-5 text-ink-secondary transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div id={panelId} className={`${open ? 'mt-3 block' : 'mt-3 hidden'} lg:block`}>
        {children}
      </div>
    </>
  );
}
