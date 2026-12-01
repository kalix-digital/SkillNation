import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactForm } from '@/components/contact/contact-form';
import { StaticPage } from '@/components/site/static-page';
import { publicPageMetadata, readPublicPage } from '@/lib/content/public-page';

/** Reads the CMS record per request, so a published edit needs no deployment (SN-SPC-001 §5.5, D6). */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata('contact');
}

/**
 * The body comes from the same `StaticPage` renderer as the other pages (SN-SPC-001 §5.7, G6), with
 * the help link and the form passed as children so there is one render path rather than two.
 */
export default async function ContactPage() {
  return (
    <StaticPage page={await readPublicPage('contact')}>
      <p className="mt-8 text-sm text-ink-secondary">
        Looking for quick answers? Visit the{' '}
        <Link href="/help" className="underline hover:text-ink-primary">
          Help centre
        </Link>
        .
      </p>

      <ContactForm />
    </StaticPage>
  );
}
