import { redirect } from 'next/navigation';
import { LearnerShell } from '@/components/shells/learner-shell';
import { getPageActor } from '@/lib/auth/page-actor';
import { aiEnabled, communityEnabled, opportunitiesEnabled } from '@/lib/settings';
import { listMyNotifications } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/**
 * Learner app shell (SN-UIS-001 s2.2, WIREFRAMES s5). The unread count is read once here, so the
 * bell and the sidebar badge show the same number (Product Owner's learner mock, P8-31). The
 * saved sidebar fold (P8-33) is applied by the script below before the shell paints; the shell
 * reads the same key so the two agree.
 */
export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  if (!actor) {
    // Pages handle redirect with the correct next destination.
    return <>{children}</>;
  }
  if (!actor.emailVerified) {
    redirect('/confirm-email');
  }

  const [unreadCount, showAi, showCommunity, showOpportunities] = await Promise.all([
    listMyNotifications(actor.id, 1)
      .then((page) => page.unreadCount)
      .catch(() => 0),
    aiEnabled(),
    communityEnabled(),
    opportunitiesEnabled(),
  ]);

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
