import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { referralsEnabled } from '@/lib/settings';
import { listMyUnlocks } from '@/modules/referrals';

export const metadata = { title: 'Unlocked courses' };

/**
 * `/unlocks` (SN-UIS-001 §5.3, SN-FS-REF-001 F09, SN-API-073): the courses a referral unlocked, and
 * what is left on the ones it has not. `unlocked` is the unlock row, so an unlock earned at a
 * threshold that later rose stays here (SN-BR-504).
 */
export const dynamic = 'force-dynamic';

export default async function UnlocksPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/unlocks');

  if (!(await referralsEnabled())) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Unlocked courses</h1>
        <p className="mt-2 text-sm text-ink-secondary">Referrals are not available yet.</p>
      </div>
    );
  }

  const outcome = await listMyUnlocks(actor.id);
  const courses = outcome.ok ? outcome.value : [];
  const unlocked = courses.filter((course) => course.unlocked);
  const inProgress = courses.filter((course) => !course.unlocked);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Unlocked courses</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        A course unlocks for good once your qualified referrals reach its threshold.
      </p>

      {!outcome.ok && (
        <p className="mt-4 rounded-card border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Your unlocks could not be read. Reload the page.
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-2xl font-semibold tracking-tight">Unlocked</h2>
        {unlocked.length === 0 ? (
          <p className="mt-4 text-sm text-ink-secondary">
            No course is unlocked yet. <Link className="text-ember-from" href="/referrals">Share your code</Link>{' '}
            to start.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {unlocked.map((course) => (
              <li
                key={course.courseId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-surface-line bg-surface-raised p-5"
              >
                <div>
                  <p className="font-semibold">{course.courseTitle}</p>
                  <p className="text-sm text-ink-muted">
                    Unlocked with {course.threshold} qualified referrals
                  </p>
                </div>
                <Link className="btn-primary !py-2" href={`/courses/${course.courseSlug}`}>
                  Open course
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {inProgress.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-semibold tracking-tight">In progress</h2>
          <ul className="mt-4 space-y-3">
            {inProgress.map((course) => (
              <li
                key={course.courseId}
                className="rounded-card border border-surface-line bg-surface-raised p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link className="font-semibold hover:text-ember-from" href={`/courses/${course.courseSlug}`}>
                    {course.courseTitle}
                  </Link>
                  <span className="text-sm text-ink-secondary">
                    {course.qualifiedCount} of {course.threshold} · {course.remaining} to go
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
