import { LearnerShell } from '@/components/shells/learner-shell';
import { getPageActor } from '@/lib/auth/page-actor';

export const dynamic = 'force-dynamic';

/** Learner app shell (SN-UIS-001 s2.2, WIREFRAMES s5). */
export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const actor = await getPageActor();
  if (!actor) {
    // Pages handle redirect with the correct next destination.
    return <>{children}</>;
  }
  return <LearnerShell actor={actor}>{children}</LearnerShell>;
}
