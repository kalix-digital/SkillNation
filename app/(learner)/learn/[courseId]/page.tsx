import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { getMyEnrolment } from '@/modules/enrolment';

export const metadata = { title: 'Course' };

/**
 * Course entry point. Resolves to the next incomplete lesson so "Continue learning" and a bare
 * course link always land somewhere useful (SN-UIS-001 s5.1 acceptance: next lesson always
 * resolvable).
 */
export const dynamic = 'force-dynamic';

export default async function LearnIndexPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/learn/${courseId}`);

  const enrolment = await getMyEnrolment(actor.id, courseId);
  const lessons = enrolment?.chapters.flatMap((chapter) => chapter.lessons) ?? [];
  const next = lessons.find((lesson) => !lesson.completed) ?? lessons[0];

  if (next) redirect(`/learn/${courseId}/${next.id}`);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="rounded-card border border-surface-line bg-surface-raised p-10 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Nothing to play yet</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
          This course is either empty or you are not enrolled. Enrol from the course page to start
          learning.
        </p>
        <Link className="btn-primary mt-6" href="/courses">
          Browse courses
        </Link>
      </div>
    </div>
  );
}
