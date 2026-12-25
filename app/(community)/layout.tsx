import { MarketingHeader } from '@/components/marketing/marketing-header';
import { SiteFooter } from '@/components/marketing/site-footer';
import { LearnerShell } from '@/components/shells/learner-shell';
import { getPageActor } from '@/lib/auth/page-actor';
import { academiesEnabled, aiEnabled, communityEnabled, libraryEnabled, toolsEnabled } from '@/lib/settings';
import { listMyNotifications } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/**
 * Shell for `/communities`, `/communities/[slug]`, `/communities/[slug]/posts/[postId]` and
 * `/community-guidelines` (SN-UIS-001 §3.12). Signed-out visitors get the public marketing shell;
 * signed-in accounts get the learner shell. The pages answer 404 while `feature_community` is off.
 */
export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  const [academiesOpen, toolsOpen, libraryOpen, showAi, showCommunity] = await Promise.all([
    academiesEnabled(),
    toolsEnabled(),
    libraryEnabled(),
    aiEnabled(),
    communityEnabled(),
  ]);

  if (!actor) {
    return (
      <div className="min-h-screen">
        <MarketingHeader
          actor={null}
          showAcademies={academiesOpen}
          showTools={toolsOpen}
          showLibrary={libraryOpen}
          showCommunity={showCommunity}
        />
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
      <LearnerShell actor={actor} unreadCount={unreadCount} showAi={showAi} showCommunity={showCommunity}>
        {children}
      </LearnerShell>
    </>
  );
}
