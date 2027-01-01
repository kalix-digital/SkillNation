import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { canAccess, canFinanceLedger, canManageAi, canModerateCommunity, canModerateOpportunities, canReadAiCredits, canReadAiSupport, canReadStudioAdmin, canReviewAiReports } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';

/** Staff shell (SN-UIS-001 s2.4). Every admin page sits behind this guard. */
export const dynamic = 'force-dynamic';

const STAFF = ['admin', 'course_manager', 'moderator', 'finance', 'super_admin', 'content_manager', 'support_agent', 'community_moderator'];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin');
  if (!actor.roles.some((role) => STAFF.includes(role))) redirect('/dashboard');

  const actorLabel = `${actor.displayName || actor.email} · ${actor.roles.join(', ') || 'no role'}`;

  return (
    <AdminShell
      actorLabel={actorLabel}
      canFinance={canFinanceLedger(actor)}
      canAcademies={canAccess(actor, 'academies')}
      canTools={canAccess(actor, 'tools')}
      canLibrary={canAccess(actor, 'library')}
      canBlog={canAccess(actor, 'blog')}
      canAi={canManageAi(actor) || canReadAiCredits(actor) || canReviewAiReports(actor) || canReadAiSupport(actor)}
      canStudio={canReadStudioAdmin(actor)}
      canCommunity={canModerateCommunity(actor)}
      canOpportunities={canModerateOpportunities(actor)}
      canQuizRetention={canAccess(actor, 'quiz_retention')}
    >
      {children}
    </AdminShell>
  );
}
