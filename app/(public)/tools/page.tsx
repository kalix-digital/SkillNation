import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolsExplorer } from '@/components/tools/tools-explorer';
import { getSiteUrl } from '@/lib/site-url';
import { toolsEnabled } from '@/lib/settings';
import { listTools, type Tool } from '@/modules/tools';

/**
 * Public Free Tools hub (P14-3, SN-FS-TOOLS-001 F01, F13; SN-UIS-001 §3.6).
 *
 * Lists active tools grouped by the six fixed categories, with client-side search and category
 * chips. The page returns 404 while `feature_tools` is false; seeded tools start inactive.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Free Tools',
  description:
    'Use free SkillNation tools for study, business, documents, career, technology and practical work. No account needed, and inputs stay on your device.',
  alternates: { canonical: `${getSiteUrl()}/tools` },
  openGraph: {
    title: 'Free Tools · SkillNation',
    description:
      'Use free SkillNation tools for study, business, documents, career, technology and practical work. No account needed.',
    url: `${getSiteUrl()}/tools`,
    type: 'website',
  },
};

async function read<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(
      '[tools] hub read failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    throw error;
  }
}

export default async function ToolsPage() {
  if (!(await toolsEnabled())) notFound();

  const { items } = await read(() => listTools({}));
  const tools: Tool[] = items;

  return (
    <main>
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="mx-auto max-w-page px-5 pb-10 pt-8 sm:px-8 lg:pb-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">Free Tools</span>
          </nav>

          <h1 className="mt-4 max-w-3xl text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
            Free{' '}
            <span className="bg-headline-accent bg-clip-text text-transparent">Tools</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Useful tools that work in your browser without an account. Every result is calculated on
            your device, and your inputs are never sent to SkillNation or saved.
          </p>

          {tools.length > 0 && (
            <p className="mt-5 text-sm text-ink-secondary">
              {tools.length} {tools.length === 1 ? 'tool is' : 'tools are'} ready to use now.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Browse All Courses
            </Link>
            <Link href="/categories" className="btn-ghost text-sm">
              Course categories
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="all-tools" className="mx-auto max-w-page px-5 py-9 sm:px-8">
        <h2
          id="all-tools"
          className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl"
        >
          <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
          Browse Tools
        </h2>

        <div className="mt-6">
          <ToolsExplorer tools={tools} />
        </div>
      </section>
    </main>
  );
}
