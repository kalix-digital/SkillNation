import type { ReactNode } from 'react';
import type { PageView } from '@/modules/cms';

function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

/**
 * Renders policy/help content with a visible "Last updated" date (SN-MOD-001).
 *
 * It takes the CMS shape (`PageView`) rather than a record of its own, so the public pages, the
 * console preview and the contact page cannot drift apart (SN-SPC-001 §5.7, G6). Every string is a
 * React text node, so a stored body cannot inject markup (D1). `children` is for page-specific
 * content that belongs below the page body — the contact form is the only user today.
 */
export function StaticPage({ page, children }: { page: PageView; children?: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{page.title}</h1>
      <p className="mt-3 text-sm text-ink-muted">Last updated {formatDate(page.lastUpdated)}</p>
      {page.intro && <p className="mt-6 text-lg leading-relaxed text-ink-secondary">{page.intro}</p>}

      {page.sections.map((section, index) => (
        <section key={section.heading ?? index} className="mt-10">
          {section.heading && <h2 className="text-xl font-semibold">{section.heading}</h2>}
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mt-3 leading-relaxed text-ink-secondary">
              {paragraph}
            </p>
          ))}
          {section.bullets && (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-secondary">
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {page.faqs && (
        <div className="mt-10 space-y-10">
          {page.faqs.map((group) => (
            <section key={group.group}>
              <h2 className="text-xl font-semibold">{group.group}</h2>
              <div className="mt-4 space-y-3">
                {group.items.map((item) => (
                  <details key={item.question} className="rounded-card border border-surface-line bg-surface-raised p-4">
                    <summary className="cursor-pointer font-medium text-ink-primary">{item.question}</summary>
                    <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{item.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {children}
    </main>
  );
}
