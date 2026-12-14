import Link from 'next/link';
import { ReactNode, Suspense } from 'react';
import { NotificationBell } from '@/components/notifications/bell';
import { AvatarMenu } from '@/components/shells/avatar-menu';
import { CourseSearch } from '@/components/shells/course-search';
import { Logo } from '@/components/shells/logo';
import { LearnerBottomTabs, LearnerSidebarNav } from '@/components/shells/learner-nav';
import type { Actor } from '@/lib/auth/actor';

export function LearnerShell({
  actor,
  unreadCount = 0,
  children,
}: {
  actor: Actor;
  unreadCount?: number;
  children: ReactNode;
}) {
  const learner = {
    displayName: actor.displayName,
    email: actor.email,
    unreadCount,
    instructor: actor.instructorStatus === 'approved',
  };

  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      {/* Fixed sidebar: icon rail at md, full 260px at lg+ (Product Owner's learner mock, 14 December
          2026; SN-UIS-001 s2.2 / WIREFRAMES s5). */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden border-r border-surface-line/60 bg-surface-raised md:flex md:w-16 md:flex-col lg:w-[260px]">
        <div className="flex h-16 items-center border-b border-surface-line/60 px-3 lg:px-5">
          <Link href="/dashboard" aria-label="SkillNation dashboard">
            <span className="lg:hidden">
              <Logo compact />
            </span>
            <span className="hidden lg:inline">
              <Logo />
            </span>
          </Link>
        </div>
        <div className="hidden flex-1 flex-col overflow-hidden pt-3 lg:flex">
          <LearnerSidebarNav {...learner} />
        </div>
        <div className="flex flex-1 flex-col overflow-hidden pt-3 lg:hidden">
          <LearnerSidebarNav {...learner} compact />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-16 lg:pl-[260px]">
        <header className="sticky top-0 z-10 border-b border-surface-line/60 bg-surface-base/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
            <Link href="/dashboard" aria-label="SkillNation dashboard" className="md:hidden">
              <Logo />
            </Link>
            <div className="hidden flex-1 sm:block sm:max-w-md">
              <Suspense fallback={<div className="h-9 w-full rounded-full border border-surface-line bg-surface-base" />}>
                <CourseSearch />
              </Suspense>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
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
