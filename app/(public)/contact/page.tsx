import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactForm } from '@/components/contact/contact-form';
import { getStaticPage } from '@/lib/content/static-pages';
import { getSiteUrl } from '@/lib/site-url';

const page = getStaticPage('contact');

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: `${getSiteUrl()}/contact` },
  openGraph: { title: page.title, description: page.description, url: `${getSiteUrl()}/contact`, type: 'website' },
};

function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{page.title}</h1>
      <p className="mt-3 text-sm text-ink-muted">Last updated {formatDate(page.lastUpdated)}</p>
      {page.intro && <p className="mt-6 text-lg leading-relaxed text-ink-secondary">{page.intro}</p>}

      {page.sections.map((section, index) => (
        <section key={section.heading ?? index} className="mt-8">
          {section.heading && <h2 className="text-xl font-semibold">{section.heading}</h2>}
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mt-3 leading-relaxed text-ink-secondary">
              {paragraph}
            </p>
          ))}
        </section>
      ))}

      <p className="mt-6 text-sm text-ink-secondary">
        Looking for quick answers? Visit the <Link href="/help" className="underline hover:text-ink-primary">Help centre</Link>.
      </p>

      <ContactForm />
    </main>
  );
}
