import { MarketingHeader } from '@/components/marketing/marketing-header';
import { SiteFooter } from '@/components/marketing/site-footer';
import { LearnerShell } from '@/components/shells/learner-shell';
import { getPageActor } from '@/lib/auth/page-actor';
import { academiesEnabled, aiEnabled, communityEnabled, libraryEnabled, opportunitiesEnabled, toolsEnabled } from '@/lib/settings';
import { listMyNotifications } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/**
 * Shell for `/ai`, `/ai/c/[id]` and `/ai/credits` (SN-UIS-001 §3.10, §5.3).
 *
 * Signed-out visitors get the public marketing shell (the `/ai` information page); signed-in
 * learners get the learner shell so the sidebar shows AI when `feature_ai` is on. The `/ai` pages
 * themselves answer 404 while the flag is off.
 */
export default async function AiLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  const [academiesOpen, toolsOpen, libraryOpen, showAi, showCommunity, showOpportunities] = await Promise.all([
    academiesEnabled(),
    toolsEnabled(),
    libraryEnabled(),
    aiEnabled(),
    communityEnabled(),
    opportunitiesEnabled(),
  ]);

  if (!actor) {
    return (
      <div className="min-h-screen">
        <MarketingHeader actor={null} showAcademies={academiesOpen} showTools={toolsOpen} showLibrary={libraryOpen} showCommunity={showCommunity} showOpportunities={showOpportunities} />
        <main id="main-content">{children}</main>
        <SiteFooter />
      </div>
    );
  }

  const unreadCount = await listMyNotifications(actor.id, 1)
    .then((page) => page.unreadCount)
    .catch(() => 0);

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{var v=localStorage.getItem('skillnation-sidebar-collapsed');if(v==='1'){var a=document.querySelectorAll('aside');for(var i=0;i<a.length;i++){a[i].classList.add('sn-sidebar-collapsed');}}}catch(e){}",
        }}
      />
      <LearnerShell actor={actor} unreadCount={unreadCount} showAi={showAi} showCommunity={showCommunity} showOpportunities={showOpportunities}>
        {children}
      </LearnerShell>
    </>
  );
}
