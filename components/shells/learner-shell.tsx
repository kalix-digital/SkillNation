'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { NotificationBell } from '@/components/notifications/bell';
import { AvatarMenu } from '@/components/shells/avatar-menu';
import { Logo } from '@/components/shells/logo';
import { LearnerSidebarNav } from '@/components/shells/learner-nav';
import type { Actor } from '@/lib/auth/actor';

/**
 * Learner shell with a toggle-only sidebar.
 *
 * The sidebar is hidden by default on every screen size. A single menu button in the top bar
 * opens it as a drawer over a dark backdrop, and the same button (or the close button, the
 * backdrop, or Escape) collapses it again. There is no permanently visible sidebar and no
 * icon rail: the menu lives behind the toggle.
 */
export function LearnerShell({
  actor,
  unreadCount = 0,
  showAi = false,
  showCommunity = false,
  showOpportunities = false,
  mainAsDiv = false,
  children,
}: {
  actor: Actor;
  unreadCount?: number;
  showAi?: boolean;
  showCommunity?: boolean;
  showOpportunities?: boolean;
  /** Public pages already render their own `<main>`, so the shell wraps them in a div instead. */
  mainAsDiv?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || '';
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  return (
    <div className="min-h-screen bg-surface-base">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ember-gradient focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-surface-base"
      >
        Skip to content
      </a>

      {drawerOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 cursor-default bg-black/60"
        />
      )}

      <aside
        id="learner-sidebar"
        aria-label="Learner"
        aria-hidden={!drawerOpen}
        className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-surface-line/60 bg-surface-raised shadow-2xl transition-transform duration-200 ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-16 shrink-0 items-center border-b border-surface-line/60 px-4 lg:px-5">
          <Link href="/dashboard" aria-label="ednori dashboard" className="min-w-0">
            <Logo />
          </Link>
          <div className="ml-auto flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden pt-3">
          <LearnerSidebarNav
            compact={false}
            instructor={actor.instructorStatus === 'approved' || actor.roles.includes('super_admin')}
            isAdmin={actor.roles.includes('admin') || actor.roles.includes('super_admin')}
            showAi={showAi}
            showCommunity={showCommunity}
            showOpportunities={showOpportunities}
            displayName={actor.displayName}
            email={actor.email}
          />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-[35] isolate border-b border-surface-line/60 bg-surface-base shadow-[0_1px_0_0_rgba(0,0,0,0.35)]">
          <div className="relative mx-auto flex h-16 max-w-6xl items-center px-3 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen((value) => !value)}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
              aria-controls="learner-sidebar"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-overlay hover:text-ink-primary"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                {drawerOpen ? (
                  <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
            {!pathname.startsWith('/learn/') && (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <Link href="/dashboard" aria-label="ednori dashboard">
                  <Logo />
                </Link>
              </div>
            )}
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <NotificationBell />
              <AvatarMenu displayName={actor.displayName} email={actor.email} />
            </div>
          </div>
        </header>

        {mainAsDiv ? (
          <div id="main-content" className="flex-1">
            {children}
          </div>
        ) : (
          <main id="main-content" className="flex-1">
            {children}
          </main>
        )}
      </div>
    </div>
  );
}