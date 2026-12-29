import { redirect } from 'next/navigation';
import { InstructorOverview } from '@/components/instructor/overview';
import { getPageActor } from '@/lib/auth/page-actor';
import { canUseInstructorDashboard } from '@/lib/instructor/guard';
import { getMyAnalytics, getOwnedCourses } from '@/modules/instructor';
import { getMyBalance } from '@/modules/ledger';

export const metadata = { title: 'Teaching on ednori' };

/**
 * Instructor overview (SN-FS-IM-F03, SN-FS-IM-F09, P10-2). Only an approved instructor or the
 * Super Administrator may open the portal. An aspirant is sent to the application onboarding,
 * which shows the status and the form until the application is approved.
 */
export const dynamic = 'force-dynamic';

export default async function InstructorOverviewPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor');
  if (!canUseInstructorDashboard(actor)) redirect('/instructor/apply');

  const [analytics, courses, earnings] = await Promise.all([
    getMyAnalytics(actor.id),
    getOwnedCourses(actor.id),
    getMyBalance(actor.id),
  ]);

  return (
    <InstructorOverview
      displayName={actor.displayName}
      analytics={
        analytics.ok
          ? analytics.value
          : { courses: 0, published: 0, learners: 0, completions: 0, averagePercent: 0 }
      }
      courses={courses.ok ? courses.value : []}
      earnings={earnings.ok ? (earnings.value[0] ?? null) : null}
      unavailable={!analytics.ok || !courses.ok}
    />
  );
}
