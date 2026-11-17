import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
};

/** Branded 404 (SN-A11Y-001 A11Y-15): same shell landmarks as the rest of the site. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-16">
      <Link href="/" className="text-lg font-extrabold tracking-tight">
        SkillNation<span className="text-ember-from">.</span>
      </Link>

      <p className="mt-8 text-sm uppercase tracking-wide text-ink-muted">Error 404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">We could not find that page</h1>
      <p className="mt-3 text-sm text-ink-secondary">
        The page may have moved, or the link that brought you here may be out of date.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/courses" className="btn-primary w-full sm:w-auto">
          Browse courses
        </Link>
        <Link href="/" className="btn-ghost w-full sm:w-auto">
          Back to home
        </Link>
      </div>
    </main>
  );
}
