import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { getOwnedCourses } from '@/modules/instructor';

export const metadata = { title: 'Your courses' };

/** Owned course list (SN-UIS-001 §7, SN-API-042). Each row opens the P10-3 editor. */
export const dynamic = 'force-dynamic';

export default async function InstructorCoursesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/courses');
  if (actor.instructorStatus !== 'approved') redirect('/instructor');

  const outcome = await getOwnedCourses(actor.id);
  const courses = outcome.ok ? outcome.value : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Your courses</h1>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-ghost !py-2 text-sm" href="/instructor">
            Back to overview
          </Link>
          <Link className="btn-primary !py-2 text-sm" href="/instructor/courses/new">
            New course
          </Link>
        </div>
      </div>

      {!outcome.ok && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">
          Your courses could not be loaded just now. Try again in a moment.
        </p>
      )}

      <div
        role="region"
        aria-label="Your courses table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Your courses with lifecycle, moderation state, lessons, learners and average progress
          </caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Course</th>
              <th scope="col" className="px-4 py-3">Lifecycle</th>
              <th scope="col" className="px-4 py-3">Moderation</th>
              <th scope="col" className="px-4 py-3">Lessons</th>
              <th scope="col" className="px-4 py-3">Learners</th>
              <th scope="col" className="px-4 py-3">Completions</th>
              <th scope="col" className="px-4 py-3">Avg. progress</th>
              <th scope="col" className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {courses.map((course) => (
              <tr key={course.id}>
                <td className="px-4 py-3">
                  <Link href={`/instructor/courses/${course.id}`} className="font-medium hover:text-ink-secondary">
                    {course.title}
                  </Link>
                  <p className="text-xs text-ink-muted">
                    {course.lifecycle === 'published' ? (
                      <Link href={`/courses/${course.slug}`} className="hover:text-ink-secondary">
                        View listing
                      </Link>
                    ) : (
                      course.slug
                    )}
                  </p>
                </td>
                <td className="px-4 py-3 capitalize">{course.lifecycle}</td>
                <td className="px-4 py-3 capitalize">{course.moderation}</td>
                <td className="px-4 py-3">{course.lessons}</td>
                <td className="px-4 py-3">{course.learners}</td>
                <td className="px-4 py-3">{course.completions}</td>
                <td className="px-4 py-3">{course.averagePercent}%</td>
                <td className="px-4 py-3">
                  <Link href={`/instructor/courses/${course.id}`} className="text-xs hover:text-ink-secondary">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-ink-secondary">
                  You do not own any courses yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
