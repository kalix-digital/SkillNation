import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { NewProjectForm } from '@/components/studio/new-project-form';
import { getPageActor } from '@/lib/auth/page-actor';
import { studioEnabled } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New design',
};

/**
 * `/studio/new` (SN-UIS-001 §3.11). Mode picker and project title; the brief, upload and AI
 * generation steps arrive with the mode pipelines (P16-4…P16-7).
 */
export default async function NewStudioProjectPage() {
  if (!(await studioEnabled())) notFound();
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/studio/new');
  if (!actor.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">New design</h1>
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          Verify your email address before using Design Studio.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
        <Link href="/studio" className="hover:text-ink-primary">
          Design Studio
        </Link>{' '}
        <span aria-hidden="true">›</span> New design
      </nav>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">New design</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Choose a mode and name your project. A project starts empty until you save its first version.
      </p>
      <NewProjectForm />
    </div>
  );
}
