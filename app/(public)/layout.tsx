import { Suspense } from 'react';
import { ReferralEntry } from '@/components/learner/referral-entry';
import { PublicChrome } from '@/components/shells/public-chrome';
import { getPageActor } from '@/lib/auth/page-actor';
import { academiesEnabled, aiEnabled, communityEnabled, libraryEnabled, opportunitiesEnabled, toolsEnabled } from '@/lib/settings';
import { listMyNotifications } from '@/modules/notifications';

/** Marketing shell (SN-UIS-001 s2.1); signed-in catalogue browsing is framed by the learner shell. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [actor, academiesOpen, toolsOpen, libraryOpen, communityOpen, opportunitiesOpen, showAi] = await Promise.all([
    getPageActor(),
    academiesEnabled(),
    toolsEnabled(),
    libraryEnabled(),
    communityEnabled(),
    opportunitiesEnabled(),
    aiEnabled(),
  ]);
  const unreadCount =
    actor && actor.emailVerified
      ? await listMyNotifications(actor.id, 1)
          .then((page) => page.unreadCount)
          .catch(() => 0)
      : 0;

  return (
    <>
      {/* F02/F03: a `?ref=` link on any public page records its click and keeps the code. */}
      <Suspense fallback={null}>
        <ReferralEntry />
      </Suspense>
      <PublicChrome
        actor={actor}
        unreadCount={unreadCount}
        showAi={showAi}
        showCommunity={communityOpen}
        showOpportunities={opportunitiesOpen}
        showAcademies={academiesOpen}
        showTools={toolsOpen}
        showLibrary={libraryOpen}
      >
        {children}
      </PublicChrome>
    </>
  );
}
