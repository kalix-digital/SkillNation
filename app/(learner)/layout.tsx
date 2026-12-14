import { LearnerShell } from '@/components/shells/learner-shell';
import { getPageActor } from '@/lib/auth/page-actor';
import { listMyNotifications } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/**
 * Learner app shell (SN-UIS-001 s2.2, WIREFRAMES s5). The unread count is read once here, so the
 * bell and the sidebar badge show the same number (Product Owner's learner mock, P8-31).
 */
export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  if (!actor) {
    // Pages handle redirect with the correct next destination.
    return <>{children}</>;
  }

  const unreadCount = await listMyNotifications(actor.id, 1)
    .then((page) => page.unreadCount)
    .catch(() => 0);

  return (
    <LearnerShell actor={actor} unreadCount={unreadCount}>
      {children}
    </LearnerShell>
  );
}
