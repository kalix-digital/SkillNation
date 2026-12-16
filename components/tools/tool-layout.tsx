import Link from 'next/link';
import type { ReactNode } from 'react';
import { CourseCard } from '@/components/catalogue/course-card';
import type { CourseSummary } from '@/modules/catalogue';
import type { Tool } from '@/modules/tools/domain/tool';
import { toolCategoryLabel } from '@/modules/tools/domain/tool';
import { ToolGlyph, toolTileClass } from './tool-glyph';

/**
 * Shared Free Tools detail layout (SN-FS-TOOLS-001 F02, §7; SN-UIS-001 §3.6).
 *
 * Renders the breadcrumb, title, description, "How it works" instructions, the tool component
 * (on-device form and result) as children, and related published courses only when real rows exist.
 * A tool component that needs a planning-estimate note uses `ToolResultCard`.
 */
export function ToolLayout({
  tool,
  instructions,
  relatedCourses = [],
  children,
}: {
  tool: Tool;
  instructions: string[];
  relatedCourses?: CourseSummary[];
  children: ReactNode;
}) {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="mx-auto max-w-page px-5 pb-9 pt-8 sm:px-8 lg:pb-10">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <Link href="/tools" className="hover:text-ink-primary">
              Free Tools
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">{tool.name}</span>
          </nav>

          <div className="mt-5 flex flex-wrap items-start gap-4">
            <span
              className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/25 ${toolTileClass(tool.categoryKey)}`}
            >
              <ToolGlyph categoryKey={tool.categoryKey} className="h-7 w-7" />
            </span>
            <div className="min-w-0">
              <span className="inline-flex rounded-full bg-violet-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-accent">
                {toolCategoryLabel(tool.categoryKey)}
              </span>
              <h1 className="mt-2 text-[2.1rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
                {tool.name}
              </h1>
            </div>
          </div>

          <p className="mt-4 max-w-2xl text-base font-medium leading-relaxed text-ink-secondary sm:text-lg">
            {tool.summary}
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-page gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <section aria-labelledby="tool-description">
            <h2 id="tool-description" className="text-xl font-bold tracking-tight">
              About this tool
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
              {tool.description}
            </p>
          </section>

          <section aria-labelledby="tool-work" className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/50 p-5">
            <h2 id="tool-work" className="flex items-center gap-2 text-base font-bold text-ink-primary">
              <span aria-hidden="true" className="inline-block h-1 w-5 rounded bg-ember-from" />
              How it works
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-secondary">
              {instructions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              This tool runs in your browser. Inputs and results are not sent to SkillNation, logged
              or saved, and no account is needed.
            </p>
          </section>

          <section aria-label={`${tool.name} input and result`} className="mt-6">
            {children}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <h2 className="text-base font-bold text-ink-primary">Free, no account</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Open any tool and use it right away. SkillNation never asks for an email and never
              uploads your inputs or generated files.
            </p>
            <Link href="/tools" className="mt-3 inline-flex text-sm font-semibold text-violet-accent hover:underline">
              All Free Tools
            </Link>
          </div>
        </aside>
      </div>

      {relatedCourses.length > 0 && (
        <section
          aria-labelledby="tool-related-courses"
          className="mx-auto max-w-page px-5 pb-10 sm:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2
              id="tool-related-courses"
              className="flex items-center gap-3 text-2xl font-extrabold tracking-tight"
            >
              <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
              Related courses
            </h2>
            {tool.relatedCategorySlug && (
              <Link
                href={`/courses?category=${tool.relatedCategorySlug}`}
                className="text-sm font-semibold text-violet-accent hover:underline"
              >
                See all courses in this category
              </Link>
            )}
          </div>
          <ul className="mt-5 grid gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {relatedCourses.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
