import Link from 'next/link';

/**
 * "Learn from the Best" (Product Owner redesign, 12 December 2026).
 *
 * There is no public instructors index yet, so the strip is built from the instructors who own the
 * featured courses: real names, real profile links. Photos are not stored for these accounts, so
 * each circle shows initials; the mock's portraits can replace them when the files are supplied.
 */
export type HomeInstructor = {
  slug: string;
  displayName: string;
  categoryName: string;
};

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function HomeInstructors({ instructors }: { instructors: HomeInstructor[] }) {
  if (instructors.length === 0) return null;

  return (
    <section id="instructors" className="mx-auto max-w-page scroll-mt-24 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Featured Instructors
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Learn from the Best</h2>
        </div>
        <Link
          href="/instructors"
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2 text-sm font-medium text-ink-primary transition-colors hover:border-white/40"
        >
          View All Instructors
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
        {instructors.map((instructor) => (
          <li key={instructor.slug} className="text-center">
            <Link href={`/instructors/${instructor.slug}`} className="group block">
              <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-tile-violet text-2xl font-extrabold text-white shadow-lg shadow-violet-accent/20 transition-transform group-hover:-translate-y-1">
                {initials(instructor.displayName)}
              </span>
              <span className="mt-3 block text-sm font-semibold text-ink-primary">{instructor.displayName}</span>
              <span className="mt-1 block text-xs text-ink-muted">{instructor.categoryName}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
