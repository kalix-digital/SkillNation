'use client';

import { usePathname } from 'next/navigation';
import { ReactNode } from 'react';
import { MarketingHeader } from '@/components/marketing/marketing-header';
import { SiteFooter } from '@/components/marketing/site-footer';
import { LearnerShell } from '@/components/shells/learner-shell';
import type { Actor } from '@/lib/auth/actor';

/**
 * Chooses the outer frame of the public pages.
 *
 * Signed-in learners who browse the catalogue (`/courses`, a course page, a category, search) stay
 * inside the learner shell, so the sidebar, menu button and account menu never disappear and the
 * page reads as part of the dashboard. Every other visitor, and every other public page, gets the
 * marketing header and footer as before.
 */
const BROWSE_PREFIXES = ['/courses', '/categories', '/search'];

function isBrowsePath(pathname: string): boolean {
  return BROWSE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function PublicChrome({
  actor,
  unreadCount = 0,
  showAi = false,
  showCommunity = false,
  showOpportunities = false,
  showAcademies = false,
  showTools = false,
  showLibrary = false,
  children,
}: {
  actor: Actor | null;
  unreadCount?: number;
  showAi?: boolean;
  showCommunity?: boolean;
  showOpportunities?: boolean;
  showAcademies?: boolean;
  showTools?: boolean;
  showLibrary?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || '';

  if (actor && actor.emailVerified && isBrowsePath(pathname)) {
    return (
      <LearnerShell
        actor={actor}
        unreadCount={unreadCount}
        showAi={showAi}
        showCommunity={showCommunity}
        showOpportunities={showOpportunities}
        mainAsDiv
      >
        {children}
      </LearnerShell>
    );
  }

  return (
    <div className="min-h-screen">
      <MarketingHeader
        actor={actor ? { displayName: actor.displayName, email: actor.email } : null}
        showAcademies={showAcademies}
        showTools={showTools}
        showLibrary={showLibrary}
        showCommunity={showCommunity}
        showOpportunities={showOpportunities}
      />
      {children}
      <SiteFooter />
    </div>
  );
}
