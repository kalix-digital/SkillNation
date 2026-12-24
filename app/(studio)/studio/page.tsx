import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { studioEnabled } from '@/lib/settings';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getMyAiCredits } from '@/modules/ai';
import { listStudioProjects, type StudioProjectSummary } from '@/modules/studio';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Design Studio',
  description:
    'SkillNation Design Studio makes editable designs with real text, shapes and images, with AI assistance and prepaid AI credits.',
};

const MODE_LABEL: Record<string, string> = {
  create: 'Create from text',
  analyse: 'Analyse existing',
  edit: 'Precision edit',
  reference: 'Reference-based',
  consult: 'Consultation',
};

function PublicStudioPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">SkillNation Design Studio</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
        Editable designs with real text.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-ink-secondary">
        Design Studio is now open to signed-in accounts aged 18 and over. Every design is a saved
        project with real text, shapes and image layers, so text stays editable and exports come
        from the same source.
      </p>
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/60 p-5">
        <h2 className="text-base font-bold text-ink-primary">Five ways to work</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-secondary">
          <li>Create from a written brief.</li>
          <li>Analyse an existing design and get a report.</li>
          <li>Precision edit only chosen regions and keep the rest protected.</li>
          <li>Create from role-tagged references (layout, colour, type, photo).</li>
          <li>Ask for design advice with no change to the design.</li>
        </ul>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/login?next=/studio"
          className="inline-flex items-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white"
        >
          Sign in to open Design Studio
        </Link>
        <Link
          href="/studio/templates"
          className="inline-flex items-center rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
        >
          Browse templates
        </Link>
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Design Studio is for accounts aged 18 and over. AI-assisted work uses the same safety rules
        and prepaid AI credits as SkillNation AI.
      </p>
    </div>
  );
}

function NotAvailable({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Design Studio</h1>
      <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        {message}
      </p>
    </div>
  );
}

/**
 * `/studio` (SN-UIS-001 §3.11, SN-FS-STU-001 §2). Public honest information while the flag is on;
 * signed-in 18+ accounts see recent projects, New design, Templates and credit balance. Returns
 * 404 while `feature_studio` is off.
 */
export default async function StudioHomePage() {
  if (!(await studioEnabled())) notFound();
  const actor = await getPageActor();
  if (!actor) return <PublicStudioPage />;
  const timeZone = await pageTimeZone();
  if (!actor.emailVerified) {
    return <NotAvailable message="Verify your email address before using Design Studio. Open the link in your verification email, then return to this page." />;
  }

  let projects: StudioProjectSummary[] = [];
  let balance = 0;
  try {
    const [result, credits] = await Promise.all([
      listStudioProjects(actor.id, { limit: 20 }),
      getMyAiCredits(actor.id).catch(() => null),
    ]);
    if (!result.ok) {
      if (result.code === 'under_age' || result.code === 'age_verification_required') {
        return (
          <NotAvailable message="Design Studio is only available to accounts aged 18 and over. An age record is required before you can use it." />
        );
      }
      if (result.code === 'feature_disabled') notFound();
      return <NotAvailable message={result.message ?? 'Design Studio could not be loaded right now.'} />;
    }
    projects = result.value.items;
    balance = credits?.balance ?? 0;
  } catch {
    return <NotAvailable message="Design Studio could not be loaded right now. Please try again." />;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
        <Link href="/dashboard" className="hover:text-ink-primary">
          Dashboard
        </Link>{' '}
        <span aria-hidden="true">›</span> Design Studio
      </nav>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">Design Studio</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Projects keep every saved version. Design work stays private to your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/studio/new"
            className="inline-flex items-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-sm font-bold text-white"
          >
            New design
          </Link>
          <Link
            href="/studio/templates"
            className="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
          >
            Templates
          </Link>
          <Link
            href="/ai/credits"
            className="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
          >
            {new Intl.NumberFormat('en-NG').format(balance)} credits
          </Link>
        </div>
      </div>

      <section className="mt-6">
        <h2 className="text-base font-bold text-ink-primary">Recent projects</h2>
        {projects.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-surface-raised/60 p-5 text-sm text-ink-secondary">
            You have no Studio projects yet. Start with <strong className="text-ink-primary">New design</strong> and
            choose one of the five modes.
          </div>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {projects.map((project) => (
              <li key={project.id} className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
                <Link href={`/studio/${project.id}`} className="text-sm font-bold text-ink-primary hover:underline">
                  {project.title}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">
                  {MODE_LABEL[project.mode] ?? project.mode} · {project.versionCount} version
                  {project.versionCount === 1 ? '' : 's'}
                  {project.currentVersion !== null ? ` · current v${project.currentVersion}` : ''}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Updated {formatInstant(project.updatedAt, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
