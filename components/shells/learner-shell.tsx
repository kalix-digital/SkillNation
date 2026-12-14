'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, Suspense, useEffect, useState } from 'react';
import { NotificationBell } from '@/components/notifications/bell';
import { AvatarMenu } from '@/components/shells/avatar-menu';
import { CourseSearch } from '@/components/shells/course-search';
import { Logo } from '@/components/shells/logo';
import { LearnerSidebarNav } from '@/components/shells/learner-nav';
import type { Actor } from '@/lib/auth/actor';

const SIDEBAR_KEY = 'skillnation-sidebar-collapsed';

/**
 * Learner shell for every screen size, like the sample (15 December 2026).
 *
 * One fixed left sidebar serves computer, pad and phone. On a wide screen it is open at 260px
 * with the full labels; a button in it folds it to the 64px icon rail, and the same button
 * opens it again. Below the wide breakpoint the sidebar is that icon rail by default, and the
 * menu button in the top bar opens it as a drawer over a dark backdrop. The folded choice is
 * kept in this browser and applied before first paint on the next visit (see the layout), so
 * a learner who folds the sidebar on a computer finds it folded next time. The first visit
 * uses the default for the screen size.
 *
 * The content column follows the rail: 64px on a narrow screen, and 260px or 64px on a wide
 * screen according to the fold. On the narrowest phones the top bar shows only the logo mark
 * beside the menu button, so the bell and the avatar always fit and the page never scrolls
 * sideways. No bottom bar exists at any size; the menu lives on the left.
 */
export function LearnerShell({
  actor,
  unreadCount = 0,
  children,
}: {
  actor: Actor;
  unreadCount?: number;
  children: ReactNode;
}) {
  const pathname = usePathname() || '';
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [narrow, setNarrow] = useState(false);

  // Below the wide breakpoint the sidebar is the icon rail; only the drawer opens it fully.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1023px)');
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  // The stored choice arrives after the first paint, so read it once here instead of
  // guessing on the server. The inline script in the layout applies it before paint.
  useEffect(() => {
    try {
      const value = window.localStorage.getItem(SIDEBAR_KEY);
      setSaved(value === '1' ? true : value === '0' ? false : null);
    } catch {
      setSaved(null);
    }
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
      } catch {
        /* the rail still works for this visit */
      }
      setSaved(next);
      return next;
    });
  };

  const isCollapsed = saved === null ? collapsed : saved;
  const railOnly = !drawerOpen && (isCollapsed || narrow);
  const full = !railOnly;

  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      <aside
        aria-label="Learner"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-surface-line/60 bg-surface-raised transition-[width] duration-200 ${
          full ? 'w-[260px]' : 'w-16'
        } ${drawerOpen ? 'shadow-2xl shadow-black/60' : ''} ${isCollapsed && !drawerOpen ? 'sn-sidebar-collapsed' : ''}`}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-surface-line/60 ${
            full ? 'px-4 lg:px-5' : 'justify-center px-2'
          }`}
        >
          <Link href="/dashboard" aria-label="SkillNation dashboard" className={full ? 'min-w-0' : 'hidden'}>
            {full ? <Logo /> : null}
          </Link>
          {!full && <Logo compact />}
          <div className="ml-auto flex shrink-0 items-center">
            {full ? (
              <button
                type="button"
                onClick={drawerOpen ? () => setDrawerOpen(false) : toggleCollapsed}
                aria-label={drawerOpen ? 'Close menu' : 'Fold sidebar'}
                aria-expanded={drawerOpen ? true : !isCollapsed}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary lg:inline-flex"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m14.5 6-6 6 6 6" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Open sidebar"
                aria-expanded={false}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary lg:inline-flex"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m9.5 6 6 6-6 6" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className={`h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary lg:hidden ${
                drawerOpen ? 'inline-flex' : 'hidden'
              }`}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden pt-3">
          <LearnerSidebarNav
            compact={railOnly}
            instructor={actor.instructorStatus === 'approved'}
            displayName={actor.displayName}
            email={actor.email}
            unreadCount={unreadCount}
          />
        </div>
      </aside>

      {drawerOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 cursor-default bg-black/60 lg:hidden"
        />
      )}

      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ${
          full ? 'pl-16 lg:pl-[260px]' : 'pl-16'
        }`}
      >
        <header className="sticky top-0 z-10 border-b border-surface-line/60 bg-surface-base/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary lg:hidden"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link href="/dashboard" aria-label="SkillNation dashboard" className="shrink-0 lg:hidden">
              <span className="min-[500px]:hidden">
                <Logo compact />
              </span>
              <span className="hidden min-[500px]:block">
                <Logo />
              </span>
            </Link>
            <div className="hidden min-w-0 flex-1 sm:block sm:max-w-md">
              <Suspense fallback={<div className="h-9 w-full rounded-full border border-surface-line bg-surface-base" />}>
                <CourseSearch />
              </Suspense>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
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

        <main id="main-content" className="flex-1">
          {children}
        </main>
      </div>

      <style>{`.sn-sidebar-collapsed{width:4rem!important}`}</style>
    </div>
  );
}
