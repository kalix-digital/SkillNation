import Link from 'next/link';
import { ReactNode, Suspense } from 'react';
import { NotificationBell } from '@/components/notifications/bell';
import { AvatarMenu } from '@/components/shells/avatar-menu';
import { CourseSearch } from '@/components/shells/course-search';
import { LearnerBottomTabs, LearnerSidebarNav } from '@/components/shells/learner-nav';
import type { Actor } from '@/lib/auth/actor';

export function LearnerShell({ actor, children }: { actor: Actor; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      {/* Fixed sidebar: icon rail at md, full 260px at lg+ (SN-UIS-001 s2.2 / WIREFRAMES s5). */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden border-r border-surface-line/60 bg-surface-raised md:flex md:w-16 md:flex-col lg:w-[260px]">
        <div className="flex h-16 items-center border-b border-surface-line/60 px-3 lg:px-5">
          <Link href="/dashboard" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span className="hidden lg:inline">
              SkillNation<span className="text-ember-from">.</span>
            </span>
            <span className="lg:hidden" aria-label="SkillNation">
              S<span className="text-ember-from">.</span>
            </span>
          </Link>
        </div>
        <div className="hidden flex-1 lg:flex lg:flex-col">
          <LearnerSidebarNav instructor={actor.instructorStatus === 'approved'} />
        </div>
        <div className="flex flex-1 flex-col lg:hidden">
          <LearnerSidebarNav compact instructor={actor.instructorStatus === 'approved'} />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-16 lg:pl-[260px]">
        <header className="sticky top-0 z-10 border-b border-surface-line/60 bg-surface-base/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
            <Link href="/dashboard" className="text-lg font-extrabold tracking-tight md:hidden">
              SkillNation<span className="text-ember-from">.</span>
            </Link>
            <div className="hidden flex-1 sm:block sm:max-w-md">
              <Suspense fallback={<div className="h-9 w-full rounded-full border border-surface-line bg-surface-base" />}>
                <CourseSearch />
              </Suspense>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Link
                href="/courses"
                className="inline-flex h-9 items-center rounded-full border border-surface-line px-3 text-xs text-ink-secondary hover:text-ink-primary sm:hidden"
              >
                Search
              </Link>
              <NotificationBell />
              <AvatarMenu displayName={actor.displayName} email={actor.email} />
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 pb-24 md:pb-0">
          {children}
        </main>
      </div>

      <LearnerBottomTabs />
    </div>
  );
}
