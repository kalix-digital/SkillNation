import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import type { DashboardAnalytics, DashboardCourse } from '@/modules/instructor';
import type { InstructorBalance } from '@/modules/ledger';

/**
 * Instructor overview (SN-UIS-001 §2.3/§7, SN-FS-IM-F09).
 *
 * The figures are the database's own ownership-scoped projections: no component here decides what
 * an instructor may see. The earnings summary is P11-3's, rendered from the same derived balance
 * the earnings page reads (SN-IAD-001 §6 D2/§6 D11), and it stays a link rather than a second
 * source of the figure.
 */
export function InstructorOverview({
  displayName,
  analytics,
  courses,
  earnings,
  unavailable,
}: {
  displayName: string;
  analytics: DashboardAnalytics;
  courses: DashboardCourse[];
  /** The caller's derived balance, or null before the first sale (§6 D12). */
  earnings: InstructorBalance | null;
  unavailable: boolean;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-muted">Instructor</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Overview{displayName ? `, ${displayName}` : ''}
          </h1>
        </div>
        <Link className="btn-ghost !py-2 text-sm" href="/dashboard">
          Switch to learning
        </Link>
      </div>

      {unavailable && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">
          Your figures could not be loaded just now. Try again in a moment.
        </p>
      )}

      <section aria-label="Your figures" className="mt-6 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Courses', value: analytics.courses },
          { label: 'Published', value: analytics.published },
          { label: 'Learners', value: analytics.learners },
          { label: 'Completions', value: analytics.completions },
        ].map((tile) => (
          <div key={tile.label} className="rounded-card border border-surface-line bg-surface-raised p-5">
            <p className="text-xs uppercase tracking-wide text-ink-muted">{tile.label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">{tile.value}</p>
          </div>
        ))}
        <div className="rounded-card border border-surface-line bg-surface-raised p-5">
          <p className="text-xs uppercase tracking-wide text-ink-muted">Earnings</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">
            {earnings ? formatMoney({ amount: earnings.availableMinor, currency: earnings.currency }) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {earnings ? `Available · ${formatMoney({ amount: earnings.pendingMinor, currency: earnings.currency })} pending` : 'Nothing sold yet'}
          </p>
          <Link
            className="mt-2 inline-block text-xs text-ink-secondary hover:text-ink-primary"
            href="/instructor/earnings"
          >
            View earnings
          </Link>
        </div>
      </section>

      <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-5">
        <div className="flex items-center justify-between text-xs text-ink-secondary">
          <span>Average learner progress</span>
          <span>{analytics.averagePercent}%</span>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-line"
          role="progressbar"
          aria-label="Average learner progress across your courses"
          aria-valuenow={analytics.averagePercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-ember-from"
            style={{ width: `${analytics.averagePercent}%` }}
          />
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Your courses</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link className="text-ink-secondary hover:text-ink-primary" href="/instructor/courses">
              All courses
            </Link>
            <Link className="text-ink-secondary hover:text-ink-primary" href="/instructor/students">
              Students
            </Link>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="mt-4 rounded-card border border-surface-line bg-surface-raised p-6">
            <p className="font-medium">No courses yet</p>
            <p className="mt-1 text-sm text-ink-secondary">
              Courses you own will appear here with their learners and completions.
            </p>
          </div>
        ) : (
          <div
            role="region"
            aria-label="Your courses"
            tabIndex={0}
            className="mt-4 overflow-x-auto rounded-card border border-surface-line"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Your courses with learners, completions and average progress</caption>
              <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Course</th>
                  <th scope="col" className="px-4 py-3">Lifecycle</th>
                  <th scope="col" className="px-4 py-3">Lessons</th>
                  <th scope="col" className="px-4 py-3">Learners</th>
                  <th scope="col" className="px-4 py-3">Completions</th>
                  <th scope="col" className="px-4 py-3">Avg. progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-line">
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td className="px-4 py-3">
                      <span className="font-medium">{course.title}</span>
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
                    <td className="px-4 py-3">{course.lessons}</td>
                    <td className="px-4 py-3">{course.learners}</td>
                    <td className="px-4 py-3">{course.completions}</td>
                    <td className="px-4 py-3">{course.averagePercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
