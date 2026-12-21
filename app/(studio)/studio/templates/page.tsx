import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { studioEnabled } from '@/lib/settings';
import { listStudioTemplates } from '@/modules/studio';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Design Studio templates',
};

/**
 * `/studio/templates` (SN-UIS-001 §3.11). Published templates by category with an honest empty
 * state; no fake templates. Template management arrives with P16-8.
 */
export default async function StudioTemplatesPage() {
  if (!(await studioEnabled())) notFound();
  const templates = await listStudioTemplates();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
        <Link href="/studio" className="hover:text-ink-primary">
          Design Studio
        </Link>{' '}
        <span aria-hidden="true">›</span> Templates
      </nav>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">Templates</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Starting designs curated by the SkillNation team. Using a template copies it into your own
        project, so later template changes never alter your work.
      </p>
      {templates.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/60 p-5 text-sm text-ink-secondary">
          No templates are published yet. This page will list them when the first set is ready.
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <li key={template.id} className="rounded-2xl border border-white/10 bg-surface-raised/60 p-4">
              <p className="text-xs uppercase tracking-wide text-ink-muted">{template.category}</p>
              <h2 className="mt-1 text-sm font-bold text-ink-primary">{template.title}</h2>
              <p className="mt-2 text-xs text-ink-muted">Template use is enabled with the template tools in P16-8.</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
